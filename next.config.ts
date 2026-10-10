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

const nextConfig: NextConfig = {
  reactCompiler: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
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
