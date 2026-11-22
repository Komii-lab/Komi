// proxy.ts - Security headers & route protection (Next.js 16)
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PROTECTED_ROUTES = ['/admin', '/waiter', '/chef', '/owner', '/cashier', '/super-admin'];
const PUBLIC_ROUTES = [
  '/login',
  '/register',
  '/_next',
  '/api',
  '/terminos-y-condiciones',
  '/politicas-de-privacidad',
  '/politicas-de-cookies',
  '/terms',
  '/privacy',
  '/cookies',
];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Rutas públicas exentas de autenticación (documentos legales, catálogo y login)
  if (PUBLIC_ROUTES.some(route => pathname.startsWith(route))) {
    return addSecurityHeaders(NextResponse.next());
  }

  // 2. Blindaje perimetral para Super Administrador (/super-admin)
  if (pathname.startsWith('/super-admin')) {
    const superAdminToken = request.cookies.get('superadmin_token');
    if (!superAdminToken?.value) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('from', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 3. Verificación de sesión en rutas operativas protegidas
  if (PROTECTED_ROUTES.some(route => pathname.startsWith(route))) {
    const session = request.cookies.get('session');
    if (!session?.value) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('from', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return addSecurityHeaders(NextResponse.next());
}

function addSecurityHeaders(response: NextResponse) {
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set(
    'Strict-Transport-Security',
    'max-age=63072000; includeSubDomains; preload'
  );
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=()'
  );
  return response;
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|.*\\.(?:webp|png|jpg|jpeg|svg|ico|mp4|webm|woff|woff2|apk|xlsx|json|txt)$).*)',
  ],
};
