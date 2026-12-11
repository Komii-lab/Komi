// lib/rate-limit.ts - Hardened in-memory rate limiter with DoS defense & GC
const rateMap = new Map<string, { count: number; resetAt: number }>();
const MAX_ENTRIES = 10000; // Cap to prevent memory exhaustion attack
let lastCleanup = Date.now();

/**
 * Purgado periódico de claves expiradas (Garbage Collector)
 */
function cleanupExpiredEntries(now: number) {
  if (now - lastCleanup < 30000 && rateMap.size < MAX_ENTRIES) return;
  lastCleanup = now;

  for (const [key, entry] of rateMap.entries()) {
    if (now > entry.resetAt) {
      rateMap.delete(key);
    }
  }

  // Si aún supera el límite máximo por ataque de inundación masiva, purgar las más antiguas
  if (rateMap.size > MAX_ENTRIES) {
    const keysToDelete = Array.from(rateMap.keys()).slice(0, 2000);
    keysToDelete.forEach(k => rateMap.delete(k));
  }
}

/**
 * Limitador de tasa para prevenir ataques de fuerza bruta y DDoS
 * @param key Identificador único (IP, email o endpoint)
 * @param maxAttempts Máximo de intentos permitidos en la ventana
 * @param windowMs Ventana de tiempo en milisegundos (ej. 60000ms = 1 minuto)
 */
export function rateLimit(
  key: string,
  maxAttempts: number = 5,
  windowMs: number = 60000
): { allowed: boolean; remaining: number; retryAfterMs: number } {
  const now = Date.now();
  cleanupExpiredEntries(now);

  const entry = rateMap.get(key);

  if (!entry || now > entry.resetAt) {
    rateMap.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxAttempts - 1, retryAfterMs: 0 };
  }

  entry.count++;
  if (entry.count > maxAttempts) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: Math.max(1000, entry.resetAt - now),
    };
  }

  return { allowed: true, remaining: maxAttempts - entry.count, retryAfterMs: 0 };
}
