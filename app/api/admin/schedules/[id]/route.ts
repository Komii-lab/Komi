import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';

async function assertScheduleBelongsToTenant(
  supabase: ReturnType<typeof createAdminClient>,
  id: string,
  req: Request,
  auth: any
): Promise<NextResponse | null> {
  const { data } = await supabase
    .from('menu_schedules')
    .select('id, restaurant_id')
    .eq('id', id)
    .maybeSingle();
  if (!data) return NextResponse.json({ error: 'Horario no encontrado' }, { status: 404 });
  if (auth?.user?.isSuperAdmin) return null;
  const tenant = await resolveTenantFromRequest(req);
  if (data.restaurant_id && data.restaurant_id !== tenant.id) {
    return NextResponse.json({ error: 'Horario de otro restaurante.', code: 'TENANT_FORBIDDEN_403' }, { status: 403 });
  }
  return null;
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const { id } = await params;
    const supabase = createAdminClient();

    const forbidden = await assertScheduleBelongsToTenant(supabase, id, req, auth);
    if (forbidden) return forbidden;

    const body = await req.json();

    const update: Record<string, any> = {};
    if (body.menu_type !== undefined) update.menu_type = body.menu_type;
    if (body.label !== undefined) update.label = body.label;
    if (body.days_of_week !== undefined) update.days_of_week = body.days_of_week;
    if (body.start_time !== undefined) update.start_time = body.start_time;
    if (body.end_time !== undefined) update.end_time = body.end_time;
    if (body.is_active !== undefined) update.is_active = body.is_active;

    const { data, error } = await supabase
      .from('menu_schedules')
      .update(update)
      .eq('id', id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const { id } = await params;
    const supabase = createAdminClient();

    const forbidden = await assertScheduleBelongsToTenant(supabase, id, req, auth);
    if (forbidden) return forbidden;

    const { error } = await supabase
      .from('menu_schedules')
      .delete()
      .eq('id', id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
