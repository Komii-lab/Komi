import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const paid = searchParams.get('paid');
    const archived = searchParams.get('archived');
    const waiterId = searchParams.get('waiter_id');
    const waiterName = searchParams.get('waiter_name');

    const supabase = createAdminClient();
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

    const { data, error } = await query;

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ data });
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

