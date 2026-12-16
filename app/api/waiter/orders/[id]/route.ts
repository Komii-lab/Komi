import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { checkTenantSubscriptionAccess } from '@/lib/services/subscription-guard';
import { memoryCache } from '@/lib/cache/memory-cache';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

// Roles operativos que mueven pedidos: dueño/admin + personal de piso, caja y cocina.
// (Sin esto el KDS, la caja y los meseros no podrían actualizar estados.)
const ORDER_ROLES = [
  'owner',
  'admin',
  'superadmin',
  'chef',
  'cashier',
  'staff',
  'waiter',
  'mozo',
  'mesero',
  'cocinero',
  'cocina',
  'cajero',
  'dueño',
  'dueno',
];

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-restaurant-id, x-account-id',
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders,
  });
}

interface OrderRow {
  id: string;
  restaurant_id: string | null;
  waiter_id: string | null;
  payment_status?: string | null;
}

/**
 * Fuga de datos entre tenants: estas rutas usan service_role (bypasea RLS),
 * así que la pertenencia al restaurante se verifica en código.
 * Devuelve null si el acceso es válido, o la respuesta 403/401 si no.
 */
async function assertOrderAccess(req: Request, order: OrderRow, options?: { checkSubscription?: boolean }) {
  const auth = await verifyAdminAuth(req, { allowedRoles: ORDER_ROLES });
  if (!auth.authorized) {
    return NextResponse.json(
      { ok: false, error: auth.error || 'No autorizado' },
      { status: 401, headers: corsHeaders }
    );
  }
  if (auth.user?.isSuperAdmin) return null;

  const supabase = createAdminClient();
  const tenant = await resolveTenantFromRequest(req);
  const tenantId: string | undefined = (tenant as any)?.id;
  const isDefault = Boolean((tenant as any)?.is_default || (tenant as any)?.slug === 'quebravazo');
  const userRestId: string | undefined = auth.user?.restaurantId || undefined;

  if (options?.checkSubscription) {
    const subStatus = await checkTenantSubscriptionAccess(tenant);
    if (subStatus.isBlocked) {
      return NextResponse.json(
        {
          error: subStatus.message,
          subscription_blocked: true,
          subscription_status: subStatus.status,
        },
        { status: 403, headers: corsHeaders }
      );
    }
  }

  // Pedido con tenant asignado: debe coincidir con el tenant o el restaurante del usuario
  if (order.restaurant_id) {
    if (order.restaurant_id === tenantId || (userRestId && order.restaurant_id === userRestId)) {
      return null;
    }
    return NextResponse.json(
      { error: 'Pedido de otro restaurante.', code: 'TENANT_FORBIDDEN_403' },
      { status: 403, headers: corsHeaders }
    );
  }

  // Pedido legacy sin restaurant_id: pertenece al tenant principal (migración multi-tenant).
  // Solo el tenant principal o el mismo personal que lo creó puede tocarlo.
  if (isDefault) return null;
  if (userRestId && order.waiter_id) {
    const staffIds = await memoryCache.getOrSet(
      `tenant:staff_user_ids:${userRestId}`,
      async () => {
        const { data } = await supabase
          .from('admin_users')
          .select('id')
          .eq('restaurant_id', userRestId);
        return (data || []).map((u: any) => u.id);
      },
      120
    );
    if (staffIds.includes(order.waiter_id)) return null;
  }
  return NextResponse.json(
    { error: 'Pedido de otro restaurante.', code: 'TENANT_FORBIDDEN_403' },
    { status: 403, headers: corsHeaders }
  );
}

