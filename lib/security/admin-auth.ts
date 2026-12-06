// lib/security/admin-auth.ts
import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { verifySecureToken } from '@/lib/security/token';

export interface AdminAuthResult {
  authorized: boolean;
  user?: {
    uid: string;
    email: string;
    name: string;
    role: string;
    isSuperAdmin?: boolean;
    restaurantId?: string;
    accountId?: string;
  };
  error?: string;
}

// Debe configurarse via entorno. Si no existe, el bypass por header queda deshabilitado.
const SUPERADMIN_SECRET_KEY = process.env.SUPERADMIN_SECRET_KEY || '';

/**
 * Verifica si el usuario que realiza la petición cuenta con rol administrativo
 * ('owner', 'admin' o 'superadmin').
 *
 * Rechaza categóricamente a usuarios con rol 'waiter' (mesero), 'cashier' (cajero)
 * o sin sesión válida para impedir cambios no autorizados en precios, productos y cartas.
 */
export async function verifyAdminAuth(
  req: Request | NextRequest,
  options?: { allowedRoles?: string[] }
): Promise<AdminAuthResult> {
  try {
    const headers = req.headers;
    const authHeader = headers.get('authorization') || '';
    const superAdminHeader = headers.get('x-superadmin-key') || headers.get('x-superadmin-token') || '';

    // 1. Bypass por Master Key de SuperAdmin (DevOps / Server to Server)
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
            name: 'Super Administrador',
            role: 'superadmin',
            isSuperAdmin: true,
          },
        };
      }
    }

    // 2. Token Bearer en encabezado Authorization
    let token: string | null = null;
    let usesBearer = false;
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
      usesBearer = true;
    }

    // 2.1 Protección CSRF: si la autenticación viene por cookie (no Bearer),
    // las mutaciones deben provenir del mismo origen.
    if (!usesBearer) {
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

    // 3. Cookie de sesión ('session' o 'superadmin_token')
    if (!token) {
      if ('cookies' in req && typeof (req as any).cookies?.get === 'function') {
        token = (req as any).cookies.get('session')?.value || (req as any).cookies.get('superadmin_token')?.value || null;
      } else {
        const cookieHeader = headers.get('cookie') || '';
        const sessionMatch = cookieHeader.match(/session=([^;]+)/);
        const superMatch = cookieHeader.match(/superadmin_token=([^;]+)/);
        if (sessionMatch) {
          token = decodeURIComponent(sessionMatch[1]);
        } else if (superMatch) {
          token = decodeURIComponent(superMatch[1]);
        }
      }
    }

    if (!token) {
      return {
        authorized: false,
        error: 'No autenticado: Se requiere inicio de sesión.',
      };
    }

    // 4. Verificación Criptográfica de la firma del Token (HMAC-SHA256)
    const payload = verifySecureToken(token);
    if (!payload) {
      return {
        authorized: false,
        error: 'Token inválido o expirado. Por favor inicie sesión nuevamente.',
      };
    }

    const rawRole = (payload.role || '').toLowerCase().trim();
    const roleAliases: Record<string, string> = {
      waiter: 'staff',
      mozo: 'staff',
      mesero: 'staff',
      cocinero: 'chef',
      cocina: 'chef',
      cajero: 'cashier',
      dueño: 'owner',
      dueno: 'owner',
      super_admin: 'superadmin',
      'super-admin': 'superadmin',
    };
    const role = roleAliases[rawRole] || rawRole;

    const envSuperEmails = (process.env.SUPERADMIN_EMAILS || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const isSuper = Boolean(
      payload.isSuperAdmin ||
      role === 'superadmin' ||
      rawRole === 'superadmin' ||
      envSuperEmails.includes((payload.email || '').toLowerCase())
    );

    // 5. Verificación de Roles
    const allowed = (options?.allowedRoles || ['owner', 'admin', 'superadmin']).map((r) => r.toLowerCase().trim());
    const hasAdminRole = isSuper || allowed.includes(role) || allowed.includes(rawRole);

    if (!hasAdminRole) {
      return {
        authorized: false,
        error: `Acceso Denegado: Tu rol actual (${rawRole || 'usuario'}) no tiene permisos para esta acción.`,
      };
    }

    const restaurantId = payload.restaurantId || payload.accountId || payload.tenantId || '';
    return {
      authorized: true,
      user: {
        uid: payload.uid || '',
        email: payload.email || '',
        name: payload.name || '',
        role: role || (isSuper ? 'superadmin' : 'admin'),
        isSuperAdmin: isSuper,
        restaurantId,
        accountId: restaurantId,
      },
    };
  } catch (err: any) {
    return {
      authorized: false,
      error: err?.message || 'Error validando credenciales de autorización administrativa',
    };
  }
}

/**
 * Respuesta JSON estándar (401 Unauthorized o 403 Forbidden) cuando falla la autorización
 */
export function unauthorizedAdminResponse(errorMsg?: string, status?: number) {
  const defaultStatus = /^no autenticado|token inv[aá]lido/i.test(errorMsg || '') ? 401 : 403;
  const httpStatus = status ?? defaultStatus;
  return NextResponse.json(
    {
      ok: false,
      error: errorMsg || 'Acceso Denegado: Se requieren privilegios de Administrador o Dueño.',
      code: httpStatus === 401 ? 'ADMIN_UNAUTHORIZED_401' : 'ADMIN_FORBIDDEN_403',
    },
    { status: httpStatus }
  );
}
