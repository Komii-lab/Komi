import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

export async function GET(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'yape:read', limit: 60 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, {
      allowedRoles: ['owner', 'admin', 'superadmin', 'chef', 'cashier', 'staff'],
    });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const url = new URL(req.url);
    const explicitSlug = (url.searchParams.get('slug') || url.searchParams.get('storeSlug') || req.headers.get('x-restaurant-id') || req.headers.get('x-account-id') || '').trim().toLowerCase();
    const tenant = await resolveTenantFromRequest(req);

    const isDefaultTenant = tenant.is_default && (!explicitSlug || explicitSlug === 'quebravazo');
    const targetSlug = (!isDefaultTenant) ? (explicitSlug || tenant.slug || tenant.id) : null;
    const storageKey = targetSlug && targetSlug !== 'quebravazo' ? `yape_config_${targetSlug}` : 'yape_config';

    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', storageKey)
      .maybeSingle();

    if (error && error.code !== 'PGRST116') {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data?.value) {
      return NextResponse.json({
        value: {
          qr_url: '',
          name: isDefaultTenant ? 'Komi Restobar' : (tenant.name || ''),
        },
      });
    }

    return NextResponse.json({ value: data.value });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'superadmin'] });
    if (!auth.authorized || !auth.user) {
      return unauthorizedAdminResponse(auth.error || 'Se requiere rol de owner o superadmin.');
    }

    const body = await req.json();
    const { qr_url, name } = body;

    if (!name) {
      return NextResponse.json({ error: 'El nombre es requerido' }, { status: 400 });
    }

    const url = new URL(req.url);
    const explicitSlug = (url.searchParams.get('slug') || url.searchParams.get('storeSlug') || req.headers.get('x-restaurant-id') || req.headers.get('x-account-id') || '').trim().toLowerCase();
    const tenant = await resolveTenantFromRequest(req);

    // Validar que el usuario autenticado solo pueda modificar su propio restaurante (si no es superadmin)
    if (!auth.user.isSuperAdmin) {
      const userRest = (auth.user.restaurantId || auth.user.accountId || '').toLowerCase();
      const tenantId = (tenant.id || '').toLowerCase();
      const tenantSlug = (tenant.slug || '').toLowerCase();

      const belongsToRestaurant = userRest && (
        userRest === tenantId ||
        userRest === tenantSlug ||
        (explicitSlug && userRest === explicitSlug)
      );

      if (!belongsToRestaurant) {
        return NextResponse.json(
          { error: 'No tienes permiso para modificar la configuración de Yape de otro restaurante.' },
          { status: 403 }
        );
      }
    }

    const isDefaultTenant = tenant.is_default && (!explicitSlug || explicitSlug === 'quebravazo');
    const targetSlug = (!isDefaultTenant) ? (explicitSlug || tenant.slug || tenant.id) : null;
    const storageKey = targetSlug && targetSlug !== 'quebravazo' ? `yape_config_${targetSlug}` : 'yape_config';

    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from('site_settings')
      .upsert({ key: storageKey, value: { qr_url: qr_url || '', name } }, { onConflict: 'key' })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}
