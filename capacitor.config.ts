import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.quebravazo.staff',
  appName: 'Komi Staff',
  webDir: 'public',
  server: {
    // Apunta al despliegue en producción para recibir actualizaciones en caliente
    url: 'https://que-bravazo.vercel.app',
    cleartext: true,
    androidScheme: 'https',
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
