import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { verifySuperAdminAuth, unauthorizedResponse } from '@/lib/services/superadmin-auth';
import { memoryCache } from '@/lib/cache/memory-cache';

export async function GET(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const { searchParams } = new URL(req.url);
    const slug = searchParams.get('slug') || '';

    const supabase = createAdminClient();

    // 1. Obtener restaurante
    let restaurant: any = null;
    if (slug) {
      const { data } = await supabase
        .from('restaurants')
        .select('*')
        .or(`slug.eq.${slug},id.eq.${slug}`)
        .maybeSingle();
      restaurant = data;
    }

    // 2. Obtener configuración SUNAT guardada en site_settings
    let sunatSettings: any = null;
    if (slug) {
      const { data } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', `restaurant_sunat_settings_${slug}`)
        .maybeSingle();
      sunatSettings = data?.value;
    }

    if (!sunatSettings) {
      // Fallback a configuración base
      const { data } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'restaurant_sunat_settings')
        .maybeSingle();
      sunatSettings = data?.value;
    }

    return NextResponse.json({
      ok: true,
      data: {
        slug,
        restaurantName: restaurant?.name || '',
        electronicBillingEnabled: sunatSettings?.electronicBillingEnabled ?? false,
        ruc: sunatSettings?.ruc || restaurant?.ruc || '',
        razonSocial: sunatSettings?.razonSocial || restaurant?.name || '',
        nombreComercial: sunatSettings?.nombreComercial || restaurant?.name || '',
        direccion: sunatSettings?.direccion || restaurant?.address || '',
        serieBoleta: sunatSettings?.serieBoleta || 'B001',
        serieFactura: sunatSettings?.serieFactura || 'F001',
        serieNotaVenta: sunatSettings?.serieNotaVenta || 'NV01',
        serieNotaCreditoBoleta: sunatSettings?.serieNotaCreditoBoleta || 'BC01',
        serieNotaCreditoFactura: sunatSettings?.serieNotaCreditoFactura || 'FC01',
        billingMode: sunatSettings?.billingMode || 'mock', // 'beta' | 'produccion' | 'mock'
        solUser: sunatSettings?.solUser || '',
        solPassword: sunatSettings?.solPassword ? '********' : '', // Ocultar por seguridad
        hasCertificate: Boolean(sunatSettings?.certPem && sunatSettings?.keyPem),
        certPem: sunatSettings?.certPem || '',
        keyPem: sunatSettings?.keyPem ? '********' : '',
        sunatAnexo: sunatSettings?.sunatAnexo || '0000',
        sunatUbigeo: sunatSettings?.sunatUbigeo || '150101',
        distrito: sunatSettings?.distrito || 'Lima',
        provincia: sunatSettings?.provincia || 'Lima',
        departamento: sunatSettings?.departamento || 'Lima',
        sunatRegimen: sunatSettings?.sunatRegimen || 'mype',
        sunatAfectacionIgv: sunatSettings?.sunatAfectacionIgv || '10',
        ticketPaperWidth: sunatSettings?.ticketPaperWidth || '80mm',
        ticket_footer: sunatSettings?.ticket_footer || '',
        ticket_legal: sunatSettings?.ticket_legal || '',
        pseProvider: sunatSettings?.pseProvider || 'nubefact',
        pseApiUrl: sunatSettings?.pseApiUrl || '',
        pseApiToken: sunatSettings?.pseApiToken ? '********' : '',
        connectionType: sunatSettings?.connectionType || (sunatSettings?.useLegacyPse ? 'pse' : 'direct'),
        updated_at: sunatSettings?.updated_at || null,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const body = await req.json();
    const { slug } = body;

    if (!slug) {
      return NextResponse.json({ ok: false, error: 'Slug de restaurante es requerido' }, { status: 400 });
    }

    const supabase = createAdminClient();

    // Obtener configuración previa para preservar contraseñas/certificados si no fueron modificados
    const targetKey = `restaurant_sunat_settings_${slug}`;
    const { data: previousData } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', targetKey)
      .maybeSingle();

    const previousValue = previousData?.value || {};

    const resolvedSolPassword =
      body.solPassword && body.solPassword !== '********'
        ? (body.solPassword || '').trim()
        : previousValue.solPassword || '';

    const resolvedKeyPem =
      body.keyPem && body.keyPem !== '********'
        ? (body.keyPem || '').trim()
        : previousValue.keyPem || '';

    const resolvedCertPem =
      body.certPem !== undefined && body.certPem !== ''
        ? (body.certPem || '').trim()
        : previousValue.certPem || '';

    const resolvedPseToken =
      body.pseApiToken && body.pseApiToken !== '********'
        ? (body.pseApiToken || '').trim()
        : previousValue.pseApiToken || '';

    const payload = {
      electronicBillingEnabled: Boolean(body.electronicBillingEnabled),
      ruc: (body.ruc || '').trim(),
      razonSocial: (body.razonSocial || '').trim(),
      nombreComercial: (body.nombreComercial || '').trim(),
      direccion: (body.direccion || '').trim(),
      serieBoleta: (body.serieBoleta || 'B001').toUpperCase().trim(),
      serieFactura: (body.serieFactura || 'F001').toUpperCase().trim(),
      serieNotaVenta: (body.serieNotaVenta || 'NV01').toUpperCase().trim(),
      serieNotaCreditoBoleta: (body.serieNotaCreditoBoleta || 'BC01').toUpperCase().trim(),
      serieNotaCreditoFactura: (body.serieNotaCreditoFactura || 'FC01').toUpperCase().trim(),
      billingMode:
        body.billingMode === 'production' || body.billingMode === 'produccion'
          ? 'produccion'
          : body.billingMode === 'beta'
          ? 'beta'
          : 'mock',
      solUser: (body.solUser || '').trim(),
      solPassword: resolvedSolPassword,
      certPem: resolvedCertPem,
      keyPem: resolvedKeyPem,
      pseProvider: body.pseProvider || previousValue.pseProvider || 'nubefact',
      pseApiUrl: body.pseApiUrl !== undefined ? body.pseApiUrl : (previousValue.pseApiUrl || ''),
      pseApiToken: resolvedPseToken,
      connectionType: body.connectionType === 'pse' ? 'pse' : 'direct',
      useLegacyPse: body.connectionType === 'pse',
      sunatAnexo: (body.sunatAnexo || '0000').trim(),
      sunatUbigeo: (body.sunatUbigeo || '150101').trim(),
      distrito: (body.distrito || 'Lima').trim(),
      provincia: (body.provincia || 'Lima').trim(),
      departamento: (body.departamento || 'Lima').trim(),
      sunatRegimen: body.sunatRegimen || 'mype',
      sunatAfectacionIgv: body.sunatAfectacionIgv || '10',
      ticketPaperWidth: body.ticketPaperWidth || '80mm',
      ticket_footer: body.ticket_footer || '',
      ticket_legal: body.ticket_legal || '',
      configuredBySuperAdmin: true,
      updated_at: new Date().toISOString(),
    };

    // 1. Guardar en site_settings con key scoped por tenant
    await supabase
      .from('site_settings')
      .upsert({ key: targetKey, value: payload }, { onConflict: 'key' });

    // Si es el restaurante principal/default
    const { data: defaultRest } = await supabase
      .from('restaurants')
      .select('id, slug')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (defaultRest && (defaultRest.slug === slug || defaultRest.id === slug)) {
      await supabase
        .from('site_settings')
        .upsert({ key: 'restaurant_sunat_settings', value: payload }, { onConflict: 'key' });
    }

    // 2. Si se ingresó RUC, sincronizar en restaurants table
    if (payload.ruc) {
      await supabase
        .from('restaurants')
        .update({ ruc: payload.ruc })
        .or(`slug.eq.${slug},id.eq.${slug}`);
    }

    // 3. Sincronizar también con komi_saas_account_modules
    try {
      const { data: modSetting } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', 'komi_saas_account_modules')
        .maybeSingle();

      const modulesMap: Record<string, any> = modSetting?.value || {};
      const currentEntry = modulesMap[slug] || {};
      const updatedEntry = {
        ...currentEntry,
        has_billing_permission: Boolean(body.electronicBillingEnabled),
      };

      modulesMap[slug] = updatedEntry;
      if (slug === 'quebravazo') {
        modulesMap['quebravazo'] = updatedEntry;
      }

      await supabase
        .from('site_settings')
        .upsert({ key: 'komi_saas_account_modules', value: modulesMap }, { onConflict: 'key' });

      await supabase
        .from('site_settings')
        .upsert({ key: `komi_account_modules_${slug}`, value: updatedEntry }, { onConflict: 'key' });
    } catch (modSyncErr) {
      console.warn('[SunatConfig] Error sincronizando komi_saas_account_modules:', modSyncErr);
    }

    // 4. Invalidar cachés
    memoryCache.invalidate('settings:*');
    memoryCache.invalidate('restaurant:*');
    memoryCache.invalidate('modules:*');
    memoryCache.invalidate('superadmin:*');

    return NextResponse.json({
      ok: true,
      data: {
        ...payload,
        solPassword: payload.solPassword ? '********' : '',
        keyPem: payload.keyPem ? '********' : '',
      },
    });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}
