import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { memoryCache } from '@/lib/cache/memory-cache';

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await resolveTenantFromRequest(req);
    const { id } = await params;
    const body = await req.json();
    const normalizedMethod = body?.payment_method?.toLowerCase();
    if (!normalizedMethod || !['efectivo', 'yape', 'plin', 'tarjeta', 'mixto'].includes(normalizedMethod)) {
      return NextResponse.json({ error: 'Método de pago inválido' }, { status: 400 });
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

    const activeShift = shiftSetting?.value;
    if (!activeShift || activeShift.status !== 'open') {
      return NextResponse.json(
        {
          error: 'No se pueden procesar cobros ni ventas con la caja cerrada. Por favor apertura un turno de caja en el módulo de Caja.',
          cash_closed: true,
        },
        { status: 400 }
      );
    }
    // Si la comanda es para una mesa, archivarla al cobrar para liberar la mesa de inmediato
    const { data: existingOrd } = await supabase
      .from('waiter_orders')
      .select('order_type, table_number')
      .eq('id', id)
      .maybeSingle();

    const isTableOrder = existingOrd?.order_type === 'mesa' || (!existingOrd?.order_type && Boolean(existingOrd?.table_number));

    const { data, error } = await supabase
      .from('waiter_orders')
      .update({
        payment_method: normalizedMethod,
        payment_status: 'paid',
        archived: isTableOrder ? true : false,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 });

    // Invalidar caché de superadmin para reflejar ventas y GMV inmediatamente
    memoryCache.invalidate('superadmin:*');

    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}
