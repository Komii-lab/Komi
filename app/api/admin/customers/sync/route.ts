import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';
import { upsertCustomerFromOrder } from '@/lib/services/customers-upsert';
import { memoryCache } from '@/lib/cache/memory-cache';

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'admin:customers:sync', limit: 10, windowMs: 60_000 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const tenant = await resolveTenantFromRequest(req);
    const tenantId = tenant.id;
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');
    const supabase = createAdminClient();

    let ordersQuery = supabase
      .from('waiter_orders')
      .select('customer_name, customer_phone, customer_doc, customer_doc_type, created_at')
      .order('created_at', { ascending: false })
      .limit(400);

    if (isDefault) {
      ordersQuery = ordersQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
    } else {
      ordersQuery = ordersQuery.eq('restaurant_id', tenantId);
    }

    const { data: orders, error } = await ordersQuery;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const seenKeys = new Set<string>();
    let synced = 0;

    for (const o of orders || []) {
      const phone = String(o.customer_phone || '').replace(/\D/g, '');
      const doc = String(o.customer_doc || '').replace(/\D/g, '');
      if (!phone && !doc) continue;

      const key = `${phone}|${doc}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      const id = await upsertCustomerFromOrder(supabase, {
        restaurantId: tenantId,
        name: o.customer_name,
        phone,
        docType: o.customer_doc_type,
        docNumber: doc,
      });
      if (id) synced += 1;
    }

    memoryCache.invalidate('tenant:customers:*');
    return NextResponse.json({
      success: true,
      scanned: (orders || []).length,
      synced,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Error al sincronizar clientes' }, { status: 500 });
  }
}
