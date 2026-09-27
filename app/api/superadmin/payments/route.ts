import { NextResponse } from 'next/server';
import { superAdminService } from '@/lib/services/superadmin.service';
import { verifySuperAdminAuth, unauthorizedResponse } from '@/lib/services/superadmin-auth';

export async function GET(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const payments = await superAdminService.getPayments();
    return NextResponse.json({ ok: true, data: payments });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const body = await req.json();
    if (!body.accountId || !body.amount || !body.method || !body.planName) {
      return NextResponse.json({ ok: false, error: 'accountId, amount, method y planName son requeridos' }, { status: 400 });
    }

    const tx = await superAdminService.createManualPayment(body);
    return NextResponse.json({ ok: true, data: tx });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}
