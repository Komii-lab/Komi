import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.komi.staff',
  appName: 'Komi',
  webDir: 'public',
  server: {
    // Apunta al despliegue en producción de Komi SaaS
    url: 'https://komi-com.vercel.app',
    cleartext: true,
    androidScheme: 'https',
    allowNavigation: [
      'komi-com.vercel.app',
      '*.vercel.app',
    ],
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
