/**
 * Notifications for people who are not looking at the app: Web Push for browsers, Firebase Cloud
 * Messaging for the Android app. Only "who sent something" is sent, never the message itself.
 */
import crypto from 'node:crypto';
import type pg from 'pg';
import webpush from 'web-push';

export interface Alert {
  kind: 'msg' | 'group-msg' | 'group';
  senderId: string;
  recipientIds: string[];
}

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

function serviceAccount(): ServiceAccount | null {
  try {
    const s = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT ?? '') as ServiceAccount;
    return s.project_id && s.client_email && s.private_key ? s : null;
  } catch {
    return null;
  }
}

export function createPush(pool: pg.Pool, secret: string) {
  // Derived from a secret the server already has, so web notifications need no extra setup.
  const ecdh = crypto.createECDH('prime256v1');
  const privateKey = crypto.createHash('sha256').update(`hyapp-web-push|${secret}`).digest();
  ecdh.setPrivateKey(privateKey);
  const publicKey = ecdh.getPublicKey().toString('base64url');
  webpush.setVapidDetails('https://hyapp-ashy.vercel.app', publicKey, privateKey.toString('base64url'));

  const fcm = serviceAccount();
  let access: { token: string; until: number } | null = null;

  async function fcmAccessToken(sa: ServiceAccount) {
    if (access && access.until > Date.now()) return access.token;
    const part = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    const unsigned = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })}`;
    const jwt = `${unsigned}.${crypto.sign('RSA-SHA256', Buffer.from(unsigned), sa.private_key).toString('base64url')}`;
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
    });
    const d = (await r.json()) as { access_token?: string };
    if (!d.access_token) throw new Error('Firebase sign-in failed');
    access = { token: d.access_token, until: Date.now() + 50 * 60_000 };
    return d.access_token;
  }

  const forget = (token: string) => pool.query('delete from hc_push_tokens where token=$1', [token]);

  async function deliver(alert: Alert) {
    const r = await pool.query(
      `select t.token, t.kind, t.data, s.name as sender
         from hc_push_tokens t
         join hc_accounts a on a.id = t.account_id and a.status = 'active'
         join hc_accounts s on s.id = $2
        where t.account_id = any($1::uuid[])`,
      [alert.recipientIds, alert.senderId],
    );
    await Promise.allSettled(
      r.rows.map(async (row) => {
        const prefs = (row.data?.prefs ?? {}) as { messages?: boolean; groups?: boolean; sound?: boolean; muted?: string[] };
        if (alert.kind === 'msg' && (prefs.messages === false || prefs.muted?.includes(alert.senderId))) return;
        if (alert.kind !== 'msg' && prefs.groups === false) return;
        const title = row.sender as string;
        const body = alert.kind === 'msg' ? 'New message' : alert.kind === 'group-msg' ? 'New message in a group' : 'Updated a group you are in';
        const tag = `hyapp-${alert.kind}-${alert.senderId}`;

        if (row.kind === 'web') {
          try {
            await webpush.sendNotification(
              { endpoint: row.token, keys: row.data.keys },
              JSON.stringify({ title, body, tag, silent: prefs.sound === false }),
              { TTL: 24 * 60 * 60, urgency: 'high', timeout: 4000 },
            );
          } catch (e) {
            const code = (e as { statusCode?: number }).statusCode;
            if (code === 404 || code === 410) await forget(row.token);
          }
          return;
        }

        if (!fcm) return;
        const res = await fetch(`https://fcm.googleapis.com/v1/projects/${fcm.project_id}/messages:send`, {
          method: 'POST',
          headers: { authorization: `Bearer ${await fcmAccessToken(fcm)}`, 'content-type': 'application/json' },
          body: JSON.stringify({
            message: {
              token: row.token,
              notification: { title, body },
              android: {
                priority: 'HIGH',
                notification: { channel_id: prefs.sound === false ? 'hyapp-silent' : 'hyapp-messages', tag },
              },
            },
          }),
          signal: AbortSignal.timeout(4000),
        });
        if (res.status === 404) await forget(row.token);
      }),
    );
  }

  return {
    publicKey,
    fcmReady: !!fcm,
    /** Never lets a notification problem fail the message that triggered it. */
    notify: (alert: Alert) => deliver(alert).catch((e) => console.warn('Notification failed:', (e as Error).message)),
  };
}
