// lib/services/subscription-guard.ts
import { superAdminService, SaaSSubscription } from '@/lib/services/superadmin.service';
import { getTenantByIdOrSlug, ResolvedTenant } from '@/lib/tenant-resolver';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';

export interface SubscriptionPaymentDetails {
  yapeActive: boolean;
  yapeNumber: string;
  yapeHolder: string;
  bankActive: boolean;
  bankName: string;
  bankAccount: string;
  bankCci: string;
  bankHolder: string;
}

export interface SubscriptionAccessStatus {
  isBlocked: boolean;
  status: 'active' | 'trial' | 'canceled' | 'paused' | 'suspended' | 'expired' | 'past_due' | 'no_subscription';
  reason: 'none' | 'canceled' | 'suspended' | 'paused' | 'expired' | 'past_due' | 'no_subscription';
  title: string;
  message: string;
  accountName: string;
  tenantSlug: string;
  planName: string;
  billingCycle: 'monthly' | 'annual';
  price: number;
  nextBillingDate: string | null;
  daysOverdue: number;
  contactPhone: string;
  paymentDetails: SubscriptionPaymentDetails;
}

const DEFAULT_PAYMENT_DETAILS: SubscriptionPaymentDetails = {
  yapeActive: true,
  yapeNumber: '946 826 535',
  yapeHolder: 'Marlon Pecho / Komi SaaS',
  bankActive: false,
  bankName: 'Banco de Crédito del Perú (BCP)',
  bankAccount: '',
  bankCci: '',
  bankHolder: '',
};

/**
 * Evalúa el estado de suscripción y vigencia de un restaurante / tenant.
 * Retorna si el acceso debe ser bloqueado y el motivo detallado.
 */
