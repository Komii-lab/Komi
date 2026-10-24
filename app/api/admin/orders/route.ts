import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { memoryCache } from '@/lib/cache/memory-cache';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

export async function GET(req: Request) {
  try {
    // Varios dispositivos del mismo local comparten IP pública: límite holgado
    // pero corta loops infinitos (un polling sano hace ~4-8 req/min por pantalla).
    const rl = checkRateLimit(req, { group: 'orders:poll', limit: 600 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, {
      allowedRoles: ['owner', 'admin', 'superadmin', 'chef', 'cashier', 'staff'],
    });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const tenant = await resolveTenantFromRequest(req);
    const tenantId = tenant.id;
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');

    const { searchParams } = new URL(req.url);
    const paid = searchParams.get('paid');
    const archived = searchParams.get('archived');
    const waiterId = searchParams.get('waiter_id');
    const waiterName = searchParams.get('waiter_name');
    const limitParam = searchParams.get('limit');
    const limit = limitParam ? Math.min(500, Math.max(10, parseInt(limitParam))) : 200;
    const since = searchParams.get('since');
    // Polling incremental: solo filas actualizadas desde este instante
    const updatedSince = searchParams.get('updated_since');

    const supabase = createAdminClient();

    // Obtener los IDs de los usuarios que pertenecen a este restaurante con caché de 2 min
    const userIds = await memoryCache.getOrSet(
      `tenant:staff_user_ids:${tenantId}`,
      async () => {
        const { data: restUsers } = await supabase
          .from('admin_users')
          .select('id')
          .eq('restaurant_id', tenantId);
        return (restUsers || []).map((u: any) => u.id);
      },
      120
    );

    let ordersData: any[] = [];
    let success = false;

    // Intento 1: Filtrar usando restaurant_id (si la columna existe en waiter_orders)
    try {
      let query = supabase
        .from('waiter_orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (since) query = query.gte('created_at', since);
      if (updatedSince) {
        query = query.gte('updated_at', updatedSince);
      } else {
        if (paid === 'true') query = query.eq('payment_status', 'paid');
        else if (paid === 'false') query = query.neq('payment_status', 'paid');
        if (archived === 'true') query = query.eq('archived', true);
        else if (archived === 'false') query = query.eq('archived', false);
      }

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
        .order('created_at', { ascending: false })
        .limit(limit);

      if (since) fallbackQuery = fallbackQuery.gte('created_at', since);
      if (updatedSince) {
        fallbackQuery = fallbackQuery.gte('updated_at', updatedSince);
      } else {
        if (paid === 'true') fallbackQuery = fallbackQuery.eq('payment_status', 'paid');
        else if (paid === 'false') fallbackQuery = fallbackQuery.neq('payment_status', 'paid');
        if (archived === 'true') fallbackQuery = fallbackQuery.eq('archived', true);
        else if (archived === 'false') fallbackQuery = fallbackQuery.eq('archived', false);
      }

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
        const otherIds = await memoryCache.getOrSet('admin:other_tenant_user_ids', async () => {
          const { data: otherUsers } = await supabase
            .from('admin_users')
            .select('id')
            .neq('restaurant_id', tenantId)
            .not('restaurant_id', 'is', null);
          return (otherUsers || []).map((u: any) => u.id);
        }, 120);
        const otherSet = new Set(otherIds);
        ordersData = (data || []).filter((o: any) => !otherSet.has(o.waiter_id));
      }
    }

    return NextResponse.json({ data: ordersData });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'orders:item', limit: 180 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    // Sin auth cualquiera podía modificar pedidos de cualquier restaurante por ID
    const auth = await verifyAdminAuth(req, {
      allowedRoles: ['owner', 'admin', 'superadmin', 'chef', 'cashier', 'staff'],
    });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const body = await req.json();
    const { id, payment_status, status, payment_method } = body;
    if (!id) {
      return NextResponse.json({ error: 'Order ID is required' }, { status: 400 });
    }

    const supabase = createAdminClient();

    // Verificar pertenencia al tenant antes de mutar (service_role bypasea RLS)
    if (!auth.user?.isSuperAdmin) {
      const { data: target } = await supabase
        .from('waiter_orders')
        .select('id, restaurant_id, waiter_id')
        .eq('id', id)
        .maybeSingle();
      if (!target) {
        return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 });
      }
      const tenant = await resolveTenantFromRequest(req);
      const tenantId: string | undefined = (tenant as any)?.id;
      const userRestId: string | undefined = auth.user?.restaurantId || undefined;
      const belongs =
        (target.restaurant_id && (target.restaurant_id === tenantId || target.restaurant_id === userRestId)) ||
        (!target.restaurant_id &&
          (Boolean((tenant as any)?.is_default) || (tenant as any)?.slug === 'quebravazo'));
      if (!belongs) {
        return NextResponse.json(
          { error: 'Pedido de otro restaurante.', code: 'TENANT_FORBIDDEN_403' },
          { status: 403 }
        );
      }
    }
    const updates: Record<string, any> = { updated_at: new Date().toISOString() };
    if (payment_status !== undefined) updates.payment_status = payment_status;
    if (status !== undefined) {
      updates.status = status === 'completed' ? 'served' : status;
      if (status === 'completed' && updates.archived === undefined) updates.archived = true;
    }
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
