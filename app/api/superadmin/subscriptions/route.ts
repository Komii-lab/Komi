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

    const { id, status } = await req.json();
    if (!id || !status) {
      return NextResponse.json({ ok: false, error: 'id y status son requeridos' }, { status: 400 });
    }

    const sub = await superAdminService.updateSubscriptionStatus(id, status);
    if (!sub) {
      return NextResponse.json({ ok: false, error: 'Suscripción no encontrada' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, data: sub });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}
