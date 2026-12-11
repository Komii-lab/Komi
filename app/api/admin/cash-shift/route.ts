import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { checkTenantSubscriptionAccess } from '@/lib/services/subscription-guard';
import { memoryCache } from '@/lib/cache/memory-cache';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

interface CashShift {
  id: string;
  status: 'open' | 'closed';
  opened_at: string;
  closed_at?: string;
  initial_amount: number;
  initial_yape_amount?: number;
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

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-restaurant-id',
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders,
  });
}

export async function GET(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'cash:read', limit: 90 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, {
      allowedRoles: ['owner', 'admin', 'superadmin', 'cashier', 'staff'],
    });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const tenant = await resolveTenantFromRequest(req);
    const tenantId = tenant.id;
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');

    const activeShiftKey = isDefault ? 'komi_active_cash_shift' : `komi_active_cash_shift_${tenant.slug}`;
    const closedShiftsKey = isDefault ? 'komi_closed_cash_shifts' : `komi_closed_cash_shifts_${tenant.slug}`;
    const movementsKey = isDefault ? 'komi_cash_movements' : `komi_cash_movements_${tenant.slug}`;

    const supabase = createAdminClient();

    // 1. Obtener historial de turnos cerrados (de tabla normalizada con fallback a site_settings)
    const closedShifts = await memoryCache.getOrSet(
      `cash_shift:closed:${closedShiftsKey}`,
      async () => {
        try {
          const { data: shiftsData, error: shiftsErr } = await supabase
            .from('cash_shifts')
            .select('*')
            .eq('restaurant_id', tenantId)
            .eq('status', 'closed')
            .order('closed_at', { ascending: false })
            .limit(50);
          if (!shiftsErr && shiftsData && shiftsData.length > 0) {
            return shiftsData.map((s: any) => ({
              ...(s.metadata || {}),
              id: s.id,
              status: s.status,
              opened_at: s.opened_at,
              closed_at: s.closed_at,
              initial_amount: Number(s.initial_amount) || 0,
              initial_yape_amount: Number(s.initial_yape_amount) || 0,
              expected_cash: Number(s.final_cash_expected) || 0,
              counted_cash: Number(s.final_cash_real) || 0,
              difference: Number(s.cash_difference) || 0,
              cashier_name: s.cashier_name || 'Cajero',
            }));
          }
        } catch {}

        const { data } = await supabase
          .from('site_settings')
          .select('value')
          .eq('key', closedShiftsKey)
          .maybeSingle();
        return Array.isArray(data?.value) ? data.value : [];
      },
      30
    );
    const lastClosedShift = closedShifts[0];

    // 2. Obtener turno activo (de tabla normalizada con fallback a site_settings)
    const shiftSetting = await memoryCache.getOrSet(
      `cash_shift:active:${activeShiftKey}`,
      async () => {
        try {
          const { data: activeData, error: activeErr } = await supabase
            .from('cash_shifts')
            .select('*')
            .eq('restaurant_id', tenantId)
            .eq('status', 'open')
            .order('opened_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          if (!activeErr && activeData) {
            return {
              id: activeData.id,
              status: 'open',
              opened_at: activeData.opened_at,
              initial_amount: Number(activeData.initial_amount) || 0,
              initial_yape_amount: Number(activeData.initial_yape_amount) || 0,
              cashier_name: activeData.cashier_name,
              cashier_id: activeData.cashier_id,
              notes: activeData.notes,
            };
          }
        } catch {}

        const { data } = await supabase
          .from('site_settings')
          .select('value')
          .eq('key', activeShiftKey)
          .maybeSingle();
        return data?.value ?? null;
      },
      20
    );

    let activeShift: CashShift | null = shiftSetting ?? null;
    if (activeShift && activeShift.status !== 'open') {
      activeShift = null;
    }

    // 3. Obtener movimientos manuales (de tabla normalizada con fallback a site_settings)
    const allMovements: CashMovement[] = await memoryCache.getOrSet(
      `cash_shift:movements:${movementsKey}`,
      async () => {
        try {
          const { data: movData, error: movErr } = await supabase
            .from('cash_movements')
            .select('*')
            .eq('restaurant_id', tenantId)
            .order('created_at', { ascending: false })
            .limit(200);
          if (!movErr && movData && movData.length > 0) {
            return movData.map((m: any) => ({
              id: m.id,
              shift_id: m.shift_id,
              type: m.type as any,
              amount: Number(m.amount) || 0,
              reason: m.description,
              category: m.category,
              receipt_type: m.receipt_type,
              receipt_number: m.receipt_number,
              responsible: m.responsible,
              created_at: m.created_at,
            }));
          }
        } catch {}

        const { data } = await supabase
          .from('site_settings')
          .select('value')
          .eq('key', movementsKey)
          .maybeSingle();
        return Array.isArray(data?.value) ? data.value : [];
      },
      20
    );

    // Filtrar movimientos del turno actual (o de las últimas 24h si no hay shift_id)
    const currentMovements = activeShift
      ? allMovements.filter((m) => !m.shift_id || m.shift_id === activeShift.id)
      : allMovements.filter((m) => {
          const d = new Date(m.created_at);
          const now = new Date();
          return d.toDateString() === now.toDateString();
        });

    // 3. Obtener órdenes de venta filtradas por restaurante
    let ordersQuery = supabase
      .from('waiter_orders')
      .select('id, restaurant_id, waiter_id, waiter_name, total, payment_status, payment_method, status, created_at, updated_at, customer_name, table_number, items')
      .order('created_at', { ascending: false })
      .limit(2000);

    let cachedOtherIds: string[] = [];

    if (isDefault) {
      // Para Que Bravazo, excluir órdenes de otros restaurantes con caché de 3 min
      cachedOtherIds = await memoryCache.getOrSet('admin:other_restaurant_ids', async () => {
        const { data: otherRestaurants } = await supabase
          .from('restaurants')
          .select('id')
          .neq('slug', 'quebravazo')
          .limit(500);
        return (otherRestaurants || []).map((r: { id: string }) => r.id).filter(Boolean);
      }, 180);

      ordersQuery = ordersQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
    } else {
      // Para un tenant específico, buscar por restaurant_id o por usuarios del staff con caché
      const userIds = await memoryCache.getOrSet(`tenant:staff_user_ids:${tenantId}`, async () => {
        const { data: restUsers } = await supabase
          .from('admin_users')
          .select('id')
          .eq('restaurant_id', tenantId);
        return (restUsers || []).map((u: { id: string }) => u.id).filter(Boolean);
      }, 120);

      if (userIds.length > 0) {
        ordersQuery = ordersQuery.or(`restaurant_id.eq.${tenantId},waiter_id.in.(${userIds.join(',')})`);
      } else {
        ordersQuery = ordersQuery.eq('restaurant_id', tenantId);
      }
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const cutoffIso = activeShift?.opened_at || todayStart.toISOString();
    ordersQuery = ordersQuery.gte('updated_at', cutoffIso);

    const { data: ordersData, error: ordersError } = await ordersQuery;
    if (ordersError) {
      return NextResponse.json({ error: ordersError.message }, { status: 500 });
    }

    let orders = ordersData || [];
    if (isDefault && cachedOtherIds.length > 0) {
      const otherSet = new Set(cachedOtherIds);
      orders = orders.filter((o: { restaurant_id?: string | null }) => !o.restaurant_id || !otherSet.has(o.restaurant_id));
    }

    // Solo consideramos ventas pagadas o servidas, excluyendo canceladas y reembolsadas
    const validOrders = orders.filter(
      (o) =>
        (o.payment_status === 'paid' || o.status === 'served') &&
        o.status !== 'cancelled' &&
        o.payment_status !== 'refunded'
    );

    // 4. Calcular métricas por método de pago
    let cashSales = 0;
    let yapeSales = 0;
    let plinSales = 0;
    let cardSales = 0;
    let transferSales = 0;
    let totalSales = 0;
    const waiterMap: Record<string, { name: string; count: number; total: number }> = {};
    const methodCounts: Record<string, number> = {
      efectivo: 0,
      tarjeta: 0,
      plin: 0,
      yape: 0,
      transferencia: 0,
    };

    validOrders.forEach((o) => {
      const amount = Number(o.total) || 0;
      totalSales += amount;
      const pm = String(o.payment_method || '').toLowerCase().trim();

      if (pm.includes('efectivo') || pm === 'cash') {
        cashSales += amount;
        methodCounts.efectivo += 1;
      } else if (pm.includes('plin')) {
        plinSales += amount;
        methodCounts.plin += 1;
      } else if (pm.includes('yape')) {
        yapeSales += amount;
        methodCounts.yape += 1;
      } else if (pm.includes('tarjeta') || pm.includes('culqi') || pm.includes('pos')) {
        cardSales += amount;
        methodCounts.tarjeta += 1;
      } else if (pm.includes('transferencia')) {
        transferSales += amount;
        methodCounts.transferencia += 1;
      } else {
        // Por defecto si no especifica
        cashSales += amount;
        methodCounts.efectivo += 1;
      }

      const rawWaiter = (o.waiter_name || '').trim();
      const waiter = rawWaiter || 'Caja / Mostrador';
      if (!waiterMap[waiter]) {
        waiterMap[waiter] = { name: waiter, count: 0, total: 0 };
      }
      waiterMap[waiter].count += 1;
      waiterMap[waiter].total += amount;
    });

    const waiterSales = Object.values(waiterMap).sort((a, b) => b.total - a.total);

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
    const initialYapeAmount = activeShift ? Number(activeShift.initial_yape_amount) || 0 : 0;
    const totalInCash = initialAmount + cashSales + totalIngresos - totalOut;
    const totalInYape = initialYapeAmount + yapeSales;
    const salesCount = validOrders.length;
    const avgTicket = salesCount > 0 ? totalSales / salesCount : 0;

    // 5. Desglose porcentual de métodos de pago (con cache de 60s)
    let paymentConfig: any = null;
    try {
      const payKey = !tenant.is_default ? `komi_payment_methods_settings_${tenant.slug}` : 'komi_payment_methods_settings';
      paymentConfig = await memoryCache.getOrSet(
        `cash_shift:payment_cfg:${payKey}`,
        async () => {
          const { data: payRow } = await supabase
            .from('site_settings')
            .select('value')
            .eq('key', payKey)
            .maybeSingle();

          if (payRow?.value) {
            return payRow.value;
          } else if (!tenant.is_default) {
            const { data: globalRow } = await supabase
              .from('site_settings')
              .select('value')
              .eq('key', 'komi_payment_methods_settings')
              .maybeSingle();
            if (globalRow?.value) return globalRow.value;
          }
          return null;
        },
        60
      );
    } catch (e) {
      console.warn('Could not load payment settings for cash-shift:', e);
    }

    const disabledMethodsMap: Record<string, boolean> = {};
    if (paymentConfig?.methods && Array.isArray(paymentConfig.methods)) {
      paymentConfig.methods.forEach((m: any) => {
        if (m.enabled === false) {
          const k = (m.id || m.key || '').toLowerCase();
          disabledMethodsMap[k] = true;
          if (k === 'tarjeta' || k === 'culqi') {
            disabledMethodsMap['tarjeta'] = true;
            disabledMethodsMap['culqi'] = true;
          }
        }
      });
    }

    const totalMethodsRevenue = totalSales > 0 ? totalSales : 1;
    const allPaymentMethods = [
      {
        name: 'Efectivo',
        key: 'efectivo',
        amount: cashSales,
        count: methodCounts.efectivo,
        percent: Math.round((cashSales / totalMethodsRevenue) * 100),
        color: '#10b981', // green
        enabled: !disabledMethodsMap['efectivo'],
      },
      {
        name: 'CULQI / Tarjeta',
        key: 'tarjeta',
        amount: cardSales,
        count: methodCounts.tarjeta,
        percent: Math.round((cardSales / totalMethodsRevenue) * 100),
        color: '#8b5cf6', // purple
        enabled: !disabledMethodsMap['tarjeta'],
      },
      {
        name: 'Plin',
        key: 'plin',
        amount: plinSales,
        count: methodCounts.plin,
        percent: Math.round((plinSales / totalMethodsRevenue) * 100),
        color: '#06b6d4', // cyan
        enabled: !disabledMethodsMap['plin'],
      },
      {
        name: 'Yape',
        key: 'yape',
        amount: yapeSales,
        count: methodCounts.yape,
        percent: Math.round((yapeSales / totalMethodsRevenue) * 100),
        color: '#a855f7', // violet
        enabled: !disabledMethodsMap['yape'],
      },
      {
        name: 'Transferencia',
        key: 'transferencia',
        amount: transferSales,
        count: methodCounts.transferencia,
        percent: Math.round((transferSales / totalMethodsRevenue) * 100),
        color: '#f59e0b', // amber
        enabled: !disabledMethodsMap['transferencia'],
      },
    ];

    // Ocultar métodos desactivados que tengan S/ 0.00
    const paymentMethodsSummary = allPaymentMethods.filter(
      (m) => m.enabled || m.amount > 0
    );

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
        initialYapeAmount,
        totalInYape,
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
      waiterSales,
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
    const rl = checkRateLimit(req, { group: 'cash:write', limit: 60 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, {
      allowedRoles: ['owner', 'admin', 'superadmin', 'cashier', 'staff'],
    });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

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
          { status: 403 }
        );
      }
    }
    const tenantId = tenant.id;
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');

    const activeShiftKey = isDefault ? 'komi_active_cash_shift' : `komi_active_cash_shift_${tenant.slug}`;
    const closedShiftsKey = isDefault ? 'komi_closed_cash_shifts' : `komi_closed_cash_shifts_${tenant.slug}`;
    const movementsKey = isDefault ? 'komi_cash_movements' : `komi_cash_movements_${tenant.slug}`;

    const body = await req.json();
    const { action } = body;
    const supabase = createAdminClient();

    if (action === 'open_shift') {
      const { initial_amount = 0, initial_yape_amount = 0, cashier_name = 'Cajero', cashier_id = '', notes = '' } = body;
      const shiftUuid = crypto.randomUUID();

      const newShift: CashShift = {
        id: shiftUuid,
        status: 'open',
        opened_at: new Date().toISOString(),
        initial_amount: Number(initial_amount) || 0,
        initial_yape_amount: Number(initial_yape_amount) || 0,
        cashier_name,
        cashier_id,
        notes,
      };

      // 1. Guardar en tabla normalizada cash_shifts
      try {
        await supabase.from('cash_shifts').insert({
          id: shiftUuid,
          restaurant_id: tenantId,
          cashier_id: cashier_id && /^[0-9a-f-]{36}$/i.test(cashier_id) ? cashier_id : null,
          cashier_name: cashier_name || 'Cajero',
          status: 'open',
          opened_at: newShift.opened_at,
          initial_amount: newShift.initial_amount,
          initial_yape_amount: newShift.initial_yape_amount,
          notes: notes || '',
        });
      } catch (errDb) {
        console.warn('Fallback: no se pudo guardar en tabla cash_shifts:', errDb);
      }

      // 2. Sincronizar en site_settings para retrocompatibilidad total
      await supabase
        .from('site_settings')
        .upsert({ key: activeShiftKey, value: newShift }, { onConflict: 'key' });

      memoryCache.invalidate('cash_shift:*');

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
        .eq('key', activeShiftKey)
        .maybeSingle();

      const activeShiftId = shiftSetting?.value?.id || null;

      // Obtener movimientos existentes
      const { data: movementsSetting } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', movementsKey)
        .maybeSingle();

      const allMovements: CashMovement[] = Array.isArray(movementsSetting?.value) ? movementsSetting.value : [];

      const movementUuid = crypto.randomUUID();
      const newMovement: CashMovement = {
        id: movementUuid,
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

      // 1. Guardar en tabla normalizada cash_movements
      try {
        await supabase.from('cash_movements').insert({
          id: movementUuid,
          shift_id: activeShiftId && /^[0-9a-f-]{36}$/i.test(activeShiftId) ? activeShiftId : null,
          restaurant_id: tenantId,
          type: type.toLowerCase(),
          amount: Number(amount),
          description: newMovement.reason,
          category,
          receipt_type,
          receipt_number,
          responsible: newMovement.responsible,
          created_at: newMovement.created_at,
        });
      } catch (errDb) {
        console.warn('Fallback: no se pudo guardar en tabla cash_movements:', errDb);
      }

      // 2. Sincronizar en site_settings para retrocompatibilidad
      const updatedMovements = [newMovement, ...allMovements];

      await supabase
        .from('site_settings')
        .upsert({ key: movementsKey, value: updatedMovements }, { onConflict: 'key' });

      memoryCache.invalidate('cash_shift:*');

      return NextResponse.json({ success: true, movement: newMovement });
    }

    if (action === 'close_shift') {
      const { counted_cash = 0, counted_yape = 0, notes = '' } = body;

      // Obtener turno activo
      const { data: shiftSetting } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', activeShiftKey)
        .maybeSingle();

      let activeShift: CashShift | null = shiftSetting?.value ?? null;
      if (!activeShift || activeShift.status !== 'open') {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        activeShift = {
          id: `shift_${Date.now()}`,
          status: 'open',
          opened_at: todayStart.toISOString(),
          initial_amount: 0,
          initial_yape_amount: 0,
          cashier_name: isDefault ? 'Caja Principal' : `Caja ${tenant.name}`,
          notes: 'Turno de caja',
        };
      }

      // Obtener ventas del turno filtradas por restaurante
      let ordersQuery = supabase
        .from('waiter_orders')
        .select('total, payment_method, payment_status, status, restaurant_id, waiter_id, waiter_name, updated_at')
        .gte('updated_at', activeShift.opened_at);

      if (isDefault) {
        ordersQuery = ordersQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
      } else {
        const { data: restUsers } = await supabase
          .from('admin_users')
          .select('id')
          .eq('restaurant_id', tenantId);

        const userIds = (restUsers || []).map((u: { id: string }) => u.id).filter(Boolean);
        if (userIds.length > 0) {
          ordersQuery = ordersQuery.or(`restaurant_id.eq.${tenantId},waiter_id.in.(${userIds.join(',')})`);
        } else {
          ordersQuery = ordersQuery.eq('restaurant_id', tenantId);
        }
      }

      const { data: orders } = await ordersQuery;

      interface CloseShiftOrderRow {
        total?: number | string | null;
        payment_method?: string | null;
        payment_status?: string | null;
        status?: string | null;
        waiter_name?: string | null;
      }

      const isValidCloseOrder = (o: CloseShiftOrderRow) =>
        (o.payment_status === 'paid' || o.status === 'served') &&
        o.status !== 'cancelled' &&
        o.payment_status !== 'refunded';

      let cashSales = 0;
      let yapeSales = 0;
      let plinSales = 0;
      let cardSales = 0;
      let transferSales = 0;
      let totalSales = 0;
      let salesCount = 0;
      const closeMethodCounts = {
        efectivo: 0,
        yape: 0,
        plin: 0,
        tarjeta: 0,
        transferencia: 0,
      };
      const waiterMap: Record<string, { name: string; count: number; total: number }> = {};

      ((orders || []) as CloseShiftOrderRow[]).forEach((o) => {
        if (isValidCloseOrder(o)) {
          const tot = Number(o.total) || 0;
          totalSales += tot;
          salesCount += 1;
          const pm = String(o.payment_method || '').toLowerCase().trim();
          if (pm.includes('efectivo') || pm === 'cash' || !pm) {
            cashSales += tot;
            closeMethodCounts.efectivo += 1;
          } else if (pm.includes('plin')) {
            plinSales += tot;
            closeMethodCounts.plin += 1;
          } else if (pm.includes('yape')) {
            yapeSales += tot;
            closeMethodCounts.yape += 1;
          } else if (pm.includes('tarjeta') || pm.includes('culqi') || pm.includes('pos')) {
            cardSales += tot;
            closeMethodCounts.tarjeta += 1;
          } else if (pm.includes('transferencia')) {
            transferSales += tot;
            closeMethodCounts.transferencia += 1;
          } else {
            cashSales += tot;
            closeMethodCounts.efectivo += 1;
          }

          const rawWaiter = (o.waiter_name || '').trim();
          const waiter = rawWaiter || 'Caja / Mostrador';
          if (!waiterMap[waiter]) {
            waiterMap[waiter] = { name: waiter, count: 0, total: 0 };
          }
          waiterMap[waiter].count += 1;
          waiterMap[waiter].total += tot;
        }
      });

      const waiterSales = Object.values(waiterMap).sort((a, b) => b.total - a.total);

      // Movimientos
      const { data: movementsSetting } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', movementsKey)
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
      const initialYapeAmount = Number(activeShift.initial_yape_amount) || 0;
      const expectedCash = initialAmount + cashSales + totalIngresos - totalEgresos;
      const expectedYape = initialYapeAmount + yapeSales;
      const counted = Number(counted_cash) || 0;
      const countedYapeVal = counted_yape !== undefined && counted_yape !== null && String(counted_yape).trim() !== '' ? Number(counted_yape) : expectedYape;
      const difference = counted - expectedCash;
      const yapeDifference = countedYapeVal - expectedYape;

      const closedRecord = {
        ...activeShift,
        status: 'closed',
        closed_at: new Date().toISOString(),
        initial_amount: initialAmount,
        initial_yape_amount: initialYapeAmount,
        expected_cash: expectedCash,
        counted_cash: counted,
        difference,
        expected_yape: expectedYape,
        counted_yape: countedYapeVal,
        yape_difference: yapeDifference,
        cash_sales: cashSales,
        yape_sales: yapeSales,
        total_sales: totalSales,
        sales_count: salesCount,
        payment_methods_breakdown: {
          efectivo: { amount: cashSales, count: closeMethodCounts.efectivo },
          yape: { amount: yapeSales, count: closeMethodCounts.yape },
          plin: { amount: plinSales, count: closeMethodCounts.plin },
          tarjeta: { amount: cardSales, count: closeMethodCounts.tarjeta },
          transferencia: { amount: transferSales, count: closeMethodCounts.transferencia },
        },
        waiter_sales: waiterSales,
        total_egresos: totalEgresos,
        total_ingresos: totalIngresos,
        closing_notes: notes,
      };

      // 1. Actualizar en tabla normalizada cash_shifts
      try {
        if (activeShift.id && /^[0-9a-f-]{36}$/i.test(activeShift.id)) {
          await supabase.from('cash_shifts').update({
            status: 'closed',
            closed_at: closedRecord.closed_at,
            final_cash_expected: expectedCash,
            final_cash_real: counted,
            final_yape_expected: expectedYape,
            final_yape_real: countedYapeVal,
            cash_difference: difference,
            yape_difference: yapeDifference,
            total_sales: totalSales,
            total_cash_sales: cashSales,
            total_yape_sales: yapeSales,
            total_egresos: totalEgresos,
            total_ingresos: totalIngresos,
            closing_notes: notes || '',
            metadata: closedRecord,
            updated_at: new Date().toISOString(),
          }).eq('id', activeShift.id);
        }
      } catch (errDb) {
        console.warn('Fallback: no se pudo actualizar en tabla cash_shifts:', errDb);
      }

      // 2. Guardar en histórico de turnos cerrados de site_settings (evitando duplicados por id)
      const { data: closedShiftsSetting } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', closedShiftsKey)
        .maybeSingle();

      const closedShifts = Array.isArray(closedShiftsSetting?.value) ? closedShiftsSetting.value : [];
      const filteredExisting = closedShifts.filter((cs: any) => cs.id !== closedRecord.id);
      const updatedClosedShifts = [closedRecord, ...filteredExisting];

      await supabase
        .from('site_settings')
        .upsert({ key: closedShiftsKey, value: updatedClosedShifts }, { onConflict: 'key' });

      // Eliminar el turno activo de site_settings
      await supabase
        .from('site_settings')
        .delete()
        .eq('key', activeShiftKey);

      memoryCache.invalidate('cash_shift:*');

      return NextResponse.json({ success: true, closedShift: closedRecord });
    }

    return NextResponse.json({ error: 'Acción no válida' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error al procesar solicitud' }, { status: 500 });
  }
}
