// lib/security/rate-limit.ts
// Guardarraíl anti-fugas de lecturas: limita peticiones por IP y grupo de ruta.
// Protege el plan Free de Supabase (egress 5GB) si algún polling se vuelve loco
// o si un cliente spamea el botón de refrescar. 100% en memoria, sin BD.

import { NextResponse } from 'next/server';

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10000;
let lastSweep = Date.now();

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [k, b] of buckets) {
    if (now > b.resetAt) buckets.delete(k);
  }
}

function clientIp(req: Request): string {
  const h = req.headers;
  const fwd = h.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim().slice(0, 64);
  return (h.get('x-real-ip') || 'unknown').slice(0, 64);
}

export interface RateLimitOptions {
  /** Grupo del límite (ej. 'superadmin:heavy'). Parte de la clave. */
  group: string;
  /** Máx. peticiones por ventana e IP. */
  limit: number;
  /** Ventana en ms (default 60s). */
  windowMs?: number;
}

export function checkRateLimit(
  req: Request,
  opts: RateLimitOptions
): { limited: boolean; retryAfterSec: number } {
  const windowMs = opts.windowMs ?? 60_000;
  const now = Date.now();
  sweep(now);

  if (buckets.size >= MAX_BUCKETS) {
    // A tope: purgar la mitad más antigua en vez de dejar pasar todo sin control
    const keys = Array.from(buckets.keys()).slice(0, MAX_BUCKETS / 2);
    keys.forEach((k) => buckets.delete(k));
  }

  const key = `${opts.group}:${clientIp(req)}`;
  const cur = buckets.get(key);

  if (!cur || now > cur.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { limited: false, retryAfterSec: 0 };
  }

  cur.count += 1;
  if (cur.count > opts.limit) {
    return {
      limited: true,
      retryAfterSec: Math.max(1, Math.ceil((cur.resetAt - now) / 1000)),
    };
  }
  return { limited: false, retryAfterSec: 0 };
}

export function rateLimitedResponse(retryAfterSec: number): NextResponse {
  return NextResponse.json(
    {
      ok: false,
      error: `Demasiadas peticiones. Reintenta en ${retryAfterSec}s.`,
      code: 'RATE_LIMITED_429',
    },
    {
      status: 429,
      headers: { 'Retry-After': String(retryAfterSec) },
    }
  );
}
