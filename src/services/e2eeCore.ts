/**
 * End-to-end encryption primitives (pure WebCrypto, no storage, no network).
 *
 *  Identity     : ECDH P-256 key pair per user.
 *  Shared key   : ECDH(myPrivate, theirPublic) -> HKDF-SHA256 -> AES-256-GCM key.
 *                 Both sides derive the same key, so either can decrypt.
 *  Messages     : AES-256-GCM, random 96-bit nonce, sender->recipient ids bound as AAD.
 *  Key backup   : private key encrypted with PBKDF2(passphrase, 600k, SHA-256) + AES-256-GCM.
 */

export interface PublicJwk {
  kty: 'EC';
  crv: 'P-256';
  x: string;
  y: string;
}

export interface KeyBackup {
  v: 1;
  iter: number;
  salt: string;
  iv: string;
  ct: string;
}

const enc = new TextEncoder();
const dec = new TextDecoder();
const subtle = globalThis.crypto.subtle;

export const b64 = {
  to(buf: ArrayBuffer | Uint8Array): string {
    const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(s);
  },
  from(str: string): Uint8Array<ArrayBuffer> {
    const bin = atob(str);
    const out = new Uint8Array(new ArrayBuffer(bin.length));
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  },
};

const rand = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(new ArrayBuffer(n)));

const cleanPub = (j: JsonWebKey): PublicJwk => ({ kty: 'EC', crv: 'P-256', x: j.x!, y: j.y! });

/** New identity. The private key is extractable only so it can be backed up once, then re-imported non-extractable. */
export async function generateIdentity() {
  const pair = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const privJwk = await subtle.exportKey('jwk', pair.privateKey);
  const pubJwk = cleanPub(await subtle.exportKey('jwk', pair.publicKey));
  return { privJwk, pubJwk };
}

export function importPrivate(jwk: JsonWebKey): Promise<CryptoKey> {
  return subtle.importKey('jwk', { ...jwk, key_ops: ['deriveBits'], ext: false }, { name: 'ECDH', namedCurve: 'P-256' }, false, [
    'deriveBits',
  ]);
}

export function importPublic(jwk: PublicJwk): Promise<CryptoKey> {
  return subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, ext: true }, { name: 'ECDH', namedCurve: 'P-256' }, true, []);
}

/** The public half of a private JWK (a P-256 private JWK carries x and y). */
export const publicFromPrivate = (jwk: JsonWebKey): PublicJwk => cleanPub(jwk);

/** Symmetric key shared by the two parties. `ids` are the two account ids (order does not matter). */
export async function deriveShared(priv: CryptoKey, peerPub: PublicJwk, ids: [string, string]): Promise<CryptoKey> {
  const pub = await importPublic(peerPub);
  const bits = await subtle.deriveBits({ name: 'ECDH', public: pub }, priv, 256);
  const hkdfKey = await subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  const salt = enc.encode([...ids].sort().join('|'));
  return subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt, info: enc.encode('hydroneconnect-e2ee-v1') },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function pipe(bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) {
  const w = stream.writable.getWriter();
  void w.write(bytes);
  void w.close();
  return new Uint8Array(await new Response(stream.readable).arrayBuffer());
}

/**
 * Lossless compression happens BEFORE encryption (ciphertext cannot be compressed).
 * Format byte: 0 = raw JSON, 1 = deflate-raw JSON. Compression is skipped when it does not help.
 */
async function pack(value: unknown): Promise<Uint8Array<ArrayBuffer>> {
  const raw = enc.encode(JSON.stringify(value));
  if (raw.length > 200) {
    const z = await pipe(raw, new CompressionStream('deflate-raw'));
    if (z.length < raw.length) {
      const out = new Uint8Array(new ArrayBuffer(z.length + 1));
      out[0] = 1;
      out.set(z, 1);
      return out;
    }
  }
  const out = new Uint8Array(new ArrayBuffer(raw.length + 1));
  out[0] = 0;
  out.set(raw, 1);
  return out;
}

async function unpack<T>(bytes: Uint8Array): Promise<T> {
  const body = new Uint8Array(bytes.subarray(1));
  const raw = bytes[0] === 1 ? await pipe(body, new DecompressionStream('deflate-raw')) : body;
  return JSON.parse(dec.decode(raw)) as T;
}

export async function encryptJson(key: CryptoKey, value: unknown, aad: string) {
  const iv = rand(12);
  const ct = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, key, await pack(value));
  return { ciphertext: b64.to(ct), iv: b64.to(iv) };
}

export async function decryptJson<T>(key: CryptoKey, ciphertext: string, iv: string, aad: string): Promise<T> {
  const pt = await subtle.decrypt(
    { name: 'AES-GCM', iv: b64.from(iv), additionalData: enc.encode(aad) },
    key,
    b64.from(ciphertext),
  );
  return unpack<T>(new Uint8Array(pt));
}

/** Short, human-comparable fingerprint of a public key. */
export async function fingerprint(pub: PublicJwk): Promise<string> {
  const h = new Uint8Array(await subtle.digest('SHA-256', enc.encode(`${pub.x}.${pub.y}`)));
  return Array.from(h.slice(0, 10))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .match(/.{1,5}/g)!
    .join(' ')
    .toUpperCase();
}

/** Same number on both phones when no one is being impersonated. */
export async function safetyNumber(a: PublicJwk, b: PublicJwk): Promise<string> {
  const parts = [`${a.x}.${a.y}`, `${b.x}.${b.y}`].sort();
  const h = new Uint8Array(await subtle.digest('SHA-256', enc.encode(parts.join('|'))));
  const groups: string[] = [];
  for (let i = 0; i < 6; i++) {
    const n = ((h[i * 2] << 8) | h[i * 2 + 1]) % 100000;
    groups.push(String(n).padStart(5, '0'));
  }
  return groups.join(' ');
}

const ITER = 600_000;

async function passKey(passphrase: string, salt: Uint8Array<ArrayBuffer>, iter: number) {
  const base = await subtle.importKey('raw', enc.encode(passphrase.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ]);
}

export async function wrapBackup(privJwk: JsonWebKey, passphrase: string): Promise<KeyBackup> {
  const salt = rand(16);
  const iv = rand(12);
  const key = await passKey(passphrase, salt, ITER);
  const ct = await subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(privJwk)));
  return { v: 1, iter: ITER, salt: b64.to(salt), iv: b64.to(iv), ct: b64.to(ct) };
}

/** Throws if the passphrase is wrong. */
export async function unwrapBackup(backup: KeyBackup, passphrase: string): Promise<JsonWebKey> {
  const key = await passKey(passphrase, b64.from(backup.salt), backup.iter);
  const pt = await subtle.decrypt({ name: 'AES-GCM', iv: b64.from(backup.iv) }, key, b64.from(backup.ct));
  return JSON.parse(dec.decode(pt)) as JsonWebKey;
}
