import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { memoryCache } from '@/lib/cache/memory-cache';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

interface PendingOrderRow {
  id: string;
  waiter_id?: string | null;
  restaurant_id?: string | null;
  table_number?: string | null;
  order_type?: string | null;
  items?: unknown[];
  subtotal?: number;
  total?: number;
  payment_status?: string;
  status?: string;
  created_at?: string;
  [key: string]: unknown;
}

export async function GET(req: Request) {
  try {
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
    const orderType = searchParams.get('type'); // 'all', 'delivery', 'llevar', 'mesa'
    const paymentStatus = searchParams.get('payment_status'); // 'all', 'unpaid', 'paid'
    const orderStatus = searchParams.get('status');
    const limitParam = searchParams.get('limit');
    const limit = limitParam ? Math.min(500, Math.max(10, parseInt(limitParam))) : 200;
    const updatedSince = searchParams.get('updated_since');

    const supabase = createAdminClient();

    // Obtener los IDs de los usuarios del restaurante para fallback multi-tenant
    const userIds = await memoryCache.getOrSet(
      `tenant:staff_user_ids:${tenantId}`,
      async () => {
        const { data: restUsers } = await supabase
          .from('admin_users')
          .select('id')
          .eq('restaurant_id', tenantId);
        return (restUsers || []).map((u: { id: string }) => u.id);
      },
      120
    );

    // Consulta de pedidos pendientes (no archivados, no cancelados) de las últimas 72 horas
    const activeTimeThreshold = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();

    let query = supabase
      .from('waiter_orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (updatedSince) {
      query = query.gte('updated_at', updatedSince);
    } else {
      query = query
        .eq('archived', false)
        .neq('status', 'cancelled')
        .gte('created_at', activeTimeThreshold);

      if (orderType && orderType !== 'all') {
        query = query.eq('order_type', orderType);
      }

      if (paymentStatus === 'unpaid') {
        query = query.neq('payment_status', 'paid');
      } else if (paymentStatus === 'paid') {
        query = query.eq('payment_status', 'paid');
      }

      if (orderStatus && orderStatus !== 'all') {
        query = query.eq('status', orderStatus);
      }
    }

    if (!isDefault) {
      if (userIds.length > 0) {
        query = query.or(`restaurant_id.eq.${tenantId},waiter_id.in.(${userIds.join(',')})`);
      } else {
        query = query.eq('restaurant_id', tenantId);
      }
    } else {
      query = query.eq('restaurant_id', tenantId);
    }

    let ordersData: PendingOrderRow[] = [];
    let querySuccess = false;

    try {
      const { data, error } = await query;
      if (!error && data) {
        ordersData = data as PendingOrderRow[];
        querySuccess = true;
      }
    } catch {}

    // Fallback si la columna restaurant_id no existe en waiter_orders
    if (!querySuccess) {
      let fallback = supabase
        .from('waiter_orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (updatedSince) {
        fallback = fallback.gte('updated_at', updatedSince);
      } else {
        fallback = fallback
          .eq('archived', false)
          .neq('status', 'cancelled')
          .gte('created_at', activeTimeThreshold);

        if (orderType && orderType !== 'all') {
          fallback = fallback.eq('order_type', orderType);
        }
        if (paymentStatus === 'unpaid') {
          fallback = fallback.neq('payment_status', 'paid');
        } else if (paymentStatus === 'paid') {
          fallback = fallback.eq('payment_status', 'paid');
        }
      }

      if (!isDefault) {
        if (userIds.length > 0) {
          fallback = fallback.in('waiter_id', userIds);
          const { data } = await fallback;
          ordersData = (data as PendingOrderRow[]) || [];
        } else {
          ordersData = [];
        }
      } else {
        const { data } = await fallback;
        const otherIds = await memoryCache.getOrSet('admin:other_tenant_user_ids', async () => {
          const { data: otherUsers } = await supabase
            .from('admin_users')
            .select('id')
            .neq('restaurant_id', tenantId)
            .not('restaurant_id', 'is', null);
          return (otherUsers || []).map((u: { id: string }) => u.id);
        }, 120);
        const otherSet = new Set(otherIds);
        ordersData = ((data as PendingOrderRow[]) || []).filter((o) => !otherSet.has(o.waiter_id || ''));
      }
    }

    // Calcular contadores en memoria del universo de pedidos activos
    const total = ordersData.length;
    let deliveryCount = 0;
    let takeawayCount = 0;
    let salonCount = 0;
    let unpaidCount = 0;

    for (const ord of ordersData) {
      const type = ord.order_type || (ord.table_number ? 'mesa' : 'llevar');
      if (type === 'delivery') deliveryCount++;
      else if (type === 'llevar') takeawayCount++;
      else salonCount++;

      if (ord.payment_status !== 'paid') {
        unpaidCount++;
      }
    }

    return NextResponse.json({
      success: true,
      data: ordersData,
      counts: {
        total,
        delivery: deliveryCount,
        takeaway: takeawayCount,
        salon: salonCount,
        unpaid: unpaidCount,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'orders:item', limit: 180 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, {
      allowedRoles: ['owner', 'admin', 'superadmin', 'chef', 'cashier', 'staff'],
    });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const body = await req.json();
    const { id, status, payment_status, payment_method, archived, notes, customer_phone } = body;

    if (!id) {
      return NextResponse.json({ error: 'Order ID is required' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const tenant = (await resolveTenantFromRequest(req)) as { id?: string; is_default?: boolean; slug?: string };
    const tenantId: string | undefined = tenant?.id;
    const userRestId: string | undefined = auth.user?.restaurantId || undefined;

    // Verificar pertenencia al tenant
    if (!auth.user?.isSuperAdmin) {
      const { data: target } = await supabase
        .from('waiter_orders')
        .select('id, restaurant_id, waiter_id, order_type')
        .eq('id', id)
        .maybeSingle();

      if (!target) {
        return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 });
      }

      const belongs =
        (target.restaurant_id && (target.restaurant_id === tenantId || target.restaurant_id === userRestId)) ||
        (!target.restaurant_id && (Boolean(tenant?.is_default) || tenant?.slug === 'quebravazo'));

      if (!belongs) {
        return NextResponse.json(
          { error: 'Pedido de otro restaurante.', code: 'TENANT_FORBIDDEN_403' },
          { status: 403 }
        );
      }
    }

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (status !== undefined) {
      // Normalizar status para PostgreSQL CHECK constraint ('pending', 'confirmed', 'preparing', 'served', 'cancelled')
      if (status === 'completed' || status === 'delivered') {
        updates.status = 'served';
        updates.archived = true;
      } else {
        updates.status = status;
      }
    }

    if (archived !== undefined) {
      updates.archived = archived;
    }

    if (payment_status !== undefined) {
      updates.payment_status = payment_status;
    }

    if (payment_method !== undefined) {
      updates.payment_method = String(payment_method).toLowerCase().trim();
    }

    if (notes !== undefined) {
      updates.notes = notes;
    }

    if (customer_phone !== undefined) {
      updates.customer_phone = customer_phone;
    }

    let updateRes = await supabase
      .from('waiter_orders')
      .update(updates)
      .eq('id', id)
      .select()
      .maybeSingle();

    // Fallback si la columna customer_phone o notes no existe en la BD
    if (updateRes.error && /customer_phone|notes/i.test(updateRes.error.message)) {
      const safeUpdates = { ...updates };
      delete safeUpdates.customer_phone;
      delete safeUpdates.notes;
      updateRes = await supabase
        .from('waiter_orders')
        .update(safeUpdates)
        .eq('id', id)
        .select()
        .maybeSingle();
    }

    if (updateRes.error) {
      return NextResponse.json({ error: updateRes.error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: updateRes.data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error interno';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
