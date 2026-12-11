import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { checkTenantSubscriptionAccess } from '@/lib/services/subscription-guard';

export async function PUT(req: Request, { params }: { params: Promise<{ ventifyId: string }> }) {
  const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
  if (!auth.authorized) {
    return unauthorizedAdminResponse(auth.error);
  }
  try {
    const { ventifyId } = await params;
    const body = await req.json();
    const supabase = createAdminClient();
    const tenant = await resolveTenantFromRequest(req);
    if (!auth.user?.isSuperAdmin) {
      const subStatus = await checkTenantSubscriptionAccess(tenant);
      if (subStatus.isBlocked) {
        return NextResponse.json(
          {
            error: subStatus.message,
            subscription_blocked: true,
            subscription_status: subStatus.status,
          },
          { status: 403 }
        );
      }
    }
    const url = new URL(req.url);
    const queryRestId = url.searchParams.get('restaurantId') || req.headers.get('x-restaurant-id');
    const isSuperAdmin = (auth.user as any)?.role === 'superadmin';
    let targetRestId = (isSuperAdmin && queryRestId) ? queryRestId : (auth.user?.restaurantId || tenant.id);
    if (targetRestId === 'acc_que_bravazo') {
      targetRestId = '383d5fba-ff21-49f7-9736-0c86a383bdab';
    }

    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ventifyId);

    // 1. Buscar producto existente por id o ventify_id
    let checkQuery = supabase.from('product_mappings').select('*');
    if (isUUID) {
      checkQuery = checkQuery.or(`ventify_id.eq.${ventifyId},id.eq.${ventifyId}`);
    } else {
      checkQuery = checkQuery.eq('ventify_id', ventifyId);
    }
    const { data: existingProd } = await checkQuery.maybeSingle();

    if (existingProd && !isSuperAdmin && targetRestId && existingProd.restaurant_id && existingProd.restaurant_id !== targetRestId) {
      return NextResponse.json({ error: 'Acceso denegado: No tienes permiso para modificar este producto.' }, { status: 403 });
    }

    // 2. Si asigna categoría, validar que pertenezca al mismo restaurante
    if (body.category_id && !isSuperAdmin && targetRestId) {
      const { data: cat } = await supabase.from('categories').select('id, restaurant_id').eq('id', body.category_id).maybeSingle();
      if (cat && cat.restaurant_id && cat.restaurant_id !== targetRestId) {
        return NextResponse.json({ error: 'La categoría seleccionada no pertenece a tu restaurante.' }, { status: 400 });
      }
    }

    const price = body.price !== undefined ? Number(body.price) : (existingProd?.price !== undefined ? Number(existingProd.price) : 0);
    const cost_price = body.cost_price !== undefined ? Number(body.cost_price) : (existingProd?.cost_price !== undefined ? Number(existingProd.cost_price) : 0);
    const suggested_price = body.suggested_price !== undefined ? Number(body.suggested_price) : (existingProd?.suggested_price !== undefined ? Number(existingProd.suggested_price) : 0);
    const barcode = body.barcode !== undefined ? String(body.barcode).trim() : (existingProd?.barcode ? String(existingProd.barcode).trim() : '');

    // Validar código de barras único excluyendo el producto actual
    if (barcode) {
      const restFilter = existingProd?.restaurant_id || targetRestId;
      const { data: existingProducts } = await supabase
        .from('product_mappings')
        .select('id, ventify_id, title, barcode, extra_data')
        .eq('restaurant_id', restFilter);

      if (existingProducts) {
        const duplicate = existingProducts.find((p: any) => {
          if (p.ventify_id === ventifyId || p.id === ventifyId || (existingProd && p.id === existingProd.id)) return false;
          const mainBc = p.barcode?.trim();
          const extraBc = p.extra_data?.barcode?.trim();
          const extraList: string[] = Array.isArray(p.extra_data?.barcode_extras) ? p.extra_data.barcode_extras : [];
          return (
            (mainBc && mainBc.toLowerCase() === barcode.toLowerCase()) ||
            (extraBc && extraBc.toLowerCase() === barcode.toLowerCase()) ||
            extraList.some((c) => c && c.trim().toLowerCase() === barcode.toLowerCase())
          );
        });

        if (duplicate) {
          return NextResponse.json(
            { error: `El código de barras "${barcode}" ya está registrado en el producto "${duplicate.title}". No se permiten códigos repetidos.` },
            { status: 400 }
          );
        }
      }
    }

    // Lógica diferencial de control de stock:
    // Platos preparados/comidas: track_stock = false, stock = null (ilimitado)
    // Bebidas/envasados/tragos: track_stock = true, stock = número
    const isBeverage = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina|cuzque[ñn]a|cusque[ñn]a|pilsen|cristal|corona|heineken|trident|chicle|sublime|triangulo|inka corn|inka chips|lays|pringles|doritos?|chizitos?|tortees|fanta|sprite|coca|inka kola|monster|red bull|powerade|gatorade|san mateo|san luis|cielo|socosani|whisky|ron|vodka|tequila|pisco/i.test(
      `${body.title || existingProd?.title || ''}`
    );

    let track_stock: boolean;
    if (body.track_stock !== undefined && body.track_stock !== null) {
      track_stock = Boolean(body.track_stock);
    } else if (body.stock === null) {
      track_stock = false;
    } else if (existingProd?.extra_data?.track_stock !== undefined && existingProd.extra_data.track_stock !== null) {
      track_stock = Boolean(existingProd.extra_data.track_stock);
    } else if (isBeverage) {
      track_stock = true;
    } else {
      track_stock = false;
    }

    const stock = track_stock 
      ? (body.stock !== undefined && body.stock !== null ? Number(body.stock) : (existingProd?.stock ?? 25))
      : null;

    const send_to_kitchen = body.send_to_kitchen !== undefined ? Boolean(body.send_to_kitchen) : undefined;

    const extra_data = {
      ...(existingProd?.extra_data || {}),
      cost_price,
      suggested_price,
      stock,
      track_stock,
      barcode,
      barcode_extras: body.barcode_extras || existingProd?.extra_data?.barcode_extras || [],
      supplier: body.supplier || existingProd?.extra_data?.supplier || 'General',
      volume_pricing: body.volume_pricing || existingProd?.extra_data?.volume_pricing || [],
      presentations: body.presentations || existingProd?.extra_data?.presentations || [],
      ...(send_to_kitchen !== undefined ? { send_to_kitchen } : {}),
      ...(body.is_addon !== undefined ? { is_addon: Boolean(body.is_addon) } : {}),
      ...(body.available_for_delivery !== undefined ? { available_for_delivery: Boolean(body.available_for_delivery) } : {}),
    };

    const updateData: Record<string, any> = {
      sku: body.sku ?? existingProd?.sku ?? '',
      title: body.title ?? existingProd?.title ?? '',
      price,
      image: body.image ?? existingProd?.image ?? '',
      description: body.description ?? existingProd?.description ?? '',
      display_order: body.display_order ?? existingProd?.display_order ?? 0,
      category_id: body.category_id !== undefined ? (body.category_id || null) : existingProd?.category_id,
      menu_types: body.menu_types || existingProd?.menu_types || ['criollo', 'rapida'],
      is_active: body.is_active !== undefined ? Boolean(body.is_active) : (existingProd?.is_active ?? true),
      is_featured: body.is_featured !== undefined ? Boolean(body.is_featured) : (existingProd?.is_featured ?? false),
      cost_price,
      suggested_price,
      stock,
      barcode,
      extra_data,
      updated_at: new Date().toISOString(),
    };
    if (send_to_kitchen !== undefined) {
      updateData.send_to_kitchen = send_to_kitchen;
    }
    if (body.available_for_delivery !== undefined) {
      updateData.available_for_delivery = Boolean(body.available_for_delivery);
    }

    let data = null;

    if (existingProd) {
      // Actualizar usando la clave primaria 'id' para máxima confiabilidad
      const { data: updated, error } = await supabase
        .from('product_mappings')
        .update(updateData)
        .eq('id', existingProd.id)
        .select()
        .maybeSingle();

      if (error) {
        // En caso de que send_to_kitchen o available_for_delivery no existan en la tabla física
        delete updateData.send_to_kitchen;
        delete updateData.available_for_delivery;

        const fallback = await supabase
          .from('product_mappings')
          .update(updateData)
          .eq('id', existingProd.id)
          .select()
          .maybeSingle();

        if (fallback.error) {
          console.error('Error updating product_mapping:', fallback.error);
          return NextResponse.json({ error: fallback.error.message }, { status: 500 });
        }
        data = fallback.data;
      } else {
        data = updated;
      }
    } else {
      // Si no existe, crear o hacer upsert
      const upsertPayload = {
        ventify_id: ventifyId,
        restaurant_id: targetRestId,
        ...updateData,
      };
      const { data: inserted, error: insertError } = await supabase
        .from('product_mappings')
        .upsert(upsertPayload, { onConflict: 'ventify_id' })
        .select()
        .single();

      if (insertError) {
        console.error('Error upserting product_mapping:', insertError);
        return NextResponse.json({ error: insertError.message }, { status: 500 });
      }
      data = inserted;
    }

    // Persistir configuración de despacho a cocina en site_settings para máxima robustez
    if (send_to_kitchen !== undefined) {
      try {
        const { data: currentSettings } = await supabase
          .from('site_settings')
          .select('value')
          .eq('key', 'product_kitchen_settings')
          .maybeSingle();

        const currentMap = (currentSettings?.value as Record<string, boolean>) || {};
        currentMap[ventifyId] = send_to_kitchen;
        if (data?.id) {
          currentMap[data.id] = send_to_kitchen;
        }
        if (body.title) {
          currentMap[body.title.trim().toLowerCase()] = send_to_kitchen;
        }

        await supabase.from('site_settings').upsert({
          key: 'product_kitchen_settings',
          value: currentMap,
          updated_at: new Date().toISOString(),
        });
      } catch (settingsErr) {
        console.warn('Could not save product_kitchen_settings in site_settings:', settingsErr);
      }
    }

    memoryCache.invalidate('products:*');
    memoryCache.invalidate('products:catalog:*');

    return NextResponse.json({ data }, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      }
    });
  } catch (err: any) {
    console.error('Server error in PUT product-mappings:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ ventifyId: string }> }) {
  const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
  if (!auth.authorized) {
    return unauthorizedAdminResponse(auth.error);
  }
  try {
    const { ventifyId } = await params;
    const url = new URL(req.url);
    const queryRestId = url.searchParams.get('restaurantId') || req.headers.get('x-restaurant-id');
    const tenant = await resolveTenantFromRequest(req);
    if (!auth.user?.isSuperAdmin) {
      const subStatus = await checkTenantSubscriptionAccess(tenant);
      if (subStatus.isBlocked) {
        return NextResponse.json(
          {
            error: subStatus.message,
            subscription_blocked: true,
            subscription_status: subStatus.status,
          },
          { status: 403 }
        );
      }
    }
    const isSuperAdmin = (auth.user as any)?.role === 'superadmin';
    let targetRestId = (isSuperAdmin && queryRestId) ? queryRestId : (auth.user?.restaurantId || tenant.id);
    if (targetRestId === 'acc_que_bravazo') {
      targetRestId = '383d5fba-ff21-49f7-9736-0c86a383bdab';
    }

    const supabase = createAdminClient();
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ventifyId);

    // 1. Validar que el producto pertenezca al restaurante
    let checkQuery = supabase.from('product_mappings').select('id, ventify_id, restaurant_id');
    if (isUUID) {
      checkQuery = checkQuery.or(`ventify_id.eq.${ventifyId},id.eq.${ventifyId}`);
    } else {
      checkQuery = checkQuery.eq('ventify_id', ventifyId);
    }
    const { data: existingProd } = await checkQuery.maybeSingle();

    if (!existingProd) {
      return NextResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
    }

    if (!isSuperAdmin && targetRestId && existingProd.restaurant_id && existingProd.restaurant_id !== targetRestId) {
      return NextResponse.json({ error: 'Acceso denegado: No tienes permiso para eliminar este producto.' }, { status: 403 });
    }

    const { error } = await supabase.from('product_mappings').delete().eq('id', existingProd.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    memoryCache.invalidate('products:*');
    memoryCache.invalidate('products:catalog:*');
    return NextResponse.json({ success: true }, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      }
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