async function getOrderById(id: string) {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('waiter_orders')
    .select('id, restaurant_id, waiter_id, payment_status')
    .eq('id', id)
    .maybeSingle();
  if (error) return { error: error.message };
  if (!data) return { notFound: true };
  return { order: data as OrderRow };
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const rl = checkRateLimit(req, { group: 'orders:item', limit: 180 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const { id } = await params;
    const found = await getOrderById(id);
    if (found.error) return NextResponse.json({ error: found.error }, { status: 500 });
    if (found.notFound || !found.order) {
      return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 });
    }

    const denied = await assertOrderAccess(req, found.order);
    if (denied) return denied;

    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from('waiter_orders')
      .select('*')
      .eq('id', id)
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders });
    if (!data) return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404, headers: corsHeaders });
    return NextResponse.json({ data }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500, headers: corsHeaders });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const rl = checkRateLimit(req, { group: 'orders:item', limit: 180 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const { id } = await params;
    const found = await getOrderById(id);
    if (found.error) return NextResponse.json({ error: found.error }, { status: 500, headers: corsHeaders });
    if (found.notFound || !found.order) {
      return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404, headers: corsHeaders });
    }

    const denied = await assertOrderAccess(req, found.order, { checkSubscription: true });
    if (denied) return denied;

    const body = await req.json();
    const supabase = createAdminClient();

    const allowed = ['table_number', 'order_type', 'items', 'subtotal', 'takeaway_charge', 'total', 'status', 'archived', 'payment_method', 'payment_status', 'customer_name', 'customer_phone', 'customer_doc', 'customer_doc_type', 'customer_id', 'doc_type', 'notes', 'refund_reason'];
    const updates: Record<string, any> = {};
    for (const key of allowed) {
      if (body[key] !== undefined) updates[key] = body[key];
    }
    // La BD solo acepta pending/confirmed/preparing/served/cancelled:
    // 'completed' del front se guarda como 'served' (igual que PATCH /api/admin/orders).
    // Sin esto, "Entregar pedido" fallaba con 500 y el pedido reaparecía en la lista.
    if (updates.status === 'completed') {
      updates.status = 'served';
      if (updates.archived === undefined) updates.archived = true;
    }
    updates.updated_at = new Date().toISOString();

    if (updates.payment_method) {
      const pm = String(updates.payment_method).toLowerCase().trim();
      if (pm.includes('efectivo') || pm === 'cash') updates.payment_method = 'efectivo';
      else if (pm.includes('plin')) updates.payment_method = 'plin';
      else if (pm.includes('tarjeta') || pm.includes('card') || pm.includes('pos') || pm.includes('culqi')) updates.payment_method = 'tarjeta';
      else if (pm.includes('mixto')) updates.payment_method = 'mixto';
      else if (pm.includes('transfer')) updates.payment_method = 'transferencia';
      else updates.payment_method = 'yape';
    }

    const tenant = await resolveTenantFromRequest(req);
    const tenantId: string = tenant?.id || found.order.restaurant_id || '';

    // Si se intenta marcar como pagado por primera vez, la caja debe estar abierta
    if (updates.payment_status === 'paid' && found.order.payment_status !== 'paid') {
      const isDefault = Boolean(tenant?.is_default || tenant?.slug === 'quebravazo');
      const activeShiftKey = isDefault ? 'komi_active_cash_shift' : `komi_active_cash_shift_${tenant.slug}`;
      const { data: shiftSetting } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', activeShiftKey)
        .maybeSingle();

      let activeShift = shiftSetting?.value as { status?: string } | null | undefined;
      if (!activeShift || activeShift.status !== 'open') {
        try {
          const checkRestId = found.order.restaurant_id || tenantId;
          if (checkRestId) {
            const { data: dbShift } = await supabase
              .from('cash_shifts')
              .select('status')
              .eq('restaurant_id', checkRestId)
              .eq('status', 'open')
              .order('opened_at', { ascending: false })
              .limit(1)
              .maybeSingle();
            if (dbShift) {
              activeShift = dbShift as { status?: string };
            }
          }
        } catch {}
      }

      if (!activeShift || activeShift.status !== 'open') {
        return NextResponse.json(
          {
            error: 'No se pueden procesar cobros ni ventas con la caja cerrada. Por favor apertura un turno de caja en el módulo de Caja.',
            cash_closed: true,
          },
          { status: 400, headers: corsHeaders }
        );
      }
    }

    // Solo ejecutar RPC atómica de venta/stock cuando se procesa el cobro (payment_status === 'paid').
    // Si solo se actualizan ítems desde KDS (ej. tachar un plato) o estado, usar update directo para no sobrescribir total/status.
    if (tenantId && updates.payment_status === 'paid') {
      try {
        const rpcPayload = {
          ...updates,
          order_id: id,
          restaurant_id: found.order.restaurant_id || tenantId,
          deduct_stock: Boolean(updates.payment_status === 'paid' && updates.items),
        };
        const { data: rpcData, error: rpcError } = await supabase.rpc('process_order_sale', {
          p_order: rpcPayload,
        });

        if (!rpcError && rpcData) {
          memoryCache.invalidate(`products:catalog:*`);
          return NextResponse.json({ data: rpcData }, { headers: corsHeaders });
        }

        if (rpcError && rpcError.message && rpcError.message.includes('Stock insuficiente')) {
          return NextResponse.json({ error: rpcError.message }, { status: 409, headers: corsHeaders });
        }
      } catch (e) {
        console.warn('RPC process_order_sale en PUT fallo o no disponible, usando update directo:', e);
      }
    }

    const currentUpdates: Record<string, unknown> = { ...updates };
    let updateRes = await supabase
      .from('waiter_orders')
      .update(currentUpdates)
      .eq('id', id)
      .select()
      .single();

    // Fallback si la migración CRM aún no se ejecutó (columnas inexistentes)
    if (updateRes.error && /customer_phone|customer_doc|customer_doc_type|customer_id|doc_type/i.test(updateRes.error.message)) {
      delete currentUpdates.customer_phone;
      delete currentUpdates.customer_doc;
      delete currentUpdates.customer_doc_type;
      delete currentUpdates.customer_id;
      delete currentUpdates.doc_type;
      updateRes = await supabase
        .from('waiter_orders')
        .update(currentUpdates)
        .eq('id', id)
        .select()
        .single();
    }

    // Fallback si la migración de devoluciones aún no se ejecutó (columnas notes/refund_reason inexistentes).
    // En ese caso guardamos el motivo dentro de customer_name o simplemente omitimos esas columnas
    // para que el cambio de estado refunded igual se aplique y no falle con "no acepta".
    if (updateRes.error && /notes|refund_reason/i.test(updateRes.error.message)) {
      delete currentUpdates.notes;
      delete currentUpdates.refund_reason;
      updateRes = await supabase
        .from('waiter_orders')
        .update(currentUpdates)
        .eq('id', id)
        .select()
        .single();
    }

    const { data, error } = updateRes;

    if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders });
    if (!data) return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404, headers: corsHeaders });
    return NextResponse.json({ data }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500, headers: corsHeaders });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const rl = checkRateLimit(req, { group: 'orders:item', limit: 60 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const { id } = await params;
    const found = await getOrderById(id);
    if (found.error) return NextResponse.json({ error: found.error }, { status: 500 });
    if (found.notFound || !found.order) {
      return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 });
    }

    const denied = await assertOrderAccess(req, found.order, { checkSubscription: true });
    if (denied) return denied;

    const supabase = createAdminClient();

    // 1. Cancelar y archivar la orden objetivo
    const { data, error } = await supabase
      .from('waiter_orders')
      .update({
        status: 'cancelled',
        archived: true,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 });

    // 2. Si es una comanda de mesa, archivar otras órdenes pendientes de ESA mesa
    // DENTRO del mismo tenant (antes filtraba solo por mesa y podía tocar otros locales).
    if (data.order_type === 'mesa' && data.table_number) {
      try {
        let cleanQuery = supabase
          .from('waiter_orders')
          .update({
            status: 'cancelled',
            archived: true,
            updated_at: new Date().toISOString()
          })
          .eq('table_number', String(data.table_number))
          .eq('order_type', 'mesa')
          .eq('archived', false);

        if (data.restaurant_id) {
          cleanQuery = cleanQuery.eq('restaurant_id', data.restaurant_id);
        } else {
          // Legacy sin tenant: restringir al personal del tenant que anula
          const tenant = await resolveTenantFromRequest(req);
          const tenantId: string | undefined = (tenant as any)?.id;
          if (tenantId && !(tenant as any)?.is_default && (tenant as any)?.slug !== 'quebravazo') {
            const staffIds = await memoryCache.getOrSet(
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
            if (staffIds.length > 0) {
              cleanQuery = cleanQuery.in('waiter_id', staffIds);
            } else {
              cleanQuery = cleanQuery.eq('waiter_id', data.waiter_id);
            }
          }
        }
        await cleanQuery;
      } catch (cleanErr) {
        console.warn('Error archiving table orders:', cleanErr);
      }
    }

    // 3. Restaurar stock en segundo plano (asincrono, no bloqueante para respuesta instantanea)
    if (Array.isArray(data.items) && data.items.length > 0) {
      (async () => {
        try {
          const restId = data.restaurant_id;
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

          for (const item of data.items) {
            const qty = Number(item.quantity) || 1;
            const productId = item.id || item.product_id;
            const itemTitle = String(item.title || '').trim();

            let prodQuery = supabase
              .from('product_mappings')
              .select('id, ventify_id, title, stock');

            if (restId && isUuid.test(restId)) {
              prodQuery = prodQuery.or(`restaurant_id.eq.${restId},restaurant_id.is.null`);
            }
            if (productId && isUuid.test(productId)) {
              prodQuery = prodQuery.or(`id.eq.${productId},ventify_id.eq.${productId}`);
            } else if (productId) {
              prodQuery = prodQuery.eq('ventify_id', String(productId));
            } else if (itemTitle) {
              prodQuery = prodQuery.ilike('title', itemTitle);
            }

            const { data: matchedProds } = await prodQuery.limit(1);
            const matched = matchedProds?.[0];
            if (matched && matched.stock !== null && matched.stock !== undefined) {
              await supabase
                .from('product_mappings')
                .update({ stock: Number(matched.stock) + qty })
                .eq('id', matched.id);
            }
          }
        } catch (stockErr) {
          console.warn('Could not restore stock on order cancellation:', stockErr);
        }
      })();
    }

    return NextResponse.json({ ok: true, data }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500, headers: corsHeaders });
  }
}
