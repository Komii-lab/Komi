// lib/tenant-resolver.ts
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { verifySecureToken } from '@/lib/security/token';

export interface ResolvedTenant {
  id: string;
  name: string;
  slug: string;
  phone?: string;
  email?: string;
  address?: string;
  logo_url?: string;
  banner_url?: string;
  plan?: string;
  is_default?: boolean;
}

const DEFAULT_FALLBACK: ResolvedTenant = {
  id: '383d5fba-ff21-49f7-9736-0c86a383bdab',
  name: '¡Qué Bravazo! Restobar & Grill',
  slug: 'quebravazo',
  phone: '51946826535',
  email: 'contacto@quebravazo.pe',
  address: 'Urb. Los Jardines de San Andrés Mz C-A Lt 05, Pisco, Ica',
  logo_url: '/logo_que_bravazo.png',
  banner_url: '/Fondo restaurante.png',
  plan: 'pro',
  is_default: true,
};

let isDemoSeededLocally = false;
let seedingPromise: Promise<void> | null = null;

export async function ensureDemoRestaurantsSeeded(): Promise<void> {
  if (isDemoSeededLocally) return;
  const isSeeded = memoryCache.get('system:demo_restaurants_seeded');
  if (isSeeded) {
    isDemoSeededLocally = true;
    return;
  }

  if (!seedingPromise) {
    seedingPromise = (async () => {
      try {
        const supabase = createAdminClient();
        const { data: cevicheProd } = await supabase
          .from('product_mappings')
          .select('id')
          .eq('ventify_id', 'arr-prod-001')
          .maybeSingle();

        if (!cevicheProd) {
          console.log('[TenantResolver] Real demo products missing from database, running seed now...');
          const { runRestaurantSeed } = await import('@/lib/seed-restaurants');
          await runRestaurantSeed();
        }
        memoryCache.set('system:demo_restaurants_seeded', true, 86400 * 7);
        isDemoSeededLocally = true;
      } catch (err) {
        console.warn('[TenantResolver] Auto-seed check error:', err);
      } finally {
        seedingPromise = null;
      }
    })();
  }
  await seedingPromise;
}

/**
 * Obtiene un restaurante por su slug desde Supabase (con caché en memoria)
 */
export async function getTenantBySlugFromDb(slug: string): Promise<ResolvedTenant | null> {
  const rawClean = (slug || '').toLowerCase().trim();
  if (!rawClean) return null;

  const slugAliases: Record<string, string> = {
    'acc_el_bajonero': 'el-bajonero',
    'acc_arrecife_marino': 'el-arrecife',
    'acc_rincon_criollo': 'el-rincon-criollo',
    'acc_que_bravazo': 'quebravazo',
  };
  const cleanSlug = slugAliases[rawClean] || (rawClean.startsWith('acc_') ? rawClean.replace(/^acc_/, '').replace(/_/g, '-') : rawClean);

  return memoryCache.getOrSet(
    `tenant:slug:${cleanSlug}`,
    async () => {
      try {
        const supabase = createAdminClient();
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanSlug);
        let query = supabase
          .from('restaurants')
          .select('id, name, slug, phone, email, address, logo_url, banner_url, plan');

        if (isUuid) {
          query = query.eq('id', cleanSlug);
        } else {
          query = query.eq('slug', cleanSlug);
        }

        const { data, error } = await query.maybeSingle();

        if (error || !data) {
          const { DEMO_TENANTS } = await import('@/lib/tenant');
          const matchDemo = DEMO_TENANTS.find(t => t.slug === cleanSlug || t.id === cleanSlug);
          if (matchDemo) {
            return {
              id: matchDemo.id,
              name: matchDemo.name,
              slug: matchDemo.slug,
              phone: matchDemo.phone || '',
              email: matchDemo.email || '',
              address: matchDemo.address || '',
              logo_url: matchDemo.logo_url || '',
              banner_url: matchDemo.banner_url || '',
              plan: matchDemo.plan || 'pro',
              is_default: matchDemo.slug === 'quebravazo',
            };
          }

          // Si el slug es quebravazo y no está en la tabla, devolver el fallback
          if (cleanSlug === 'quebravazo' || cleanSlug === 'demo') {
            return DEFAULT_FALLBACK;
          }
          return null;
        }

        return {
          id: data.id,
          name: data.name,
          slug: data.slug,
          phone: data.phone || '',
          email: data.email || '',
          address: data.address || '',
          logo_url: data.logo_url || '',
          banner_url: data.banner_url || '',
          plan: data.plan || 'pro',
          is_default: data.slug === 'quebravazo',
        };
      } catch (e) {
        console.error('Error fetching tenant by slug:', e);
        return cleanSlug === 'quebravazo' ? DEFAULT_FALLBACK : null;
      }
    },
    600
  );
}

