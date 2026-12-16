import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ orderId: string }> }
) {
  try {
    const rl = checkRateLimit(req, { group: 'public:receipt', limit: 60, windowMs: 60_000 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const { orderId } = await params;
    const cleanId = decodeURIComponent(orderId || '').trim();
    if (!cleanId || cleanId.length > 120) {
      return NextResponse.json({ error: 'ID de comprobante inválido' }, { status: 400 });
    }

    const supabase = createAdminClient();

    // 1. Buscar primero en waiter_orders (mesas, POS, caja)
    let order: any = null;
    const { data: waiterOrder } = await supabase
      .from('waiter_orders')
      .select(
        'id, restaurant_id, table_number, order_type, customer_name, customer_doc, doc_type, payment_method, payment_status, items, total, cash_received, vuelto, created_at'
      )
      .eq('id', cleanId)
      .maybeSingle();

    if (waiterOrder) {
      order = waiterOrder;
    } else {
      // 2. Fallback a tabla orders (pedidos online / delivery)
      const { data: webOrder } = await supabase
        .from('orders')
        .select(
          'id, restaurant_id, order_type, customer_name, customer_doc, doc_type, payment_method, payment_status, items, total, created_at'
        )
        .eq('id', cleanId)
        .maybeSingle();
      if (webOrder) order = webOrder;
    }

    if (!order) {
      return NextResponse.json({ error: 'Comprobante no encontrado' }, { status: 404 });
    }

    let restaurantName = 'Komi Restobar';
    let restaurantAddress = '';
    let restaurantLogo = '';
    let restaurantRuc = '';
    let ticketFooter = '';
    let ticketLegal = '';

    if (order.restaurant_id) {
      const { data: rest } = await supabase
        .from('restaurants')
        .select('name, slug, address, logo_url')
        .eq('id', order.restaurant_id)
        .maybeSingle();

      if (rest) {
        restaurantName = rest.name || restaurantName;
        restaurantAddress = rest.address || '';
        restaurantLogo = rest.logo_url || '';

        if (rest.slug) {
          const { data: settingsRows } = await supabase
            .from('site_settings')
            .select('key, value')
            .in('key', [
              `restaurant_settings_${rest.slug}`,
              `restaurant_sunat_settings_${rest.slug}`,
              ...(rest.slug === 'quebravazo' ? ['restaurant_settings', 'restaurant_sunat_settings'] : []),
            ]);

          for (const row of settingsRows || []) {
            const val = row?.value;
            if (!val || typeof val !== 'object') continue;
            if (row.key.startsWith('restaurant_settings')) {
              if (val.name) restaurantName = val.name;
              if (val.address) restaurantAddress = val.address;
              if (val.ticket_logo_url) restaurantLogo = val.ticket_logo_url;
              else if (val.logo_url && !restaurantLogo) restaurantLogo = val.logo_url;
              if (val.ruc) restaurantRuc = val.ruc;
              if (val.ticket_footer) ticketFooter = val.ticket_footer;
              if (val.ticket_legal) ticketLegal = val.ticket_legal;
            }
            if (row.key.startsWith('restaurant_sunat_settings')) {
              if (val.nombreComercial) restaurantName = val.nombreComercial;
              if (val.direccion) restaurantAddress = val.direccion;
              if (val.ruc) restaurantRuc = val.ruc;
            }
          }
        }
      }
    }

    return NextResponse.json({
      receipt: {
        orderId: order.id,
        restaurantName,
        restaurantAddress,
        restaurantLogo,
        restaurantRuc,
        ticketFooter,
        ticketLegal,
        tableNumber: order.table_number ?? null,
        orderType: order.order_type ?? null,
        customerName: order.customer_name || 'Cliente General',
        customerDoc: order.customer_doc || null,
        docType: order.doc_type || 'nota_venta',
        paymentMethod: order.payment_method || 'Efectivo',
        paymentStatus: order.payment_status || 'paid',
        items: Array.isArray(order.items) ? order.items : [],
        total: Number(order.total || 0),
        cashReceived: order.cash_received != null ? Number(order.cash_received) : undefined,
        vuelto: order.vuelto != null ? Number(order.vuelto) : undefined,
        createdAt: order.created_at,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Error al cargar comprobante' },
      { status: 500 }
    );
  }
}
