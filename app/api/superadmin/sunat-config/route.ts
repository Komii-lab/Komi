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
        billingMode: sunatSettings?.billingMode || 'mock',
        pseProvider: sunatSettings?.pseProvider || 'nubefact',
        pseApiUrl: sunatSettings?.pseApiUrl || '',
        pseApiToken: sunatSettings?.pseApiToken || '',
        sunatAnexo: sunatSettings?.sunatAnexo || '0000',
        sunatUbigeo: sunatSettings?.sunatUbigeo || '110301',
        sunatRegimen: sunatSettings?.sunatRegimen || 'mype',
        sunatAfectacionIgv: sunatSettings?.sunatAfectacionIgv || '10',
        ticketPaperWidth: sunatSettings?.ticketPaperWidth || '80mm',
        ticket_footer: sunatSettings?.ticket_footer || '',
        ticket_legal: sunatSettings?.ticket_legal || '',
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

    const payload = {
      electronicBillingEnabled: Boolean(body.electronicBillingEnabled),
      ruc: (body.ruc || '').trim(),
      razonSocial: (body.razonSocial || '').trim(),
      nombreComercial: (body.nombreComercial || '').trim(),
      direccion: (body.direccion || '').trim(),
      serieBoleta: (body.serieBoleta || 'B001').toUpperCase().trim(),
      serieFactura: (body.serieFactura || 'F001').toUpperCase().trim(),
      serieNotaVenta: (body.serieNotaVenta || 'NV01').toUpperCase().trim(),
      billingMode: body.billingMode === 'production' ? 'production' : 'mock',
      pseProvider: body.pseProvider || 'nubefact',
      pseApiUrl: (body.pseApiUrl || '').trim(),
      pseApiToken: (body.pseApiToken || '').trim(),
      sunatAnexo: (body.sunatAnexo || '0000').trim(),
      sunatUbigeo: (body.sunatUbigeo || '110301').trim(),
      sunatRegimen: body.sunatRegimen || 'mype',
      sunatAfectacionIgv: body.sunatAfectacionIgv || '10',
      ticketPaperWidth: body.ticketPaperWidth || '80mm',
      ticket_footer: body.ticket_footer || '',
      ticket_legal: body.ticket_legal || '',
      configuredBySuperAdmin: true,
      updated_at: new Date().toISOString(),
    };

    // 1. Guardar en site_settings con key scoped por tenant
    const targetKey = `restaurant_sunat_settings_${slug}`;
    await supabase
      .from('site_settings')
      .upsert({ key: targetKey, value: payload }, { onConflict: 'key' });

    // Si es el restaurante principal/default o si no hay settings generales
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

    // 3. Sincronizar también con komi_saas_account_modules para coherencia absoluta entre módulos y sunat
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

    return NextResponse.json({ ok: true, data: payload });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message }, { status: 500 });
  }
}
