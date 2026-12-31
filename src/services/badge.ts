/** The dot on the app's icon: browser tab, installed web app and, on Android, the notification tray. */
import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';

let plain: HTMLImageElement | null = null;

function tabIcon(dot: boolean) {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) return;
  if (!dot) {
    link.href = '/favicon.png';
    return;
  }
  const draw = (img: HTMLImageElement) => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    if (!g) return;
    g.drawImage(img, 0, 0, 64, 64);
    g.beginPath();
    g.arc(47, 17, 16, 0, Math.PI * 2);
    g.fillStyle = '#E45B66';
    g.fill();
    g.lineWidth = 4;
    g.strokeStyle = '#fff';
    g.stroke();
    link.href = c.toDataURL('image/png');
  };
  if (plain?.complete) return draw(plain);
  plain = new Image();
  plain.onload = () => draw(plain!);
  plain.src = '/favicon.png';
}

export function showUnread(count: number) {
  tabIcon(count > 0);
  document.title = count > 0 ? `(${count}) HyApp` : 'HyApp';
  const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  void (count > 0 ? nav.setAppBadge?.(count) : nav.clearAppBadge?.())?.catch(() => undefined);
}

/** Opening the Android app clears its tray notifications, and with them the icon's dot. */
export function clearTray() {
  if (Capacitor.isNativePlatform() && navigator.userAgent.includes('HyAppPush')) {
    void PushNotifications.removeAllDeliveredNotifications().catch(() => undefined);
  }
}
