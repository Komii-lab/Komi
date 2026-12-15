import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { TablesConfig, RestaurantTable } from '@/types';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { getTenantPlanLimits } from '@/lib/services/plan-limits';
import { memoryCache } from '@/lib/cache/memory-cache';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

const DEFAULT_TABLES_CONFIG: TablesConfig = {
  total_tables: 12,
  default_capacity: 4,
  tables: Array.from({ length: 12 }, (_, i) => ({
    id: `table_${i + 1}`,
    number: String(i + 1),
    label: `Mesa ${i + 1}`,
    capacity: 4,
    zone: "Salón Principal",
    is_active: true,
  })),
};

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0',
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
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
    const rl = checkRateLimit(req, { group: 'admin:tables:read', limit: 120 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, {
      allowedRoles: ['owner', 'admin', 'superadmin', 'chef', 'cashier', 'staff'],
    });

    const { searchParams } = new URL(req.url);
    const requestedSlug = searchParams.get('slug') || req.headers.get('x-restaurant-id');

    if (!auth.authorized && !requestedSlug) return unauthorizedAdminResponse(auth.error);

    const tenant = await resolveTenantFromRequest(req);
    const planInfo = await getTenantPlanLimits(tenant);
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');
    const settingsKey = isDefault ? 'restaurant_tables' : `restaurant_tables_${tenant.slug}`;

    const config = await memoryCache.getOrSet(
      `tenant:tables:${settingsKey}`,
      async () => {
        const supabase = createAdminClient();
        const { data, error } = await supabase
          .from('site_settings')
          .select('value')
          .eq('key', settingsKey)
          .maybeSingle();

        if (error && error.code !== 'PGRST116') {
          console.warn('Error reading restaurant_tables from site_settings:', error.message);
          return DEFAULT_TABLES_CONFIG;
        }

        let parsed = data?.value;
        if (typeof parsed === 'string') {
          try {
            parsed = JSON.parse(parsed);
          } catch {
            parsed = null;
          }
        }

        if (parsed && Array.isArray((parsed as TablesConfig).tables)) {
          return parsed as TablesConfig;
        }
        return DEFAULT_TABLES_CONFIG;
      },
      120
    );

    return NextResponse.json(
      { success: true, data: config, plan: planInfo },
      { headers: { ...NO_CACHE_HEADERS, ...corsHeaders } }
    );
  } catch (err: any) {
    console.error('API /api/admin/tables GET error:', err);
    return NextResponse.json(
      { success: true, data: DEFAULT_TABLES_CONFIG },
      { headers: { ...NO_CACHE_HEADERS, ...corsHeaders } }
    );
  }
}

