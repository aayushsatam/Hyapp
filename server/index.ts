import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import pg from 'pg';
import { createPush } from './push.js';

const PORT = Number(process.env.API_PORT ?? 4000);
const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) throw new Error('DATABASE_URL is missing in .env');

const pool = new pg.Pool({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: process.env.VERCEL ? 3 : 5,
  idleTimeoutMillis: 30_000,
});

// Supabase's pooler drops idle connections. Without this handler that would crash the whole server.
pool.on('error', (e) => console.warn('DB connection dropped (will reconnect):', e.message));
process.on('unhandledRejection', (e) => console.error('Unhandled rejection:', e));
process.on('uncaughtException', (e) => console.error('Uncaught exception:', e));

// Session secret is derived from the DB credentials so no extra secret is required.
const SECRET = process.env.SESSION_SECRET ?? crypto.createHash('sha256').update(DATABASE_URL).digest('hex');
/** People stay signed in; the window restarts each time they open the app. Suspending an account ends it at once. */
const SESSION_MS = 90 * 24 * 60 * 60 * 1000;
const ADMIN_SESSION_MS = 12 * 60 * 60 * 1000;
/** Messages that carry files are deleted this many days after they were sent. Text is kept. */
const RETENTION_DAYS = 7;

/* Keys are stored sealed so a person can read their history on any device they sign in to.
   The database password is the same from every environment, unlike the connection string. */
const KEY_SECRET = process.env.KEY_SECRET ?? /\/\/[^:/]+:(.*)@[^@]+$/.exec(DATABASE_URL)?.[1] ?? DATABASE_URL;
const SEAL_KEY = crypto.createHash('sha256').update(`hyapp-key-seal|${KEY_SECRET}`).digest();

function seal(value: unknown) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', SEAL_KEY, iv);
  const ct = Buffer.concat([c.update(JSON.stringify(value), 'utf8'), c.final()]);
  return { v: 2, iv: iv.toString('base64'), ct: ct.toString('base64'), tag: c.getAuthTag().toString('base64') };
}

function unseal(box: { v?: number; iv: string; ct: string; tag: string } | null): unknown {
  if (box?.v !== 2) return null;
  const d = crypto.createDecipheriv('aes-256-gcm', SEAL_KEY, Buffer.from(box.iv, 'base64'));
  d.setAuthTag(Buffer.from(box.tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(box.ct, 'base64')), d.final()]).toString('utf8'));
}

const push = createPush(pool, KEY_SECRET);

/* ------------------------------ session tokens ----------------------------- */
const b64 = (s: string) => Buffer.from(s).toString('base64url');
const sign = (body: string) => crypto.createHmac('sha256', SECRET).update(body).digest('base64url');

function issueToken(accountId: string, isAdmin: boolean) {
  const body = b64(JSON.stringify({ id: accountId, admin: isAdmin, exp: Date.now() + (isAdmin ? ADMIN_SESSION_MS : SESSION_MS) }));
  return `${body}.${sign(body)}`;
}

function readToken(token: string | undefined): { id: string; admin: boolean } | null {
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = sign(body);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (typeof p.exp !== 'number' || p.exp < Date.now()) return null;
    return { id: p.id, admin: !!p.admin };
  } catch {
    return null;
  }
}

/* ----------------------------- failed-attempt guard ------------------------ */
const attempts = new Map<string, { n: number; until: number }>();
function locked(key: string) {
  const a = attempts.get(key);
  return !!a && a.n >= 5 && a.until > Date.now();
}
function fail(key: string) {
  const a = attempts.get(key);
  const now = Date.now();
  attempts.set(key, !a || a.until < now ? { n: 1, until: now + 10 * 60_000 } : { n: a.n + 1, until: a.until });
}

/* -------------------------------- helpers ---------------------------------- */
interface AccountRow {
  id: string;
  user_id: string | null;
  name: string;
  email: string;
  country_code: string;
  phone: string;
  access_code: string;
  employee_id: string;
  department: string;
  designation: string;
  status: 'active' | 'suspended' | 'pending';
  is_admin: boolean;
  last_login_at: string | null;
  created_at: string;
  avatar: string | null;
}

