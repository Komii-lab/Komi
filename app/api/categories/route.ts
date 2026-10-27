import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { guardPublicRateLimit } from '@/lib/security/api-guard';

export async function GET(req: Request) {
  try {
    const limited = guardPublicRateLimit(req, 'catalog:categories', 300);
    if (limited) return limited;

    const { searchParams } = new URL(req.url);
    const menuType = searchParams.get('menu_type') || 'all';
    // Solo se refresca con una bandera explícita. El parámetro _t se usaba
    // en cada visita de la tienda e invalidaba toda la caché de categorías.
    const forceRefresh = searchParams.get('refresh') === 'true';
    const tenant = await resolveTenantFromRequest(req);
    const tenantId = tenant.id;
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');

    const cacheKey = `categories:${tenant.slug || tenantId}:${menuType}`;
    if (forceRefresh) {
      memoryCache.invalidate('categories:*');
    }

    const enriched = await memoryCache.getOrSet(
      cacheKey,
      async () => {
        const supabase = createAdminClient();
        let query = supabase
          .from('categories')
          .select('id, name, slug, display_order, is_active, restaurant_id, charges_taper, send_to_kitchen, menu_type')
          .eq('is_active', true);

        if (isDefault) {
          query = query.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
        } else {
          query = query.eq('restaurant_id', tenantId);
        }

        if (menuType !== 'all') {
          query = query.in('menu_type', [menuType, 'ambos']);
        }

        const [catRes, settingsRes] = await Promise.all([
          query.order('display_order', { ascending: true }).order('name', { ascending: true }).limit(300),
          supabase.from('site_settings').select('value').eq('key', 'category_kitchen_settings').maybeSingle(),
        ]);

        if (catRes.error) throw new Error(catRes.error.message);

        const savedOverrides = (settingsRes.data?.value as Record<string, { charges_taper?: boolean; send_to_kitchen?: boolean }>) || {};

        return (catRes.data || []).map((cat: any) => {
          const isBeverage = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino/i.test(
            `${cat.name || ''} ${cat.slug || ''}`
          );
          const override = savedOverrides[cat.id] || savedOverrides[cat.slug] || {};
          const charges_taper =
            cat.charges_taper !== undefined && cat.charges_taper !== null
              ? Boolean(cat.charges_taper)
              : override.charges_taper !== undefined
              ? Boolean(override.charges_taper)
              : !isBeverage;

          const send_to_kitchen =
            cat.send_to_kitchen !== undefined && cat.send_to_kitchen !== null
              ? Boolean(cat.send_to_kitchen)
              : override.send_to_kitchen !== undefined
              ? Boolean(override.send_to_kitchen)
              : !isBeverage;

          return {
            ...cat,
            charges_taper,
            send_to_kitchen,
          };
        });
      },
      600 // 10 minutos de TTL
    );

    return NextResponse.json(
      { data: enriched },
      {
        headers: {
          'Cache-Control': forceRefresh
            ? 'no-store, no-cache, must-revalidate, proxy-revalidate'
            : 'public, s-maxage=300, stale-while-revalidate=1800',
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}
