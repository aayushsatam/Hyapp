import type { CapacitorConfig } from '@capacitor/cli';
import { existsSync } from 'node:fs';

// Tells the web app that this Android build can receive Firebase notifications.
const pushReady = existsSync('android/app/google-services.json');

const config: CapacitorConfig = {
  appId: 'com.hyapp.app',
  appName: 'Hyapp',
  webDir: 'dist',
  android: pushReady ? { appendUserAgent: 'HyAppPush' } : {},
  plugins: { PushNotifications: { presentationOptions: [] } },
  server: {
    url: 'https://hyapp-ashy.vercel.app',
  },
};

export default config;
