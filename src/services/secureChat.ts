/**
 * Secure chat engine: key lifecycle, message envelopes and the encrypted wire format.
 * Everything that leaves this module toward the server is ciphertext or a public key.
 */
import { api } from './api';
import {
  type PublicJwk,
  b64,
  decryptJson,
  deriveShared,
  encryptJson,
  fingerprint,
  generateIdentity,
  importPrivate,
  publicFromPrivate,
} from './e2eeCore';
import type { Attachment, FileCategory } from '../types';

/* ------------------------------- local key store --------------------------- */
const DB = 'hydroneconnect-keys';
const STORE = 'keys';

interface StoredIdentity {
  priv: CryptoKey; // non-extractable
  pub: PublicJwk;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const loadStored = (id: string) => idb<StoredIdentity | undefined>('readonly', (s) => s.get(id));
const saveStored = (id: string, v: StoredIdentity) => idb('readwrite', (s) => s.put(v, id));

/* --------------------------------- session -------------------------------- */
let me: { id: string; priv: CryptoKey; pub: PublicJwk } | null = null;
const shared = new Map<string, Promise<CryptoKey>>();

export const isReady = () => !!me;
export const myPublicKey = () => me?.pub ?? null;
export const myFingerprint = () => (me ? fingerprint(me.pub) : Promise.resolve(''));

export function lock() {
  me = null;
  shared.clear();
}

export type KeyState = 'loading' | 'ready' | 'error';

interface ServerKeys {
  publicKey: PublicJwk | null;
  privateKey: JsonWebKey | null;
}

const samePub = (a: PublicJwk | null, b: PublicJwk | null) => !!a && !!b && a.x === b.x && a.y === b.y;

/** Use the account's key on this device, carrying over anything only an older local key could read. */
async function adopt(accountId: string, privJwk: JsonWebKey, old?: StoredIdentity) {
  const priv = await importPrivate(privJwk);
  const pub = publicFromPrivate(privJwk);
  me = { id: accountId, priv, pub };
  shared.clear();
  if (old && !samePub(old.pub, pub)) await rewrapHistory(old);
  await saveStored(accountId, { priv, pub });
}

async function rewrapHistory(old: StoredIdentity) {
  let after = 0;
  for (;;) {
    const rows = await fetchInbox(after);
    if (!rows.length) return;
    for (const row of rows) {
      let payload: Payload;
      try {
        const oldKey = await deriveShared(old.priv, row.senderPub, [me!.id, row.senderId]);
        payload = await decryptJson<Payload>(oldKey, row.ciphertext, row.iv, `${row.senderId}>${me!.id}`);
      } catch {
        continue; // not readable with the old key
      }
      const key = await deriveShared(me!.priv, me!.pub, [me!.id, row.senderId]);
      const e = await encryptJson(key, payload, `${row.senderId}>${me!.id}`);
      await api(`/api/messages/${row.seq}`, { method: 'PUT', body: { senderPub: me!.pub, ...e } });
    }
    after = rows[rows.length - 1].seq;
  }
}

/** Signing in is all it takes: the account's key comes with it, on any device. */
export async function bootstrap(accountId: string): Promise<KeyState> {
  const server = await api<ServerKeys>('/api/keys/me');
  const local = await loadStored(accountId).catch(() => undefined);

  if (server.privateKey) {
    await adopt(accountId, server.privateKey, local);
    return 'ready';
  }
  // Accounts from before this change get their key replaced once, by the deployed site only:
  // a development copy shares the database and must not change what the live site relies on.
  if (server.publicKey && !import.meta.env.PROD) {
    if (!local || !samePub(local.pub, server.publicKey)) throw new Error('Open the live site once to update this account.');
    me = { id: accountId, priv: local.priv, pub: local.pub };
    shared.clear();
    return 'ready';
  }
  const { privJwk, pubJwk } = await generateIdentity();
  const saved = await api<ServerKeys>('/api/keys/identity', { method: 'PUT', body: { publicKey: pubJwk, privateKey: privJwk } });
  await adopt(accountId, saved.privateKey!, local);
  return 'ready';
}

/* ------------------------------ wire envelope ------------------------------ */
export interface WireAttachment {
  name: string;
  size: number;
  mimeType: string;
  extension: string;
  category: FileCategory;
  durationSec?: number;
  previewText?: string;
  data: string; // base64 of the raw bytes
}

export type Payload =
  | {
      t: 'msg';
      mid: string;
      ts: string;
      to: string[]; // account ids of the other participants
      g?: string; // group id (absent for direct chats)
      text: string;
      replyTo?: string;
      fwd?: boolean;
      att?: WireAttachment[];
    }
  | {
      t: 'group';
      g: string;
      ts: string;
      name: string;
      description: string;
      members: string[]; // every account id, including the sender
      admins: string[];
    };

export interface Recipient {
  id: string;
  pub: PublicJwk;
}

const sharedKey = (peerId: string, peerPub: PublicJwk) => {
  const k = `${peerId}|${peerPub.x}|${peerPub.y}`;
  let p = shared.get(k);
  if (!p) {
    p = deriveShared(me!.priv, peerPub, [me!.id, peerId]);
    shared.set(k, p);
  }
  return p;
};

const hasFile = (p: Payload) => p.t === 'msg' && !!p.att?.length;

const inGroup = (p: Payload) => p.t === 'msg' && !!p.g;

/** Encrypt once per recipient (+ a copy for myself) and upload. */
export async function sendPayload(
  recipients: Recipient[],
  payload: Payload,
  /** Account ids that have no key yet: they get the message once they join. */
  pendingFor: string[] = [],
): Promise<void> {
  if (!me) throw new Error('Secure messaging is locked');
  const all: Recipient[] = [...recipients.filter((r) => r.id !== me!.id), { id: me.id, pub: me.pub }];
  const items = await Promise.all(
    all.map(async (r) => {
      const key = await sharedKey(r.id, r.pub);
      const e = await encryptJson(key, payload, `${me!.id}>${r.id}`);
      return { recipientId: r.id, ...e };
    }),
  );
  await api('/api/messages', { body: { senderPub: me.pub, kind: payload.t === 'group' ? 'group' : 'msg', items, pendingFor, hasFile: hasFile(payload), inGroup: inGroup(payload) } });
}

export interface InboxRow {
  seq: number;
  senderId: string;
  senderPub: PublicJwk;
  ciphertext: string;
  iv: string;
  createdAt: string;
  /** Only set on my own copy: people still waiting to receive it. */
  pendingFor?: string[];
}

/** Re-encrypt an earlier message for someone who has just created their key. */
export async function deliverLater(seq: number, recipient: Recipient, payload: Payload): Promise<void> {
  if (!me) throw new Error('Secure messaging is locked');
  const key = await sharedKey(recipient.id, recipient.pub);
  const e = await encryptJson(key, payload, `${me.id}>${recipient.id}`);
  await api('/api/messages', {
    body: {
      senderPub: me.pub,
      kind: payload.t === 'group' ? 'group' : 'msg',
      items: [{ recipientId: recipient.id, ...e }],
      hasFile: hasFile(payload),
      inGroup: inGroup(payload),
      fulfil: { seq, recipientId: recipient.id },
    },
  });
}

export async function fetchInbox(after: number): Promise<InboxRow[]> {
  const r = await api<{ messages: InboxRow[] }>(`/api/messages?after=${after}`);
  return r.messages;
}

export async function decryptRow(row: InboxRow): Promise<Payload | null> {
  if (!me) return null;
  try {
    const key = await sharedKey(row.senderId, row.senderPub);
    return await decryptJson<Payload>(key, row.ciphertext, row.iv, `${row.senderId}>${me.id}`);
  } catch {
    return null;
  }
}

/* ------------------------------- attachments ------------------------------- */
/** Vercel functions accept ~4.5 MB bodies, so set VITE_MAX_ATTACHMENT_MB=3 there. */
const MAX_MB = Number(import.meta.env.VITE_MAX_ATTACHMENT_MB) || 8;
export const MAX_ATTACHMENT_BYTES = MAX_MB * 1024 * 1024;

export async function attachmentsToWire(list: Attachment[]): Promise<WireAttachment[]> {
  let total = 0;
  const out: WireAttachment[] = [];
  for (const a of list) {
    const buf = await (await fetch(a.url)).arrayBuffer();
    total += buf.byteLength;
    if (total > MAX_ATTACHMENT_BYTES) throw new Error(`Attachments are limited to ${MAX_MB} MB per message.`);
    out.push({
      name: a.name,
      size: a.size,
      mimeType: a.mimeType,
      extension: a.extension,
      category: a.category,
      durationSec: a.durationSec,
      previewText: a.previewText,
      data: b64.to(buf),
    });
  }
  return out;
}

export function wireToAttachments(
  list: WireAttachment[],
  ids: { messageId: string; conversationId: string; senderId: string; at: string },
): Attachment[] {
  return list.map((w, i) => ({
    id: `${ids.messageId}-a${i}`,
    name: w.name,
    size: w.size,
    mimeType: w.mimeType,
    extension: w.extension,
    category: w.category,
    url: URL.createObjectURL(new Blob([b64.from(w.data)], { type: w.mimeType })),
    previewText: w.previewText,
    durationSec: w.durationSec,
    createdAt: ids.at,
    senderId: ids.senderId,
    conversationId: ids.conversationId,
  }));
}
