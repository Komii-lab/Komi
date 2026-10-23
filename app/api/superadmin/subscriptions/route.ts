import { NextResponse } from 'next/server';
import { superAdminService } from '@/lib/services/superadmin.service';
import { verifySuperAdminAuth, unauthorizedResponse } from '@/lib/services/superadmin-auth';

export async function GET(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const subscriptions = await superAdminService.getSubscriptions();
    return NextResponse.json({ ok: true, data: subscriptions });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const { accountId, planId, billingCycle } = await req.json();
    if (!accountId || !planId) {
      return NextResponse.json({ ok: false, error: 'accountId y planId son requeridos' }, { status: 400 });
    }

    const sub = await superAdminService.assignSubscription(accountId, planId, billingCycle || 'monthly');
    return NextResponse.json({ ok: true, data: sub });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const body = await req.json();
    const { id, status, planId, billingCycle, price, startDate, nextBillingDate, extendDays } = body;
    if (!id) {
      return NextResponse.json({ ok: false, error: 'id de suscripción es requerido' }, { status: 400 });
    }

    const sub = await superAdminService.updateSubscription(id, {
      status,
      planId,
      billingCycle,
      price: price !== undefined ? Number(price) : undefined,
      startDate,
      nextBillingDate,
      extendDays: extendDays !== undefined ? Number(extendDays) : undefined,
    });

    if (!sub) {
      return NextResponse.json({ ok: false, error: 'Suscripción no encontrada' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, data: sub });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}