/**
 * Obtiene un restaurante por su ID (UUID) o slug desde Supabase
 */
export async function getTenantByIdOrSlug(idOrSlug: string): Promise<ResolvedTenant | null> {
  const clean = (idOrSlug || '').trim();
  if (!clean) return null;

  return memoryCache.getOrSet(
    `tenant:id:${clean}`,
    async () => {
      try {
        const supabase = createAdminClient();

        const slugAliases: Record<string, string> = {
          'acc_el_bajonero': 'el-bajonero',
          'acc_arrecife_marino': 'el-arrecife',
          'acc_rincon_criollo': 'el-rincon-criollo',
          'acc_que_bravazo': 'quebravazo',
        };
        const normalizedTarget = slugAliases[clean] || (clean.startsWith('acc_') ? clean.replace(/^acc_/, '').replace(/_/g, '-') : clean);
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(normalizedTarget);

        let query = supabase.from('restaurants').select('id, name, slug, phone, email, address, logo_url, banner_url, plan');

        if (isUuid) {
          query = query.eq('id', normalizedTarget);
        } else {
          query = query.eq('slug', normalizedTarget.toLowerCase());
        }

        const { data, error } = await query.maybeSingle();
        if (error || !data) {
          const { DEMO_TENANTS } = await import('@/lib/tenant');
          const matchDemo = DEMO_TENANTS.find(t => t.slug === normalizedTarget || t.id === normalizedTarget);
          if (matchDemo) {
            return {
              id: matchDemo.id,
              name: matchDemo.name,
              slug: matchDemo.slug,
              phone: matchDemo.phone || '',
              email: matchDemo.email || '',
              address: matchDemo.address || '',
              logo_url: matchDemo.logo_url || '',
              banner_url: matchDemo.banner_url || '',
              plan: matchDemo.plan || 'pro',
              is_default: matchDemo.slug === 'quebravazo',
            };
          }

          if (clean === 'acc_que_bravazo' || clean === 'quebravazo') {
            return DEFAULT_FALLBACK;
          }
          return null;
        }

        return {
          id: data.id,
          name: data.name,
          slug: data.slug,
          phone: data.phone || '',
          email: data.email || '',
          address: data.address || '',
          logo_url: data.logo_url || '',
          banner_url: data.banner_url || '',
          plan: data.plan || 'pro',
          is_default: data.slug === 'quebravazo',
        };
      } catch (e) {
        console.error('Error fetching tenant by id/slug:', e);
        return null;
      }
    },
    600
  );
}

/**
 * Obtiene el restaurante por defecto (¡Qué Bravazo!)
 */
export async function getDefaultTenant(): Promise<ResolvedTenant> {
  const fromDb = await getTenantBySlugFromDb('quebravazo');
  return fromDb || DEFAULT_FALLBACK;
}

/**
 * Resuelve el restaurante adecuado inspeccionando los parámetros de la petición:
 * 1. Parámetro query 'slug' o 'storeSlug' (ej: tienda pública /t/[slug])
 * 2. Parámetro query 'accountId' o 'restaurantId'
 * 3. Encabezados 'x-account-id' o 'x-restaurant-id'
 * 4. Token de sesión (cookie 'session' o header Authorization: Bearer ...)
 * 5. Fallback al restaurante por defecto (¡Qué Bravazo!)
 */
