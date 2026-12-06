// proxy.ts - Route protection (Next.js 16)
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const DEFAULT_DEV_SECRET = 'komi-superadmin-jwt-secret-dev-360-security-key';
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

interface VerifiedJwtPayload {
  role?: string;
  isSuperAdmin?: boolean;
  exp?: number;
}

function getProxySecret(): string {
  return (
    process.env.SUPERADMIN_JWT_SECRET ||
    process.env.AUTH_SECRET ||
    (process.env.NODE_ENV !== 'production' ? DEFAULT_DEV_SECRET : '')
  );
}

function base64UrlToUint8Array(base64Url: string): Uint8Array<ArrayBuffer> {
  let base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function verifyJwtSignatureAndExp(token: string | undefined): Promise<VerifiedJwtPayload | null> {
  if (!token || typeof token !== 'string') return null;

  const secret = getProxySecret();
  if (!secret) return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  if (!encodedHeader || !encodedPayload || !encodedSignature) return null;

  try {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const signatureBytes = base64UrlToUint8Array(encodedSignature);
    const dataBytes = encoder.encode(`${encodedHeader}.${encodedPayload}`);
    const isValid = await crypto.subtle.verify('HMAC', key, signatureBytes, dataBytes);
    if (!isValid) return null;

    const header = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(encodedHeader))) as {
      alg?: string;
    };
    if (header?.alg && header.alg !== 'HS256') return null;

    const payload = JSON.parse(
      new TextDecoder().decode(base64UrlToUint8Array(encodedPayload))
    ) as VerifiedJwtPayload;

    const now = Math.floor(Date.now() / 1000);
    if (typeof payload?.exp !== 'number' || payload.exp < now) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Rutas públicas exentas de autenticación (documentos legales, catálogo y login)
  if (PUBLIC_ROUTES.some(route => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // 2. Blindaje perimetral para Super Administrador (/super-admin)
  if (pathname.startsWith('/super-admin')) {
    const superAdminToken = request.cookies.get('superadmin_token')?.value;
    const superPayload = await verifyJwtSignatureAndExp(superAdminToken);
    const isSuper = Boolean(
      superPayload && (superPayload.isSuperAdmin === true || superPayload.role === 'superadmin')
    );
    if (!isSuper) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('from', pathname);
      const response = NextResponse.redirect(loginUrl);
      response.cookies.delete('superadmin_token');
      return response;
    }
    return NextResponse.next();
  }

  // 3. Verificación de sesión en rutas operativas protegidas
  if (PROTECTED_ROUTES.some(route => pathname.startsWith(route))) {
    const sessionToken = request.cookies.get('session')?.value;
    const sessionPayload = await verifyJwtSignatureAndExp(sessionToken);
    if (!sessionPayload) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('from', pathname);
      const response = NextResponse.redirect(loginUrl);
      response.cookies.delete('session');
      return response;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|.*\\.(?:webp|png|jpg|jpeg|svg|ico|mp4|webm|woff|woff2|apk|xlsx|json|txt)$).*)',
  ],
};
