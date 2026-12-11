import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { guardPublicRateLimit } from '@/lib/security/api-guard';
import { getTenantPlanLimits } from '@/lib/services/plan-limits';

export async function GET(req: Request) {
  try {
    const limited = guardPublicRateLimit(req, 'modules:status', 180);
    if (limited) return limited;

    const { searchParams } = new URL(req.url);
    const paramSlug = (searchParams.get('slug') || searchParams.get('storeSlug') || '').trim().toLowerCase();
    const paramRestId = (searchParams.get('restaurantId') || searchParams.get('accountId') || '').trim();
    const headerSlug = (req.headers.get('x-restaurant-id') || req.headers.get('x-account-id') || '').trim().toLowerCase();

    const tenant = await resolveTenantFromRequest(req);
    const rawSlug = paramSlug || headerSlug || tenant.slug || 'quebravazo';
    const targetSlug = /^[a-z0-9_-]{1,80}$/i.test(rawSlug) ? rawSlug : '';
    const targetRestId = paramRestId || tenant.id || '';

    const cacheKey = `modules:${targetSlug}:${targetRestId}`;
    const result = await memoryCache.getOrSet(
      cacheKey,
      async () => {
        const supabase = createAdminClient();

        // 1. Obtener mapa global de módulos gestionado por Super Admin
        const { data: modSetting } = await supabase
          .from('site_settings')
          .select('value')
          .eq('key', 'komi_saas_account_modules')
          .maybeSingle();

        const modulesMap: Record<string, { has_online_store?: boolean; has_billing_permission?: boolean; is_test_account?: boolean }> = modSetting?.value || {};

        // 2. Buscar datos del restaurante en la tabla restaurants (sin interpolación en .or())
        let restaurant: { id: string; slug: string; name: string; plan: string | null; status: string | null } | null = null;
        if (targetRestId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetRestId)) {
          const { data } = await supabase
            .from('restaurants')
            .select('id, slug, name, plan, status')
            .eq('id', targetRestId)
            .maybeSingle();
          restaurant = data;
        }
        if (!restaurant && targetSlug) {
          const { data } = await supabase
            .from('restaurants')
            .select('id, slug, name, plan, status')
            .eq('slug', targetSlug)
            .maybeSingle();
          restaurant = data;
        }

        const restId = restaurant?.id || targetRestId;
        const restSlug = restaurant?.slug || targetSlug;
        const plan = (restaurant?.plan || 'starter').toLowerCase();
        const isStarter = plan.includes('starter') || plan === 'free';

        // 3. Verificar si existe configuración explícita fijada por Super Admin
        // Buscamos por restaurant ID, por slug, o por targetSlug
        const explicitMod = (restId ? modulesMap[restId] : undefined) ??
                           (restSlug ? modulesMap[restSlug] : undefined) ??
                           modulesMap[targetSlug] ??
                           (targetSlug === 'quebravazo' || restSlug === 'quebravazo' ? modulesMap['quebravazo'] : undefined);

        let hasOnlineStore: boolean;
        if (explicitMod?.has_online_store !== undefined) {
          // LA REGLA DEL SUPER ADMIN ES SUPREMA: si está explícita (true o false), se respeta al 100%
          hasOnlineStore = Boolean(explicitMod.has_online_store);
        } else {
          // Si no ha sido configurada explícitamente:
          // Starter / Emprendedor / Free -> false
          // Planes Pro / Restaurante / Enterprise -> true
          hasOnlineStore = !isStarter;
        }

        // 4. Verificar configuración SUNAT por si se activó/desactivó desde el módulo de Facturación SUNAT
        let sunatBillingEnabled: boolean | undefined = undefined;
        try {
          const sunatKeys = Array.from(
            new Set(
              [
                restSlug ? `restaurant_sunat_settings_${restSlug}` : null,
                targetSlug ? `restaurant_sunat_settings_${targetSlug}` : null,
                restId ? `restaurant_sunat_settings_${restId}` : null,
                restSlug === 'quebravazo' || targetSlug === 'quebravazo' ? 'restaurant_sunat_settings' : null,
              ].filter((k): k is string => Boolean(k))
            )
          );

          for (const sKey of sunatKeys) {
            const { data: sData } = await supabase
              .from('site_settings')
              .select('value')
              .eq('key', sKey)
              .maybeSingle();

            if (sData?.value?.electronicBillingEnabled !== undefined) {
              sunatBillingEnabled = Boolean(sData.value.electronicBillingEnabled);
              break;
            }
          }
        } catch {}

        let hasBilling: boolean;
        if (explicitMod?.has_billing_permission !== undefined) {
          hasBilling = Boolean(explicitMod.has_billing_permission);
        } else if (sunatBillingEnabled !== undefined) {
          hasBilling = Boolean(sunatBillingEnabled);
        } else {
          hasBilling = plan === 'enterprise' || restSlug === 'quebravazo';
        }

        // 5. Verificar si es cuenta de prueba (Modo Demo)
        let isTestAccount: boolean;
        if (explicitMod?.is_test_account !== undefined) {
          isTestAccount = Boolean(explicitMod.is_test_account);
        } else {
          isTestAccount = Boolean(
            restSlug.toLowerCase().includes('prueba') ||
            restaurant?.name?.toLowerCase().includes('prueba') ||
            restaurant?.status === 'trial'
          );
        }

        // 6. Obtener teléfono oficial de soporte de Komi
        let supportPhone = '983495868';
        try {
          const { data: paySetting } = await supabase
            .from('site_settings')
            .select('value')
            .eq('key', 'komi_saas_payment_settings')
            .maybeSingle();
          if (paySetting?.value?.supportPhone) {
            supportPhone = String(paySetting.value.supportPhone).replace(/\D/g, '') || '983495868';
          }
        } catch {}

        let planLimits: any = null;
        let planModules: any = null;
        try {
          const planInfo = await getTenantPlanLimits({
            ...tenant,
            id: restId || tenant.id,
            slug: restSlug || tenant.slug,
            name: restaurant?.name || tenant.name,
            plan: restaurant?.plan || tenant.plan,
          });
          planLimits = planInfo?.limits || null;
          planModules = planInfo?.modules || null;
        } catch {}

        return {
          ok: true,
          restaurantId: restId,
          slug: restSlug,
          restaurantName: restaurant?.name || 'Mi Restaurante',
          plan: restaurant?.plan || 'starter',
          has_online_store: hasOnlineStore,
          has_billing_permission: hasBilling,
          is_test_account: isTestAccount,
          supportPhone,
          plan_limits: planLimits,
          plan_modules: planModules,
        };
      },
      10 // Cache corta de 10 segundos para reflejar cambios inmediatos del Super Admin
    );

    return NextResponse.json(result);
  } catch (err: any) {
    console.error('Error in modules status:', err);
    return NextResponse.json({ ok: false, error: err.message, has_online_store: false }, { status: 500 });
  }
}
