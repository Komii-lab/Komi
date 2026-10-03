import { NextResponse } from 'next/server';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { checkTenantSubscriptionAccess } from '@/lib/services/subscription-guard';
import { verifyAdminAuth } from '@/lib/security/admin-auth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  'Pragma': 'no-cache',
  'Expires': '0',
};

export async function GET(req: Request) {
  try {
    const tenant = await resolveTenantFromRequest(req);
    const auth = await verifyAdminAuth(req).catch(() => ({ authorized: false, user: null }));

    const status = await checkTenantSubscriptionAccess(tenant);

    const isSuperAdmin = Boolean(
      auth?.authorized &&
      (auth?.user?.isSuperAdmin || auth?.user?.role === 'superadmin')
    );

    return NextResponse.json(
      {
        ok: true,
        data: status,
        isSuperAdmin,
      },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (err: any) {
    console.error('API /api/tenant/subscription-status GET error:', err);
    return NextResponse.json(
      {
        ok: false,
        error: err?.message || 'Error consultando estado de suscripción',
      },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
