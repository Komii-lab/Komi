import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

interface CashShift {
  id: string;
  status: 'open' | 'closed';
  opened_at: string;
  closed_at?: string;
  initial_amount: number;
  cashier_name: string;
  cashier_id?: string;
  notes?: string;
}

interface CashMovement {
  id: string;
  shift_id?: string;
  type: 'egreso' | 'ingreso' | 'adelanto';
  amount: number;
  reason: string;
  category: string;
  receipt_type?: string;
  receipt_number?: string;
  responsible: string;
  created_at: string;
}

export async function GET(req: Request) {
  try {
    const supabase = createAdminClient();

    // 1. Obtener historial de turnos cerrados
    const { data: closedShiftsSetting } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'komi_closed_cash_shifts')
      .maybeSingle();

    const closedShifts = Array.isArray(closedShiftsSetting?.value) ? closedShiftsSetting.value : [];
    const lastClosedShift = closedShifts[0];

    // 2. Obtener turno activo
    const { data: shiftSetting } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'komi_active_cash_shift')
      .maybeSingle();

    let activeShift: CashShift | null = shiftSetting?.value ?? null;

    // Si no hay turno activo registrado, pero no se ha cerrado la caja hoy, auto-activamos la caja abierta
    if (!activeShift) {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const lastClosedAt = lastClosedShift?.closed_at ? new Date(lastClosedShift.closed_at) : null;
      const closedToday = lastClosedAt && lastClosedAt >= todayStart;

      if (!closedToday) {
        activeShift = {
          id: `shift_${Date.now()}`,
          status: 'open',
          opened_at: todayStart.toISOString(),
          initial_amount: 0,
          cashier_name: 'Caja Principal',
          notes: 'Turno activo',
        };
        await supabase
          .from('site_settings')
          .upsert({ key: 'komi_active_cash_shift', value: activeShift }, { onConflict: 'key' });
      }
    }

    // 3. Obtener movimientos manuales (egresos, ingresos, adelantos)
    const { data: movementsSetting } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'komi_cash_movements')
      .maybeSingle();

    const allMovements: CashMovement[] = Array.isArray(movementsSetting?.value) ? movementsSetting.value : [];

    // Filtrar movimientos del turno actual (o de las últimas 24h si no hay shift_id)
    const currentMovements = activeShift
      ? allMovements.filter((m) => !m.shift_id || m.shift_id === activeShift.id)
      : allMovements.filter((m) => {
          const d = new Date(m.created_at);
          const now = new Date();
          return d.toDateString() === now.toDateString();
        });

    // 3. Obtener órdenes de venta
    // Si hay turno activo, tomamos órdenes desde su apertura; de lo contrario, órdenes del día
    let ordersQuery = supabase
      .from('waiter_orders')
      .select('*')
      .order('created_at', { ascending: false });

    if (activeShift?.opened_at) {
      ordersQuery = ordersQuery.gte('created_at', activeShift.opened_at);
    } else {
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      ordersQuery = ordersQuery.gte('created_at', todayStart.toISOString());
    }

    const { data: ordersData, error: ordersError } = await ordersQuery;
    if (ordersError) {
      return NextResponse.json({ error: ordersError.message }, { status: 500 });
    }

    const orders = ordersData || [];

    // Solo consideramos ventas pagadas o servidas
    const validOrders = orders.filter(
      (o) => o.payment_status === 'paid' || o.status === 'served'
    );

    // 4. Calcular métricas por método de pago
    let cashSales = 0;
    let yapeSales = 0;
    let plinSales = 0;
    let cardSales = 0;
    let transferSales = 0;
    let totalSales = 0;

    validOrders.forEach((o) => {
      const amount = Number(o.total) || 0;
      totalSales += amount;
      const pm = String(o.payment_method || '').toLowerCase().trim();

      if (pm.includes('efectivo') || pm === 'cash') {
        cashSales += amount;
      } else if (pm.includes('plin')) {
        plinSales += amount;
      } else if (pm.includes('yape')) {
        yapeSales += amount;
      } else if (pm.includes('tarjeta') || pm.includes('culqi') || pm.includes('pos')) {
        cardSales += amount;
      } else if (pm.includes('transferencia')) {
        transferSales += amount;
      } else {
        // Por defecto si no especifica
        cashSales += amount;
      }
    });

    // Egresos, adelantos e ingresos
    let totalEgresos = 0;
    let totalAdelantos = 0;
    let totalIngresos = 0;

    currentMovements.forEach((m) => {
      const amt = Number(m.amount) || 0;
      if (m.type === 'egreso') {
        totalEgresos += amt;
      } else if (m.type === 'adelanto') {
        totalAdelantos += amt;
      } else if (m.type === 'ingreso') {
        totalIngresos += amt;
      }
    });

    const totalOut = totalEgresos + totalAdelantos;
    const initialAmount = activeShift ? Number(activeShift.initial_amount) || 0 : 0;
    const totalInCash = initialAmount + cashSales + totalIngresos - totalOut;
    const salesCount = validOrders.length;
    const avgTicket = salesCount > 0 ? totalSales / salesCount : 0;

    // 5. Desglose porcentual de métodos de pago
    const totalMethodsRevenue = totalSales > 0 ? totalSales : 1;
    const paymentMethodsSummary = [
      {
        name: 'Efectivo',
        key: 'efectivo',
        amount: cashSales,
        percent: Math.round((cashSales / totalMethodsRevenue) * 100),
        color: '#10b981', // green
      },
      {
        name: 'CULQI / Tarjeta',
        key: 'tarjeta',
        amount: cardSales,
        percent: Math.round((cardSales / totalMethodsRevenue) * 100),
        color: '#8b5cf6', // purple
      },
      {
        name: 'Plin',
        key: 'plin',
        amount: plinSales,
        percent: Math.round((plinSales / totalMethodsRevenue) * 100),
        color: '#06b6d4', // cyan
      },
      {
        name: 'Yape',
        key: 'yape',
        amount: yapeSales,
        percent: Math.round((yapeSales / totalMethodsRevenue) * 100),
        color: '#a855f7', // violet
      },
      {
        name: 'Transferencia',
        key: 'transferencia',
        amount: transferSales,
        percent: Math.round((transferSales / totalMethodsRevenue) * 100),
        color: '#3b82f6', // blue
      },
    ];

    // 6. Tiempo activo
    const startTimeStr = activeShift?.opened_at || (validOrders[validOrders.length - 1]?.created_at ?? new Date().toISOString());
    const startTime = new Date(startTimeStr);
    const now = new Date();
    const diffMs = Math.max(0, now.getTime() - startTime.getTime());
    const hoursActive = Math.floor(diffMs / (1000 * 60 * 60));
    const minsActive = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

    // Formatear últimas ventas
    const recentSales = validOrders.slice(0, 30).map((o) => {
      const d = new Date(o.created_at);
      const timeStr = d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });
      return {
        id: o.id,
        code: o.id ? `Venta #${o.id.slice(0, 6).toUpperCase()}` : 'Venta',
        time: timeStr,
        cashier: o.waiter_name || 'Cajero 1',
        customer: o.customer_name || 'Público General',
        table: o.table_number ? `Mesa ${o.table_number}` : 'Llevar',
        amount: Number(o.total) || 0,
        payment_method: o.payment_method || 'efectivo',
        items: o.items || [],
      };
    });

    return NextResponse.json({
      activeShift,
      isOpen: !!activeShift && activeShift.status === 'open',
      summary: {
        totalInCash,
        initialAmount,
        totalSales,
        salesCount,
        avgTicket,
        hoursActive,
        minsActive,
        startTimeFormatted: startTime.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
        totalEgresos,
        totalAdelantos,
        totalIngresos,
        reservasCount: 0,
        depositosReservas: 0,
        depositosPedidos: 0,
      },
      paymentMethods: paymentMethodsSummary,
      egresosList: currentMovements,
      allMovements,
      recentSales,
      closedShifts,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno del servidor' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action } = body;
    const supabase = createAdminClient();

    if (action === 'open_shift') {
      const { initial_amount = 0, cashier_name = 'Cajero', cashier_id = '', notes = '' } = body;

      const newShift: CashShift = {
        id: `shift_${Date.now()}`,
        status: 'open',
        opened_at: new Date().toISOString(),
        initial_amount: Number(initial_amount) || 0,
        cashier_name,
        cashier_id,
        notes,
      };

      await supabase
        .from('site_settings')
        .upsert({ key: 'komi_active_cash_shift', value: newShift }, { onConflict: 'key' });

      return NextResponse.json({ success: true, shift: newShift });
    }

    if (action === 'add_movement') {
      const {
        type = 'egreso',
        amount = 0,
        reason = '',
        category = 'Otro',
        receipt_type = 'Sin comprobante',
        receipt_number = '',
        responsible = 'Cajero',
      } = body;

      if (!amount || Number(amount) <= 0) {
        return NextResponse.json({ error: 'El monto debe ser mayor a 0' }, { status: 400 });
      }

      // Obtener turno activo
      const { data: shiftSetting } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'komi_active_cash_shift')
        .maybeSingle();

      const activeShiftId = shiftSetting?.value?.id || null;

      // Obtener movimientos existentes
      const { data: movementsSetting } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'komi_cash_movements')
        .maybeSingle();

      const allMovements: CashMovement[] = Array.isArray(movementsSetting?.value) ? movementsSetting.value : [];

      const newMovement: CashMovement = {
        id: `mov_${Date.now()}`,
        shift_id: activeShiftId,
        type,
        amount: Number(amount),
        reason: reason.trim() || (type === 'adelanto' ? 'Adelanto a personal' : type === 'ingreso' ? 'Ingreso extra' : 'Egreso de caja'),
        category,
        receipt_type,
        receipt_number,
        responsible: responsible || 'Cajero',
        created_at: new Date().toISOString(),
      };

      const updatedMovements = [newMovement, ...allMovements];

      await supabase
        .from('site_settings')
        .upsert({ key: 'komi_cash_movements', value: updatedMovements }, { onConflict: 'key' });

      return NextResponse.json({ success: true, movement: newMovement });
    }

    if (action === 'close_shift') {
      const { counted_cash = 0, notes = '' } = body;

      // Obtener turno activo
      const { data: shiftSetting } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'komi_active_cash_shift')
        .maybeSingle();

      const activeShift: CashShift | null = shiftSetting?.value ?? null;
      if (!activeShift) {
        return NextResponse.json({ error: 'No hay turno activo para cerrar' }, { status: 400 });
      }

      // Obtener ventas del turno
      const { data: orders } = await supabase
        .from('waiter_orders')
        .select('total, payment_method, payment_status, status')
        .gte('created_at', activeShift.opened_at);

      let cashSales = 0;
      let totalSales = 0;
      (orders || []).forEach((o) => {
        if (o.payment_status === 'paid' || o.status === 'served') {
          const tot = Number(o.total) || 0;
          totalSales += tot;
          const pm = String(o.payment_method || '').toLowerCase().trim();
          if (pm.includes('efectivo') || pm === 'cash' || !pm) {
            cashSales += tot;
          }
        }
      });

      // Movimientos
      const { data: movementsSetting } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'komi_cash_movements')
        .maybeSingle();

      const allMovements: CashMovement[] = Array.isArray(movementsSetting?.value) ? movementsSetting.value : [];
      const currentMovements = allMovements.filter((m) => m.shift_id === activeShift.id);

      let totalEgresos = 0;
      let totalIngresos = 0;
      currentMovements.forEach((m) => {
        const amt = Number(m.amount) || 0;
        if (m.type === 'egreso' || m.type === 'adelanto') totalEgresos += amt;
        else if (m.type === 'ingreso') totalIngresos += amt;
      });

      const initialAmount = Number(activeShift.initial_amount) || 0;
      const expectedCash = initialAmount + cashSales + totalIngresos - totalEgresos;
      const counted = Number(counted_cash) || 0;
      const difference = counted - expectedCash;

      const closedRecord = {
        ...activeShift,
        status: 'closed',
        closed_at: new Date().toISOString(),
        expected_cash: expectedCash,
        counted_cash: counted,
        difference,
        cash_sales: cashSales,
        total_sales: totalSales,
        total_egresos: totalEgresos,
        total_ingresos: totalIngresos,
        closing_notes: notes,
      };

      // Guardar en histórico de turnos cerrados
      const { data: closedShiftsSetting } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'komi_closed_cash_shifts')
        .maybeSingle();

      const closedShifts = Array.isArray(closedShiftsSetting?.value) ? closedShiftsSetting.value : [];
      const updatedClosedShifts = [closedRecord, ...closedShifts];

      await supabase
        .from('site_settings')
        .upsert({ key: 'komi_closed_cash_shifts', value: updatedClosedShifts }, { onConflict: 'key' });

      // Eliminar el turno activo
      await supabase
        .from('site_settings')
        .upsert({ key: 'komi_active_cash_shift', value: null }, { onConflict: 'key' });

      return NextResponse.json({ success: true, closedShift: closedRecord });
    }

    return NextResponse.json({ error: 'Acción no válida' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error al procesar solicitud' }, { status: 500 });
  }
}
