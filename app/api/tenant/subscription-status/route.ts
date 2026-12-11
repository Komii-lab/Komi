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
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-restaurant-id, x-account-id, x-store-slug, x-device-id',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: NO_CACHE_HEADERS });
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const bypassCache =
      searchParams.get('refresh') === 'true' ||
      searchParams.has('_t') ||
      searchParams.has('t');

    const [tenant, auth] = await Promise.all([
      resolveTenantFromRequest(req),
      verifyAdminAuth(req, {
        allowedRoles: ['owner', 'admin', 'superadmin', 'chef', 'cashier', 'staff'],
      }).catch(() => ({ authorized: false, user: null })),
    ]);

    const status = await checkTenantSubscriptionAccess(tenant, { bypassCache });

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
