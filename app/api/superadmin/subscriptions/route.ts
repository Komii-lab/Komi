import { NextResponse } from 'next/server';
import { superAdminService, SuperAdminValidationError } from '@/lib/services/superadmin.service';
import { verifySuperAdminAuth, unauthorizedResponse } from '@/lib/services/superadmin-auth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-superadmin-key, x-superadmin-token',
};

function withNoCache(res: NextResponse) {
  Object.entries(NO_CACHE_HEADERS).forEach(([k, v]) => res.headers.set(k, v));
  return res;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: NO_CACHE_HEADERS });
}

export async function GET(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) {
      return withNoCache(unauthorizedResponse(auth.error));
    }

    const subscriptions = await superAdminService.getSubscriptions();
    return NextResponse.json({ ok: true, data: subscriptions }, { headers: NO_CACHE_HEADERS });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500, headers: NO_CACHE_HEADERS });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return withNoCache(unauthorizedResponse(auth.error));

    const { accountId, planId, billingCycle } = await req.json();
    if (!accountId || !planId) {
      return NextResponse.json(
        { ok: false, error: 'accountId y planId son requeridos' },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }

    const sub = await superAdminService.assignSubscription(accountId, planId, billingCycle || 'monthly');
    if (!sub) {
      return NextResponse.json(
        { ok: false, error: 'No se pudo asignar la suscripción. Cuenta o plan no encontrado.' },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }
    return NextResponse.json({ ok: true, data: sub }, { headers: NO_CACHE_HEADERS });
  } catch (err: any) {
    const status = err instanceof SuperAdminValidationError ? err.statusCode : 500;
    const code = err instanceof SuperAdminValidationError ? err.code : undefined;
    return NextResponse.json({ ok: false, error: err?.message, ...(code ? { code } : {}) }, { status, headers: NO_CACHE_HEADERS });
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return withNoCache(unauthorizedResponse(auth.error));

    const body = await req.json();
    const { id, status, planId, billingCycle, price, startDate, nextBillingDate, extendDays } = body;
    if (!id) {
      return NextResponse.json(
        { ok: false, error: 'id de suscripción es requerido' },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }

    const parsedPrice = price !== undefined && price !== null && price !== '' ? Number(price) : undefined;
    const parsedExtendDays = extendDays !== undefined && extendDays !== null && extendDays !== '' ? Number(extendDays) : undefined;

    const sub = await superAdminService.updateSubscription(id, {
      status,
      planId,
      billingCycle,
      price: parsedPrice,
      startDate,
      nextBillingDate,
      extendDays: parsedExtendDays,
    });

    if (!sub) {
      return NextResponse.json(
        { ok: false, error: 'Suscripción no encontrada' },
        { status: 404, headers: NO_CACHE_HEADERS }
      );
    }

    return NextResponse.json({ ok: true, data: sub }, { headers: NO_CACHE_HEADERS });
  } catch (err: any) {
    const status = err instanceof SuperAdminValidationError ? err.statusCode : 500;
    const code = err instanceof SuperAdminValidationError ? err.code : undefined;
    return NextResponse.json({ ok: false, error: err?.message, ...(code ? { code } : {}) }, { status, headers: NO_CACHE_HEADERS });
  }
}
