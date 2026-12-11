import { NextResponse } from 'next/server';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { superAdminService, SuperAdminValidationError } from '@/lib/services/superadmin.service';
import { rateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const CORS_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-restaurant-id, x-account-id, x-store-slug, x-device-id',
};

function withCors(res: NextResponse) {
  Object.entries(CORS_HEADERS).forEach(([k, v]) => res.headers.set(k, v));
  return res;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: Request) {
  try {
    const auth = await verifyAdminAuth(req, {
      allowedRoles: ['owner', 'admin', 'superadmin', 'chef', 'cashier', 'staff'],
    });
    if (!auth.authorized) {
      return withCors(unauthorizedAdminResponse(auth.error));
    }

    const tenant = await resolveTenantFromRequest(req);
    const tenantId = tenant?.id || auth.user?.restaurantId || '';
    if (!tenantId) {
      return NextResponse.json(
        { ok: false, error: 'No se pudo identificar el restaurante.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const { allowed, retryAfterMs } = rateLimit(`renewal_req:${tenantId}`, 5, 60000);
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: `Demasiadas solicitudes. Intenta en ${Math.max(1, Math.ceil(retryAfterMs / 1000))} segundos.` },
        { status: 429, headers: CORS_HEADERS }
      );
    }

    const body = await req.json();
    const allowedMethods = new Set(['yape', 'plin', 'transferencia', 'tarjeta']);
    const method = String(body.method || '').toLowerCase().trim() as 'yape' | 'plin' | 'transferencia' | 'tarjeta';
    if (!allowedMethods.has(method)) {
      return NextResponse.json(
        { ok: false, error: 'Método de pago no válido (usa yape, plin, transferencia o tarjeta).' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const reference = String(body.reference || '').trim();
    const billingCycle = body.billingCycle === 'annual' ? 'annual' : body.billingCycle === 'monthly' ? 'monthly' : undefined;
    const notes = typeof body.notes === 'string' ? body.notes.trim() : undefined;
    const voucherUrl = typeof body.voucherUrl === 'string' ? body.voucherUrl.trim() : undefined;

    const created = await superAdminService.createPendingPayment({
      accountId: tenantId,
      accountName: tenant?.name,
      billingCycle,
      method,
      reference,
      voucherUrl,
      notes,
    });

    return NextResponse.json({ ok: true, data: created }, { status: 201, headers: CORS_HEADERS });
  } catch (err: any) {
    const status = err instanceof SuperAdminValidationError ? err.statusCode : 500;
    const code = err instanceof SuperAdminValidationError ? err.code : undefined;
    return NextResponse.json(
      { ok: false, error: err?.message || 'Error registrando solicitud de renovación', ...(code ? { code } : {}) },
      { status, headers: CORS_HEADERS }
    );
  }
}