export async function POST(req: Request) {
  const auth = await verifyAdminAuth(req);
  if (!auth.authorized) {
    return unauthorizedAdminResponse(auth.error);
  }
  try {
    const tenant = await resolveTenantFromRequest(req);
    const planInfo = await getTenantPlanLimits(tenant);
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');
    const settingsKey = isDefault ? 'restaurant_tables' : `restaurant_tables_${tenant.slug}`;

    let body = await req.json();
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {}
    }

    const { total_tables, default_capacity = 4, tables } = body;

    if (!Array.isArray(tables)) {
      return NextResponse.json(
        { error: 'El listado de mesas debe ser un arreglo válido.' },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }

    // Validar estado de suscripción del restaurante
    if (planInfo.subscription?.isBlocked && !auth.user?.isSuperAdmin) {
      return NextResponse.json(
        {
          error: planInfo.subscription.message || 'La suscripción del restaurante no está activa. Regulariza tu membresía para continuar.',
          subscription_blocked: true,
        },
        { status: 403, headers: NO_CACHE_HEADERS }
      );
    }

    // Validar límite de mesas del plan SaaS
    if (planInfo.limits.tablesLimitType === 'hard' && tables.length > planInfo.limits.maxTables) {
      return NextResponse.json(
        {
          error: `Has superado el límite de mesas de tu plan (${planInfo.planName}: máximo ${planInfo.limits.maxTables} mesas). Actualiza tu suscripción en SuperAdmin para agregar más mesas.`
        },
        { status: 403, headers: NO_CACHE_HEADERS }
      );
    }

    const payload: TablesConfig = {
      total_tables: Number(total_tables) || tables.length,
      default_capacity: Number(default_capacity) || 4,
      tables: tables.map((t: any, index: number) => ({
        id: String(t.id || `table_${index + 1}`),
        number: String(t.number || index + 1).trim(),
        label: t.label ? String(t.label).trim() : `Mesa ${t.number || index + 1}`,
        capacity: Number(t.capacity) > 0 ? Number(t.capacity) : 4,
        zone: t.zone ? String(t.zone).trim() : "Salón Principal",
        is_active: t.is_active !== false,
        reservation:
          t.reservation && typeof t.reservation === 'object' && t.reservation.time
            ? {
                time: String(t.reservation.time).trim(),
                guests:
                  Number(t.reservation.guests) > 0
                    ? Number(t.reservation.guests)
                    : Number(t.capacity) > 0
                    ? Number(t.capacity)
                    : 4,
                customer_name: t.reservation.customer_name
                  ? String(t.reservation.customer_name).trim()
                  : undefined,
                notes: t.reservation.notes ? String(t.reservation.notes).trim() : undefined,
                created_at: t.reservation.created_at || new Date().toISOString(),
              }
            : null,
      })),
    };

    const supabase = createAdminClient();

    // Check if site_settings record exists first
    const { data: existing } = await supabase
      .from('site_settings')
      .select('id')
      .eq('key', settingsKey)
      .maybeSingle();

    let saveError;
    if (existing?.id) {
      const { error } = await supabase
        .from('site_settings')
        .update({
          value: payload,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id);
      saveError = error;
    } else {
      const { error } = await supabase
        .from('site_settings')
        .insert({
          key: settingsKey,
          value: payload,
          updated_at: new Date().toISOString(),
        });
      saveError = error;
    }

    if (saveError) {
      console.error('Error saving restaurant_tables:', saveError.message);
      return NextResponse.json(
        { error: saveError.message },
        { status: 500, headers: NO_CACHE_HEADERS }
      );
    }

    memoryCache.invalidate(`tenant:tables:${settingsKey}`);

    return NextResponse.json(
      { success: true, data: payload, plan: planInfo },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (err: any) {
    console.error('API /api/admin/tables POST error:', err);
    return NextResponse.json(
      { error: err.message || 'Error al guardar mesas' },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}

export async function PATCH(req: Request) {
  const auth = await verifyAdminAuth(req, {
    allowedRoles: ['owner', 'admin', 'superadmin', 'cashier', 'staff'],
  });
  if (!auth.authorized) {
    return unauthorizedAdminResponse(auth.error);
  }
  try {
    const tenant = await resolveTenantFromRequest(req);
    const planInfo = await getTenantPlanLimits(tenant);
    if (planInfo.subscription?.isBlocked && !auth.user?.isSuperAdmin) {
      return NextResponse.json(
        {
          error:
            planInfo.subscription.message ||
            'La suscripción del restaurante no está activa. Regulariza tu membresía para continuar.',
          subscription_blocked: true,
        },
        { status: 403, headers: { ...NO_CACHE_HEADERS, ...corsHeaders } }
      );
    }

    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');
    const settingsKey = isDefault ? 'restaurant_tables' : `restaurant_tables_${tenant.slug}`;

    let body = await req.json();
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {}
    }

    const { tableId, tableNumber, reservation } = body || {};
    if (!tableId && !tableNumber) {
      return NextResponse.json(
        { error: 'Se requiere tableId o tableNumber para actualizar la reserva.' },
        { status: 400, headers: { ...NO_CACHE_HEADERS, ...corsHeaders } }
      );
    }

    const supabase = createAdminClient();
    const { data: existing, error: readError } = await supabase
      .from('site_settings')
      .select('id, value')
      .eq('key', settingsKey)
      .maybeSingle();

    if (readError && readError.code !== 'PGRST116') {
      return NextResponse.json(
        { error: readError.message },
        { status: 500, headers: { ...NO_CACHE_HEADERS, ...corsHeaders } }
      );
    }

    let currentConfig: TablesConfig = DEFAULT_TABLES_CONFIG;
    let parsed = existing?.value;
    if (typeof parsed === 'string') {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        parsed = null;
      }
    }
    if (parsed && Array.isArray((parsed as TablesConfig).tables)) {
      currentConfig = parsed as TablesConfig;
    }

    let matched = false;
    const updatedTables: RestaurantTable[] = currentConfig.tables.map((t) => {
      const isMatch =
        (tableId && String(t.id) === String(tableId)) ||
        (tableNumber !== undefined && tableNumber !== null && String(t.number) === String(tableNumber));
      if (!isMatch) return t;
      matched = true;
      const sanitizedReservation =
        reservation && typeof reservation === 'object' && reservation.time
          ? {
              time: String(reservation.time).trim(),
              guests:
                Number(reservation.guests) > 0
                  ? Number(reservation.guests)
                  : Number(t.capacity) > 0
                  ? Number(t.capacity)
                  : 4,
              customer_name: reservation.customer_name
                ? String(reservation.customer_name).trim()
                : undefined,
              notes: reservation.notes ? String(reservation.notes).trim() : undefined,
              created_at: reservation.created_at || new Date().toISOString(),
            }
          : null;

      return {
        ...t,
        reservation: sanitizedReservation,
      };
    });

    if (!matched) {
      return NextResponse.json(
        { error: 'No se encontró la mesa especificada.' },
        { status: 404, headers: { ...NO_CACHE_HEADERS, ...corsHeaders } }
      );
    }

    const updatedConfig: TablesConfig = {
      ...currentConfig,
      tables: updatedTables,
    };

    let saveError;
    if (existing?.id) {
      const { error } = await supabase
        .from('site_settings')
        .update({
          value: updatedConfig,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id);
      saveError = error;
    } else {
      const { error } = await supabase
        .from('site_settings')
        .insert({
          key: settingsKey,
          value: updatedConfig,
          updated_at: new Date().toISOString(),
        });
      saveError = error;
    }

    if (saveError) {
      return NextResponse.json(
        { error: saveError.message },
        { status: 500, headers: { ...NO_CACHE_HEADERS, ...corsHeaders } }
      );
    }

    memoryCache.invalidate(`tenant:tables:${settingsKey}`);

    return NextResponse.json(
      { success: true, data: updatedConfig },
      { headers: { ...NO_CACHE_HEADERS, ...corsHeaders } }
    );
  } catch (err: unknown) {
    console.error('API /api/admin/tables PATCH error:', err);
    const msg = err instanceof Error ? err.message : 'Error al actualizar reserva de mesa';
    return NextResponse.json(
      { error: msg },
      { status: 500, headers: { ...NO_CACHE_HEADERS, ...corsHeaders } }
    );
  }
}

export async function PUT(req: Request) {
  return POST(req);
}
