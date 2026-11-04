import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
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

    try {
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
        customNotes ? `Notas: ${customNotes}` : ''
      ].filter(Boolean).join(' | ');

      const normalizedItems = (payload.items || []).map((it: any) => {
        if (it.skip_kitchen !== undefined && it.skip_kitchen !== null) return it;
        const isBarOrSnack = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina/i.test(
          String(it.title || '')
        );
        return {
          ...it,
          skip_kitchen: isBarOrSnack,
        };
      });

      const orderRecord = {
        waiter_id: defaultUserId,
        waiter_name: customerName,
        table_number: payload.tableNumber || (payload.type === 'DELIVERY' ? 'Delivery' : (payload.type === 'LLEVAR' ? 'Para Llevar' : 'Web')),
        order_type: payload.type === 'DELIVERY' ? 'delivery' : (payload.type === 'LLEVAR' ? 'llevar' : 'mesa'),
        items: normalizedItems,
        subtotal: payload.subtotal || payload.total || 0,
        takeaway_charge: payload.taperCost !== undefined ? payload.taperCost : (payload.takeaway_charge !== undefined ? payload.takeaway_charge : 0),
        total: payload.total || 0,
        status: 'pending',
        payment_method: (payload.paymentMethod || 'efectivo').toLowerCase().includes('yape')
          ? 'yape'
          : (payload.paymentMethod || '').toLowerCase().includes('plin')
          ? 'plin'
          : (payload.paymentMethod || 'efectivo'),
        payment_status: 'pending',
        customer_name: fullNotes ? `${customerName} (${fullNotes})` : customerName,
        restaurant_id: tenantId,
      };

      const insertRes = await supabase.from('waiter_orders').insert([orderRecord]);
      if (insertRes.error) {
        console.error('Failed to insert order into waiter_orders:', insertRes.error.message);
        // Solo si la base de datos no tuviera la columna restaurant_id reintentar sin ella
        if (insertRes.error.code === '42703' || insertRes.error.message?.includes('column "restaurant_id"')) {
          const fallbackRecord: any = { ...orderRecord };
          delete fallbackRecord.restaurant_id;
          const res2 = await supabase.from('waiter_orders').insert([fallbackRecord]);
          if (res2.error) {
            console.error('CRITICAL: Failed to insert order into waiter_orders:', res2.error);
          }
        }
      }

      // Descontar stock de los productos vendidos
      if (Array.isArray(normalizedItems) && normalizedItems.length > 0) {
        try {
          for (const item of normalizedItems) {
            const qty = Number(item.quantity) || 1;
            const productId = item.product_id;
            const itemTitle = String(item.title || '').trim();

            let prodQuery = supabase
              .from('product_mappings')
              .select('id, ventify_id, title, stock, extra_data');

            if (tenantId) {
              prodQuery = prodQuery.eq('restaurant_id', tenantId);
            }
            if (productId) {
              prodQuery = prodQuery.or(`id.eq.${productId},ventify_id.eq.${productId}`);
            } else if (itemTitle) {
              prodQuery = prodQuery.ilike('title', itemTitle);
            }

            const { data: matchedProds } = await prodQuery.limit(1);
            let matchedProd = matchedProds?.[0];

            if (!matchedProd && itemTitle && tenantId) {
              const { data: titleMatched } = await supabase
                .from('product_mappings')
                .select('id, ventify_id, title, stock, extra_data')
                .eq('restaurant_id', tenantId)
                .ilike('title', itemTitle)
                .limit(1);
              matchedProd = titleMatched?.[0];
            }

            if (matchedProd) {
              // Si el producto no controla stock (ej. comidas / platos preparados de cocina)
              // o tiene stock null o track_stock === false, NO descontar stock
              const track_stock = matchedProd.extra_data?.track_stock !== undefined
                ? Boolean(matchedProd.extra_data.track_stock)
                : (matchedProd.stock !== null);

              if (!track_stock || matchedProd.stock === null) {
                continue; // Es plato preparado o sin control de inventario
              }

              const currentStock = Number(matchedProd.stock || 0);
              const newStock = Math.max(0, currentStock - qty);
              const extraData = matchedProd.extra_data || {};

              await supabase
                .from('product_mappings')
                .update({
                  stock: newStock,
                  extra_data: { ...extraData, stock: newStock },
                  updated_at: new Date().toISOString(),
                })
                .eq('id', matchedProd.id);
            }
          }

          memoryCache.invalidate(`products:catalog:${tenant.slug || tenantId}`);
          memoryCache.invalidate('products:*');
        } catch (stockErr) {
          console.warn('Error descontando stock en orders route:', stockErr);
        }
      }
    } catch (dbErr) {
      console.warn('Note: Could not insert to waiter_orders, continuing with memory orderId:', dbErr);
    }

    return NextResponse.json({
      success: true,
      orderId,
      message: 'Pedido registrado con éxito',
      total: payload.total,
    }, { status: 200 });
  } catch (error) {
    console.error('Error creating order:', error);
    return NextResponse.json({ error: 'Error interno del servidor al procesar pedido' }, { status: 500 });
  }
}