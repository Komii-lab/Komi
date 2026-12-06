import crypto from "crypto";
import type { NextRequest } from "next/server";

/**
 * Token de dispositivo para el APK de staff.
 *
 * El APK ya NO lleva ninguna clave de Supabase: sólo guarda este token opaco
 * (HMAC-SHA256) emitido por el servidor, y lo envía en `x-komi-token`.
 * Las consultas a Supabase se hacen server-side con la service_role key.
 */

export interface StaffTokenPayload {
  /** admin_users.id verificado contra la BD (si se pudo). */
  sub?: string;
  /** UUID del restaurante al que queda atado el token. */
  rid: string;
  /** Rol autoritativo (lo decide el servidor, no el cliente). */
  role: string;
  /** true si el usuario se validó contra admin_users. */
  verified: boolean;
  /** Expiración en segundos (epoch). */
  exp: number;
}

const DEFAULT_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 días

function getSecret(): string {
  const explicit = process.env.KOMI_DEVICE_SECRET;
  if (explicit && explicit.length >= 16) return explicit;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (serviceRoleKey) {
    // Fallback: deriva del service role key (nunca sale del servidor).
    return `komi-device::${serviceRoleKey}`;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("CRITICAL: KOMI_DEVICE_SECRET o SUPABASE_SERVICE_ROLE_KEY no está definida en producción.");
  }
  return "komi-device::insecure-dev-secret";
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function hmac(data: string): string {
  return crypto.createHmac("sha256", getSecret()).update(data).digest("base64url");
}

export function signStaffToken(
  payload: Omit<StaffTokenPayload, "exp">,
  ttlSeconds: number = DEFAULT_TTL_SECONDS
): { token: string; expiresAt: number } {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const body = b64url(JSON.stringify({ ...payload, exp }));
  return { token: `${body}.${hmac(body)}`, expiresAt: exp * 1000 };
}

export function verifyStaffToken(token: string | null | undefined): StaffTokenPayload | null {
  if (!token) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;

  const expected = hmac(body);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as StaffTokenPayload;
    if (!payload?.rid || !payload?.role) return null;
    if (payload.exp * 1000 < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

/** Lee y valida el token del header `x-komi-token`. */
export function getStaffToken(req: NextRequest): StaffTokenPayload | null {
  return verifyStaffToken(req.headers.get("x-komi-token"));
}

export function jsonError(message: string, status = 401) {
  return Response.json({ ok: false, error: message }, { status });
}
