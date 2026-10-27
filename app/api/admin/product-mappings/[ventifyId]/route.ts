import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';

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
    const targetRestId = auth.user?.restaurantId || tenant.id;

    const price = body.price !== undefined ? Number(body.price) : 0;
    const cost_price = body.cost_price !== undefined ? Number(body.cost_price) : 0;
    const suggested_price = body.suggested_price !== undefined ? Number(body.suggested_price) : 0;
    const stock = body.stock !== undefined ? Number(body.stock) : 25;
    const barcode = body.barcode !== undefined ? String(body.barcode).trim() : '';

    // Validar código de barras único excluyendo el producto actual
    if (barcode) {
      const { data: existingProducts } = await supabase
        .from('product_mappings')
        .select('id, ventify_id, title, barcode, extra_data')
        .eq('restaurant_id', targetRestId);

      if (existingProducts) {
        const duplicate = existingProducts.find((p: any) => {
          if (p.ventify_id === ventifyId || p.id === ventifyId) return false;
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

    const send_to_kitchen = body.send_to_kitchen !== undefined ? Boolean(body.send_to_kitchen) : undefined;

    const extra_data = {
      cost_price,
      suggested_price,
      stock,
      barcode,
      barcode_extras: body.barcode_extras || [],
      supplier: body.supplier || 'General',
      volume_pricing: body.volume_pricing || [],
      presentations: body.presentations || [],
      ...(send_to_kitchen !== undefined ? { send_to_kitchen } : {}),
      ...(body.is_addon !== undefined ? { is_addon: Boolean(body.is_addon) } : {}),
      ...(body.available_for_delivery !== undefined ? { available_for_delivery: Boolean(body.available_for_delivery) } : {}),
    };

    const updateData: Record<string, any> = {
      sku: body.sku ?? '',
      title: body.title ?? '',
      price,
      image: body.image ?? '',
      description: body.description ?? '',
      display_order: body.display_order ?? 0,
      category_id: body.category_id || null,
      menu_types: body.menu_types || ['criollo', 'rapida'],
      is_active: body.is_active !== undefined ? Boolean(body.is_active) : true,
      is_featured: body.is_featured !== undefined ? Boolean(body.is_featured) : false,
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

    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ventifyId);
    const isSuperAdmin = (auth.user as any)?.role === 'superadmin';

    // 1. Validar que el producto pertenezca al restaurante antes de editar
    let checkQuery = supabase.from('product_mappings').select('id, ventify_id, restaurant_id');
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

    // Intentar actualizar con todas las columnas
    let query = supabase.from('product_mappings').update(updateData);
    if (isUUID) {
      query = query.or(`ventify_id.eq.${ventifyId},id.eq.${ventifyId}`);
    } else {
      query = query.eq('ventify_id', ventifyId);
    }
    if (!isSuperAdmin && targetRestId) {
      query = query.eq('restaurant_id', targetRestId);
    }

    let { data, error } = await query.select().maybeSingle();

    if (error) {
      // Reintentar sin las columnas no migradas si no están en la tabla, pero conservando extra_data
      delete updateData.send_to_kitchen;
      delete updateData.available_for_delivery;

      let fallbackQuery = supabase.from('product_mappings').update(updateData);
      if (isUUID) {
        fallbackQuery = fallbackQuery.or(`ventify_id.eq.${ventifyId},id.eq.${ventifyId}`);
      } else {
        fallbackQuery = fallbackQuery.eq('ventify_id', ventifyId);
      }

      let fallback = await fallbackQuery.select().maybeSingle();

      if (fallback.error) {
        // Si aún falla por columnas adicionales no migradas, quitar columnas opcionales
        delete updateData.cost_price;
        delete updateData.suggested_price;
        delete updateData.stock;
        delete updateData.barcode;
        delete updateData.extra_data;

        let minimalQuery = supabase.from('product_mappings').update(updateData);
        if (isUUID) {
          minimalQuery = minimalQuery.or(`ventify_id.eq.${ventifyId},id.eq.${ventifyId}`);
        } else {
          minimalQuery = minimalQuery.eq('ventify_id', ventifyId);
        }
        fallback = await minimalQuery.select().maybeSingle();
      }

      if (fallback.error) {
        console.error('Error updating product_mapping:', fallback.error);
        return NextResponse.json({ error: fallback.error.message }, { status: 500 });
      }
      data = fallback.data;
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

    // Si no existió registro para actualizar, hacer upsert
    if (!data) {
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
      memoryCache.invalidate('products:*');
      return NextResponse.json({ data: inserted });
    }

    memoryCache.invalidate('products:*');
    return NextResponse.json({ data });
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
    const tenant = await resolveTenantFromRequest(req);
    const targetRestId = auth.user?.restaurantId || tenant.id;
    const isSuperAdmin = (auth.user as any)?.role === 'superadmin';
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

    let deleteQuery = supabase.from('product_mappings').delete();
    if (isUUID) {
      deleteQuery = deleteQuery.or(`ventify_id.eq.${ventifyId},id.eq.${ventifyId}`);
    } else {
      deleteQuery = deleteQuery.eq('ventify_id', ventifyId);
    }
    if (!isSuperAdmin && targetRestId) {
      deleteQuery = deleteQuery.eq('restaurant_id', targetRestId);
    }

    const { error } = await deleteQuery;

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    memoryCache.invalidate('products:*');
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
