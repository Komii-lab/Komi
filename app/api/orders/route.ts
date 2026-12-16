import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { upsertCustomerFromOrder } from '@/lib/services/customers-upsert';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { checkTenantSubscriptionAccess } from '@/lib/services/subscription-guard';
import { memoryCache } from '@/lib/cache/memory-cache';
import { guardPublicRateLimit } from '@/lib/security/api-guard';

export async function POST(request: Request) {
  try {
    // Endpoint público de pedidos web: límite por IP para evitar abuso/lecturas masivas
    const limited = guardPublicRateLimit(request, 'public:orders:create', 20);
    if (limited) return limited;

    const tenant = await resolveTenantFromRequest(request);
    const tenantId = tenant.id;

    const payload = await request.json();
    if (!payload || !Array.isArray(payload.items) || payload.items.length === 0) {
      return NextResponse.json({ error: 'El pedido no contiene productos.' }, { status: 400 });
    }
    if (payload.items.length > 60) {
      return NextResponse.json({ error: 'El pedido excede el máximo de 60 ítems.' }, { status: 400 });
    }

    // Verificar si el restaurante tiene suscripción activa
    const subAccess = await checkTenantSubscriptionAccess(tenant);
    if (subAccess.isBlocked) {
      return NextResponse.json(
        {
          error: `Este restaurante se encuentra temporalmente fuera de servicio (${subAccess.title}).`,
          subscription_blocked: true,
        },
        { status: 403 }
      );
    }

    const orderId = `ORD-${Date.now().toString().slice(-6)}`;
    const supabase = createAdminClient();

    // Verificar si hay usuario staff/admin disponible para asociar a este restaurante
    const { data: users } = await supabase
      .from('admin_users')
      .select('id, name')
      .eq('restaurant_id', tenantId)
      .limit(1);

    const defaultUserId = users?.[0]?.id || '00000000-0000-0000-0000-000000000001';
    const defaultUserName = users?.[0]?.name || 'Sistema Web';

    const customerName = payload.customer?.name || payload.customerName || defaultUserName;
    const customerPhone = payload.customer?.phone || payload.phone || '';
    const address = payload.customer?.address || payload.address || '';
    const customNotes = payload.notes || '';

    const fullNotes = [
      customerPhone ? `Tel: ${customerPhone}` : '',
      address ? `Dirección: ${address}` : '',
      customNotes ? `Notas: ${customNotes}` : '',
    ].filter(Boolean).join(' | ');

    const rawTakeaway = Number(payload.taperCost ?? payload.takeaway_charge ?? 0);
    const safeTakeawayCharge = Number.isFinite(rawTakeaway) ? Math.max(0, rawTakeaway) : 0;

    interface RawOrderItem {
      product_id?: unknown;
      id?: unknown;
      title?: unknown;
      price?: unknown;
      quantity?: unknown;
      skip_kitchen?: unknown;
      [key: string]: unknown;
    }

    interface ProductMappingLookup {
      id: string;
      ventify_id: string | null;
      title: string | null;
      price: number | string | null;
      stock: number | null;
      extra_data: Record<string, unknown> | null;
    }

    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const rawItems = payload.items as RawOrderItem[];

    const parsedItems = rawItems.map((it) => {
      const qty = Math.max(1, Math.min(999, Math.floor(Number(it?.quantity) || 1)));
      const rawProdId = it?.product_id ?? it?.id;
      const prodId = rawProdId !== undefined && rawProdId !== null ? String(rawProdId).trim() : '';
      const itemTitle = String(it?.title || '').trim();
      return { raw: it, qty, prodId, itemTitle };
    });

    const uuidIds = Array.from(new Set(parsedItems.map((p) => p.prodId).filter((id) => UUID_RE.test(id))));
    const ventifyIds = Array.from(
      new Set(parsedItems.map((p) => p.prodId).filter((id) => id.length > 0 && !UUID_RE.test(id)))
    );

    const byIdMap = new Map<string, ProductMappingLookup>();
    const byVentifyIdMap = new Map<string, ProductMappingLookup>();

    const [uuidRes, ventifyRes] = await Promise.all([
      uuidIds.length > 0
        ? supabase
            .from('product_mappings')
            .select('id, ventify_id, title, price, stock, extra_data')
            .eq('restaurant_id', tenantId)
            .in('id', uuidIds)
        : Promise.resolve({ data: null, error: null }),
      ventifyIds.length > 0
        ? supabase
            .from('product_mappings')
            .select('id, ventify_id, title, price, stock, extra_data')
            .eq('restaurant_id', tenantId)
            .in('ventify_id', ventifyIds)
        : Promise.resolve({ data: null, error: null }),
    ]);

    for (const prod of (uuidRes.data || []) as ProductMappingLookup[]) {
      byIdMap.set(prod.id, prod);
      if (prod.ventify_id) byVentifyIdMap.set(prod.ventify_id, prod);
    }
    for (const prod of (ventifyRes.data || []) as ProductMappingLookup[]) {
      byIdMap.set(prod.id, prod);
      if (prod.ventify_id) byVentifyIdMap.set(prod.ventify_id, prod);
    }

    const hasUnmatchedWithTitle = parsedItems.some(
      (p) => !(p.prodId && (byIdMap.has(p.prodId) || byVentifyIdMap.has(p.prodId))) && p.itemTitle.length > 0
    );

    const byTitleMap = new Map<string, ProductMappingLookup>();
    if (hasUnmatchedWithTitle) {
      const { data: titleProds } = await supabase
        .from('product_mappings')
        .select('id, ventify_id, title, price, stock, extra_data')
        .eq('restaurant_id', tenantId)
        .limit(1000);

      for (const prod of (titleProds || []) as ProductMappingLookup[]) {
        const key = String(prod.title || '').trim().toLowerCase();
        if (key && !byTitleMap.has(key)) {
          byTitleMap.set(key, prod);
        }
      }
    }

    const resolvedEntries = parsedItems.map(({ raw, qty, prodId, itemTitle }) => {
      const matchedProd =
        (prodId ? (byIdMap.get(prodId) ?? byVentifyIdMap.get(prodId)) : undefined) ??
        (itemTitle ? byTitleMap.get(itemTitle.toLowerCase()) : undefined);

      const clientPrice = Number(raw?.price);
      const fallbackPrice = Number.isFinite(clientPrice) && clientPrice >= 0 ? clientPrice : 0;
      const dbPrice =
        matchedProd?.price !== null && matchedProd?.price !== undefined ? Number(matchedProd.price) : NaN;
      const unitPrice = Number.isFinite(dbPrice) && dbPrice >= 0 ? dbPrice : fallbackPrice;

      const skipKitchen =
        raw?.skip_kitchen !== undefined && raw?.skip_kitchen !== null
          ? Boolean(raw.skip_kitchen)
          : /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina/i.test(
              itemTitle
            );

      const normalizedItem = {
        ...raw,
        quantity: qty,
        price: unitPrice,
        skip_kitchen: skipKitchen,
      };

      return { normalizedItem, matchedProd, qty };
    });

    const normalizedItems = resolvedEntries.map((e) => e.normalizedItem);
    const serverSubtotal =
      Math.round(
        normalizedItems.reduce((acc, item) => acc + Number(item.price) * Number(item.quantity), 0) * 100
      ) / 100;
    const serverTotal = Math.round((serverSubtotal + safeTakeawayCharge) * 100) / 100;

    const rawPm = String(payload.paymentMethod || 'efectivo').toLowerCase().trim();
    const normalizedPaymentMethod = rawPm.includes('yape')
      ? 'yape'
      : rawPm.includes('plin')
      ? 'plin'
      : rawPm.includes('tarjeta') || rawPm.includes('card') || rawPm.includes('pos') || rawPm.includes('culqi')
      ? 'tarjeta'
      : rawPm.includes('mixto')
      ? 'mixto'
      : rawPm.includes('transfer')
      ? 'transferencia'
      : 'efectivo';

    const orderRecord: Record<string, unknown> = {
      waiter_id: defaultUserId,
      waiter_name: customerName,
      table_number:
        payload.tableNumber ||
        (payload.type === 'DELIVERY' ? 'Delivery' : payload.type === 'LLEVAR' ? 'Para Llevar' : 'Web'),
      order_type: payload.type === 'DELIVERY' ? 'delivery' : payload.type === 'LLEVAR' ? 'llevar' : 'mesa',
      items: normalizedItems,
      subtotal: serverSubtotal,
      takeaway_charge: safeTakeawayCharge,
      total: serverTotal,
      status: 'pending',
      payment_method: normalizedPaymentMethod,
      payment_status: 'pending',
      customer_name: fullNotes ? `${customerName} (${fullNotes})` : customerName,
      customer_phone: customerPhone || '',
      restaurant_id: tenantId,
    };

    const autoCustomerId = await upsertCustomerFromOrder(supabase, {
      restaurantId: tenantId,
      name: customerName,
      phone: customerPhone,
      address: payload.customer?.address || payload.address || '',
    });
    if (autoCustomerId) {
      orderRecord.customer_id = autoCustomerId;
    }

    let insertRes = await supabase
      .from('waiter_orders')
      .insert([orderRecord])
      .select('id')
      .maybeSingle();

    if (
      insertRes.error &&
      (insertRes.error.code === '42703' ||
        insertRes.error.message?.includes('column "restaurant_id"') ||
        /customer_phone|customer_id/i.test(insertRes.error.message || ''))
    ) {
      console.error('Failed to insert order into waiter_orders:', insertRes.error.message);
      const fallbackRecord: Record<string, unknown> = { ...orderRecord };
      delete fallbackRecord.restaurant_id;
      delete fallbackRecord.customer_phone;
      delete fallbackRecord.customer_id;
      insertRes = await supabase
        .from('waiter_orders')
        .insert([fallbackRecord])
        .select('id')
        .maybeSingle();
    }

    if (insertRes.error) {
      console.error('CRITICAL: Failed to insert order into waiter_orders:', insertRes.error);
      return NextResponse.json(
        { success: false, error: 'No se pudo registrar el pedido. Intenta nuevamente.' },
        { status: 500 }
      );
    }

    const savedOrderId = insertRes.data?.id || orderId;

    // Descontar stock en lote de los productos vendidos
    const stockDeductions = new Map<string, { product: ProductMappingLookup; totalQty: number }>();
    for (const entry of resolvedEntries) {
      const matchedProd = entry.matchedProd;
      if (!matchedProd) continue;
      const extra =
        matchedProd.extra_data && typeof matchedProd.extra_data === 'object' ? matchedProd.extra_data : {};
      const trackStock =
        extra.track_stock !== undefined ? Boolean(extra.track_stock) : matchedProd.stock !== null;
      if (!trackStock || matchedProd.stock === null) continue;

      const existing = stockDeductions.get(matchedProd.id);
      if (existing) {
        existing.totalQty += entry.qty;
      } else {
        stockDeductions.set(matchedProd.id, { product: matchedProd, totalQty: entry.qty });
      }
    }

    if (stockDeductions.size > 0) {
      try {
        const nowIso = new Date().toISOString();
        await Promise.all(
          Array.from(stockDeductions.values()).map(({ product, totalQty }) => {
            const currentStock = Number(product.stock || 0);
            const newStock = Math.max(0, currentStock - totalQty);
            const extraData =
              product.extra_data && typeof product.extra_data === 'object' ? product.extra_data : {};

            return supabase
              .from('product_mappings')
              .update({
                stock: newStock,
                extra_data: { ...extraData, stock: newStock },
                updated_at: nowIso,
              })
              .eq('id', product.id);
          })
        );

        memoryCache.invalidate(`products:catalog:${tenant.slug || tenantId}`);
        memoryCache.invalidate('products:*');
      } catch (stockErr) {
        console.warn('Error descontando stock en orders route:', stockErr);
      }
    }

    return NextResponse.json(
      {
        success: true,
        orderId: savedOrderId,
        message: 'Pedido registrado con éxito',
        total: serverTotal,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error creating order:', error);
    return NextResponse.json({ error: 'Error interno del servidor al procesar pedido' }, { status: 500 });
  }
}