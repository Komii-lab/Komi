import { NextResponse } from 'next/server';
import { superAdminService } from '@/lib/services/superadmin.service';
import { verifySuperAdminAuth, unauthorizedResponse } from '@/lib/services/superadmin-auth';

export async function GET(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const pending = await superAdminService.getPendingPayments();
    return NextResponse.json({ ok: true, data: pending });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const { id, action, reason } = await req.json();
    if (!id || !action) {
      return NextResponse.json({ ok: false, error: 'id y action ("approve" | "reject") son requeridos' }, { status: 400 });
    }

    if (action === 'approve') {
      const res = await superAdminService.approvePayment(id);
      if (!res) return NextResponse.json({ ok: false, error: 'Pago no encontrado' }, { status: 404 });
      return NextResponse.json({ ok: true, data: res });
    } else if (action === 'reject') {
      const res = await superAdminService.rejectPayment(id, reason);
      if (!res) return NextResponse.json({ ok: false, error: 'Pago no encontrado' }, { status: 404 });
      return NextResponse.json({ ok: true, data: res });
    }

    return NextResponse.json({ ok: false, error: 'Acción no válida' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}
