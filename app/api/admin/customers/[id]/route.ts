import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

function normalizePhone(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '').slice(0, 20);
}
function normalizeDoc(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '').slice(0, 20);
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const rl = checkRateLimit(req, { group: 'admin:customers:read', limit: 60 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef', 'cashier', 'staff'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const { id } = await params;
    const tenant = await resolveTenantFromRequest(req);
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');
    const supabase = createAdminClient();

    const { data: customer, error } = await supabase
      .from('customers')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!customer) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });

    // Aislamiento multi-tenant: el cliente debe pertenecer al restaurante de la sesión
    if (!auth.user?.isSuperAdmin && customer.restaurant_id && customer.restaurant_id !== tenant.id) {
      return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 });
    }

    let ordersQuery = supabase
      .from('waiter_orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (!isDefault) {
      ordersQuery = ordersQuery.eq('restaurant_id', tenant.id);
    } else {
      ordersQuery = ordersQuery.or(`restaurant_id.eq.${tenant.id},restaurant_id.is.null`);
    }

    const { data: orders } = await ordersQuery;

    const phone = normalizePhone(customer.phone);
    const doc = normalizeDoc(customer.doc_number);
    const matchedOrders = (orders || []).filter((o: any) => {
      if (o.customer_id && o.customer_id === customer.id) return true;
      if (phone && normalizePhone(o.customer_phone) === phone) return true;
      if (doc && normalizeDoc(o.customer_doc) === doc) return true;
      return false;
    });

    const totalSpent = matchedOrders
      .filter((o: any) => String(o.status || '').toLowerCase() !== 'cancelled')
      .reduce((sum: number, o: any) => sum + (Number(o.total) || 0), 0);

    return NextResponse.json({
      data: {
        ...customer,
        orders: matchedOrders,
        orders_count: matchedOrders.length,
        total_spent: totalSpent,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
  if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

  try {
    const { id } = await params;
    const body = await req.json();
    const supabase = createAdminClient();
    const tenant = await resolveTenantFromRequest(req);
    const targetRestId = auth.user?.restaurantId || tenant.id;

    const name = String(body.name || '').trim();
    const phone = normalizePhone(body.phone);
    const docNumber = normalizeDoc(body.doc_number || body.doc);
    const docType = String(body.doc_type || '').trim().toLowerCase();
    const address = String(body.address || '').trim();
    const notes = String(body.notes || '').trim();

    if (!name) {
      return NextResponse.json({ error: 'El nombre del cliente es obligatorio.' }, { status: 400 });
    }

    const conflictFilters: string[] = [];
    if (phone) conflictFilters.push(`phone.eq.${phone}`);
    if (docNumber) conflictFilters.push(`doc_number.eq.${docNumber}`);

    if (conflictFilters.length > 0) {
      const { data: existing } = await supabase
        .from('customers')
        .select('*')
        .eq('restaurant_id', targetRestId)
        .neq('id', id)
        .or(conflictFilters.join(','))
        .limit(1);
      if (existing && existing.length > 0) {
        return NextResponse.json(
          { error: `Ya existe otro cliente con ese WhatsApp o documento ("${existing[0].name}").`, conflict: true, existing: existing[0] },
          { status: 409 }
        );
      }
    }

    const isSuperAdmin = (auth.user as any)?.role === 'superadmin';
    let updateQuery = supabase
      .from('customers')
      .update({
        name,
        phone,
        doc_type: docType,
        doc_number: docNumber,
        address,
        notes,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (!isSuperAdmin && targetRestId) {
      updateQuery = updateQuery.eq('restaurant_id', targetRestId);
    }

    const { data, error } = await updateQuery.select().maybeSingle();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!data) return NextResponse.json({ error: 'Cliente no encontrado o no pertenece a tu cuenta.' }, { status: 404 });
    return NextResponse.json({ success: true, data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin'] });
  if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

  try {
    const { id } = await params;
    const tenant = await resolveTenantFromRequest(req);
    const targetRestId = auth.user?.restaurantId || tenant.id;
    const isSuperAdmin = (auth.user as any)?.role === 'superadmin';
    const supabase = createAdminClient();

    let delQuery = supabase.from('customers').delete().eq('id', id);
    if (!isSuperAdmin && targetRestId) {
      delQuery = delQuery.eq('restaurant_id', targetRestId);
    }
    const { error } = await delQuery;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}
