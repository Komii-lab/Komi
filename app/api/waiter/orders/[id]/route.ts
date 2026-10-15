import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from('waiter_orders')
      .select('*')
      .eq('id', id)
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 });
    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const supabase = createAdminClient();

    const allowed = ['table_number', 'order_type', 'items', 'subtotal', 'takeaway_charge', 'total', 'status', 'archived', 'payment_method', 'payment_status', 'customer_name', 'customer_phone', 'customer_doc', 'customer_doc_type', 'customer_id', 'doc_type', 'notes', 'refund_reason'];
    const updates: Record<string, any> = {};
    for (const key of allowed) {
      if (body[key] !== undefined) updates[key] = body[key];
    }
    updates.updated_at = new Date().toISOString();

    let updateRes = await supabase
      .from('waiter_orders')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    // Fallback si la migración CRM aún no se ejecutó (columnas inexistentes)
    if (updateRes.error && /customer_phone|customer_doc|customer_doc_type|customer_id|doc_type/i.test(updateRes.error.message)) {
      const safeUpdates = { ...updates };
      delete safeUpdates.customer_phone;
      delete safeUpdates.customer_doc;
      delete safeUpdates.customer_doc_type;
      delete safeUpdates.customer_id;
      delete safeUpdates.doc_type;
      updateRes = await supabase
        .from('waiter_orders')
        .update(safeUpdates)
        .eq('id', id)
        .select()
        .single();
    }

    // Fallback si la migración de devoluciones aún no se ejecutó (columnas notes/refund_reason inexistentes).
    // En ese caso guardamos el motivo dentro de customer_name o simplemente omitimos esas columnas
    // para que el cambio de estado refunded igual se aplique y no falle con "no acepta".
    if (updateRes.error && /notes|refund_reason/i.test(updateRes.error.message)) {
      const safeUpdates = { ...updates };
      delete safeUpdates.notes;
      delete safeUpdates.refund_reason;
      updateRes = await supabase
        .from('waiter_orders')
        .update(safeUpdates)
        .eq('id', id)
        .select()
        .single();
    }

    const { data, error } = updateRes;

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 });
    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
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

    // 2. Si es una comanda de mesa, archivar cualquier otra orden pendiente o huerfana de esa mesa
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

    return NextResponse.json({ ok: true, data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}
