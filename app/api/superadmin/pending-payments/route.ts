import { NextResponse } from 'next/server';
import { superAdminService, SuperAdminValidationError } from '@/lib/services/superadmin.service';
import { verifySuperAdminAuth, unauthorizedResponse } from '@/lib/services/superadmin-auth';

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-superadmin-key, x-superadmin-token',
};

function withHeaders(res: NextResponse) {
  Object.entries(NO_CACHE_HEADERS).forEach(([k, v]) => res.headers.set(k, v));
  return res;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: NO_CACHE_HEADERS });
}

export async function GET(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return withHeaders(unauthorizedResponse(auth.error));

    const pending = await superAdminService.getPendingPayments();
    return NextResponse.json({ ok: true, data: pending }, { headers: NO_CACHE_HEADERS });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500, headers: NO_CACHE_HEADERS });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return withHeaders(unauthorizedResponse(auth.error));

    const { id, action, reason } = await req.json();
    if (!id || !action) {
      return NextResponse.json(
        { ok: false, error: 'id y action ("approve" | "reject") son requeridos' },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === 'approve') {
      const res = await superAdminService.approvePayment(id);
      if (!res) return NextResponse.json({ ok: false, error: 'Pago no encontrado' }, { status: 404, headers: NO_CACHE_HEADERS });
      return NextResponse.json({ ok: true, data: res }, { headers: NO_CACHE_HEADERS });
    } else if (action === 'reject') {
      const res = await superAdminService.rejectPayment(id, reason);
      if (!res) return NextResponse.json({ ok: false, error: 'Pago no encontrado' }, { status: 404, headers: NO_CACHE_HEADERS });
      return NextResponse.json({ ok: true, data: res }, { headers: NO_CACHE_HEADERS });
    }

    return NextResponse.json({ ok: false, error: 'Acción no válida' }, { status: 400, headers: NO_CACHE_HEADERS });
  } catch (err: any) {
    const status = err instanceof SuperAdminValidationError ? err.statusCode : 500;
    const code = err instanceof SuperAdminValidationError ? err.code : undefined;
    return NextResponse.json({ ok: false, error: err?.message, ...(code ? { code } : {}) }, { status, headers: NO_CACHE_HEADERS });
  }
}
