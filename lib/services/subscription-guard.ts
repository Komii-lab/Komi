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

    return await memoryCache.getOrSet(
      cacheKey,
      async () => {
        const supabase = createAdminClient();

        // 1. Consultar estado en la tabla restaurants
        let dbRestaurantStatus: string = 'active';
        let dbPlan: string = tenant?.plan || 'starter';

        if (tenantId || tenantSlug) {
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantId || tenantSlug);
          let query = supabase.from('restaurants').select('id, name, slug, status, plan');
          if (isUuid) {
            query = query.or(`id.eq.${tenantId},slug.eq.${tenantSlug}`);
          } else {
            query = query.or(`slug.eq.${tenantSlug},id.eq.${tenantId}`);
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
        const contactPhone = paymentSettings.supportPhone || '946826535';

        // Buscar la suscripción que corresponde a este restaurante
        const matchedSub = subs.find((s) => {
          const sAccId = (s.accountId || '').toLowerCase();
          const sAccName = (s.accountName || '').toLowerCase();
          const sId = (s.id || '').toLowerCase();
          const tId = tenantId.toLowerCase();
          const tSlug = tenantSlug.toLowerCase();
          const tName = accountName.toLowerCase();

          return (
            sAccId === tId ||
            sAccId === tSlug ||
            sId === `sub_${tSlug}` ||
            sId === `sub_${tId}` ||
            (sAccName && tName && (sAccName === tName || sAccName.includes(tSlug) || tName.includes(sAccName)))
          );
        });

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

          if (!isNaN(billingDate.getTime()) && billingDate < now) {
            const diffTime = Math.abs(now.getTime() - billingDate.getTime());
            const daysOverdue = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            const formattedDate = billingDate.toLocaleDateString('es-PE', {
              day: '2-digit',
              month: 'long',
              year: 'numeric',
            });

            return {
              isBlocked: true,
              status: 'past_due',
              reason: 'past_due',
              title: 'Renovación Mensual Pendiente',
              message: `Tu ciclo de suscripción mensual (${planName}) finalizó el ${formattedDate} (${daysOverdue} ${daysOverdue === 1 ? 'día' : 'días'} vencido). Por favor regulariza tu pago para desbloquear el acceso al restaurante.`,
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
      },
      300 // 300 segundos (5 min) de cache; las mutaciones en SuperAdmin invalidan subscription_guard:*
    );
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
      contactPhone: '946826535',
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
  contactPhone: string = '946826535',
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
