// Shows notifications when HyApp is in the background or closed.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      windows.forEach((w) => w.postMessage({ type: 'hyapp-push' })); // fetch right away
      if (windows.some((w) => w.focused)) return; // the app shows it itself
      await self.navigator.setAppBadge?.().catch(() => {}); // dot on the installed app's icon
      await self.registration.showNotification(data.title || 'HyApp', {
        body: data.body || 'New message',
        tag: data.tag,
        renotify: !!data.tag,
        silent: !!data.silent,
        icon: '/logo-mark.png',
        badge: '/badge.png',
      });
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (open) await open.focus();
      else await self.clients.openWindow('/');
    })(),
  );
});
