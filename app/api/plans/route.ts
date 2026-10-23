import { NextResponse } from 'next/server';
import { superAdminService, DEFAULT_PLANS } from '@/lib/services/superadmin.service';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  try {
    const allPlans = await superAdminService.getPlans();
    const plansToUse = Array.isArray(allPlans) && allPlans.length > 0 ? allPlans : DEFAULT_PLANS;

    // Filtrar solo los planes activos, no deprecados y públicos para el landing
    const publicPlans = plansToUse.filter(
      p => !p.isDeprecated && p.status !== 'inactive' && p.visibility !== 'hidden'
    );

    return NextResponse.json(
      { ok: true, data: publicPlans.length > 0 ? publicPlans : DEFAULT_PLANS },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600',
        },
      }
    );
  } catch (err: any) {
    console.error('[API /api/plans] Error obteniendo planes públicos:', err);
    return NextResponse.json(
      { ok: true, data: DEFAULT_PLANS },
      { status: 200 }
    );
  }
}
