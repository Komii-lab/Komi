import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';

export async function GET(req: Request) {
  try {
    const tenant = await resolveTenantFromRequest(req);
    const tenantId = tenant.id;
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');

    const { searchParams } = new URL(req.url);
    const paid = searchParams.get('paid');
    const archived = searchParams.get('archived');
    const waiterId = searchParams.get('waiter_id');
    const waiterName = searchParams.get('waiter_name');

    const supabase = createAdminClient();

    // Obtener los IDs de los usuarios que pertenecen a este restaurante
    const { data: restUsers } = await supabase
      .from('admin_users')
      .select('id')
      .eq('restaurant_id', tenantId);

    const userIds = (restUsers || []).map((u: any) => u.id);

    let ordersData: any[] = [];
    let success = false;

    // Intento 1: Filtrar usando restaurant_id (si la columna existe en waiter_orders)
    try {
      let query = supabase
        .from('waiter_orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (paid === 'true') query = query.eq('payment_status', 'paid');
      if (archived === 'true') query = query.eq('archived', true);
      else if (archived === 'false') query = query.eq('archived', false);

      if (waiterId && waiterName) {
        query = query.or(`waiter_id.eq.${waiterId},waiter_name.ilike.%${waiterName}%`);
      } else if (waiterId) {
        query = query.eq('waiter_id', waiterId);
      } else if (waiterName) {
        query = query.ilike('waiter_name', `%${waiterName}%`);
      }

      if (!isDefault) {
        if (userIds.length > 0) {
          query = query.or(`restaurant_id.eq.${tenantId},waiter_id.in.(${userIds.join(',')})`);
        } else {
          query = query.eq('restaurant_id', tenantId);
        }
      } else {
        query = query.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
      }

      const { data, error } = await query;
      if (!error && data) {
        ordersData = data;
        success = true;
      }
    } catch {}

    // Fallback: Si no existe la columna restaurant_id en waiter_orders, aislar por los usuarios del restaurante
    if (!success) {
      let fallbackQuery = supabase
        .from('waiter_orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (paid === 'true') fallbackQuery = fallbackQuery.eq('payment_status', 'paid');
      if (archived === 'true') fallbackQuery = fallbackQuery.eq('archived', true);
      else if (archived === 'false') fallbackQuery = fallbackQuery.eq('archived', false);

      if (waiterId && waiterName) {
        fallbackQuery = fallbackQuery.or(`waiter_id.eq.${waiterId},waiter_name.ilike.%${waiterName}%`);
      } else if (waiterId) {
        fallbackQuery = fallbackQuery.eq('waiter_id', waiterId);
      } else if (waiterName) {
        fallbackQuery = fallbackQuery.ilike('waiter_name', `%${waiterName}%`);
      }

      if (!isDefault) {
        if (userIds.length > 0) {
          fallbackQuery = fallbackQuery.in('waiter_id', userIds);
          const { data } = await fallbackQuery;
          ordersData = data || [];
        } else {
          ordersData = [];
        }
      } else {
        const { data } = await fallbackQuery;
        // Para Qué Bravazo, excluir órdenes de usuarios pertenecientes a otros restaurantes
        const { data: otherUsers } = await supabase
          .from('admin_users')
          .select('id')
          .neq('restaurant_id', tenantId)
          .not('restaurant_id', 'is', null);
        const otherIds = new Set((otherUsers || []).map((u: any) => u.id));
        ordersData = (data || []).filter((o: any) => !otherIds.has(o.waiter_id));
      }
    }

    return NextResponse.json({ data: ordersData });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id, payment_status, status, payment_method } = body;
    if (!id) {
      return NextResponse.json({ error: 'Order ID is required' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const updates: Record<string, any> = { updated_at: new Date().toISOString() };
    if (payment_status !== undefined) updates.payment_status = payment_status;
    if (status !== undefined) updates.status = status === 'completed' ? 'served' : status;
    if (payment_method !== undefined) {
      const pm = String(payment_method).toLowerCase().trim();
      updates.payment_method = (pm.includes('efectivo') || pm === 'cash') ? 'efectivo' : 'yape';
    }
    if (body.archived !== undefined) updates.archived = body.archived;

    const { data, error } = await supabase
      .from('waiter_orders')
      .update(updates)
      .eq('id', id)
      .select()
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}
