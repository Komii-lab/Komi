import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest, getTenantBySlugFromDb, getDefaultTenant } from '@/lib/tenant-resolver';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

// Claves que la tienda pública / landing necesita leer sin sesión.
// Cualquier otra clave (SUNAT, pagos, módulos, listados completos) exige sesión.
const PUBLIC_SETTINGS_KEYS = new Set([
  'komi_store_settings',
  'restaurant_settings',
  'homepage',
  'daily_menu',
  'komi_payment_methods_settings',
]);

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const key = searchParams.get('key');

    const isPublicRead = Boolean(key && PUBLIC_SETTINGS_KEYS.has(key));
    if (isPublicRead) {
      const rl = checkRateLimit(req, { group: 'settings:public', limit: 120 });
      if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);
    } else {
      const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef', 'cashier', 'staff'] });
      if (!auth.authorized) return unauthorizedAdminResponse(auth.error);
    }

    const tenant = isPublicRead
      ? (await getTenantBySlugFromDb(
          (searchParams.get('slug') || searchParams.get('storeSlug') || req.headers.get('x-restaurant-id') || '').trim()
        ) || await getDefaultTenant())
      : await resolveTenantFromRequest(req);

    const explicitSlug = (searchParams.get('slug') || searchParams.get('storeSlug') || req.headers.get('x-restaurant-id') || req.headers.get('x-account-id') || '').trim().toLowerCase();
    const effectiveSlug = (explicitSlug && explicitSlug !== 'quebravazo') ? explicitSlug : (tenant.slug || tenant.id || 'default');

    const cacheKey = `settings:${effectiveSlug}:${key || 'all'}`;
    const result = await memoryCache.getOrSet(
      cacheKey,
      async () => {
        const supabase = createAdminClient();

        if (key) {
          const targetSlug = (explicitSlug && explicitSlug !== 'quebravazo') ? explicitSlug : (!tenant.is_default ? (tenant.slug || tenant.id) : null);

          if (targetSlug && targetSlug !== 'quebravazo') {
            const tenantKey = `${key}_${targetSlug}`;
            const { data: tenantData } = await supabase
              .from('site_settings')
              .select('value')
              .eq('key', tenantKey)
              .maybeSingle();

            if (tenantData?.value !== undefined && tenantData?.value !== null) {
              const val = { ...tenantData.value };
              // Sanitizar datos fiscales contaminados de Que Bravazo si es otro tenant
              if (key === 'restaurant_sunat_settings') {
                if (val.nombreComercial === 'Que Bravazo! Restobar' || val.nombreComercial === 'QUEBRAVAZO!') {
                  val.nombreComercial = tenant.name && tenant.slug === targetSlug ? tenant.name : '';
                }
                if (val.razonSocial === 'QUE BRAVAZO RESTOBAR S.A.C.' || val.razonSocial === 'QUE BRAVAZO RESTOBAR') {
                  val.razonSocial = tenant.name && tenant.slug === targetSlug ? tenant.name : '';
                }
                if (val.ruc === '20608945123' || val.ruc === '10410018531') {
                  val.ruc = '';
                }
                if (val.direccion === 'Urb. Los Jardines de San Andrés, Pisco, Ica' || val.direccion === 'URB. LOS JARDINES DE SAN ANDRÉS MZ C-A LT 5') {
                  val.direccion = tenant.slug === targetSlug ? (tenant.address || '') : '';
                }
              }

              // Sanitizar logo contaminado de Que Bravazo si es otro tenant
              if (val.logo_url) {
                const l = String(val.logo_url).toLowerCase();
                if (l.includes('1790382184144') || l.includes('logo_que_bravazo') || l.includes('que-bravazo-logo') || l.includes('que_bravazo')) {
                  val.logo_url = '';
                }
              }

              // Si restaurant_settings no tiene logo, intentar traerlo de komi_store_settings
              if (!val.logo_url && key === 'restaurant_settings') {
                const { data: storeData } = await supabase
                  .from('site_settings')
                  .select('value')
                  .eq('key', `komi_store_settings_${targetSlug}`)
                  .maybeSingle();
                const sLogo = storeData?.value?.logo_url;
                if (sLogo && typeof sLogo === 'string') {
                  const sl = sLogo.toLowerCase();
                  if (!sl.includes('1790382184144') && !sl.includes('logo_que_bravazo') && !sl.includes('que_bravazo')) {
                    val.logo_url = sLogo;
                  }
                }
              }

              // Si komi_store_settings no tiene logo, intentar traerlo de restaurant_settings
              if (!val.logo_url && key === 'komi_store_settings') {
                const { data: restData } = await supabase
                  .from('site_settings')
                  .select('value')
                  .eq('key', `restaurant_settings_${targetSlug}`)
                  .maybeSingle();
                const rLogo = restData?.value?.logo_url;
                if (rLogo && typeof rLogo === 'string') {
                  const rl = rLogo.toLowerCase();
                  if (!rl.includes('1790382184144') && !rl.includes('logo_que_bravazo') && !rl.includes('que_bravazo')) {
                    val.logo_url = rLogo;
                  }
                }
              }
              if (key === 'komi_store_settings') {
                const { data: modSetting } = await supabase
                  .from('site_settings')
                  .select('value')
                  .eq('key', 'komi_saas_account_modules')
                  .maybeSingle();
                const modulesMap = modSetting?.value || {};
                const tMod = modulesMap[targetSlug] || (tenant.id ? modulesMap[tenant.id] : undefined);
                if (tMod?.has_online_store !== undefined) {
                  val.has_online_store = Boolean(tMod.has_online_store);
                  if (!tMod.has_online_store) val.isOpen = false;
                }
              }

              return { value: val };
            }

            // Fallback limpio para el inquilino cuando aún no ha guardado en site_settings
            if (key === 'restaurant_settings' || key === 'komi_store_settings') {
              const otherKey = key === 'restaurant_settings' ? `komi_store_settings_${targetSlug}` : `restaurant_settings_${targetSlug}`;
              const { data: otherData } = await supabase
                .from('site_settings')
                .select('value')
                .eq('key', otherKey)
                .maybeSingle();
              let fallbackLogo = '';
              if (otherData?.value?.logo_url) {
                const ol = String(otherData.value.logo_url).toLowerCase();
                if (!ol.includes('1790382184144') && !ol.includes('logo_que_bravazo') && !ol.includes('que_bravazo')) {
                  fallbackLogo = otherData.value.logo_url;
                }
              }

              return {
                value: {
                  name: tenant.name && tenant.slug === targetSlug ? tenant.name : targetSlug,
                  slug: targetSlug,
                  phone: tenant.slug === targetSlug ? (tenant.phone || '') : '',
                  whatsapp: tenant.slug === targetSlug ? (tenant.phone || '') : '',
                  address: tenant.slug === targetSlug ? (tenant.address || '') : '',
                  logo_url: fallbackLogo,
                  banner_url: tenant.slug === targetSlug ? (tenant.banner_url || '/menú.webp') : '/menú.webp',
                  description: `Bienvenido a nuestro catálogo oficial. Haz tus pedidos por delivery o para llevar.`,
                  deliveryCost: 5.0,
                  allowDelivery: true,
                  allowTakeaway: true,
                  isOpen: true,
                }
              };
            }

            if (key === 'komi_payment_methods_settings') {
              // NUNCA devolver el Yape/Plin global de Qué Bravazo a otro restaurante
              const cleanPhone = (tenant.slug === targetSlug ? (tenant.phone || '') : '').replace(/\D/g, '');
              return {
                value: {
                  methods: [
                    { id: 'efectivo', name: 'Efectivo', type: 'efectivo', enabled: true, commission: 0, commissionRule: 'negocio', reportCategory: 'efectivo' },
                    { id: 'yape', name: 'Yape', type: 'digital', enabled: Boolean(cleanPhone), commission: 0, phoneOrHolder: cleanPhone, commissionRule: 'negocio', reportCategory: 'digital' },
                    { id: 'plin', name: 'Plin', type: 'digital', enabled: false, commission: 0, phoneOrHolder: cleanPhone, commissionRule: 'negocio', reportCategory: 'digital' },
                    { id: 'transferencia', name: 'Transferencia', type: 'digital', enabled: false, commission: 0, phoneOrHolder: '', commissionRule: 'negocio', reportCategory: 'digital' },
                    { id: 'tarjeta', name: 'Tarjeta / CULQI', type: 'terminal_pos', enabled: true, provider: 'Culqi', commission: 4, terminalName: 'CULQI', commissionRule: 'negocio', reportCategory: 'tarjeta' },
                    { id: 'mixto', name: 'Mixto', type: 'mixto', enabled: true, commission: 0, commissionRule: 'negocio', reportCategory: 'tarjeta' },
                    { id: 'creditos', name: 'Créditos', type: 'creditos', enabled: false, commission: 0, commissionRule: 'negocio', reportCategory: 'creditos' },
                  ],
                  allowMixed: true,
                  allowFastSale: true,
                  defaultMethod: 'Efectivo',
                },
              };
            }

            return { value: null };
          }

          const { data, error } = await supabase
            .from('site_settings')
            .select('value')
            .eq('key', key)
            .single();

          if (error && error.code !== 'PGRST116') {
            throw new Error(error.message);
          }

          let returnVal = data?.value ?? null;
          if (returnVal && key === 'komi_store_settings') {
            const { data: modSetting } = await supabase
              .from('site_settings')
              .select('value')
              .eq('key', 'komi_saas_account_modules')
              .maybeSingle();
            const modulesMap = modSetting?.value || {};
            const qMod = modulesMap['quebravazo'] || modulesMap['3d3d5fba-ff21-49f7-9736-9c05a303bdab'];
            if (qMod?.has_online_store !== undefined) {
              returnVal = {
                ...returnVal,
                has_online_store: Boolean(qMod.has_online_store),
                ...(qMod.has_online_store === false ? { isOpen: false } : {}),
              };
            }
          }

          return { value: returnVal };
        }

        const { data, error } = await supabase
          .from('site_settings')
          .select('*')
          .order('key')
          .limit(500);

        if (error) throw new Error(error.message);
        return { data };
      },
      key === 'komi_store_settings' || key === 'restaurant_settings' ? 30 : 60
    );

    return NextResponse.json(result, {
      headers: isPublicRead
        ? {
            // La configuración pública cambia poco; 30 s de CDN evita una
            // consulta a Supabase por cada visita sin volverla obsoleta.
            'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
          }
        : {
            'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
            'Pragma': 'no-cache',
            'Expires': '0',
          },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const { key, value } = body;

    if (!key) {
      return NextResponse.json({ error: 'key is required' }, { status: 400 });
    }

    const allowedRoles = key === 'daily_menu' ? ['owner', 'admin', 'superadmin', 'chef'] : ['owner', 'admin', 'superadmin'];
    const auth = await verifyAdminAuth(req, { allowedRoles });
    if (!auth.authorized) {
      return unauthorizedAdminResponse(auth.error);
    }

    const tenant = await resolveTenantFromRequest(req);
    const isSuperAdmin = (auth.user as any)?.role === 'superadmin';
    const url = new URL(req.url);

    let targetSlug: string | null = null;
    if (isSuperAdmin) {
      const explicitSlug = (
        url.searchParams.get('slug') ||
        url.searchParams.get('storeSlug') ||
        req.headers.get('x-restaurant-id') ||
        req.headers.get('x-account-id') ||
        value?.slug ||
        ''
      ).trim().toLowerCase();
      targetSlug = (explicitSlug && explicitSlug !== 'quebravazo')
        ? explicitSlug
        : (!tenant.is_default && tenant.slug ? tenant.slug : null);
    } else {
      // Para usuarios normales (owner, admin, etc.), targetSlug está ESTRICTAMENTE vinculado a su token
      targetSlug = (!tenant.is_default && tenant.slug) ? tenant.slug : null;
    }

    const targetKey = (targetSlug && !key.endsWith(`_${targetSlug}`))
      ? `${key}_${targetSlug}`
      : key;

    // Sanitizar logo contaminado de Que Bravazo en PUT para otros inquilinos
    if (targetSlug && targetSlug !== 'quebravazo' && value && typeof value === 'object' && value.logo_url) {
      const l = String(value.logo_url).toLowerCase();
      if (l.includes('1790382184144') || l.includes('logo_que_bravazo') || l.includes('que-bravazo-logo') || l.includes('que_bravazo')) {
        value.logo_url = '';
      }
    }

    // Sanitizar datos fiscales contaminados de Que Bravazo en PUT para otros inquilinos
    if (targetSlug && targetSlug !== 'quebravazo' && key === 'restaurant_sunat_settings' && value && typeof value === 'object') {
      if (value.nombreComercial === 'Que Bravazo! Restobar' || value.nombreComercial === 'QUEBRAVAZO!') {
        value.nombreComercial = tenant.name && tenant.slug === targetSlug ? tenant.name : '';
      }
      if (value.razonSocial === 'QUE BRAVAZO RESTOBAR S.A.C.' || value.razonSocial === 'QUE BRAVAZO RESTOBAR') {
        value.razonSocial = tenant.name && tenant.slug === targetSlug ? tenant.name : '';
      }
      if (value.ruc === '20608945123' || value.ruc === '10410018531') {
        value.ruc = '';
      }
      if (value.direccion === 'Urb. Los Jardines de San Andrés, Pisco, Ica' || value.direccion === 'URB. LOS JARDINES DE SAN ANDRÉS MZ C-A LT 5') {
        value.direccion = tenant.slug === targetSlug ? (tenant.address || '') : '';
      }
    }

    const supabase = createAdminClient();

    const upsertPayload: Record<string, any> = { key: targetKey, value };
    if (tenant.id) {
      upsertPayload.restaurant_id = tenant.id;
    }

    const { data, error } = await supabase
      .from('site_settings')
      .upsert(upsertPayload, { onConflict: 'key' })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Sincronizar bidireccionalmente el logo válido entre restaurant_settings y komi_store_settings
    if (targetSlug && targetSlug !== 'quebravazo' && value && typeof value === 'object' && value.logo_url) {
      const otherKey = key === 'komi_store_settings'
        ? `restaurant_settings_${targetSlug}`
        : (key === 'restaurant_settings' ? `komi_store_settings_${targetSlug}` : null);
      if (otherKey) {
        try {
          const { data: otherData } = await supabase
            .from('site_settings')
            .select('value')
            .eq('key', otherKey)
            .maybeSingle();
          if (otherData?.value) {
            const otherVal = { ...otherData.value, logo_url: value.logo_url, updated_at: new Date().toISOString() };
            await supabase.from('site_settings').update({ value: otherVal }).eq('key', otherKey);
          }
        } catch (syncErr) {
          console.warn('Could not auto-sync logo to other setting:', syncErr);
        }
      }
    }

    // Invalidar caché de configuraciones de forma reactiva
    memoryCache.invalidate('settings:*');
    memoryCache.invalidate('cash-shift:*');
    if (key.includes('category') || key.includes('kitchen') || key.includes('restaurant')) {
      memoryCache.invalidate('products:*');
      memoryCache.invalidate('categories:*');
    }

    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
