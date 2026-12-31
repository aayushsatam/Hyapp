/** Registers this browser or phone to be told about new messages. */
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { api } from './api';

export interface AlertPrefs {
  messages: boolean;
  groups: boolean;
  sound: boolean;
  /** Account ids of direct chats that are muted. */
  muted: string[];
}

export type AlertState = 'on' | 'ask' | 'blocked' | 'unsupported';

/** Ask the sync loop to fetch now instead of waiting for its next turn. */
export const POLL_NOW = 'hyapp:poll-now';
const pollNow = () => window.dispatchEvent(new Event(POLL_NOW));

const native = Capacitor.isNativePlatform();
// The APK announces itself only when it was built with Firebase; registering without it crashes.
const nativeReady = native && navigator.userAgent.includes('HyAppPush');
const webReady = !native && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

let current: { token: string } | null = null;
let fcmToken = '';
let latest: AlertPrefs = { messages: true, groups: true, sound: true, muted: [] };
let listening = false;

const save = async (token: string, kind: 'web' | 'fcm', keys?: unknown) => {
  current = { token };
  await api('/api/push', { method: 'PUT', body: { token, kind, keys, prefs: latest } });
};

export async function alertState(): Promise<AlertState> {
  if (nativeReady) {
    const { receive } = await PushNotifications.checkPermissions();
    return receive === 'granted' ? 'on' : receive === 'denied' ? 'blocked' : 'ask';
  }
  if (!webReady) return 'unsupported';
  return Notification.permission === 'granted' ? 'on' : Notification.permission === 'denied' ? 'blocked' : 'ask';
}

/** `prompt` asks for permission; browsers only allow that in response to a tap or click. */
export async function enableAlerts(prefs: AlertPrefs, prompt: boolean): Promise<AlertState> {
  latest = prefs;
  if (nativeReady) {
    if (!listening) {
      listening = true;
      await PushNotifications.addListener('registration', (t) => {
        fcmToken = t.value;
        void save(t.value, 'fcm').catch(() => undefined);
      });
      await PushNotifications.addListener('pushNotificationReceived', pollNow);
      await PushNotifications.addListener('pushNotificationActionPerformed', pollNow);
    }
    let { receive } = await PushNotifications.checkPermissions();
    if (receive !== 'granted' && receive !== 'denied' && prompt) ({ receive } = await PushNotifications.requestPermissions());
    if (receive === 'granted') {
      await PushNotifications.createChannel({ id: 'hyapp-messages', name: 'Messages', importance: 5, visibility: 0 });
      await PushNotifications.createChannel({ id: 'hyapp-silent', name: 'Messages (silent)', importance: 2, visibility: 0 });
      if (fcmToken) await save(fcmToken, 'fcm');
      else await PushNotifications.register();
    }
    return alertState();
  }

  if (!webReady) return 'unsupported';
  if (Notification.permission === 'default' && prompt) await Notification.requestPermission();
  if (Notification.permission !== 'granted') return alertState();
  if (!listening) {
    listening = true;
    navigator.serviceWorker.addEventListener('message', (e) => e.data?.type === 'hyapp-push' && pollNow());
  }
  await navigator.serviceWorker.register('/sw.js');
  const reg = await navigator.serviceWorker.ready;
  const { publicKey } = await api<{ publicKey: string }>('/api/push/key');
  const key = Uint8Array.from(atob(publicKey.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
  await save(sub.endpoint, 'web', sub.toJSON().keys);
  return 'on';
}

/** Call while still signed in, so the next person on this device does not get these alerts. */
export async function disableAlerts() {
  const token = current?.token;
  current = null;
  if (token) await api('/api/push', { method: 'DELETE', body: { token } }).catch(() => undefined);
}
