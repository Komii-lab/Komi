import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { guardPublicRateLimit } from '@/lib/security/api-guard';
import { safeImageSrc } from '@/lib/image-utils';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-restaurant-id',
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders,
  });
}

export async function GET(req: Request) {
  try {
    const limited = guardPublicRateLimit(req, 'catalog:products', 300);
    if (limited) return limited;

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
          .select('id, ventify_id, sku, title, price, image, category_id, restaurant_id, display_order, is_active, is_featured, stock, menu_types, description, send_to_kitchen, is_addon, available_for_delivery, extra_data')
          .eq('is_active', true);

        let categoriesQuery = supabase
          .from('categories')
          .select('id, name, slug, display_order, is_active, restaurant_id, charges_taper, send_to_kitchen')
          .eq('is_active', true);

        if (isDefault) {
          productsQuery = productsQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
          categoriesQuery = categoriesQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
        } else {
          productsQuery = productsQuery.eq('restaurant_id', tenantId);
          categoriesQuery = categoriesQuery.eq('restaurant_id', tenantId);
        }

        const [productsRes, categoriesRes, settingsRes, productSettingsRes] = await Promise.all([
          productsQuery
            .order('display_order', { ascending: true })
            .order('created_at', { ascending: false })
            .limit(1000),
          categoriesQuery
            .order('display_order', { ascending: true })
            .limit(300),
          supabase
            .from('site_settings')
            .select('value')
            .eq('key', 'category_kitchen_settings')
            .maybeSingle(),
          supabase
            .from('site_settings')
            .select('value')
            .eq('key', 'product_kitchen_settings')
            .maybeSingle(),
        ]);

        if (productsRes.error) {
          console.error('Error fetching products from DB:', productsRes.error);
          return [];
        }

        const rawProducts = productsRes.data || [];

        const savedOverrides = (settingsRes.data?.value as Record<string, { charges_taper?: boolean; send_to_kitchen?: boolean }>) || {};
        const savedProductOverrides = (productSettingsRes.data?.value as Record<string, boolean>) || {};

        const categoriesMap = new Map((categoriesRes.data || []).map((c: any) => {
          const isBeverage = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack/i.test(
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
          const titleLower = String(item.title || '').trim().toLowerCase();
          const isBarOrSnack = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina|cuzque[ñn]a|cusque[ñn]a|pilsen|cristal|corona|heineken|trident|chicle|sublime|triangulo|inka corn|inka chips|lays|pringles|doritos?|chizitos?|tortees|fanta|sprite|coca|inka kola|monster|red bull|powerade|gatorade|san mateo|san luis|cielo|socosani|whisky|ron|vodka|tequila|pisco/i.test(
            `${catName} ${catSlug || ''} ${item.title || ''}`
          );

          const charges_taper =
            cat?.charges_taper !== undefined
              ? Boolean(cat.charges_taper)
              : !isBarOrSnack;

          // 1. Prioridad: Overrides explícitos por producto (site_settings)
          const productOverride =
            savedProductOverrides[item.id] !== undefined
              ? savedProductOverrides[item.id]
              : item.ventify_id && savedProductOverrides[item.ventify_id] !== undefined
              ? savedProductOverrides[item.ventify_id]
              : savedProductOverrides[titleLower] !== undefined
              ? savedProductOverrides[titleLower]
              : undefined;

          let send_to_kitchen: boolean;
          if (productOverride !== undefined) {
            send_to_kitchen = Boolean(productOverride);
          } else if (item.send_to_kitchen !== undefined && item.send_to_kitchen !== null) {
            send_to_kitchen = Boolean(item.send_to_kitchen);
          } else if (extra.send_to_kitchen !== undefined && extra.send_to_kitchen !== null) {
            send_to_kitchen = Boolean(extra.send_to_kitchen);
          } else if (isBarOrSnack) {
            // Si es bebida, cerveza, snack o golosina sin configuración explícita, siempre es despacho directo
            send_to_kitchen = false;
          } else if (cat?.send_to_kitchen !== undefined && cat?.send_to_kitchen !== null) {
            send_to_kitchen = Boolean(cat.send_to_kitchen);
          } else {
            send_to_kitchen = true;
          }

          const is_addon =
            item.is_addon !== undefined
              ? Boolean(item.is_addon)
              : extra.is_addon !== undefined
              ? Boolean(extra.is_addon)
              : Boolean(
                  (catName || '').toLowerCase().includes('adicional') ||
                  (catName || '').toLowerCase().includes('salsa') ||
                  (catName || '').toLowerCase().includes('extra') ||
                  titleLower.startsWith('adicional') ||
                  titleLower.startsWith('salsa adicional')
                );

          const available_for_delivery =
            item.available_for_delivery !== undefined && item.available_for_delivery !== null
              ? Boolean(item.available_for_delivery)
              : extra.available_for_delivery !== undefined && extra.available_for_delivery !== null
              ? Boolean(extra.available_for_delivery)
              : true;

          // Lógica diferencial de stock:
          // Platos preparados de cocina: track_stock = false, stock = null (ilimitado)
          // Bebidas, envasados y snacks: track_stock = true, stock = número
          let track_stock: boolean;
          if (extra.track_stock !== undefined && extra.track_stock !== null) {
            track_stock = Boolean(extra.track_stock);
          } else if (item.stock === null) {
            track_stock = false;
          } else if (isBarOrSnack) {
            track_stock = true;
          } else {
            track_stock = false;
          }

          const stock = track_stock
            ? (item.stock !== undefined && item.stock !== null ? Number(item.stock) : 25)
            : null;

          return {
            id: item.ventify_id || item.id,
            sku: item.sku || item.ventify_id || item.id,
            title: item.title,
            price: Number(item.price || 0),
            // Nunca devolver base64 en el catálogo público: una sola imagen
            // inline puede convertir una respuesta de 30 KB en 7 MB.
            image: safeImageSrc(item.image, '/logo_que_bravazo.png'),
            category: catName,
            category_id: item.category_id || null,
            category_slug: catSlug,
            charges_taper,
            send_to_kitchen,
            is_addon,
            available_for_delivery,
            description: item.description || '',
            track_stock,
            stock,
            featured: Boolean(item.is_featured),
            isMenuDelDia: Boolean(item.is_featured),
            minPrice: Number(item.price || 0) * 0.5,
            is_active: true,
            menu_types: item.menu_types || ['criollo', 'rapida'],
          };
        });
      },
      120 // 2 minutos de TTL en caché de memoria
    );

    return NextResponse.json(
      { data: products },
      {
        status: 200,
        headers: {
          ...corsHeaders,
          'Cache-Control': forceRefresh
            ? 'no-store, no-cache, must-revalidate, proxy-revalidate'
            : 'public, s-maxage=60, stale-while-revalidate=300',
        },
      }
    );
  } catch (error: any) {
    console.error('Error in /api/products:', error);
    return NextResponse.json({ data: [] }, { status: 200, headers: corsHeaders });
  }
}
