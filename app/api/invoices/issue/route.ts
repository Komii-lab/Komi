import { NextRequest, NextResponse } from 'next/server';
import { issueInvoice, IssueInvoiceInput } from '@/lib/services/billing.service';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { checkTenantSubscriptionAccess } from '@/lib/services/subscription-guard';
import { createAdminClient } from '@/lib/supabase/server';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';

export async function POST(req: NextRequest) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ['cashier', 'waiter', 'staff', 'owner', 'admin', 'superadmin'] });
    if (!auth.authorized) {
      return unauthorizedAdminResponse(auth.error || 'Acceso Denegado: Rol no autorizado para emitir comprobantes.');
    }

    const body: IssueInvoiceInput = await req.json();
    const tenant = await resolveTenantFromRequest(req);

    if (!auth.user?.isSuperAdmin) {
      const subStatus = await checkTenantSubscriptionAccess(tenant);
      if (subStatus.isBlocked) {
        return NextResponse.json(
          {
            success: false,
            error: subStatus.message,
            subscription_blocked: true,
            subscription_status: subStatus.status,
          },
          { status: 403 }
        );
      }
    }

    // 0. Validar permisos de facturación electrónica SUNAT
    if (body.docType === 'BOLETA' || body.docType === 'FACTURA') {
      const supabase = createAdminClient();
      const { data: modSetting } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'komi_saas_account_modules')
        .maybeSingle();

      const modulesMap: Record<string, any> = modSetting?.value || {};
      const targetSlug = tenant.slug || 'quebravazo';
      const explicitMod = (tenant.id ? modulesMap[tenant.id] : undefined) ??
                         modulesMap[targetSlug] ??
                         (targetSlug === 'quebravazo' ? modulesMap['quebravazo'] : undefined);

      if (explicitMod?.has_billing_permission === false) {
        return NextResponse.json(
          { success: false, error: 'La facturación electrónica SUNAT está desactivada para esta cuenta. Solo se permite emitir Nota de Venta.' },
          { status: 403 }
        );
      }
    }

    // 1. Validaciones básicas
    if (!body.docType || !['BOLETA', 'FACTURA', 'NTV'].includes(body.docType)) {
      return NextResponse.json(
        { success: false, error: 'El tipo de comprobante debe ser "BOLETA", "FACTURA" o "NTV".' },
        { status: 400 }
      );
    }

    if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json(
        { success: false, error: 'El comprobante debe contener al menos un producto o ítem.' },
        { status: 400 }
      );
    }

    // 2. Validaciones tributarias según el tipo
    if (body.docType === 'FACTURA') {
      const cleanRuc = (body.customer?.numDoc || '').trim().replace(/\D/g, '');
      if (cleanRuc.length !== 11) {
        return NextResponse.json(
          { success: false, error: 'Para emitir Factura Electrónica es obligatorio un RUC válido de 11 dígitos.' },
          { status: 400 }
        );
      }
      if (!body.customer?.denominacion || body.customer.denominacion.trim().length < 3) {
        return NextResponse.json(
          { success: false, error: 'La Razón Social del cliente es obligatoria para emitir Factura.' },
          { status: 400 }
        );
      }
    }

    const invoice = await issueInvoice(body, tenant.slug, tenant.id);

    return NextResponse.json({
      success: true,
      data: invoice,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Error al emitir el comprobante';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
