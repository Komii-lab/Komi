import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';

export async function GET(req: Request) {
  try {
    const tenant = await resolveTenantFromRequest(req);
    const tenantId = tenant.id;
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');

    const { searchParams } = new URL(req.url);
    const forceRefresh = searchParams.get('refresh') === 'true';

    const cacheKey = `products:catalog:${tenant.slug || tenantId}`;
    if (forceRefresh) {
      memoryCache.invalidate(cacheKey);
    }

    const products = await memoryCache.getOrSet(
      cacheKey,
      async () => {
        const supabase = createAdminClient();

        let productsQuery = supabase
          .from('product_mappings')
          .select('*')
          .eq('is_active', true);

        let categoriesQuery = supabase
          .from('categories')
          .select('*')
          .eq('is_active', true);

        if (isDefault) {
          productsQuery = productsQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
          categoriesQuery = categoriesQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
        } else {
          productsQuery = productsQuery.eq('restaurant_id', tenantId);
          categoriesQuery = categoriesQuery.eq('restaurant_id', tenantId);
        }

        const [productsRes, categoriesRes, settingsRes] = await Promise.all([
          productsQuery
            .order('display_order', { ascending: true })
            .order('created_at', { ascending: false }),
          categoriesQuery
            .order('display_order', { ascending: true }),
          supabase
            .from('site_settings')
            .select('value')
            .eq('key', 'category_kitchen_settings')
            .maybeSingle(),
        ]);

        if (productsRes.error) {
          console.error('Error fetching products from DB:', productsRes.error);
          return [];
        }

        let rawProducts = productsRes.data || [];
        if (!isDefault) {
          const dummyTitles = ['Plato Especial de la Casa', 'Bebida Refrescante Natural 1 Lt'];
          const dummyProducts = rawProducts.filter((p: any) => dummyTitles.includes(p.title));
          if (dummyProducts.length > 0) {
            const dummyIds = dummyProducts.map((p: any) => p.id);
            await supabase.from('product_mappings').delete().in('id', dummyIds);
            await supabase.from('categories').delete().eq('restaurant_id', tenantId).in('name', ['Platos Principales', 'Bebidas & Refrescos']);
            rawProducts = rawProducts.filter((p: any) => !dummyIds.includes(p.id));
          }
        }

        const savedOverrides = (settingsRes.data?.value as Record<string, { charges_taper?: boolean; send_to_kitchen?: boolean }>) || {};

        const categoriesMap = new Map((categoriesRes.data || []).map((c: any) => {
          const isBeverage = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino/i.test(
            `${c.name || ''} ${c.slug || ''}`
          );
          const override = savedOverrides[c.id] || savedOverrides[c.slug] || {};
          const charges_taper =
            c.charges_taper !== undefined && c.charges_taper !== null
              ? Boolean(c.charges_taper)
              : override.charges_taper !== undefined
              ? Boolean(override.charges_taper)
              : !isBeverage;

          const send_to_kitchen =
            c.send_to_kitchen !== undefined && c.send_to_kitchen !== null
              ? Boolean(c.send_to_kitchen)
              : override.send_to_kitchen !== undefined
              ? Boolean(override.send_to_kitchen)
              : !isBeverage;

          return [c.id, { ...c, charges_taper, send_to_kitchen }];
        }));

        return rawProducts.map((item: any) => {
          const cat = item.category_id ? categoriesMap.get(item.category_id) : null;
          const catName = cat?.name || 'Otros';
          const catSlug = cat?.slug || null;

          const extra = item.extra_data || {};
          const isBarOrSnack = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina/i.test(
            `${catName} ${catSlug || ''} ${item.title || ''}`
          );

          const charges_taper =
            cat?.charges_taper !== undefined
              ? Boolean(cat.charges_taper)
              : !isBarOrSnack;

          const send_to_kitchen =
            item.send_to_kitchen !== undefined && item.send_to_kitchen !== null
              ? Boolean(item.send_to_kitchen)
              : extra.send_to_kitchen !== undefined && extra.send_to_kitchen !== null
              ? Boolean(extra.send_to_kitchen)
              : cat?.send_to_kitchen !== undefined && cat?.send_to_kitchen !== null
              ? Boolean(cat.send_to_kitchen)
              : !isBarOrSnack;

          return {
            id: item.ventify_id || item.id,
            sku: item.sku || item.ventify_id || item.id,
            title: item.title,
            price: Number(item.price || 0),
            image: item.image || '/logo-que-bravazo.png',
            category: catName,
            category_id: item.category_id || null,
            category_slug: catSlug,
            charges_taper,
            send_to_kitchen,
            description: item.description || '',
            stock: item.stock !== undefined && item.stock !== null ? Number(item.stock) : 50,
            featured: Boolean(item.is_featured),
            isMenuDelDia: Boolean(item.is_featured),
            minPrice: Number(item.price || 0) * 0.5,
            is_active: true,
            menu_types: item.menu_types || ['criollo', 'rapida'],
          };
        });
      },
      60 // 1 minuto de TTL en caché de memoria
    );

    return NextResponse.json(
      { data: products },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0',
        },
      }
    );
  } catch (error: any) {
    console.error('Error in /api/products:', error);
    return NextResponse.json({ data: [] }, { status: 200 });
  }
}
