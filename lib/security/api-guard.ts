// lib/security/api-guard.ts
// Utilidades centrales de blindaje para endpoints API:
//  - Autenticación obligatoria por rol (sin confiar en datos del cliente)
//  - Rate limiting por IP y grupo de ruta
//  - Validación anti-SSRF para proxies/descargas de imágenes
//  - Límites duros de lectura para evitar "mass reads" a Supabase

import { NextResponse } from 'next/server';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

export const STAFF_ROLES = ['owner', 'admin', 'superadmin', 'staff', 'chef', 'cashier'];

/**
 * Verifica sesión + rol. Devuelve la respuesta 401/403 lista para retornar
 * o `null` si la petición está autorizada.
 */
export async function guardAuth(
  req: Request,
  allowedRoles: string[] = ['owner', 'admin', 'superadmin']
): Promise<NextResponse | null> {
  const auth = await verifyAdminAuth(req, { allowedRoles });
  if (!auth.authorized) return unauthorizedAdminResponse(auth.error);
  return null;
}

/**
 * Igual que guardAuth pero además valida el rate limit.
 * Devuelve `null` cuando la petición puede continuar.
 */
export async function guardAuthWithRateLimit(
  req: Request,
  group: string,
  limit: number,
  allowedRoles?: string[],
  windowMs?: number
): Promise<NextResponse | null> {
  const rl = checkRateLimit(req, { group, limit, windowMs });
  if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);
  return guardAuth(req, allowedRoles);
}

/**
 * Rate limit para endpoints públicos (catálogo, pedidos web, etc.).
 */
export function guardPublicRateLimit(
  req: Request,
  group: string,
  limit: number,
  windowMs?: number
): NextResponse | null {
  const rl = checkRateLimit(req, { group, limit, windowMs });
  if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);
  return null;
}

/**
 * Límite duro y seguro para parámetros `limit` de query string.
 */
export function safeLimit(raw: string | null, fallback: number, max: number, min = 1): number {
  const parsed = Number.parseInt(String(raw ?? ''), 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

const PRIVATE_HOST_REGEX =
  /^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]|::1|metadata\.google\.internal|169\.254\.169\.254)/i;

/**
 * Valida que una URL remota sea http(s) pública y no apunte a la red interna
 * (protección SSRF). Bloquea localhost, rangos privados, link-local y metadata cloud.
 */
export function isSafeRemoteUrl(rawUrl: string): { safe: boolean; reason?: string; url?: URL } {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return { safe: false, reason: 'Protocolo no permitido (solo http/https).' };
    }
    const host = url.hostname.toLowerCase();
    if (
      PRIVATE_HOST_REGEX.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      !host.includes('.') // hostnames sin dominio (ej: "intranet")
    ) {
      return { safe: false, reason: 'Destino no permitido (red interna).' };
    }
    return { safe: true, url };
  } catch {
    return { safe: false, reason: 'URL inválida.' };
  }
}

export interface SafeFetchResult {
  ok: boolean;
  response?: Response;
  finalUrl?: string;
  reason?: string;
}

/**
 * fetch() con protección SSRF que revalida cada salto de redirección.
 * Evita el bypass clásico: URL pública que responde 302 -> 169.254.169.254.
 */
export async function safeRemoteFetch(
  rawUrl: string,
  init: RequestInit = {},
  maxRedirects = 3
): Promise<SafeFetchResult> {
  let current = rawUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const check = isSafeRemoteUrl(current);
    if (!check.safe || !check.url) {
      return { ok: false, reason: check.reason || 'Destino no permitido.' };
    }
    const response = await fetch(check.url.toString(), { ...init, redirect: 'manual' });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) return { ok: false, reason: 'Redirección inválida.' };
      current = new URL(location, check.url).toString();
      continue;
    }
    return { ok: true, response, finalUrl: check.url.toString() };
  }
  return { ok: false, reason: 'Demasiadas redirecciones.' };
}