const publicAccount = (r: AccountRow) => ({
  id: r.id,
  name: r.name,
  email: r.email,
  countryCode: r.country_code,
  phone: r.phone,
  employeeId: r.employee_id,
  department: r.department,
  designation: r.designation,
  status: r.status,
  isAdmin: r.is_admin,
  avatar: r.avatar ?? null,
});

const adminAccount = (r: AccountRow) => ({
  ...publicAccount(r),
  userId: r.user_id,
  accessCode: r.access_code,
  lastLoginAt: r.last_login_at,
  createdAt: r.created_at,
});

const digits = (v: unknown) => String(v ?? '').replace(/\D/g, '');
const isCode = (v: unknown) => typeof v === 'string' && /^\d{6}$/.test(v);

async function uniqueCode(): Promise<string> {
  for (let i = 0; i < 50; i++) {
    const c = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    const r = await pool.query('select 1 from hc_accounts where access_code=$1', [c]);
    if (!r.rowCount) return c;
  }
  throw new Error('Could not generate a unique code');
}

async function nextEmployeeId(): Promise<string> {
  const r = await pool.query(
    "select coalesce(max((regexp_replace(employee_id,'\\D','','g'))::int),0)+1 as n from hc_accounts where employee_id ~ '^HC-[0-9]+$'",
  );
  return `HC-${String(r.rows[0].n).padStart(4, '0')}`;
}

async function audit(actor: string | null, action: string, target: string | null, detail?: unknown) {
  await pool
    .query('insert into hc_admin_log(actor,action,target,detail) values ($1,$2,$3,$4)', [
      actor,
      action,
      target,
      detail ? JSON.stringify(detail) : null,
    ])
    .catch(() => undefined);
}

async function seedAdmin() {
  const phone = digits(process.env.ADMIN_PHONE);
  const code = process.env.ADMIN_CODE ?? '';
  if (phone.length < 6 || !isCode(code)) {
    console.warn('! ADMIN_PHONE / ADMIN_CODE missing or invalid in .env - admin not seeded');
    return;
  }
  const existing = await pool.query('select id from hc_accounts where phone=$1 and country_code=$2', ['' + phone, '+91']);
  if (existing.rowCount) {
    await pool.query('update hc_accounts set access_code=$1, is_admin=true, status=$2 where id=$3', [
      code,
      'active',
      existing.rows[0].id,
    ]);
  } else {
    const empId = await nextEmployeeId();
    await pool.query(
      `insert into hc_accounts(name,email,country_code,phone,access_code,employee_id,department,designation,status,is_admin)
       values ('Admin','', '+91', $1, $2, $3, 'Administration','Workspace Admin','active',true)`,
      [phone, code, empId],
    );
  }
  console.log('Admin account ready.');
}


/** Permanently delete expired files. Text messages are kept. */
async function purgeExpired() {
  const r = await pool.query(
    `delete from hc_messages where kind='msg' and has_file and created_at < now() - interval '${RETENTION_DAYS} days'`,
  );
  if (r.rowCount) console.log(`Retention: deleted ${r.rowCount} expired message copies.`);
}

/* ---------------------------------- app ------------------------------------ */
const app = express();

// Optional CORS: set CLIENT_ORIGIN (comma separated) when the website is hosted on a different
// domain than this API. Not needed when both live on one Vercel project (same origin).
const ORIGINS = (process.env.CLIENT_ORIGIN ?? '').split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
/** Open https://YOUR-SITE/api/health to see whether the server and database are reachable. */
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('select 1');
    res.json({ ok: true, db: true });
  } catch (e) {
    res.status(500).json({ ok: false, db: false, error: (e as Error).message });
  }
});

app.use('/api/messages', express.json({ limit: '40mb' }));
app.use(express.json({ limit: '100kb' }));

