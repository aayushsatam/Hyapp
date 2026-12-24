import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type InboxRow,
  type KeyState,
  type Payload,
  type Recipient,
  attachmentsToWire,
  bootstrap,
  createIdentity,
  decryptRow,
  deliverLater,
  fetchInbox,
  hasBackup,
  lock,
  restoreIdentity,
  sendPayload,
  startFresh,
  wireToAttachments,
} from '../services/secureChat';
import type { Conversation, Employee, Message } from '../types';

interface Params {
  accountId?: string;
  enabled: boolean;
  directoryReady: boolean;
  employees: Employee[];
  conversations: Conversation[];
  activeConversationId: string | null;
  setConversations: React.Dispatch<React.SetStateAction<Conversation[]>>;
  setMessagesByConv: React.Dispatch<React.SetStateAction<Record<string, Message[]>>>;
  pushToast: (text: string, kind?: 'success' | 'error' | 'info') => void;
  refreshDirectory: () => void;
}

const POLL_MS = 2500;

export function useSecureSync(p: Params) {
  const { accountId, enabled, directoryReady } = p;
  const [keyState, setKeyState] = useState<KeyState>('loading');
  const [keyError, setKeyError] = useState('');
  const [canRestore, setCanRestore] = useState(false);

  // Latest values for the long-lived poll loop.
  const live = useRef(p);
  live.current = p;

  /* ------------------------------- key lifecycle ---------------------------- */
  const stateRef = useRef<KeyState>('loading');
  stateRef.current = keyState;
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled || !accountId) {
      lock();
      setKeyState('loading');
      return;
    }
    let cancelled = false;
    setKeyState('loading');
    const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
    (async () => {
      // The API may be restarting or the network blipping: retry before giving up.
      let lastErr: Error | undefined;
      for (let i = 0; i < 4 && !cancelled; i++) {
        try {
          const s = await bootstrap(accountId);
          if (cancelled) return;
          setCanRestore(hasBackup());
          setKeyState(s);
          return;
        } catch (e) {
          lastErr = e as Error;
          await sleep(600 * (i + 1));
        }
      }
      if (cancelled) return;
      setKeyError(lastErr?.message || 'Could not set up secure messaging.');
      setKeyState('error');
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, accountId, attempt]);

  // If startup failed, keep trying in the background so it heals by itself.
  useEffect(() => {
    if (keyState !== 'error' || !enabled) return;
    const t = window.setTimeout(() => setAttempt((n) => n + 1), 4000);
    return () => window.clearTimeout(t);
  }, [keyState, enabled]);

  /** Wait (briefly) for the keys to finish loading instead of failing a send. */
  const waitReady = useCallback(async () => {
    for (let i = 0; i < 80 && stateRef.current === 'loading'; i++) {
      await new Promise((r) => window.setTimeout(r, 150));
    }
    const st = stateRef.current;
    if (st === 'ready') return;
    if (st === 'needs-setup' || st === 'needs-restore') {
      throw new Error('Finish setting up your encryption key first.');
    }
    throw new Error('Secure messaging is reconnecting. Try again in a moment.');
  }, []);

  const setup = useCallback(
    async (passphrase: string | null) => {
      if (!accountId) return;
      setKeyError('');
      try {
        await createIdentity(accountId, passphrase);
        setKeyState('ready');
      } catch (e) {
        setKeyError((e as Error).message || 'Could not create keys.');
      }
    },
    [accountId],
  );

  const restore = useCallback(
    async (passphrase: string) => {
      if (!accountId) return false;
      const ok = await restoreIdentity(accountId, passphrase);
      if (ok) setKeyState('ready');
      return ok;
    },
    [accountId],
  );

  const fresh = useCallback(
    async (passphrase: string | null) => {
      if (!accountId) return;
      try {
        await startFresh(accountId, passphrase);
        setKeyState('ready');
      } catch (e) {
        setKeyError((e as Error).message || 'Could not create keys.');
      }
    },
    [accountId],
  );

  /* --------------------------------- sending -------------------------------- */
  const recipientsFor = useCallback(
    (participantIds: string[]): { list: Recipient[]; missing: string[]; missingIds: string[] } => {
      const list: Recipient[] = [];
      const missing: string[] = [];
      const missingIds: string[] = [];
      for (const id of participantIds) {
        if (id === 'me') continue;
        const emp = live.current.employees.find((e) => e.id === id);
        if (emp?.publicKey) list.push({ id, pub: emp.publicKey });
        else if (emp && !emp.needsSetup) {
          missing.push(emp.name);
          missingIds.push(id);
        } else missing.push(emp?.name ?? 'A member');
      }
      return { list, missing, missingIds };
    },
    [],
  );

  const accountIds = (ids: string[]) => ids.filter((i) => i !== 'me');

  /** Encrypt and upload one chat message. Throws with a user-readable message on failure. */
  const sendMessage = useCallback(
    async (conv: Conversation, msg: Message) => {
      await waitReady();
      const { list, missing, missingIds } = recipientsFor(conv.participantIds);
      if (conv.type === 'direct' && missing.length && !missingIds.length) {
        throw new Error(`${missing[0]} cannot receive messages yet.`);
      }
      const payload: Payload = {
        t: 'msg',
        mid: msg.id,
        ts: msg.timestamp,
        to: accountIds(conv.participantIds),
        g: conv.type === 'group' ? conv.id : undefined,
        text: msg.text,
        replyTo: msg.replyToId,
        fwd: msg.isForwarded || undefined,
        att: msg.attachments.length ? await attachmentsToWire(msg.attachments) : undefined,
      };
      // Anyone without a key yet gets it automatically once they sign in for the first time.
      await sendPayload(list, payload, missingIds);
      return missing;
    },
    [waitReady, recipientsFor],
  );

  /** Tell every member about the group's current name / members / admins. */
  const broadcastGroup = useCallback(
    async (conv: Conversation, extraRecipients: string[] = []) => {
      if (keyState !== 'ready' || !accountId) return;
      const { list, missingIds } = recipientsFor(Array.from(new Set([...conv.participantIds, ...extraRecipients])));
      if (!list.length && !missingIds.length) return;
      const map = (ids: string[]) => ids.map((i) => (i === 'me' ? accountId : i));
      await sendPayload(list, {
        t: 'group',
        g: conv.id,
        ts: new Date().toISOString(),
        name: conv.name,
        description: conv.description ?? '',
        members: map(conv.participantIds),
        admins: map(conv.adminIds),
      }, missingIds);
    },
    [accountId, keyState, recipientsFor],
  );

  /* -------------------------------- receiving ------------------------------- */
  const cursor = useRef(0);
  const seen = useRef(new Set<string>());
  const retries = useRef(new Map<number, number>());
  // My sent messages that someone is still waiting for (they had no key yet).
  const pending = useRef(new Map<number, { body: Payload; ids: string[] }>());
  const inFlight = useRef(new Set<string>());
  const groupTs = useRef(new Map<string, string>());

  useEffect(() => {
    if (keyState !== 'ready' || !directoryReady || !accountId) return undefined;
    let stop = false;
    let timer = 0;
    let initial = cursor.current === 0;

    const process = async (rows: InboxRow[]) => {
      const { employees, conversations, activeConversationId, setConversations, setMessagesByConv, pushToast, refreshDirectory } =
        live.current;
      const toLocal = (id: string) => (id === accountId ? 'me' : id);
      const nameOf = (id: string) => (id === accountId ? 'You' : employees.find((e) => e.id === id)?.name ?? 'Someone');

      const created: Conversation[] = [];
      const patches = new Map<string, Partial<Conversation>>();
      const unread = new Map<string, number>();
      const adds: Record<string, Message[]> = {};
      const removed = new Set<string>();
      let undecryptable = 0;
      let advanced = cursor.current;

      const findConv = (id: string) => created.find((c) => c.id === id) ?? conversations.find((c) => c.id === id);

      for (const row of rows) {
        const body = await decryptRow(row);
        if (!body) {
          undecryptable++;
          advanced = row.seq;
          continue;
        }

        if (row.senderId === accountId && row.pendingFor?.length) {
          pending.current.set(row.seq, { body, ids: [...row.pendingFor] });
        }

        if (body.t === 'group') {
          // A late-delivered older event must not overwrite newer group settings.
          if ((groupTs.current.get(body.g) ?? '') > body.ts) {
            advanced = row.seq;
            continue;
          }
          groupTs.current.set(body.g, body.ts);
          const members = body.members.map(toLocal);
          if (!members.includes('me')) {
            removed.add(body.g);
            advanced = row.seq;
            continue;
          }
          if (body.members.some((m) => m !== accountId && !employees.some((e) => e.id === m))) {
            const n = (retries.current.get(row.seq) ?? 0) + 1;
            retries.current.set(row.seq, n);
            if (n <= 4) {
              refreshDirectory();
              break;
            }
          }
          const existing = findConv(body.g);
          const fields = {
            name: body.name,
            description: body.description,
            participantIds: members,
            adminIds: body.admins.map(toLocal),
          };
          if (existing) {
            patches.set(body.g, { ...(patches.get(body.g) ?? {}), ...fields });
          } else {
            created.push({
              id: body.g,
              type: 'group',
              ...fields,
              avatarStyle: 'design-group',
              avatarColor: '#0BA9C4',
              unreadCount: 0,
              isPinned: false,
              isMuted: false,
              isArchived: false,
              updatedAt: body.ts,
            });
            if (row.senderId !== accountId) {
              (adds[body.g] ??= []).push({
                id: `sys-${row.seq}`,
                conversationId: body.g,
                senderId: row.senderId,
                text: '',
                timestamp: body.ts,
                status: 'read',
                reactions: [],
                attachments: [],
                systemEvent: `${nameOf(row.senderId)} added you to "${body.name}"`,
              });
            }
          }
          advanced = row.seq;
          continue;
        }

        // Chat message
        if (seen.current.has(body.mid)) {
          advanced = row.seq;
          continue;
        }
        const mine = row.senderId === accountId;
        let convId: string;
        if (body.g) {
          convId = body.g;
          if (!findConv(convId)) {
            const members = Array.from(new Set([row.senderId, ...body.to])).map(toLocal);
            created.push({
              id: convId,
              type: 'group',
              name: 'Group',
              participantIds: members,
              adminIds: [],
              avatarStyle: 'design-group',
              avatarColor: '#0BA9C4',
              unreadCount: 0,
              isPinned: false,
              isMuted: false,
              isArchived: false,
              updatedAt: body.ts,
            });
          }
        } else {
          const peer = mine ? body.to[0] : row.senderId;
          const existing =
            created.find((c) => c.type === 'direct' && c.participantIds.includes(peer)) ??
            conversations.find((c) => c.type === 'direct' && c.participantIds.includes(peer));
          if (existing) {
            convId = existing.id;
          } else {
            const emp = employees.find((e) => e.id === peer);
            if (!emp) {
              const n = (retries.current.get(row.seq) ?? 0) + 1;
              retries.current.set(row.seq, n);
              if (n <= 4) {
                refreshDirectory();
                break; // retry this row on the next poll
              }
              advanced = row.seq;
              continue;
            }
            convId = `conv-${peer}`;
            created.push({
              id: convId,
              type: 'direct',
              name: emp.name,
              participantIds: ['me', emp.id],
              adminIds: [],
              avatarStyle: emp.avatarStyle,
              avatarColor: emp.avatarColor,
              avatarUrl: emp.avatarUrl,
              unreadCount: 0,
              isPinned: false,
              isMuted: false,
              isArchived: false,
              updatedAt: body.ts,
            });
          }
        }

        seen.current.add(body.mid);
        const msg: Message = {
          id: body.mid,
          conversationId: convId,
          senderId: toLocal(row.senderId),
          text: body.text,
          timestamp: body.ts,
          status: mine ? 'sent' : 'delivered',
          replyToId: body.replyTo,
          reactions: [],
          attachments: body.att
            ? wireToAttachments(body.att, {
                messageId: body.mid,
                conversationId: convId,
                senderId: toLocal(row.senderId),
                at: body.ts,
              })
            : [],
          isForwarded: body.fwd,
        };
        (adds[convId] ??= []).push(msg);

        const target = findConv(convId);
        const prevPatch = patches.get(convId) ?? {};
        patches.set(convId, {
          ...prevPatch,
          updatedAt: body.ts,
          lastMessageId: body.mid,
          ...(!mine && !initial ? { isArchived: false } : {}),
        });
        if (!mine && !initial && convId !== activeConversationId) {
          unread.set(convId, (unread.get(convId) ?? 0) + 1);
          if (!target?.isMuted) {
            pushToast(`${nameOf(row.senderId)}: ${body.text ? body.text.slice(0, 70) : 'Sent a file'}`, 'info');
          }
        }
        advanced = row.seq;
      }

      if (created.length || patches.size || removed.size) {
        setConversations((prev) => {
          let next = prev.filter((c) => !removed.has(c.id));
          for (const c of created) if (!next.some((x) => x.id === c.id)) next = [c, ...next];
          return next.map((c) => {
            const pt = patches.get(c.id);
            const add = unread.get(c.id);
            if (!pt && !add) return c;
            return { ...c, ...pt, unreadCount: c.unreadCount + (add ?? 0) };
          });
        });
      }
      if (Object.keys(adds).length || removed.size) {
        setMessagesByConv((prev) => {
          const next = { ...prev };
          for (const id of removed) delete next[id];
          for (const [cid, list] of Object.entries(adds)) {
            const have = new Set((next[cid] ?? []).map((m) => m.id));
            const merged = [...(next[cid] ?? []), ...list.filter((m) => !have.has(m.id))];
            merged.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
            next[cid] = merged;
          }
          return next;
        });
      }
      if (undecryptable && initial) {
        pushToast(`${undecryptable} older message${undecryptable > 1 ? 's' : ''} cannot be decrypted on this device.`, 'info');
      }
      cursor.current = advanced;
    };

    /** Deliver queued messages to people who have created their key since. */
    const flushPending = () => {
      const emps = live.current.employees;
      for (const [seq, entry] of pending.current) {
        for (const id of entry.ids) {
          const key = emps.find((e) => e.id === id)?.publicKey;
          const tag = `${seq}:${id}`;
          if (!key || inFlight.current.has(tag)) continue;
          inFlight.current.add(tag);
          deliverLater(seq, { id, pub: key }, entry.body)
            .then(() => {
              entry.ids = entry.ids.filter((x) => x !== id);
              if (!entry.ids.length) pending.current.delete(seq);
            })
            .catch(() => undefined)
            .finally(() => inFlight.current.delete(tag));
        }
      }
    };

    const tick = async () => {
      if (stop) return;
      // Hidden tab: check rarely (and straight away when it becomes visible again).
      if (document.hidden) {
        timer = window.setTimeout(tick, 10000);
        return;
      }
      let more = false;
      try {
        const rows = await fetchInbox(cursor.current);
        if (stop) return;
        if (rows.length) await process(rows);
        flushPending();
        more = rows.length >= 300;
        if (!more) initial = false;
      } catch {
        /* offline or server restarting: try again */
      }
      if (!stop) timer = window.setTimeout(tick, more ? 0 : POLL_MS);
    };
    void tick();
    const onVisible = () => {
      if (!document.hidden && !stop) {
        window.clearTimeout(timer);
        void tick();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      stop = true;
      window.clearTimeout(timer);
    };
  }, [keyState, directoryReady, accountId]);

  /** Forget everything about the session (sign out). */
  const reset = useCallback(() => {
    cursor.current = 0;
    seen.current.clear();
    retries.current.clear();
    lock();
    setKeyState('loading');
  }, []);

  return { keyState, keyError, canRestore, setup, restore, fresh, sendMessage, broadcastGroup, reset };
}
