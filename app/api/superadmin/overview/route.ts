import { NextResponse } from 'next/server';
import { superAdminService } from '@/lib/services/superadmin.service';
import { verifySuperAdminAuth, unauthorizedResponse } from '@/lib/services/superadmin-auth';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';
import { memoryCache } from '@/lib/cache/memory-cache';

const corsHeaders = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-superadmin-key, x-superadmin-token',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function GET(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'superadmin:heavy', limit: 60 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) {
      const res = unauthorizedResponse(auth.error);
      Object.entries(corsHeaders).forEach(([k, v]) => res.headers.set(k, v));
      return res;
    }

    const { searchParams } = new URL(req.url);
    if (searchParams.get('refresh') === 'true' || searchParams.has('t') || searchParams.has('_t')) {
      memoryCache.invalidate('superadmin:overview');
      memoryCache.invalidate('superadmin:subscriptions');
    }

    const data = await superAdminService.getOverview();
    return NextResponse.json({ ok: true, data }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || 'Error cargando overview' }, { status: 500, headers: corsHeaders });
  }
}