const asyncH =
  (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

interface AuthedRequest extends Request {
  auth?: { id: string; admin: boolean };
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const session = readToken(req.headers.authorization?.replace(/^Bearer\s+/i, ''));
  if (!session) return res.status(401).json({ error: 'Please sign in again.' });
  const r = await pool.query('select status,is_admin from hc_accounts where id=$1', [session.id]);
  if (!r.rowCount || r.rows[0].status !== 'active') {
    return res.status(401).json({ error: 'Your account is not active.' });
  }
  req.auth = { id: session.id, admin: r.rows[0].is_admin };
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.auth?.admin) return res.status(403).json({ error: 'Admins only.' });
  next();
}

const guard = (fn: (req: AuthedRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    requireAuth(req as AuthedRequest, res, () => fn(req as AuthedRequest, res).catch(next)).catch(next);

const adminGuard = (fn: (req: AuthedRequest, res: Response) => Promise<unknown>) =>
  guard(async (req, res) => {
    if (!req.auth?.admin) return res.status(403).json({ error: 'Admins only.' });
    return fn(req, res);
  });
void requireAdmin;
void asyncH;

/* ------------------------------- auth routes ------------------------------- */
app.post(
  '/api/auth/lookup',
  asyncH(async (req, res) => {
    const cc = String(req.body.countryCode || '+91');
    const phone = digits(req.body.phone);
    const a = await pool.query('select * from hc_accounts where country_code=$1 and phone=$2', [cc, phone]);
    if (a.rowCount) {
      const row = a.rows[0] as AccountRow;
      if (row.status === 'suspended') {
        return res.json({ status: 'suspended' });
      }
      if (row.status === 'active') return res.json({ status: 'approved', account: publicAccount(row) });
      return res.json({ status: 'pending' });
    }
    const q = await pool.query(
      "select 1 from hc_access_requests where country_code=$1 and phone=$2 and state='pending'",
      [cc, phone],
    );
    return res.json({ status: q.rowCount ? 'pending' : 'unknown' });
  }),
);

app.post(
  '/api/auth/verify',
  asyncH(async (req, res) => {
    const cc = String(req.body.countryCode || '+91');
    const phone = digits(req.body.phone);
    const key = String(req.body.key ?? '');
    const gk = `${cc}${phone}`;
    if (locked(gk)) {
      return res.status(429).json({ error: 'Too many wrong attempts. Try again in 10 minutes.' });
    }
    const a = await pool.query('select * from hc_accounts where country_code=$1 and phone=$2', [cc, phone]);
    const row = a.rows[0] as AccountRow | undefined;
    if (!row) return res.status(404).json({ error: 'This number is not registered.' });
    if (row.status !== 'active') {
      return res.status(403).json({ error: 'This account is not active. Contact your admin.' });
    }
    const ok =
      key.length === row.access_code.length &&
      crypto.timingSafeEqual(Buffer.from(key), Buffer.from(row.access_code));
    if (!ok) {
      fail(gk);
      return res.status(401).json({ error: 'That access key is incorrect. Please try again.' });
    }
    attempts.delete(gk);
    await pool.query('update hc_accounts set last_login_at=now() where id=$1', [row.id]);
    return res.json({ token: issueToken(row.id, row.is_admin), account: publicAccount(row) });
  }),
);

app.post(
  '/api/auth/request',
  asyncH(async (req, res) => {
    const cc = String(req.body.countryCode || '+91');
    const phone = digits(req.body.phone);
    const name = String(req.body.name ?? '').trim().slice(0, 120);
    const email = String(req.body.email ?? '').trim().slice(0, 160);
    if (name.length < 2 || phone.length < 6) return res.status(400).json({ error: 'Invalid details.' });
    const reg = await pool.query('select 1 from hc_accounts where country_code=$1 and phone=$2', [cc, phone]);
    if (reg.rowCount) return res.json({ result: 'already-registered' });
    const pend = await pool.query(
      "select 1 from hc_access_requests where country_code=$1 and phone=$2 and state='pending'",
      [cc, phone],
    );
    if (pend.rowCount) return res.json({ result: 'already-pending' });
    await pool.query('insert into hc_access_requests(name,email,country_code,phone) values ($1,$2,$3,$4)', [
      name,
      email,
      cc,
      phone,
    ]);
    return res.json({ result: 'submitted' });
  }),
);

app.get(
  '/api/me',
  guard(async (req, res) => {
    const r = await pool.query('select * from hc_accounts where id=$1', [req.auth!.id]);
    const { id, admin } = req.auth!;
    res.json({ account: publicAccount(r.rows[0]), token: admin ? undefined : issueToken(id, false) });
  }),
);

/**
 * Directory for Contacts / New chat. Always read live from the database:
 *  - active accounts (can be chatted with)
 *  - people in the users table who still need a login set up by the admin
 */
app.get(
  '/api/directory',
  guard(async (req, res) => {
    const self = req.auth!.id;
    const r = await pool.query(
      `select a.*, u.team as u_team, u.designation as u_designation, u.email as u_email
         from hc_accounts a left join public.users u on u.id = a.user_id
        where a.status='active' and a.is_admin=false and a.id<>$1
        order by a.name`,
      [self],
    );
    const w = await pool.query(
      `select u.id, u.name, u.email, u.team, u.designation
         from public.users u
        where not exists (select 1 from hc_accounts a where a.user_id = u.id)
          and u.id is distinct from (select user_id from hc_accounts where id=$1)
        order by u.name`,
      [self],
    );
    res.json({
      accounts: r.rows.map((row) => ({
        ...publicAccount(row),
        department: row.department || row.u_team || '',
        designation: row.designation || row.u_designation || '',
        email: row.email || row.u_email || '',
        publicKey: row.public_key ?? null,
      })),
      needsSetup: w.rows.map((u) => ({
        id: `u:${u.id}`,
        name: u.name,
        email: u.email,
        department: u.team ?? '',
        designation: u.designation ?? '',
      })),
    });
  }),
);

/* --------------------------- end-to-end encryption ------------------------- */
const isJwk = (k: unknown): k is { kty: string; crv: string; x: string; y: string } =>
  !!k && typeof k === 'object' && (k as { kty?: string }).kty === 'EC' && (k as { crv?: string }).crv === 'P-256' &&
  typeof (k as { x?: unknown }).x === 'string' && typeof (k as { y?: unknown }).y === 'string';

const AVATAR_IDS = new Set(Array.from({ length: 9 }, (_, i) => `av${i + 1}`));

/** Pick a profile picture from the built-in presets. */
app.put(
  '/api/me/avatar',
  guard(async (req, res) => {
    const { avatar } = req.body ?? {};
    if (typeof avatar !== 'string' || !AVATAR_IDS.has(avatar)) {
      return res.status(400).json({ error: 'Choose one of the available avatars.' });
    }
    await pool.query('update hc_accounts set avatar=$1 where id=$2', [avatar, req.auth!.id]);
    res.json({ ok: true, avatar });
  }),
);

app.get(
  '/api/keys/me',
  guard(async (req, res) => {
    const r = await pool.query('select public_key, key_backup from hc_accounts where id=$1', [req.auth!.id]);
    res.json({ publicKey: r.rows[0]?.public_key ?? null, privateKey: unseal(r.rows[0]?.key_backup ?? null) });
  }),
);

/** First device to arrive sets the account's key; every later device receives that same key. */
app.put(
  '/api/keys/identity',
  guard(async (req, res) => {
    const { publicKey, privateKey } = req.body ?? {};
    if (!isJwk(publicKey) || !isJwk(privateKey) || typeof (privateKey as { d?: unknown }).d !== 'string' ||
        privateKey.x !== publicKey.x || privateKey.y !== publicKey.y) {
      return res.status(400).json({ error: 'Invalid key.' });
    }
    const pub = { kty: publicKey.kty, crv: publicKey.crv, x: publicKey.x, y: publicKey.y };
    const priv = { ...pub, d: (privateKey as unknown as { d: string }).d };
    await pool.query(
      `update hc_accounts set public_key=$1, key_backup=$2, key_updated_at=now()
        where id=$3 and (key_backup is null or key_backup->>'v' is distinct from '2')`,
      [JSON.stringify(pub), JSON.stringify(seal(priv)), req.auth!.id],
    );
    const r = await pool.query('select public_key, key_backup from hc_accounts where id=$1', [req.auth!.id]);
    res.json({ publicKey: r.rows[0].public_key, privateKey: unseal(r.rows[0].key_backup) });
  }),
);

/** Re-encrypt one of my own copies under my current key (used once when an account's key changes). */
app.put(
  '/api/messages/:seq',
  guard(async (req, res) => {
    const { senderPub, ciphertext, iv } = req.body ?? {};
    if (!isJwk(senderPub) || typeof ciphertext !== 'string' || typeof iv !== 'string') {
      return res.status(400).json({ error: 'Invalid message.' });
    }
    const pub = { kty: senderPub.kty, crv: senderPub.crv, x: senderPub.x, y: senderPub.y };
    await pool.query(
      'update hc_messages set sender_pub=$1, ciphertext=$2, iv=$3 where seq=$4 and recipient_id=$5',
      [JSON.stringify(pub), Buffer.from(ciphertext, 'base64'), Buffer.from(iv, 'base64'), Number(req.params.seq), req.auth!.id],
    );
    res.json({ ok: true });
  }),
);

/** Store ciphertext copies: one item per recipient (the sender includes themself). */
app.post(
  '/api/messages',
  guard(async (req, res) => {
    const items = req.body?.items;
    const senderPub = req.body?.senderPub;
    const kind = req.body?.kind === 'group' ? 'group' : 'msg';
    if (!Array.isArray(items) || !items.length || items.length > 200 || !isJwk(senderPub)) {
      return res.status(400).json({ error: 'Invalid message.' });
    }
    const pub = { kty: senderPub.kty, crv: senderPub.crv, x: senderPub.x, y: senderPub.y };
    const me = req.auth!.id;
    const hasFile = req.body?.hasFile === true;
    const isUuid = (v: unknown): v is string =>
      typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
    // People who cannot receive yet (no key). Recorded on my own copy.
    const pendingFor: string[] = Array.isArray(req.body?.pendingFor)
      ? [...new Set((req.body.pendingFor as unknown[]).filter(isUuid))].filter((x) => x !== me)
      : [];
    // Deferred delivery of an earlier message to someone who has joined since.
    const fulfil = req.body?.fulfil as { seq?: unknown; recipientId?: unknown } | undefined;
    const ids = [...new Set([...items.map((i: { recipientId: string }) => i.recipientId), ...pendingFor])];
    const ok = await pool.query(
      "select id from hc_accounts where id = any($1::uuid[]) and status='active' and is_admin=false",
      [ids],
    );
    const allowed = new Set(ok.rows.map((r) => r.id as string));
    if (pendingFor.some((x) => !allowed.has(x))) return res.status(400).json({ error: 'A recipient is not available.' });
    const client = await pool.connect();
    try {
      await client.query('begin');
      if (fulfil) {
        // Claim the pending slot atomically so two devices cannot both deliver it.
        const claim = await client.query(
          `update hc_messages set pending_for = array_remove(pending_for, $1::uuid)
            where seq=$2 and sender_id=$3 and recipient_id=$3 and $1::uuid = any(pending_for)`,
          [fulfil.recipientId, Number(fulfil.seq), me],
        );
        if (!claim.rowCount) {
          await client.query('rollback');
          return res.json({ ok: true, already: true });
        }
        if (items.some((i: { recipientId: string }) => i.recipientId !== fulfil.recipientId)) throw new Error('bad-recipient');
      }
      for (const it of items as Array<{ recipientId: string; ciphertext: string; iv: string }>) {
        if (!allowed.has(it.recipientId) || typeof it.ciphertext !== 'string' || typeof it.iv !== 'string') {
          throw new Error('bad-recipient');
        }
        await client.query(
          'insert into hc_messages(sender_id,recipient_id,sender_pub,ciphertext,iv,kind,pending_for,has_file) values ($1,$2,$3,$4,$5,$6,$7::uuid[],$8)',
          [
            me,
            it.recipientId,
            JSON.stringify(pub),
            Buffer.from(it.ciphertext, 'base64'),
            Buffer.from(it.iv, 'base64'),
            kind,
            it.recipientId === me && !fulfil ? pendingFor : [],
            hasFile,
          ],
        );
      }
      await client.query('commit');
    } catch (e) {
      await client.query('rollback');
      const bad = (e as Error).message === 'bad-recipient';
      return res.status(bad ? 400 : 500).json({ error: bad ? 'A recipient is not available.' : 'Could not send.' });
    } finally {
      client.release();
    }
    // Awaited because serverless functions stop as soon as they have answered.
    await push.notify({
      kind: kind === 'group' ? 'group' : req.body?.inGroup === true ? 'group-msg' : 'msg',
      senderId: me,
      recipientIds: (items as Array<{ recipientId: string }>).map((i) => i.recipientId).filter((x) => x !== me),
    });
    res.json({ ok: true });
  }),
);

/* ------------------------------- notifications ----------------------------- */
app.get('/api/push/key', guard(async (_req, res) => res.json({ publicKey: push.publicKey })));

/** This browser or phone wants alerts for the signed-in account. */
app.put(
  '/api/push',
  guard(async (req, res) => {
    const { token, kind, keys, prefs } = req.body ?? {};
    const web = kind === 'web';
    if (typeof token !== 'string' || token.length < 20 || token.length > 1000 || (!web && kind !== 'fcm') ||
        (web && (!token.startsWith('https://') || typeof keys?.p256dh !== 'string' || typeof keys?.auth !== 'string'))) {
      return res.status(400).json({ error: 'Invalid subscription.' });
    }
    const data = {
      keys: web ? { p256dh: keys.p256dh, auth: keys.auth } : undefined,
      prefs: {
        messages: prefs?.messages !== false,
        groups: prefs?.groups !== false,
        sound: prefs?.sound !== false,
        muted: Array.isArray(prefs?.muted) ? prefs.muted.filter((x: unknown) => typeof x === 'string').slice(0, 200) : [],
      },
    };
    await pool.query(
      `insert into hc_push_tokens(token,account_id,kind,data) values ($1,$2,$3,$4)
       on conflict (token) do update set account_id=$2, kind=$3, data=$4, updated_at=now()`,
      [token, req.auth!.id, kind, JSON.stringify(data)],
    );
    res.json({ ok: true });
  }),
);

app.delete(
  '/api/push',
  guard(async (req, res) => {
    await pool.query('delete from hc_push_tokens where token=$1 and account_id=$2', [String(req.body?.token ?? ''), req.auth!.id]);
    res.json({ ok: true });
  }),
);

/** Ciphertext addressed to me, after a cursor. */
app.get(
  '/api/messages',
  guard(async (req, res) => {
    const after = Number(req.query.after ?? 0) || 0;
    const r = await pool.query(
      `select seq, sender_id, sender_pub, ciphertext, iv, created_at, pending_for
         from hc_messages
        where recipient_id=$1 and seq>$2
          and (kind='group' or not has_file or created_at > now() - interval '${RETENTION_DAYS} days')
        order by seq limit 300`,
      [req.auth!.id, after],
    );
    res.json({
      messages: r.rows.map((m) => ({
        seq: Number(m.seq),
        senderId: m.sender_id,
        senderPub: m.sender_pub,
        ciphertext: (m.ciphertext as Buffer).toString('base64'),
        iv: (m.iv as Buffer).toString('base64'),
        createdAt: m.created_at,
        pendingFor: m.sender_id === req.auth!.id ? m.pending_for : [],
      })),
    });
  }),
);

/* ------------------------------- admin routes ------------------------------ */
app.get(
  '/api/admin/accounts',
  adminGuard(async (_req, res) => {
    const r = await pool.query('select * from hc_accounts where is_admin=false order by employee_id');
    res.json({ accounts: r.rows.map(adminAccount) });
  }),
);

app.post(
  '/api/admin/accounts',
  adminGuard(async (req, res) => {
    const b = req.body ?? {};
    const phone = digits(b.phone);
    const name = String(b.name ?? '').trim();
    if (name.length < 2) return res.status(400).json({ error: 'Name is required.' });
    if (phone.length < 6) return res.status(400).json({ error: 'Enter a valid mobile number.' });
    const code = isCode(b.accessCode) ? b.accessCode : await uniqueCode();
    const empId = await nextEmployeeId();
    try {
      const r = await pool.query(
        `insert into hc_accounts(user_id,name,email,country_code,phone,access_code,employee_id,department,designation,status)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning *`,
        [
          b.userId || null,
          name,
          String(b.email ?? ''),
          String(b.countryCode || '+91'),
          phone,
          code,
          empId,
          String(b.department ?? ''),
          String(b.designation ?? ''),
          ['active', 'suspended', 'pending'].includes(b.status) ? b.status : 'active',
        ],
      );
      await audit(req.auth!.id, 'account.create', r.rows[0].id, { phone });
      res.json({ account: adminAccount(r.rows[0]) });
    } catch (e) {
      res.status(409).json({ error: friendlyDbError(e) });
    }
  }),
);

const EDITABLE: Record<string, string> = {
  name: 'name',
  email: 'email',
  countryCode: 'country_code',
  phone: 'phone',
  accessCode: 'access_code',
  department: 'department',
  designation: 'designation',
  status: 'status',
};

app.patch(
  '/api/admin/accounts/:id',
  adminGuard(async (req, res) => {
    const sets: string[] = [];
    const vals: unknown[] = [];
    for (const [k, col] of Object.entries(EDITABLE)) {
      if (!(k in (req.body ?? {}))) continue;
      let v = req.body[k];
      if (k === 'phone') v = digits(v);
      if (k === 'accessCode' && !isCode(v)) return res.status(400).json({ error: 'Code must be exactly 6 digits.' });
      if (k === 'status' && !['active', 'suspended', 'pending'].includes(v)) {
        return res.status(400).json({ error: 'Invalid status.' });
      }
      if (k === 'name' && String(v).trim().length < 2) return res.status(400).json({ error: 'Name is required.' });
      vals.push(typeof v === 'string' ? v.trim() : v);
      sets.push(`${col}=$${vals.length}`);
    }
    if (!sets.length) return res.status(400).json({ error: 'Nothing to update.' });
    // The admin can never lock themself out.
    if (req.params.id === req.auth!.id && 'status' in req.body && req.body.status !== 'active') {
      return res.status(400).json({ error: 'You cannot suspend your own admin account.' });
    }
    vals.push(req.params.id);
    try {
      const r = await pool.query(`update hc_accounts set ${sets.join(',')} where id=$${vals.length} returning *`, vals);
      if (!r.rowCount) return res.status(404).json({ error: 'Account not found.' });
      await audit(req.auth!.id, 'account.update', req.params.id, req.body);
      res.json({ account: adminAccount(r.rows[0]) });
    } catch (e) {
      res.status(409).json({ error: friendlyDbError(e) });
    }
  }),
);

app.post(
  '/api/admin/accounts/:id/regenerate-code',
  adminGuard(async (req, res) => {
    const code = await uniqueCode();
    const r = await pool.query('update hc_accounts set access_code=$1 where id=$2 returning *', [code, req.params.id]);
    if (!r.rowCount) return res.status(404).json({ error: 'Account not found.' });
    await audit(req.auth!.id, 'account.regenerate-code', req.params.id);
    res.json({ account: adminAccount(r.rows[0]) });
  }),
);

app.delete(
  '/api/admin/accounts/:id',
  adminGuard(async (req, res) => {
    if (req.params.id === req.auth!.id) return res.status(400).json({ error: 'You cannot delete yourself.' });
    await pool.query('delete from hc_accounts where id=$1', [req.params.id]);
    await audit(req.auth!.id, 'account.delete', req.params.id);
    res.json({ ok: true });
  }),
);

/** Existing rows in public.users that are not yet HyApp accounts. */
app.get(
  '/api/admin/importable-users',
  adminGuard(async (_req, res) => {
    const r = await pool.query(
      `select u.id,u.name,u.email,u.phone,u.team,u.designation
         from public.users u
        where not exists (select 1 from hc_accounts a where a.user_id=u.id)
        order by u.name`,
    );
    res.json({ users: r.rows });
  }),
);

app.get(
  '/api/admin/requests',
  adminGuard(async (_req, res) => {
    const r = await pool.query("select * from hc_access_requests where state='pending' order by requested_at");
    res.json({
      requests: r.rows.map((q) => ({
        id: q.id,
        name: q.name,
        email: q.email,
        countryCode: q.country_code,
        phone: q.phone,
        requestedAt: q.requested_at,
      })),
    });
  }),
);

app.post(
  '/api/admin/requests/:id/approve',
  adminGuard(async (req, res) => {
    const q = await pool.query("select * from hc_access_requests where id=$1 and state='pending'", [req.params.id]);
    if (!q.rowCount) return res.status(404).json({ error: 'Request not found.' });
    const rq = q.rows[0];
    try {
      const r = await pool.query(
        `insert into hc_accounts(name,email,country_code,phone,access_code,employee_id,status)
         values ($1,$2,$3,$4,$5,$6,'active') returning *`,
        [rq.name, rq.email, rq.country_code, rq.phone, await uniqueCode(), await nextEmployeeId()],
      );
      await pool.query("update hc_access_requests set state='approved' where id=$1", [rq.id]);
      await audit(req.auth!.id, 'request.approve', r.rows[0].id);
      res.json({ account: adminAccount(r.rows[0]) });
    } catch (e) {
      res.status(409).json({ error: friendlyDbError(e) });
    }
  }),
);

app.post(
  '/api/admin/requests/:id/reject',
  adminGuard(async (req, res) => {
    await pool.query("update hc_access_requests set state='rejected' where id=$1", [req.params.id]);
    await audit(req.auth!.id, 'request.reject', req.params.id);
    res.json({ ok: true });
  }),
);

/* ------------------------------ error handling ----------------------------- */
function friendlyDbError(e: unknown): string {
  const err = e as { code?: string; constraint?: string; message?: string };
  if (err.code === '23505') {
    if (err.constraint?.includes('phone')) return 'That mobile number is already used by another account.';
    if (err.constraint?.includes('code')) return 'That code is already used. Codes must be unique.';
    return 'That value must be unique.';
  }
  if (err.code === '23514') return 'Code must be exactly 6 digits.';
  return err.message ?? 'Database error.';
}

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: 'Server error. Please try again.' });
});

/** Resolves once the admin account is seeded. Serverless handlers await it on cold start. */
export const ready: Promise<void> = seedAdmin().catch((e) => console.error('Seed failed:', e.message));

/** Serverless has no timers, so expired chats are purged lazily, at most once an hour. */
let lastPurge = 0;
export async function purgeIfDue() {
  if (Date.now() - lastPurge < 60 * 60 * 1000) return;
  lastPurge = Date.now();
  await purgeExpired().catch((e) => console.error('Purge failed:', e.message));
}

export default app;

if (!process.env.VERCEL) {
  void ready.finally(() => {
    void purgeExpired().catch((e) => console.error('Purge failed:', e.message));
    setInterval(() => void purgeExpired().catch(() => undefined), 60 * 60 * 1000);
    const server = app.listen(PORT, () => console.log(`HyApp API on http://localhost:${PORT}`));
    server.on('error', (e: NodeJS.ErrnoException) => {
      if (e.code === 'EADDRINUSE') {
        console.error(`\nPort ${PORT} is already in use. Another API copy is probably running: close it, then retry.`);
        process.exit(1);
      }
      throw e;
    });
  });
}