export async function resolveTenantFromRequest(req: Request): Promise<ResolvedTenant> {
  try {
    const url = new URL(req.url);

    // Aislamiento multi-tenant: en rutas privadas el tenant SIEMPRE se deriva del
    // token firmado, nunca de parámetros/headers controlados por el cliente.
    // (Un usuario autenticado no puede leer datos de otro restaurante cambiando ?slug=)
    const isPrivateApi = /^\/api\/(admin|waiter|chef|invoices|owner|cashier|tenant)\b/i.test(url.pathname);
    if (isPrivateApi) {
      const cookieHeader0 = req.headers.get('cookie') || '';
      const authHeader0 = req.headers.get('authorization') || '';
      let token0: string | null = null;
      if (authHeader0.startsWith('Bearer ')) token0 = authHeader0.substring(7).trim();
      if (!token0) {
        const m = cookieHeader0.match(/(?:^|;\s*)session=([^;]+)/);
        if (m) token0 = decodeURIComponent(m[1]);
      }
      if (token0) {
        const payload0 = verifySecureToken(token0);
        // El superadmin puede inspeccionar cualquier tenant vía parámetros.
        const isSuper0 = Boolean(payload0?.isSuperAdmin || payload0?.role === 'superadmin');
        if (payload0 && !isSuper0) {
          const sid = payload0.restaurantId || payload0.accountId || payload0.tenantId;
          if (sid) {
            const tenant = await getTenantByIdOrSlug(sid);
            if (tenant) return tenant;
          }
          if (payload0.storeSlug) {
            const tenant = await getTenantBySlugFromDb(payload0.storeSlug);
            if (tenant) return tenant;
          }
        }
      }
    }

    const slugParam = url.searchParams.get('slug') || url.searchParams.get('storeSlug');
    if (slugParam) {
      const tenant = await getTenantBySlugFromDb(slugParam);
      if (tenant) return tenant;
    }

    const idParam = url.searchParams.get('restaurantId') || url.searchParams.get('accountId');
    const headerId = req.headers.get('x-restaurant-id') || req.headers.get('x-account-id');
    const targetId = idParam || headerId;
    if (targetId) {
      const tenant = await getTenantByIdOrSlug(targetId);
      if (tenant) return tenant;
    }

    // Comprobar cookies del cliente (active_store_slug / active_account_id)
    const cookieHeader = req.headers.get('cookie') || '';
    const cookieSlug = cookieHeader.match(/active_store_slug=([^;]+)/)?.[1];
    if (cookieSlug) {
      const decodedSlug = decodeURIComponent(cookieSlug).trim();
      if (decodedSlug) {
        const tenant = await getTenantBySlugFromDb(decodedSlug);
        if (tenant) return tenant;
      }
    }
    const cookieAccId = cookieHeader.match(/active_account_id=([^;]+)/)?.[1];
    if (cookieAccId) {
      const decodedAccId = decodeURIComponent(cookieAccId).trim();
      if (decodedAccId) {
        const tenant = await getTenantByIdOrSlug(decodedAccId);
        if (tenant) return tenant;
      }
    }

    // Comprobar token en sesión
    const authHeader = req.headers.get('authorization') || '';
    let token: string | null = null;
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    }
    if (!token) {
      const match = cookieHeader.match(/session=([^;]+)/);
      if (match) token = decodeURIComponent(match[1]);
    }
    if (token) {
      const payload = verifySecureToken(token);
      const sessionRestId = payload?.restaurantId || payload?.accountId || payload?.tenantId;
      if (sessionRestId) {
        const tenant = await getTenantByIdOrSlug(sessionRestId);
        if (tenant) return tenant;
      }
      if (payload?.storeSlug) {
        const tenant = await getTenantBySlugFromDb(payload.storeSlug);
        if (tenant) return tenant;
      }
    }
  } catch (e) {
    console.error('Error resolving tenant from request:', e);
  }

  return getDefaultTenant();
}
