// lib/services/plan-limits.ts
import { superAdminService, SaaSPlan } from '@/lib/services/superadmin.service';
import { getTenantByIdOrSlug, ResolvedTenant } from '@/lib/tenant-resolver';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { checkTenantSubscriptionAccess, SubscriptionAccessStatus } from '@/lib/services/subscription-guard';

export interface TenantPlanInfo {
  planId: string;
  planName: string;
  planSlug: string;
  subscription?: SubscriptionAccessStatus;
  limits: {
    maxProducts: number;
    productsLimitType: 'hard' | 'soft' | 'unlimited';
    maxBranches: number;
    branchesLimitType: 'hard' | 'soft' | 'unlimited';
    maxUsers: number;
    usersLimitType: 'hard' | 'soft' | 'unlimited';
    maxTables: number;
    tablesLimitType: 'hard' | 'soft' | 'unlimited';
    maxOrdersPerMonth: number;
    ordersLimitType: 'hard' | 'soft' | 'unlimited';
  };
  modules: {
    waiterApp: boolean;
    kitchenKDS: boolean;
    qrMenu: boolean;
    delivery: boolean;
    cashControl: boolean;
    dailyMenuSchedule: boolean;
    electronicBilling: boolean;
    multiBranch: boolean;
    whatsappSupport: boolean;
  };
}

export async function getTenantPlanLimits(tenantOrIdOrSlug: string | ResolvedTenant): Promise<TenantPlanInfo> {
  try {
    let tenant: ResolvedTenant | null = null;
    if (typeof tenantOrIdOrSlug === 'object' && tenantOrIdOrSlug !== null) {
      tenant = tenantOrIdOrSlug;
    } else {
      tenant = await getTenantByIdOrSlug(tenantOrIdOrSlug);
    }

    const tenantId = tenant?.id || (typeof tenantOrIdOrSlug === 'string' ? tenantOrIdOrSlug : '');
    const cacheKey = `tenant:plan_limits:${tenantId}`;

    return await memoryCache.getOrSet(
      cacheKey,
      async () => {
        const supabase = createAdminClient();
        let planSlug = (tenant?.plan || '').toLowerCase().trim();

        // Si no tenemos plan directo, buscarlo en la tabla restaurants
        if (!planSlug && tenantId) {
          const { data: rest } = await supabase
            .from('restaurants')
            .select('plan')
            .or(`id.eq.${tenantId},slug.eq.${tenantId}`)
            .maybeSingle();
          if (rest?.plan) {
            planSlug = rest.plan.toLowerCase().trim();
          }
        }

        // Obtener el catálogo oficial de planes configurado en el SuperAdmin
        const plans: SaaSPlan[] = await superAdminService.getPlans();

        // Buscar el plan correspondiente
        let matchedPlan = plans.find(
          (p) =>
            p.slug?.toLowerCase() === planSlug ||
            p.id?.toLowerCase() === `plan_${planSlug}` ||
            p.id?.toLowerCase() === planSlug ||
            p.name?.toLowerCase().includes(planSlug)
        );

        // Fallbacks según el nombre o slug
        if (!matchedPlan) {
          if (planSlug === 'starter' || planSlug === 'emprendedor') {
            matchedPlan = plans.find((p) => p.slug === 'starter' || p.id === 'plan_starter') || plans[0];
          } else if (planSlug === 'enterprise' || planSlug === 'cadena') {
            matchedPlan = plans.find((p) => p.slug === 'enterprise' || p.id === 'plan_enterprise') || plans[2];
          } else {
            // Por defecto plan Pro
            matchedPlan = plans.find((p) => p.slug === 'pro' || p.id === 'plan_pro') || plans[1] || plans[0];
          }
        }

        const limits = {
          maxProducts: matchedPlan?.limits?.maxProducts ?? 100,
          productsLimitType: matchedPlan?.limits?.productsLimitType ?? (matchedPlan?.limits?.maxProducts === -1 ? 'unlimited' : 'hard'),
          maxBranches: matchedPlan?.limits?.maxBranches ?? 1,
          branchesLimitType: matchedPlan?.limits?.branchesLimitType ?? 'hard',
          maxUsers: matchedPlan?.limits?.maxUsers ?? 3,
          usersLimitType: matchedPlan?.limits?.usersLimitType ?? 'hard',
          maxTables: matchedPlan?.limits?.maxTables ?? 10,
          tablesLimitType: matchedPlan?.limits?.tablesLimitType ?? 'hard',
          maxOrdersPerMonth: matchedPlan?.limits?.maxOrdersPerMonth ?? 500,
          ordersLimitType: matchedPlan?.limits?.ordersLimitType ?? 'soft',
        };

        const modules = {
          waiterApp: Boolean(matchedPlan?.modules?.waiterApp ?? true),
          kitchenKDS: Boolean(matchedPlan?.modules?.kitchenKDS ?? false),
          qrMenu: Boolean(matchedPlan?.modules?.qrMenu ?? true),
          delivery: Boolean(matchedPlan?.modules?.delivery ?? false),
          cashControl: Boolean(matchedPlan?.modules?.cashControl ?? true),
          dailyMenuSchedule: Boolean(matchedPlan?.modules?.dailyMenuSchedule ?? false),
          electronicBilling: Boolean(matchedPlan?.modules?.electronicBilling ?? false),
          multiBranch: Boolean(matchedPlan?.modules?.multiBranch ?? false),
          whatsappSupport: Boolean(matchedPlan?.modules?.whatsappSupport ?? true),
        };

        const subscription = await checkTenantSubscriptionAccess(tenant);

        return {
          planId: matchedPlan?.id || 'plan_starter',
          planName: matchedPlan?.name || 'Starter / Emprendedor',
          planSlug: matchedPlan?.slug || planSlug || 'starter',
          subscription,
          limits,
          modules,
        };
      },
      30 // 30 segundos de TTL en memoria
    );
  } catch (err) {
    console.error('Error fetching tenant plan limits:', err);
    // Fallback defensivo Starter
    return {
      planId: 'plan_starter',
      planName: 'Starter / Emprendedor',
      planSlug: 'starter',
      limits: {
        maxProducts: 100,
        productsLimitType: 'hard',
        maxBranches: 1,
        branchesLimitType: 'hard',
        maxUsers: 3,
        usersLimitType: 'hard',
        maxTables: 10,
        tablesLimitType: 'hard',
        maxOrdersPerMonth: 500,
        ordersLimitType: 'soft',
      },
      modules: {
        waiterApp: true,
        kitchenKDS: false,
        qrMenu: true,
        delivery: false,
        cashControl: true,
        dailyMenuSchedule: false,
        electronicBilling: false,
        multiBranch: false,
        whatsappSupport: true,
      },
    };
  }
}
