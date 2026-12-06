import type { NextConfig } from "next";

const securityHeaders = [
  {
    key: 'X-DNS-Prefetch-Control',
    value: 'on',
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  {
    key: 'X-XSS-Protection',
    value: '1; mode=block',
  },
  {
    key: 'X-Frame-Options',
    value: 'SAMEORIGIN',
  },
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
];

const staticAssetCache = [
  {
    key: 'Cache-Control',
    value: 'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=604800',
  },
];

const trustedImageHosts = [
  '**.supabase.co',
  'firebasestorage.googleapis.com',
  'images.unsplash.com',
  'imgmedia.buenazo.pe',
  'www.stoneline.de',
  'www.laylita.com',
  'www.eatperu.com',
  's3.ppllstatics.com',
  'perusabroso.net',
  'peru.info',
  'jugandoconfogones.es',
  'i.pinimg.com',
  'i0.wp.com',
  'f.rpp-noticias.io',
  'familletech.com',
  'es.cravingsjournal.com',
];

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Evita que Vercel empaquete carpetas nativas/pesadas en Serverless Functions (Functions Storage)
  outputFileTracingExcludes: {
    '*': [
      'android/**/*',
      'android-native/**/*',
      'mobile/**/*',
      'public/downloads/**/*',
      'public/uploads/**/*',
      'public/*.mp4',
      'public/*.webm',
      'public/*.xlsx',
    ],
  },
  images: {
    // Las imágenes subidas son inmutables (nombre único). Cachear agresivamente
    // evita que Vercel vuelva a pedir la misma imagen a Supabase/Firebase.
    minimumCacheTTL: 31536000,
    formats: ['image/avif', 'image/webp'],
    // No usar hostname: '**': permite que cualquiera use /_next/image como proxy
    // y consuma egress/CPU de la app con URLs externas arbitrarias.
    remotePatterns: trustedImageHosts.map((hostname) => ({
      protocol: 'https' as const,
      hostname,
    })),
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      {
        source: '/:all*(mp4|webm)',
        headers: staticAssetCache,
      },
      {
        source: '/:all*(png|jpg|jpeg|webp|avif|svg|ico|woff|woff2)',
        headers: staticAssetCache,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/terms',
        destination: '/terminos-y-condiciones',
        permanent: true,
      },
      {
        source: '/privacy',
        destination: '/politicas-de-privacidad',
        permanent: true,
      },
      {
        source: '/cookies',
        destination: '/politicas-de-cookies',
        permanent: true,
      },
      {
        source: '/admin/configuracion',
        destination: '/admin/settings',
        permanent: false,
      },
      {
        source: '/configuracion',
        destination: '/admin/settings',
        permanent: false,
      },
      {
        source: '/owner/configuracion',
        destination: '/admin/settings',
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
