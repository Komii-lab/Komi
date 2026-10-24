import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { memoryCache } from '@/lib/cache/memory-cache';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

interface CustomerRow {
  id: string;
  restaurant_id: string | null;
  name: string;
  phone: string;
  doc_type: string;
  doc_number: string;
  address: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

function normalizePhone(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '').slice(0, 20);
}

function normalizeDoc(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '').slice(0, 20);
}

export async function GET(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'admin:customers:read', limit: 60 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const tenant = await resolveTenantFromRequest(req);
    const tenantId = tenant.id;
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');

    const { searchParams } = new URL(req.url);
    const q = (searchParams.get('q') || '').trim().toLowerCase();

    const result = await memoryCache.getOrSet(
      `tenant:customers:${tenantId}:${q}`,
      async () => {
        const supabase = createAdminClient();

        let customersQuery = supabase
          .from('customers')
          .select('*')
          .order('created_at', { ascending: false });

        const ninetyDaysAgo = new Date(Date.now() - 90 * 86400000).toISOString();
        let ordersQuery = supabase
          .from('waiter_orders')
          .select('customer_id, customer_phone, customer_doc, total, created_at, status, payment_status')
          .gte('created_at', ninetyDaysAgo);

        if (isDefault) {
          customersQuery = customersQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
          ordersQuery = ordersQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
        } else {
          customersQuery = customersQuery.eq('restaurant_id', tenantId);
          ordersQuery = ordersQuery.eq('restaurant_id', tenantId);
        }

        const [customersRes, ordersRes] = await Promise.all([
          customersQuery.limit(300),
          ordersQuery.limit(500),
        ]);

        if (customersRes.error) {
          const missingTable = /relation .*customers.* does not exist|does not exist/i.test(customersRes.error.message);
          if (missingTable) {
            return { data: [], migration_pending: true };
          }
          throw new Error(customersRes.error.message);
        }

        const customers = (customersRes.data || []) as CustomerRow[];
        const orders = ordersRes.data || [];

        const statsByKey = new Map<string, { count: number; total: number; last: string | null }>();
        const bump = (key: string, total: number, createdAt: string, counted: boolean) => {
          if (!key) return;
          const current = statsByKey.get(key) || { count: 0, total: 0, last: null };
          if (counted) current.count += 1;
          current.total += Number(total) || 0;
          if (!current.last || new Date(createdAt) > new Date(current.last)) current.last = createdAt;
          statsByKey.set(key, current);
        };

        for (const order of orders) {
          const status = String(order.status || '').toLowerCase();
          const counted = status !== 'cancelled';
          const amount = Number(order.total) || 0;
          const phoneKey = normalizePhone(order.customer_phone);
          const docKey = normalizeDoc(order.customer_doc);
          if (phoneKey) bump(`p:${phoneKey}`, amount, order.created_at, counted);
          if (docKey) bump(`d:${docKey}`, amount, order.created_at, counted);
          if (order.customer_id) bump(`i:${order.customer_id}`, amount, order.created_at, counted);
        }

        const enriched = customers.map((c) => {
          const byId = statsByKey.get(`i:${c.id}`);
          const byPhone = c.phone ? statsByKey.get(`p:${normalizePhone(c.phone)}`) : undefined;
          const byDoc = c.doc_number ? statsByKey.get(`d:${normalizeDoc(c.doc_number)}`) : undefined;
          const chosen = byId || byPhone || byDoc || { count: 0, total: 0, last: null };
          return {
            ...c,
            orders_count: chosen.count,
            total_spent: chosen.total,
            last_order_at: chosen.last,
          };
        });

        const filtered = q
          ? enriched.filter((c) => {
              const haystack = `${c.name} ${c.phone} ${c.doc_number}`.toLowerCase();
              return haystack.includes(q);
            })
          : enriched;

        return { data: filtered, total: filtered.length };
      },
      60
    );

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
  if (!auth.authorized) {
    return unauthorizedAdminResponse(auth.error);
  }

  try {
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
    if (!phone && !docNumber) {
      return NextResponse.json(
        { error: 'Ingresa al menos un WhatsApp o un documento (DNI/RUC).' },
        { status: 400 }
      );
    }

    // Buscar duplicados por WhatsApp o documento dentro del restaurante
    const conflictFilters: string[] = [];
    if (phone) conflictFilters.push(`phone.eq.${phone}`);
    if (docNumber) conflictFilters.push(`doc_number.eq.${docNumber}`);

    if (conflictFilters.length > 0) {
      const { data: existing } = await supabase
        .from('customers')
        .select('*')
        .eq('restaurant_id', targetRestId)
        .or(conflictFilters.join(','))
        .limit(1);

      if (existing && existing.length > 0) {
        const found = existing[0] as CustomerRow;
        const reason = phone && normalizePhone(found.phone) === phone ? 'WhatsApp' : 'documento';
        return NextResponse.json(
          {
            error: `Ya existe un cliente con ese ${reason}: "${found.name || 'Sin nombre'}". Búscalo y reutilízalo para no duplicarlo.`,
            conflict: true,
            existing: found,
          },
          { status: 409 }
        );
      }
    }

    const payload = {
      restaurant_id: targetRestId,
      name,
      phone,
      doc_type: docType,
      doc_number: docNumber,
      address,
      notes,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('customers')
      .insert(payload)
      .select()
      .single();

    if (error) {
      const missingTable = /relation .*customers.* does not exist|does not exist/i.test(error.message);
      if (missingTable) {
        return NextResponse.json(
          { error: 'La tabla de clientes aún no está creada. Ejecuta la migración SQL (migration_customers.sql).', migration_pending: true },
          { status: 409 }
        );
      }
      if (/duplicate key|unique/i.test(error.message)) {
        return NextResponse.json(
          { error: 'Ya existe un cliente con ese WhatsApp o documento.', conflict: true },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    memoryCache.invalidate('tenant:customers:*');

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}
