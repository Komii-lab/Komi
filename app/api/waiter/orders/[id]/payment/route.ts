import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { checkTenantSubscriptionAccess } from '@/lib/services/subscription-guard';
import { memoryCache } from '@/lib/cache/memory-cache';
import { upsertCustomerFromOrder } from '@/lib/services/customers-upsert';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'PUT, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-restaurant-id, x-account-id',
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders,
  });
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const rl = checkRateLimit(req, { group: 'orders:payment', limit: 120 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, {
      allowedRoles: ['owner', 'admin', 'superadmin', 'cashier', 'staff'],
    });
    if (!auth.authorized) {
      return NextResponse.json(
        { ok: false, error: auth.error || 'No autorizado' },
        { status: 401, headers: corsHeaders }
      );
    }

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
          { status: 403, headers: corsHeaders }
        );
      }
    }
    const { id } = await params;
    const body = await req.json();
    const normalizedMethod = body?.payment_method?.toLowerCase();
    if (!normalizedMethod || !['efectivo', 'yape', 'plin', 'tarjeta', 'transferencia', 'mixto'].includes(normalizedMethod)) {
      return NextResponse.json({ error: 'Método de pago inválido' }, { status: 400, headers: corsHeaders });
    }

    const supabase = createAdminClient();

    // Validar que la caja esté abierta
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');
    const activeShiftKey = isDefault ? 'komi_active_cash_shift' : `komi_active_cash_shift_${tenant.slug}`;
    const { data: shiftSetting } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', activeShiftKey)
      .maybeSingle();

    let activeShift = shiftSetting?.value;
    if (!activeShift || activeShift.status !== 'open') {
      try {
        const { data: dbShift } = await supabase
          .from('cash_shifts')
          .select('*')
          .eq('restaurant_id', tenant.id)
          .eq('status', 'open')
          .order('opened_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (dbShift) {
          activeShift = dbShift;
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
    // Si la comanda es para una mesa, archivarla al cobrar para liberar la mesa de inmediato
    const { data: existingOrd } = await supabase
      .from('waiter_orders')
      .select('order_type, table_number, restaurant_id')
      .eq('id', id)
      .maybeSingle();

    // Verificar pertenencia al tenant (service_role ignora RLS)
    if (!existingOrd) {
      return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404, headers: corsHeaders });
    }
    if (!auth.user?.isSuperAdmin && existingOrd.restaurant_id && existingOrd.restaurant_id !== tenant.id) {
      return NextResponse.json({ error: 'Pedido de otro restaurante.', code: 'TENANT_FORBIDDEN_403' }, { status: 403, headers: corsHeaders });
    }

    const isTableOrder = existingOrd?.order_type === 'mesa' || (!existingOrd?.order_type && Boolean(existingOrd?.table_number));

    const updateFields: Record<string, any> = {
      payment_method: normalizedMethod,
      payment_status: 'paid',
      archived: body?.archived !== undefined ? Boolean(body.archived) : (isTableOrder ? true : false),
      updated_at: new Date().toISOString(),
    };
    if (body?.status !== undefined) {
      updateFields.status = body.status === 'completed' ? 'served' : body.status;
    }
    if (body?.doc_type !== undefined) updateFields.doc_type = body.doc_type;
    if (body?.customer_name !== undefined) updateFields.customer_name = body.customer_name;
    if (body?.customer_phone !== undefined) updateFields.customer_phone = body.customer_phone;
    if (body?.customer_doc !== undefined) updateFields.customer_doc = body.customer_doc;
    if (body?.customer_doc_type !== undefined) updateFields.customer_doc_type = body.customer_doc_type;

    const { data, error } = await supabase
      .from('waiter_orders')
      .update(updateFields)
      .eq('id', id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders });
    if (!data) return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404, headers: corsHeaders });

    // Guardar o actualizar automáticamente el cliente si registró WhatsApp o DNI/RUC
    await upsertCustomerFromOrder(supabase, {
      restaurantId: data.restaurant_id || existingOrd.restaurant_id,
      name: data.customer_name || body?.customer_name,
      phone: data.customer_phone || body?.customer_phone,
      docType: data.customer_doc_type || body?.customer_doc_type,
      docNumber: data.customer_doc || body?.customer_doc,
    });

    // Invalidar caché de superadmin para reflejar ventas y GMV inmediatamente
    memoryCache.invalidate('superadmin:*');

    return NextResponse.json({ data }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500, headers: corsHeaders });
  }
}
