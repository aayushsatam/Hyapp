import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.hyapp.app',
  appName: 'Hyapp',
  webDir: 'dist',
  server: {
    url: 'https://hyapp-ashy.vercel.app',
  },
};

export default config;
