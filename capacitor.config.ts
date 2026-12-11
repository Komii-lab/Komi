import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.komi.staff',
  appName: 'Komi',
  webDir: 'public',
  server: {
    androidScheme: 'https',
    cleartext: false,
    allowNavigation: [
      'komi-lab.vercel.app',
      '*.vercel.app',
      '*.supabase.co',
    ],
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
