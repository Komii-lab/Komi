import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export async function POST() {
  try {
    const supabase = createAdminClient();

    // Marcar como archivadas las órdenes de cocina para despejar la pantalla KDS del chef
    const { data, error } = await supabase
      .from('waiter_orders')
      .update({
        archived: true,
        updated_at: new Date().toISOString(),
      })
      .eq('archived', false)
      .in('status', ['pending', 'confirmed', 'preparing', 'served'])
      .select('id');

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      clearedCount: data?.length || 0,
      message: 'Comandas de cocina limpiadas con éxito',
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}
