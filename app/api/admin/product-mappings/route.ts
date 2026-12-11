import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { getTenantPlanLimits } from '@/lib/services/plan-limits';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-restaurant-id, x-account-id',
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders,
  });
}

export async function GET(req: Request) {
  const rl = checkRateLimit(req, { group: 'admin:products:read', limit: 120 });
  if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

  const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
  if (!auth.authorized) {
    return NextResponse.json(
      { ok: false, error: auth.error || 'No autorizado' },
      { status: 401, headers: corsHeaders }
    );
  }

  const tenant = await resolveTenantFromRequest(req);
  const tenantId = tenant.id;
  const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');

  const supabase = createAdminClient();

  let productsQuery = supabase
    .from('product_mappings')
    .select('*');

  let categoriesQuery = supabase
    .from('categories')
    .select('id, name, slug')
    .eq('is_active', true);

  if (isDefault) {
    productsQuery = productsQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
    categoriesQuery = categoriesQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
  } else {
    productsQuery = productsQuery.eq('restaurant_id', tenantId);
    categoriesQuery = categoriesQuery.eq('restaurant_id', tenantId);
  }

  const [mappingsRes, categoriesRes] = await Promise.all([
    productsQuery
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false })
      .limit(1000),
    categoriesQuery
      .order('display_order', { ascending: true })
      .limit(300),
  ]);

  if (mappingsRes.error) {
    return NextResponse.json({ error: mappingsRes.error.message }, { status: 500 });
  }

  const categories = categoriesRes.data || [];
  const categoriesMap = new Map(categories.map((c: any) => [c.id, c]));

  let rawProducts = mappingsRes.data || [];

  if (!isDefault) {
    // Si existen productos de prueba generados en el registro, limpiarlos automáticamente para que el restaurante empiece limpio
    const dummyProductIds = rawProducts
      .filter((p: any) => p.title === 'Plato Especial de la Casa' || p.title === 'Bebida Refrescante Natural 1 Lt')
      .map((p: any) => p.id);

    if (dummyProductIds.length > 0) {
      await supabase
        .from('product_mappings')
        .delete()
        .in('id', dummyProductIds);

      await supabase
        .from('categories')
        .delete()
        .eq('restaurant_id', tenantId)
        .in('name', ['Platos Principales', 'Bebidas & Refrescos']);

      rawProducts = rawProducts.filter((p: any) => !dummyProductIds.includes(p.id));
      const cleanCategories = (categoriesRes.data || []).filter(
        (c: any) => !['Platos Principales', 'Bebidas & Refrescos'].includes(c.name)
      );
      categories.length = 0;
      categories.push(...cleanCategories);
      memoryCache.invalidate('products:*');
      memoryCache.invalidate('categories:*');
    }
  }

  // Si la tabla estuviera vacía, sembrar productos iniciales de muestra ÚNICAMENTE para el restaurante por defecto (Qué Bravazo)
  if (isDefault && rawProducts.length === 0 && categories.length > 0) {
    const firstCatId = categories[0].id;
    const defaultSample = [
      {
        ventify_id: 'prod-001',
        sku: 'Bebidas-008',
        title: 'Agua Cielo 2.5 lt',
        price: 4.0,
        cost_price: 2.2,
        suggested_price: 4.5,
        stock: 14,
        barcode: '775012345678',
        image: 'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=600&auto=format&fit=crop&q=80',
        description: 'Agua mineral sin gas presentación familiar 2.5 Litros.',
        category_id: firstCatId,
        menu_types: ['criollo', 'rapida'],
        is_active: true,
        is_featured: false,
      },
      {
        ventify_id: 'prod-002',
        sku: 'Bebidas-003',
        title: 'Agua Cielo 625 ml',
        price: 1.7,
        cost_price: 0.9,
        suggested_price: 2.0,
        stock: 999,
        barcode: '775012345679',
        image: 'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=600&auto=format&fit=crop&q=80',
        description: 'Agua mineral personal 625 ml.',
        category_id: firstCatId,
        menu_types: ['criollo', 'rapida'],
        is_active: true,
        is_featured: false,
      },
      {
        ventify_id: 'prod-003',
        sku: 'Fri-001',
        title: 'Alitas BBQ con papas fritas',
        price: 15.0,
        cost_price: 7.5,
        suggested_price: 16.0,
        stock: 0,
        barcode: '775098765432',
        image: 'https://images.unsplash.com/photo-1527477396000-e27163b481c2?w=600&auto=format&fit=crop&q=80',
        description: 'Alitas crujientes bañadas en salsa BBQ con papas fritas doradas.',
        category_id: firstCatId,
        menu_types: ['rapida'],
        is_active: true,
        is_featured: true,
      },
      {
        ventify_id: 'prod-004',
        sku: 'Ham-007',
        title: 'Alitas Buffalo con papas fritas',
        price: 15.0,
        cost_price: 7.8,
        suggested_price: 16.5,
        stock: 29,
        barcode: '775098765433',
        image: 'https://images.unsplash.com/photo-1567620832903-9fc6debc209f?w=600&auto=format&fit=crop&q=80',
        description: 'Alitas picantes estilo buffalo con papas fritas y cremas.',
        category_id: firstCatId,
        menu_types: ['rapida'],
        is_active: true,
        is_featured: true,
      },
      {
        ventify_id: 'prod-005',
        sku: 'Fri-11',
        title: 'Salchipapa BRAVAZO',
        price: 15.0,
        cost_price: 6.5,
        suggested_price: 16.0,
        stock: 18,
        barcode: '775098765434',
        image: 'https://images.unsplash.com/photo-1585238342024-78d387f4a707?w=600&auto=format&fit=crop&q=80',
        description: 'Generosa porción de papas amarillas crocantes con salchicha ahumada y huevo frito.',
        category_id: firstCatId,
        menu_types: ['rapida'],
        is_active: true,
        is_featured: true,
      },
      {
        ventify_id: 'prod-006',
        sku: 'Snack-002',
        title: 'Trident Chicle fresa',
        price: 2.0,
        cost_price: 1.1,
        suggested_price: 2.5,
        stock: 50,
        barcode: '775098765435',
        image: 'https://images.unsplash.com/photo-1582058091505-f87a2e55a40f?w=600&auto=format&fit=crop&q=80',
        description: 'Goma de mascar sabor fresa sin azúcar.',
        category_id: firstCatId,
        menu_types: ['rapida'],
        is_active: true,
        is_featured: false,
      }
    ];

    try {
      const { data: seeded } = await supabase
        .from('product_mappings')
        .insert(defaultSample)
        .select();
      if (seeded) rawProducts = seeded;
    } catch {}
  }

  const products = rawProducts.map((p: any) => {
    const cat = p.category_id ? categoriesMap.get(p.category_id) : null;
    const extra = p.extra_data || {};
    const isBeverageOrSnack = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina/i.test(
      `${cat?.name || ''} ${p.title || ''}`
    );
    const send_to_kitchen =
      p.send_to_kitchen !== undefined && p.send_to_kitchen !== null
        ? Boolean(p.send_to_kitchen)
        : extra.send_to_kitchen !== undefined && extra.send_to_kitchen !== null
        ? Boolean(extra.send_to_kitchen)
        : cat?.send_to_kitchen !== undefined && cat?.send_to_kitchen !== null
        ? Boolean(cat.send_to_kitchen)
        : !isBeverageOrSnack;

    const explicitTrackStock = extra.track_stock !== undefined
      ? Boolean(extra.track_stock)
      : (p.track_stock !== undefined ? Boolean(p.track_stock) : undefined);
    const track_stock = explicitTrackStock !== undefined
      ? explicitTrackStock
      : (p.stock === null ? false : isBeverageOrSnack);

    const stock = track_stock
      ? (p.stock !== null && p.stock !== undefined ? Number(p.stock) : Number(extra.stock ?? 25))
      : null;

    return {
      id: p.id,
      ventify_id: p.ventify_id || p.id,
      sku: p.sku || '',
      title: p.title || '',
      price: Number(p.price || 0),
      cost_price: Number(p.cost_price ?? extra.cost_price ?? 0),
      suggested_price: Number(p.suggested_price ?? extra.suggested_price ?? 0),
      stock,
      track_stock,
      barcode: p.barcode || extra.barcode || '',
      barcode_extras: extra.barcode_extras || [],
      supplier: extra.supplier || 'General',
      presentations: extra.presentations || [],
      volume_pricing: extra.volume_pricing || [],
      image: p.image || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80',
      description: p.description || '',
      category_id: p.category_id || null,
      category_name: cat?.name || 'Sin categoría',
      category_slug: cat?.slug || null,
      original_category: cat?.name || 'General',
      display_order: p.display_order ?? 0,
      menu_types: p.menu_types || ['criollo', 'rapida'],
      is_active: p.is_active ?? true,
      is_featured: p.is_featured ?? false,
      send_to_kitchen,
      charges_taper: cat?.charges_taper !== undefined && cat?.charges_taper !== null
        ? Boolean(cat.charges_taper)
        : !isBeverageOrSnack,
      taper_price: Number(cat?.taper_price ?? 1),
      is_addon: p.is_addon !== undefined
        ? Boolean(p.is_addon)
        : extra.is_addon !== undefined
        ? Boolean(extra.is_addon)
        : Boolean(
            (cat?.name || '').toLowerCase().includes('adicional') ||
            (cat?.name || '').toLowerCase().includes('salsa') ||
            (cat?.name || '').toLowerCase().includes('extra') ||
            (p.title || '').toLowerCase().startsWith('adicional') ||
            (p.title || '').toLowerCase().startsWith('salsa adicional')
          ),
      available_for_delivery: p.available_for_delivery !== undefined && p.available_for_delivery !== null
        ? Boolean(p.available_for_delivery)
        : extra.available_for_delivery !== undefined && extra.available_for_delivery !== null
        ? Boolean(extra.available_for_delivery)
        : true,
      is_mapped: !!p.category_id,
    };
  });

  const planInfo = await getTenantPlanLimits(tenant);

  return NextResponse.json({
    products,
    total: products.length,
    categories,
    plan: planInfo,
  }, {
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}

export async function POST(req: Request) {
  const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
  if (!auth.authorized) {
    return NextResponse.json(
      { ok: false, error: auth.error || 'No autorizado' },
      { status: 401, headers: corsHeaders }
    );
  }
  try {
    const body = await req.json();
    const supabase = createAdminClient();

    const items = Array.isArray(body) ? body : [body];

    const tenant = await resolveTenantFromRequest(req);
    const isSuperAdmin = (auth.user as any)?.role === 'superadmin' || Boolean(auth.user?.isSuperAdmin);
    let targetRestId = isSuperAdmin ? (tenant.id || auth.user?.restaurantId) : (auth.user?.restaurantId || tenant.id);
    if (!targetRestId || targetRestId === 'acc_que_bravazo') {
      targetRestId = '383d5fba-ff21-49f7-9736-0c86a383bdab';
    }

    // Validar estado de la suscripción (bloqueo si cancelada, pausada o vencida)
    const planInfo = await getTenantPlanLimits(tenant);
    if (planInfo.subscription?.isBlocked && !isSuperAdmin) {
      return NextResponse.json(
        {
          error: planInfo.subscription.message || 'La suscripción del restaurante no está activa. Regulariza tu membresía para continuar realizando cambios.',
          subscription_blocked: true,
        },
        { status: 403 }
      );
    }

    // Validar límite de productos según el Plan SaaS (SuperAdmin exento)
    if (!isSuperAdmin && planInfo.limits.productsLimitType === 'hard' && planInfo.limits.maxProducts > 0) {
      const { count } = await supabase
        .from('product_mappings')
        .select('*', { count: 'exact', head: true })
        .eq('restaurant_id', targetRestId)
        .eq('is_active', true);

      const currentCount = count || 0;
      if (currentCount + items.length > planInfo.limits.maxProducts) {
        return NextResponse.json(
          {
            error: `Límite de plan excedido: Tu plan "${planInfo.planName}" permite un máximo de ${planInfo.limits.maxProducts} productos en carta (actualmente tienes ${currentCount}). Para agregar más productos, actualiza a un plan superior (ej: Pro).`,
          },
          { status: 403 }
        );
      }
    }

    // Validar códigos de barra únicos dentro del restaurante
    const incomingBarcodes: string[] = [];
    const seenIncomingBarcodes = new Set<string>();
    for (const item of items) {
      const barcode = typeof item?.barcode === 'string' ? item.barcode.trim() : '';
      if (!barcode) continue;
      const normalized = barcode.toLowerCase();
      if (seenIncomingBarcodes.has(normalized)) {
        return NextResponse.json(
          { error: `El código de barras "${barcode}" está duplicado en la solicitud. No se permiten códigos repetidos.` },
          { status: 400 }
        );
      }
      seenIncomingBarcodes.add(normalized);
      incomingBarcodes.push(barcode);
    }

    if (incomingBarcodes.length > 0) {
      const { data: existingProducts } = await supabase
        .from('product_mappings')
        .select('id, title, barcode, extra_data')
        .eq('restaurant_id', targetRestId)
        .limit(5000);

      if (existingProducts) {
        const existingBarcodeMap = new Map<string, string>();
        const registerBarcode = (raw: unknown, title: string) => {
          if (typeof raw !== 'string') return;
          const normalized = raw.trim().toLowerCase();
          if (normalized && !existingBarcodeMap.has(normalized)) {
            existingBarcodeMap.set(normalized, title);
          }
        };

        const typedProducts = existingProducts as Array<{
          id: string;
          title: string | null;
          barcode: string | null;
          extra_data: { barcode?: unknown; barcode_extras?: unknown } | null;
        }>;

        for (const p of typedProducts) {
          const title = p.title || '';
          registerBarcode(p.barcode, title);
          registerBarcode(p.extra_data?.barcode, title);
          if (Array.isArray(p.extra_data?.barcode_extras)) {
            for (const extraCode of p.extra_data.barcode_extras) {
              registerBarcode(extraCode, title);
            }
          }
        }

        for (const barcode of incomingBarcodes) {
          const existingTitle = existingBarcodeMap.get(barcode.toLowerCase());
          if (existingTitle !== undefined) {
            return NextResponse.json(
              { error: `El código de barras "${barcode}" ya está registrado en el producto "${existingTitle}". No se permiten códigos repetidos.` },
              { status: 400 }
            );
          }
        }
      }
    }

    // Validar que las categorías asignadas pertenezcan al mismo restaurante
    if (!isSuperAdmin && targetRestId) {
      const categoryIds = items.map((i: any) => i.category_id).filter(Boolean);
      if (categoryIds.length > 0) {
        const { data: validCats } = await supabase
          .from('categories')
          .select('id, restaurant_id')
          .in('id', categoryIds);
        const validCatMap = new Map((validCats || []).map((c: any) => [c.id, c.restaurant_id]));
        for (const catId of categoryIds) {
          const catRestId = validCatMap.get(catId);
          if (catRestId && catRestId !== targetRestId) {
            return NextResponse.json(
              { error: 'Una o más categorías seleccionadas no pertenecen a tu restaurante.' },
              { status: 400 }
            );
          }
        }
      }
    }

    const records = items.map((item: any, index: number) => {
      const generatedId = crypto.randomUUID();
      const sku = item.sku?.trim() || `SKU-${Math.floor(1000 + Math.random() * 9000)}`;
      const price = item.price !== undefined ? Number(item.price) : 0;
      const cost_price = item.cost_price !== undefined ? Number(item.cost_price) : 0;
      const suggested_price = item.suggested_price !== undefined ? Number(item.suggested_price) : 0;
      const barcode = item.barcode?.trim() || '';

      const isBeverageOrSnack = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina/i.test(
        item.title || ''
      );
      const send_to_kitchen =
        item.send_to_kitchen !== undefined && item.send_to_kitchen !== null
          ? Boolean(item.send_to_kitchen)
          : !isBeverageOrSnack;

      // track_stock explícito o inferido: bebidas/gaseosas true, comidas preparadas false
      const track_stock = item.track_stock !== undefined
        ? Boolean(item.track_stock)
        : (item.stock !== undefined && item.stock !== null ? Boolean(isBeverageOrSnack) : isBeverageOrSnack);

      // Si no controla stock (comidas), el stock es null en base de datos
      const stock = track_stock
        ? (item.stock !== undefined && item.stock !== null ? Math.max(0, Number(item.stock)) : 25)
        : null;

      const extra_data = {
        cost_price,
        suggested_price,
        stock,
        track_stock,
        barcode,
        barcode_extras: item.barcode_extras || [],
        supplier: item.supplier || 'General',
        volume_pricing: item.volume_pricing || [],
        presentations: item.presentations || [],
        send_to_kitchen,
        is_addon: item.is_addon !== undefined ? Boolean(item.is_addon) : false,
        available_for_delivery: item.available_for_delivery !== undefined ? Boolean(item.available_for_delivery) : true,
      };

      const isUUIDCategory = item.category_id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(item.category_id));
      const category_id = isUUIDCategory ? item.category_id : null;

      return {
        ventify_id: item.ventify_id || generatedId,
        sku,
        title: item.title?.trim() || 'Nuevo Producto',
        price,
        image: item.image?.trim() || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80',
        description: item.description?.trim() || '',
        category_id,
        restaurant_id: targetRestId,
        display_order: item.display_order !== undefined ? Number(item.display_order) : index,
        menu_types: item.menu_types && item.menu_types.length > 0 ? item.menu_types : ['criollo', 'rapida'],
        is_active: item.is_active !== undefined ? Boolean(item.is_active) : true,
        is_featured: item.is_featured !== undefined ? Boolean(item.is_featured) : false,
        cost_price,
        suggested_price,
        stock,
        barcode,
        send_to_kitchen,
        extra_data,
      };
    });

    const { data, error } = await supabase
      .from('product_mappings')
      .insert(records)
      .select();

    if (error) {
      // Si falla por columnas que no existen todavía, reintentar sin las columnas nuevas pero PRESERVANDO restaurant_id
      const fallbackRecords = records.map((r: any) => ({
        ventify_id: r.ventify_id,
        sku: r.sku,
        title: r.title,
        price: r.price,
        image: r.image,
        description: r.description,
        category_id: r.category_id,
        restaurant_id: targetRestId,
        display_order: r.display_order,
        menu_types: r.menu_types,
        is_active: r.is_active,
        is_featured: r.is_featured,
      }));

      const { data: fbData, error: fbError } = await supabase
        .from('product_mappings')
        .insert(fallbackRecords)
        .select();

      if (fbError) {
        return NextResponse.json({ error: fbError.message }, { status: 500, headers: corsHeaders });
      }
      memoryCache.invalidate('products:*');
      return NextResponse.json(
        { success: true, data: Array.isArray(body) ? fbData : fbData[0] },
        { status: 201, headers: corsHeaders }
      );
    }

    memoryCache.invalidate('products:*');
    return NextResponse.json({
      success: true,
      data: Array.isArray(body) ? data : data[0],
    }, { status: 201, headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500, headers: corsHeaders });
  }
}
