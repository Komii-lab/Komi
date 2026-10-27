import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const { id } = await params;
    const body = await req.json();
    const tenant = await resolveTenantFromRequest(req);
    const targetRestId = auth.user?.restaurantId || tenant.id;
    const isSuperAdmin = (auth.user as any)?.role === 'superadmin';
    const supabase = createAdminClient();

    const update: Record<string, any> = {};
    if (body.type !== undefined) update.type = body.type;
    if (body.url !== undefined) update.url = body.url;
    if (body.alt_text !== undefined) update.alt_text = body.alt_text;
    if (body.section !== undefined) update.section = body.section;
    if (body.display_order !== undefined) update.display_order = body.display_order;
    if (body.is_active !== undefined) update.is_active = body.is_active;

    let updateQuery = supabase.from('media').update(update).eq('id', id);
    if (!isSuperAdmin && targetRestId) {
      updateQuery = updateQuery.eq('restaurant_id', targetRestId);
    }

    const { data, error } = await updateQuery.select().maybeSingle();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: 'Elemento multimedia no encontrado o no pertenece a tu cuenta.' }, { status: 404 });
    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const { id } = await params;
    const tenant = await resolveTenantFromRequest(req);
    const targetRestId = auth.user?.restaurantId || tenant.id;
    const isSuperAdmin = (auth.user as any)?.role === 'superadmin';
    const supabase = createAdminClient();

    let deleteQuery = supabase.from('media').delete().eq('id', id);
    if (!isSuperAdmin && targetRestId) {
      deleteQuery = deleteQuery.eq('restaurant_id', targetRestId);
    }

    const { error } = await deleteQuery;

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
