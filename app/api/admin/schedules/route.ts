import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

export async function GET(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'admin:schedules:read', limit: 60 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const tenant = await resolveTenantFromRequest(req);
    const tenantId = tenant.id;
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');

    const supabase = createAdminClient();
    let query = supabase
      .from('menu_schedules')
      .select('*')
      .order('start_time')
      .limit(100);

    if (isDefault) {
      query = query.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
    } else {
      query = query.eq('restaurant_id', tenantId);
    }

    const { data, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ data: data || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const tenant = await resolveTenantFromRequest(req);
    const tenantId = tenant.id;

    const body = await req.json();
    const supabase = createAdminClient();

    const payload: Record<string, any> = {
      menu_type: body.menu_type,
      label: body.label || '',
      day_of_week: null,
      days_of_week: body.days_of_week || null,
      start_time: body.start_time,
      end_time: body.end_time,
      is_active: body.is_active ?? true,
      restaurant_id: tenantId,
    };

    let insertRes = await supabase
      .from('menu_schedules')
      .insert(payload)
      .select()
      .single();

    if (insertRes.error && insertRes.error.message.includes('restaurant_id')) {
      delete payload.restaurant_id;
      insertRes = await supabase
        .from('menu_schedules')
        .insert(payload)
        .select()
        .single();
    }

    if (insertRes.error) return NextResponse.json({ error: insertRes.error.message }, { status: 500 });
    return NextResponse.json({ data: insertRes.data }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
