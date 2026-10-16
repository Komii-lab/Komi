import { NextResponse } from 'next/server';
import { superAdminService } from '@/lib/services/superadmin.service';
import { verifySuperAdminAuth, unauthorizedResponse } from '@/lib/services/superadmin-auth';
import { memoryCache } from '@/lib/cache/memory-cache';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

export async function GET(req: Request, { params }: { params: Promise<{ accountId: string }> }) {
  try {
    const rl = checkRateLimit(req, { group: 'superadmin:heavy', limit: 60 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const { accountId } = await params;
    if (!accountId) {
      return NextResponse.json({ ok: false, error: 'accountId requerido' }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    if (searchParams.get('refresh') === 'true' || searchParams.has('t')) {
      memoryCache.invalidate(`superadmin:inspection:${accountId}`);
    }

    const inspection = await superAdminService.getAccountInspection(accountId);
    if (!inspection) {
      return NextResponse.json({ ok: false, error: 'Cuenta no encontrada para inspección' }, { status: 404 });
    }

    return NextResponse.json({ ok: true, data: inspection });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}
