import { NextResponse } from 'next/server';
import { superAdminService } from '@/lib/services/superadmin.service';
import { verifySuperAdminAuth, unauthorizedResponse } from '@/lib/services/superadmin-auth';

export async function GET(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const plans = await superAdminService.getPlans();
    return NextResponse.json({ ok: true, data: plans });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const body = await req.json();
    if (body.action === 'reset') {
      const plans = await superAdminService.resetPlansToDefault();
      return NextResponse.json({ ok: true, data: plans });
    }

    if (!body.name || !body.slug || body.priceMonthly === undefined) {
      return NextResponse.json({ ok: false, error: 'Nombre, slug y precio mensual son requeridos' }, { status: 400 });
    }

    const plan = await superAdminService.createPlan(body);
    return NextResponse.json({ ok: true, data: plan });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ ok: false, error: 'id del plan requerido' }, { status: 400 });
    }

    const updated = await superAdminService.updatePlan(body.id, body);
    if (!updated) {
      return NextResponse.json({ ok: false, error: 'Plan no encontrado' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, data: updated });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const { id, isDeprecated } = await req.json();
    if (!id || isDeprecated === undefined) {
      return NextResponse.json({ ok: false, error: 'id y isDeprecated requeridos' }, { status: 400 });
    }

    const updated = await superAdminService.deprecatePlan(id, isDeprecated);
    return NextResponse.json({ ok: true, data: updated });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}