export async function checkTenantSubscriptionAccess(
  tenantOrIdOrSlug: string | ResolvedTenant | null | undefined
): Promise<SubscriptionAccessStatus> {
  try {
    if (!tenantOrIdOrSlug) {
      return createBlockedStatus('no_subscription', 'Sin Cuenta Asignada', 'No se ha especificado un restaurante válido.', '', '', 'Starter');
    }

    let tenant: ResolvedTenant | null = null;
    if (typeof tenantOrIdOrSlug === 'object' && tenantOrIdOrSlug !== null) {
      tenant = tenantOrIdOrSlug;
    } else {
      tenant = await getTenantByIdOrSlug(tenantOrIdOrSlug);
    }

    const tenantId = tenant?.id || (typeof tenantOrIdOrSlug === 'string' ? tenantOrIdOrSlug : '');
    const tenantSlug = tenant?.slug || (typeof tenantOrIdOrSlug === 'string' ? tenantOrIdOrSlug : '');
    const accountName = tenant?.name || 'Mi Restaurante';

    const cacheKey = `subscription_guard:${tenantId || tenantSlug}`;

    // Descartar caché si la fecha de corte expiró mientras estaba en memoria
    const cached = memoryCache.get<SubscriptionAccessStatus>(cacheKey);
    if (cached !== null) {
      if (cached.nextBillingDate && new Date(cached.nextBillingDate).getTime() <= Date.now() && !cached.isBlocked) {
        memoryCache.invalidate(cacheKey);
      } else {
        return cached;
      }
    }

    const computeStatus = async (): Promise<SubscriptionAccessStatus> => {
      const supabase = createAdminClient();

      // 1. Consultar estado en la tabla restaurants
      let dbRestaurantStatus: string = 'active';
      let dbPlan: string = tenant?.plan || 'starter';

      if (tenantId || tenantSlug) {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId);
        let query = supabase.from('restaurants').select('id, name, slug, status, plan');
        if (isUuid) {
          query = query.eq('id', tenantId);
        } else if (tenantSlug) {
          query = query.eq('slug', tenantSlug.toLowerCase().trim());
        } else {
          query = query.eq('slug', tenantId.toLowerCase().trim());
        }
        const { data: restData } = await query.maybeSingle();
        if (restData) {
          if (restData.status) dbRestaurantStatus = restData.status.toLowerCase().trim();
          if (restData.plan) dbPlan = restData.plan.toLowerCase().trim();
        }
      }

      // 2. Obtener suscripciones y configuración de pagos del SuperAdmin
      const [subs, paymentSettings] = await Promise.all([
        superAdminService.getSubscriptions(),
        superAdminService.getPaymentSettings(),
      ]);

      const paymentDetails: SubscriptionPaymentDetails = {
        yapeActive: Boolean(paymentSettings.yapeActive),
        yapeNumber: paymentSettings.yapeNumber || '',
        yapeHolder: paymentSettings.yapeHolder || '',
        bankActive: Boolean(paymentSettings.bankActive),
        bankName: paymentSettings.bankName || 'Banco de Crédito del Perú (BCP)',
        bankAccount: paymentSettings.bankAccount || '',
        bankCci: paymentSettings.bankCci || '',
        bankHolder: paymentSettings.bankHolder || '',
      };
      const contactPhone = paymentSettings.supportPhone || '983495868';

      // Buscar la suscripción que corresponde estrictamente a este restaurante
      const normalizedTenantId = (tenantId || '').toLowerCase().trim();
      const normalizedTenantSlug = (tenantSlug || '').toLowerCase().trim();
      const normalizedAccountName = (accountName || '').toLowerCase().trim();

      // 1. Coincidencias por ID de cuenta o ID de suscripción
      const idMatches = subs.filter((s) => {
        const sAccId = (s.accountId || '').toLowerCase().trim();
        const sId = (s.id || '').toLowerCase().trim();

        return (
          (normalizedTenantId && (sAccId === normalizedTenantId || sId === `sub_${normalizedTenantId}`)) ||
          (normalizedTenantSlug && (sAccId === normalizedTenantSlug || sId === `sub_${normalizedTenantSlug}`))
        );
      });

      // 2. Si no hay coincidencia por ID, buscar por nombre exacto completo (NUNCA substring parcial .includes)
      const nameMatches = idMatches.length > 0 ? [] : subs.filter((s) => {
        const sAccName = (s.accountName || '').toLowerCase().trim();
        return normalizedAccountName && sAccName === normalizedAccountName;
      });

      const candidateSubs = idMatches.length > 0 ? idMatches : nameMatches;

      // Priorizar suscripción activa sobre suscripciones pausadas o expiradas históricas
      const matchedSub = candidateSubs.find(s => s.status === 'active') || candidateSubs[0] || null;

      const planName = matchedSub?.planName || (dbPlan === 'pro' ? 'Pro Restobar' : dbPlan === 'enterprise' ? 'Enterprise Cadena' : 'Starter / Emprendedor');
      const price = matchedSub?.price || (dbPlan === 'pro' ? 149 : dbPlan === 'enterprise' ? 299 : 79);
      const billingCycle = matchedSub?.billingCycle || 'monthly';
      const nextBillingDate = matchedSub?.nextBillingDate || null;

      // 3. Evaluar Caso: Restaurante cancelado o suspendido en base de datos
      if (dbRestaurantStatus === 'canceled' || matchedSub?.status === 'canceled') {
        return createBlockedStatus(
          'canceled',
          'Suscripción Cancelada',
          `La suscripción de "${accountName}" ha sido cancelada por administración. Los accesos operativos están inhabilitados. Para reactivar tu servicio, contáctate con el equipo de soporte.`,
          accountName,
          tenantSlug,
          planName,
          price,
          billingCycle,
          nextBillingDate,
          contactPhone,
          paymentDetails
        );
      }

      if (dbRestaurantStatus === 'suspended' || matchedSub?.status === 'paused') {
        return createBlockedStatus(
          'suspended',
          'Acceso Suspendido Temporalmente',
          `El acceso al sistema para "${accountName}" se encuentra temporalmente suspendido por el administrador. Regulariza tu membresía para reanudar operaciones.`,
          accountName,
          tenantSlug,
          planName,
          price,
          billingCycle,
          nextBillingDate,
          contactPhone,
          paymentDetails
        );
      }

      if (matchedSub?.status === 'expired') {
        return createBlockedStatus(
          'expired',
          'Membresía Vencida',
          `El periodo de suscripción de tu plan (${planName}) ha vencido. Por favor realiza el abono correspondiente para continuar operando en caja, mesas y cocina.`,
          accountName,
          tenantSlug,
          planName,
          price,
          billingCycle,
          nextBillingDate,
          contactPhone,
          paymentDetails
        );
      }

      // 4. Evaluar Caso: Fin de mes / ciclo cumplido sin renovación (nextBillingDate en el pasado)
      if (nextBillingDate) {
        const billingDate = new Date(nextBillingDate);
        const now = new Date();

        if (!isNaN(billingDate.getTime()) && billingDate.getTime() <= now.getTime()) {
          const diffTime = Math.abs(now.getTime() - billingDate.getTime());
          const daysOverdue = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

          const formattedDate = billingDate.toLocaleString('es-PE', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          });

          // Disparar sincronización para marcar 'expired' en la BD
          if (matchedSub && (matchedSub.status === 'active' || matchedSub.status === 'trial')) {
            superAdminService.updateSubscriptionStatus(matchedSub.id, 'expired').catch(console.error);
          }

          return {
            isBlocked: true,
            status: 'past_due',
            reason: 'past_due',
            title: 'Suscripción Vencida',
            message: `Tu ciclo de suscripción (${planName}) venció el ${formattedDate} (${daysOverdue} ${daysOverdue === 1 ? 'día' : 'días'} vencido). Por favor regulariza tu pago para desbloquear el acceso al restaurante.`,
            accountName,
            tenantSlug,
            planName,
            billingCycle,
            price,
            nextBillingDate,
            daysOverdue,
            contactPhone,
            paymentDetails,
          };
        }
      }

      // 5. Caso Cuenta Activa y Vigente
      return {
        isBlocked: false,
        status: matchedSub?.status === 'trial' ? 'trial' : 'active',
        reason: 'none',
        title: 'Suscripción Activa',
        message: 'Tu cuenta y suscripción están totalmente vigentes y al día.',
        accountName,
        tenantSlug,
        planName,
        billingCycle,
        price,
        nextBillingDate,
        daysOverdue: 0,
        contactPhone,
        paymentDetails,
      };
    };

    const statusResult = await computeStatus();

    // Calcular TTL dinámico para que no sobrepase el momento del vencimiento
    let dynamicTtl = 30; // 30 segundos
    if (statusResult.nextBillingDate) {
      const expTime = new Date(statusResult.nextBillingDate).getTime();
      const secRemaining = Math.floor((expTime - Date.now()) / 1000);
      if (secRemaining > 0 && secRemaining < 30) {
        dynamicTtl = Math.max(1, secRemaining);
      } else if (secRemaining <= 0) {
        dynamicTtl = 10;
      }
    }
    memoryCache.set(cacheKey, statusResult, dynamicTtl);
    return statusResult;
  } catch (err: any) {
    console.error('[SubscriptionGuard] Error al verificar estado:', err);
    // En caso de fallo imprevisto, mantener activo para el restaurante principal
    return {
      isBlocked: false,
      status: 'active',
      reason: 'none',
      title: 'Suscripción Activa',
      message: 'Cuenta operativa.',
      accountName: 'Restaurante',
      tenantSlug: 'restaurante',
      planName: 'Starter / Emprendedor',
      billingCycle: 'monthly',
      price: 79,
      nextBillingDate: null,
      daysOverdue: 0,
      contactPhone: '983495868',
      paymentDetails: DEFAULT_PAYMENT_DETAILS,
    };
  }
}

function createBlockedStatus(
  reason: SubscriptionAccessStatus['reason'],
  title: string,
  message: string,
  accountName: string,
  tenantSlug: string,
  planName: string,
  price: number = 79,
  billingCycle: 'monthly' | 'annual' = 'monthly',
  nextBillingDate: string | null = null,
  contactPhone: string = '983495868',
  paymentDetails: SubscriptionPaymentDetails = DEFAULT_PAYMENT_DETAILS
): SubscriptionAccessStatus {
  return {
    isBlocked: true,
    status: reason as any,
    reason,
    title,
    message,
    accountName,
    tenantSlug,
    planName,
    billingCycle,
    price,
    nextBillingDate,
    daysOverdue: 1,
    contactPhone,
    paymentDetails,
  };
}
