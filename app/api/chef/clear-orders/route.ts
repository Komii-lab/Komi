import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';

export async function POST(req: Request) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ['chef', 'owner', 'admin', 'superadmin'] });
    if (!auth.authorized || !auth.user) {
      return unauthorizedAdminResponse(auth.error || 'Acceso Denegado: Se requieren permisos de Cocina o Administración.');
    }

    const tenant = await resolveTenantFromRequest(req);
    const tenantId = tenant.id;
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');

    const supabase = createAdminClient();

    // Obtener los usuarios de este restaurante
    const { data: restUsers } = await supabase
      .from('admin_users')
      .select('id')
      .eq('restaurant_id', tenantId);

    const userIds = (restUsers || []).map((u: any) => u.id);

    let updateQuery = supabase
      .from('waiter_orders')
      .update({
        archived: true,
        updated_at: new Date().toISOString(),
      })
      .eq('archived', false)
      .in('status', ['pending', 'confirmed', 'preparing', 'served']);

    if (!isDefault) {
      if (userIds.length > 0) {
        updateQuery = updateQuery.or(`restaurant_id.eq.${tenantId},waiter_id.in.(${userIds.join(',')})`);
      } else {
        updateQuery = updateQuery.eq('restaurant_id', tenantId);
      }
    } else {
      updateQuery = updateQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
    }

    const { data, error } = await updateQuery.select('id');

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
