import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://komi-com.vercel.app';

  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/demos',
          '/restaurantes',
          '/terminos-y-condiciones',
          '/politicas-de-privacidad',
          '/politicas-de-cookies',
          '/icon.jpg',
          '/logokomi.png',
          '/principal.png',
        ],
        disallow: [
          '/admin/',
          '/chef/',
          '/waiter/',
          '/cashier/',
          '/owner/',
          '/super-admin/',
          '/api/',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
