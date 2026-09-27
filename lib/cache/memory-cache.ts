// lib/cache/memory-cache.ts
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class MemoryCache {
  private cache = new Map<string, CacheEntry<any>>();
  private hitCount = 0;
  private missCount = 0;
  private maxEntries = 5000;
  private lastCleanup = Date.now();

  /**
   * Obtiene un valor de la memoria o ejecuta la consulta si no existe o expiró.
   * @param key Identificador único del caché
   * @param fetcher Función asíncrona que obtiene el dato original (ej. Supabase)
   * @param ttlSeconds Tiempo de vida del dato en segundos
   */
  async getOrSet<T>(key: string, fetcher: () => Promise<T>, ttlSeconds: number = 300): Promise<T> {
    const cached = this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    const value = await fetcher();
    this.set(key, value, ttlSeconds);
    return value;
  }

  /**
   * Obtiene un elemento del caché
   */
  get<T>(key: string): T | null {
    this.periodicCleanup();
    const entry = this.cache.get(key);

    if (!entry) {
      this.missCount++;
      return null;
    }

    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      this.missCount++;
      return null;
    }

    this.hitCount++;
    return entry.value as T;
  }

  /**
   * Guarda un valor en el caché con tiempo de expiración
   */
  set<T>(key: string, value: T, ttlSeconds: number = 300): void {
    if (this.cache.size >= this.maxEntries) {
      // Purgar las 500 entradas más antiguas para evitar saturación
      const keys = Array.from(this.cache.keys()).slice(0, 500);
      keys.forEach(k => this.cache.delete(k));
    }

    this.cache.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  /**
   * Invalida (borra) entradas que coincidan con un patrón o clave exacta
   * Ejemplos: invalidate('products:*') o invalidate('settings:restaurant_settings')
   */
  invalidate(pattern: string | RegExp): number {
    let deletedCount = 0;

    if (typeof pattern === 'string') {
      if (pattern.endsWith('*')) {
        const prefix = pattern.slice(0, -1);
        for (const key of this.cache.keys()) {
          if (key.startsWith(prefix)) {
            this.cache.delete(key);
            deletedCount++;
          }
        }
      } else {
        if (this.cache.delete(pattern)) {
          deletedCount++;
        }
      }
    } else if (pattern instanceof RegExp) {
      for (const key of this.cache.keys()) {
        if (pattern.test(key)) {
          this.cache.delete(key);
          deletedCount++;
        }
      }
    }

    return deletedCount;
  }

  /**
   * Limpia todo el contenido del caché
   */
  clear(): void {
    this.cache.clear();
    this.hitCount = 0;
    this.missCount = 0;
  }

  /**
   * Devuelve estadísticas de uso y rendimiento
   */
  getStats() {
    const totalRequests = this.hitCount + this.missCount;
    const hitRate = totalRequests > 0 ? Math.round((this.hitCount / totalRequests) * 100) : 0;
    return {
      entriesCount: this.cache.size,
      hitCount: this.hitCount,
      missCount: this.missCount,
      hitRate: `${hitRate}%`,
    };
  }

  /**
   * Recolector de basura periódico para purgar entradas caducadas
   */
  private periodicCleanup() {
    const now = Date.now();
    if (now - this.lastCleanup < 60000) return; // Cada 60 segundos
    this.lastCleanup = now;

    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
      }
    }
  }
}

// Instancia global en memoria del servidor
const globalForCache = globalThis as unknown as { memoryCache: MemoryCache };
export const memoryCache = globalForCache.memoryCache || new MemoryCache();
if (process.env.NODE_ENV !== 'production') globalForCache.memoryCache = memoryCache;
