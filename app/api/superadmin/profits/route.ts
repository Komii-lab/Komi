import { NextResponse } from 'next/server';
import { superAdminService } from '@/lib/services/superadmin.service';
import { verifySuperAdminAuth, unauthorizedResponse } from '@/lib/services/superadmin-auth';
import { memoryCache } from '@/lib/cache/memory-cache';

export async function GET(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const { searchParams } = new URL(req.url);
    if (searchParams.get('refresh') === 'true' || searchParams.has('t')) {
      memoryCache.invalidate('superadmin:*');
    }

    const profits = await superAdminService.getUserProfits();
    return NextResponse.json({ ok: true, data: profits });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}
