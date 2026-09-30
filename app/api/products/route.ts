import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';

export async function GET(req: Request) {
  try {
    const tenant = await resolveTenantFromRequest(req);
    const tenantId = tenant.id;
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');

    const cacheKey = `products:catalog:${tenant.slug || tenantId}`;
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

        return (productsRes.data || []).map((item: any) => {
          const cat = item.category_id ? categoriesMap.get(item.category_id) : null;
          const catName = cat?.name || 'Otros';
          const catSlug = cat?.slug || null;

          const titleOrCatBeverage = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino/i.test(
            `${catName} ${catSlug || ''} ${item.title || ''}`
          );

          const charges_taper =
            cat?.charges_taper !== undefined
              ? Boolean(cat.charges_taper)
              : !titleOrCatBeverage;

          const send_to_kitchen =
            cat?.send_to_kitchen !== undefined
              ? Boolean(cat.send_to_kitchen)
              : !titleOrCatBeverage;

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
      300 // 5 minutos de TTL
    );

    return NextResponse.json(
      { data: products },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
        },
      }
    );
  } catch (error: any) {
    console.error('Error in /api/products:', error);
    return NextResponse.json({ data: [] }, { status: 200 });
  }
}
