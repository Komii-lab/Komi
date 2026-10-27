import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
  if (!auth.authorized) {
    return unauthorizedAdminResponse(auth.error);
  }
  try {
    const { id } = await params;
    const body = await req.json();
    const tenant = await resolveTenantFromRequest(req);
    const isSuperAdmin = (auth.user as any)?.role === 'superadmin';
    const supabase = createAdminClient();

    // 1. Validar que la categoría exista y pertenezca al tenant del usuario
    const { data: existingCat, error: fetchErr } = await supabase
      .from('categories')
      .select('id, restaurant_id')
      .eq('id', id)
      .maybeSingle();

    if (!existingCat) {
      return NextResponse.json({ error: 'Categoría no encontrada' }, { status: 404 });
    }

    if (!isSuperAdmin && existingCat.restaurant_id && existingCat.restaurant_id !== tenant.id) {
      return NextResponse.json({ error: 'Acceso denegado: No tienes permiso para modificar esta categoría.' }, { status: 403 });
    }

    const update: Record<string, any> = {};
    if (body.name !== undefined) update.name = body.name;
    if (body.slug !== undefined) update.slug = body.slug;
    if (body.description !== undefined) update.description = body.description;
    if (body.display_order !== undefined) update.display_order = body.display_order;
    if (body.is_active !== undefined) update.is_active = body.is_active;
    if (body.menu_type !== undefined) update.menu_type = body.menu_type;
    if (body.image !== undefined) update.image = body.image;

    let hasColumnSupport = true;
    const fullUpdate = { ...update };
    if (body.charges_taper !== undefined) fullUpdate.charges_taper = body.charges_taper;
    if (body.send_to_kitchen !== undefined) fullUpdate.send_to_kitchen = body.send_to_kitchen;

    let query = supabase.from('categories').update(fullUpdate).eq('id', id);
    if (!isSuperAdmin && tenant.id) {
      query = query.eq('restaurant_id', tenant.id);
    }
    let { data, error } = await query.select().single();

    if (error && (error.message.includes('column') || error.code === '42703')) {
      hasColumnSupport = false;
      let retryQuery = supabase.from('categories').update(update).eq('id', id);
      if (!isSuperAdmin && tenant.id) {
        retryQuery = retryQuery.eq('restaurant_id', tenant.id);
      }
      const retry = await retryQuery.select().single();
      data = retry.data;
      error = retry.error;
    }

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Si la tabla no tiene las columnas directamente o hubo fallback, persistir en site_settings aislado por tenant
    if (body.charges_taper !== undefined || body.send_to_kitchen !== undefined) {
      try {
        const kitchenKey = tenant.slug ? `category_kitchen_settings_${tenant.slug}` : 'category_kitchen_settings';
        const { data: currentSettings } = await supabase
          .from('site_settings')
          .select('value')
          .eq('key', kitchenKey)
          .maybeSingle();

        const currentMap = (currentSettings?.value as Record<string, any>) || {};
        currentMap[id] = {
          ...(currentMap[id] || {}),
          ...(body.charges_taper !== undefined ? { charges_taper: body.charges_taper } : {}),
          ...(body.send_to_kitchen !== undefined ? { send_to_kitchen: body.send_to_kitchen } : {}),
        };

        await supabase
          .from('site_settings')
          .upsert({ key: kitchenKey, value: currentMap, restaurant_id: tenant.id || null }, { onConflict: 'key' });
      } catch (saveErr) {
        console.warn('Error saving category override settings', saveErr);
      }
    }

    // Invalidar caché reactivamente
    memoryCache.invalidate('categories:*');
    memoryCache.invalidate('products:*');

    return NextResponse.json({
      data: {
        ...data,
        ...(body.charges_taper !== undefined ? { charges_taper: body.charges_taper } : {}),
        ...(body.send_to_kitchen !== undefined ? { send_to_kitchen: body.send_to_kitchen } : {}),
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
  if (!auth.authorized) {
    return unauthorizedAdminResponse(auth.error);
  }
  try {
    const { id } = await params;
    const tenant = await resolveTenantFromRequest(req);
    const isSuperAdmin = (auth.user as any)?.role === 'superadmin';
    const supabase = createAdminClient();

    // 1. Validar que la categoría pertenezca al tenant antes de borrar
    const { data: existingCat } = await supabase
      .from('categories')
      .select('id, restaurant_id')
      .eq('id', id)
      .maybeSingle();

    if (!existingCat) {
      return NextResponse.json({ error: 'Categoría no encontrada' }, { status: 404 });
    }

    if (!isSuperAdmin && existingCat.restaurant_id && existingCat.restaurant_id !== tenant.id) {
      return NextResponse.json({ error: 'Acceso denegado: No tienes permiso para eliminar esta categoría.' }, { status: 403 });
    }

    let delQuery = supabase.from('categories').delete().eq('id', id);
    if (!isSuperAdmin && tenant.id) {
      delQuery = delQuery.eq('restaurant_id', tenant.id);
    }
    const { error } = await delQuery;

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    // Invalidar caché reactivamente
    memoryCache.invalidate('categories:*');
    memoryCache.invalidate('products:*');
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
