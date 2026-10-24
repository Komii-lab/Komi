import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

function normalizePhone(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '').slice(0, 20);
}
function normalizeDoc(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '').slice(0, 20);
}

export async function GET(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'customers:read', limit: 90 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, {
      allowedRoles: ['owner', 'admin', 'superadmin', 'chef', 'cashier', 'staff'],
    });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const tenant = await resolveTenantFromRequest(req);
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get('q') || '').trim();

    const supabase = createAdminClient();

    let query = supabase
      .from('customers')
      .select('id, name, phone, doc_type, doc_number, address')
      .order('created_at', { ascending: false })
      .limit(20);

    if (isDefault) {
      query = query.or(`restaurant_id.eq.${tenant.id},restaurant_id.is.null`);
    } else {
      query = query.eq('restaurant_id', tenant.id);
    }

    if (q) {
      const digits = q.replace(/\D/g, '');
      const filters = [`name.ilike.%${q}%`];
      if (digits) {
        filters.push(`phone.ilike.%${digits}%`);
        filters.push(`doc_number.ilike.%${digits}%`);
      }
      query = query.or(filters.join(','));
    }

    const { data, error } = await query;
    if (error) {
      const missingTable = /relation .*customers.* does not exist|does not exist/i.test(error.message);
      if (missingTable) return NextResponse.json({ data: [], migration_pending: true });
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ data: data || [] });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'customers:write', limit: 60 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, {
      allowedRoles: ['owner', 'admin', 'superadmin', 'chef', 'cashier', 'staff'],
    });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const body = await req.json();
    const supabase = createAdminClient();
    const tenant = await resolveTenantFromRequest(req);
    const targetRestId = tenant.id;

    const name = String(body.name || '').trim();
    const phone = normalizePhone(body.phone);
    const docNumber = normalizeDoc(body.doc_number || body.doc);
    const docType = String(body.doc_type || '').trim().toLowerCase();
    const address = String(body.address || '').trim();

    if (!name) {
      return NextResponse.json({ error: 'El nombre del cliente es obligatorio.' }, { status: 400 });
    }
    if (!phone && !docNumber) {
      return NextResponse.json(
        { error: 'Ingresa al menos un WhatsApp o un documento (DNI/RUC).' },
        { status: 400 }
      );
    }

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
        const found = existing[0];
        const reason = phone && normalizePhone(found.phone) === phone ? 'WhatsApp' : 'documento';
        return NextResponse.json(
          {
            error: `Ya existe un cliente con ese ${reason}: "${found.name}".`,
            conflict: true,
            existing: found,
          },
          { status: 409 }
        );
      }
    }

    const { data, error } = await supabase
      .from('customers')
      .insert({
        restaurant_id: targetRestId,
        name,
        phone,
        doc_type: docType,
        doc_number: docNumber,
        address,
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      const missingTable = /relation .*customers.* does not exist|does not exist/i.test(error.message);
      if (missingTable) {
        return NextResponse.json(
          { error: 'La tabla de clientes aún no está creada (ejecuta migration_customers.sql).', migration_pending: true },
          { status: 409 }
        );
      }
      if (/duplicate key|unique/i.test(error.message)) {
        return NextResponse.json({ error: 'Ya existe un cliente con ese WhatsApp o documento.', conflict: true }, { status: 409 });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}
