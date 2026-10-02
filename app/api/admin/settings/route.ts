import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const key = searchParams.get('key');
    const tenant = await resolveTenantFromRequest(req);

    if (!tenant.is_default && key && (key === 'restaurant_settings' || key === 'komi_store_settings')) {
      return NextResponse.json({
        value: {
          name: tenant.name,
          slug: tenant.slug,
          phone: tenant.phone,
          address: tenant.address,
          logo_url: tenant.logo_url,
          banner_url: tenant.banner_url,
          description: `Bienvenido a ${tenant.name}`,
        }
      });
    }

    const cacheKey = `settings:${tenant.slug || tenant.id}:${key || 'all'}`;
    const result = await memoryCache.getOrSet(
      cacheKey,
      async () => {
        const supabase = createAdminClient();

        if (key) {
          if (!tenant.is_default) {
            const tenantKey = `${key}_${tenant.slug || tenant.id}`;
            const { data: tenantData } = await supabase
              .from('site_settings')
              .select('value')
              .eq('key', tenantKey)
              .maybeSingle();

            if (tenantData?.value !== undefined && tenantData?.value !== null) {
              return { value: tenantData.value };
            }
            return { value: null };
          }

          const { data, error } = await supabase
            .from('site_settings')
            .select('value')
            .eq('key', key)
            .single();

          if (error && error.code !== 'PGRST116') {
            throw new Error(error.message);
          }
          return { value: data?.value ?? null };
        }

        const { data, error } = await supabase
          .from('site_settings')
          .select('*')
          .order('key');

        if (error) throw new Error(error.message);
        return { data };
      },
      600 // 10 minutos de TTL en memoria
    );

    return NextResponse.json(result, {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=600',
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const { key, value } = body;

    if (!key) {
      return NextResponse.json({ error: 'key is required' }, { status: 400 });
    }

    const allowedRoles = key === 'daily_menu' ? ['owner', 'admin', 'superadmin', 'chef'] : ['owner', 'admin', 'superadmin'];
    const auth = await verifyAdminAuth(req, { allowedRoles });
    if (!auth.authorized) {
      return unauthorizedAdminResponse(auth.error);
    }

    const tenant = await resolveTenantFromRequest(req);
    const targetKey = (!tenant.is_default && tenant.slug && !key.endsWith(`_${tenant.slug}`))
      ? `${key}_${tenant.slug}`
      : key;

    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from('site_settings')
      .upsert({ key: targetKey, value }, { onConflict: 'key' })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Invalidar caché de configuraciones de forma reactiva
    memoryCache.invalidate('settings:*');
    memoryCache.invalidate('cash-shift:*');
    if (key.includes('category') || key.includes('kitchen') || key.includes('restaurant')) {
      memoryCache.invalidate('products:*');
      memoryCache.invalidate('categories:*');
    }

    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
