// lib/services/superadmin-auth.ts
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { verifySecureToken } from '@/lib/security/token';

export interface SuperAdminAuthResult {
  authorized: boolean;
  user?: {
    uid: string;
    email: string;
    name: string;
    role: string;
    isSuperAdmin: boolean;
  };
  error?: string;
}

// Master SuperAdmin Secret Key for internal scripts / automation.
// Debe configurarse via entorno. Si no existe, el bypass por header queda deshabilitado.
const SUPERADMIN_SECRET_KEY = process.env.SUPERADMIN_SECRET_KEY || '';

/**
 * Valida si la peticion tiene privilegios de SuperAdmin.
 * Multi-layer Defense:
 * 1. Master Key Header (Internal DevOps) - solo si SUPERADMIN_SECRET_KEY esta definida
 * 2. Token criptografico HMAC-SHA256 (Cookie HttpOnly o Bearer)
 */
export async function verifySuperAdminAuth(req: Request | NextRequest): Promise<SuperAdminAuthResult> {
  try {
    const headers = req.headers;
    const authHeader = headers.get('authorization') || '';
    const superAdminHeader = headers.get('x-superadmin-key') || headers.get('x-superadmin-token') || '';

    // Protección CSRF para mutaciones autenticadas por cookie
    if (!authHeader.startsWith('Bearer ') && !superAdminHeader) {
      const method = String((req as any).method || 'GET').toUpperCase();
      if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
        const origin = headers.get('origin');
        const host = headers.get('host');
        if (origin && host) {
          try {
            if (new URL(origin).host !== host) {
              return { authorized: false, error: 'Origen no permitido (CSRF bloqueado).' };
            }
          } catch {
            return { authorized: false, error: 'Origen inválido (CSRF bloqueado).' };
          }
        }
      }
    }

    // 1. Direct validation via SuperAdmin Master Key (DevOps / Server to Server)
    if (SUPERADMIN_SECRET_KEY && superAdminHeader) {
      const provided = Buffer.from(superAdminHeader);
      const expected = Buffer.from(SUPERADMIN_SECRET_KEY);
      const matches = provided.length === expected.length && crypto.timingSafeEqual(provided, expected);

      if (matches) {
        return {
          authorized: true,
          user: {
            uid: 'superadmin_master',
            email: 'superadmin@komi.app',
            name: 'Super Administrador Komi',
            role: 'superadmin',
            isSuperAdmin: true,
          },
        };
      }
    }

    // 2. Cryptographic Bearer Token Check (HMAC-SHA256 JWT)
    if (authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();

      // Cryptographic verification
      const verifiedPayload = verifySecureToken(token);
      if (verifiedPayload) {
        if (verifiedPayload.isSuperAdmin === true || verifiedPayload.role === 'superadmin') {
          return {
            authorized: true,
            user: {
              uid: verifiedPayload.uid || 'usr_superadmin',
              email: verifiedPayload.email,
              name: verifiedPayload.name,
              role: 'superadmin',
              isSuperAdmin: true,
            },
          };
        }
        return {
          authorized: false,
          error: 'Permisos insuficientes: se requiere rol Super Administrador.',
        };
      }
      return {
        authorized: false,
        error: 'Token inválido o expirado de Super Administrador.',
      };
    }

    // 3. Cryptographic Cookie Check (HttpOnly Cookie)
    let cookieToken: string | null = null;
    if ('cookies' in req && typeof req.cookies?.get === 'function') {
      cookieToken = req.cookies.get('superadmin_token')?.value || null;
    } else {
      const cookieHeader = headers.get('cookie') || '';
      const match = cookieHeader.match(/superadmin_token=([^;]+)/);
      if (match) {
        cookieToken = decodeURIComponent(match[1]);
      }
    }

    if (cookieToken) {
      // Verify HMAC-SHA256 token
      const verifiedCookiePayload = verifySecureToken(cookieToken);
      if (verifiedCookiePayload) {
        if (verifiedCookiePayload.isSuperAdmin === true || verifiedCookiePayload.role === 'superadmin') {
          return {
            authorized: true,
            user: {
              uid: verifiedCookiePayload.uid || 'usr_superadmin',
              email: verifiedCookiePayload.email,
              name: verifiedCookiePayload.name,
              role: 'superadmin',
              isSuperAdmin: true,
            },
          };
        }
        return {
          authorized: false,
          error: 'Permisos insuficientes: se requiere rol Super Administrador.',
        };
      }
      return {
        authorized: false,
        error: 'Token inválido o expirado de Super Administrador.',
      };
    }

    return {
      authorized: false,
      error: 'No autenticado o token inválido de Super Administrador.',
    };
  } catch (err: any) {
    return {
      authorized: false,
      error: err?.message || 'Error en validación de credenciales criptográficas SuperAdmin',
    };
  }
}

/**
 * Helper to return standard 401 Unauthorized or 403 Forbidden response when verification fails
 */
export function unauthorizedResponse(errorMsg?: string) {
  const isUnauthenticated = !errorMsg || /^no autenticado|token inv[aá]lido/i.test(errorMsg);
  const status = isUnauthenticated ? 401 : 403;
  return NextResponse.json(
    {
      ok: false,
      error: errorMsg || 'Acceso Denegado: Privilegios criptográficos de Super Administrador requeridos.',
      code: isUnauthenticated ? 'SUPERADMIN_UNAUTHORIZED_401' : 'SUPERADMIN_FORBIDDEN_403',
    },
    { status }
  );
}
