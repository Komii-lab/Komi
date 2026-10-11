import { NextResponse } from 'next/server';
import { runRestaurantSeed } from '@/lib/seed-restaurants';
import { verifySuperAdminAuth, unauthorizedResponse } from '@/lib/services/superadmin-auth';

export async function POST(req: Request) {
  try {
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { ok: false, error: 'Endpoint de semillero deshabilitado en entorno de producción.' },
        { status: 403 }
      );
    }

    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) {
      return unauthorizedResponse(auth.error || 'Se requieren privilegios de Super Administrador.');
    }

    const data = await runRestaurantSeed();
    return NextResponse.json(data);
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  return POST(req);
}
