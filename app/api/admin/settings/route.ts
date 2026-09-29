import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const key = searchParams.get('key');

    const cacheKey = `settings:${key || 'all'}`;
    const result = await memoryCache.getOrSet(
      cacheKey,
      async () => {
        const supabase = createAdminClient();

        if (key) {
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

    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from('site_settings')
      .upsert({ key, value }, { onConflict: 'key' })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Invalidar caché de configuraciones de forma reactiva
    memoryCache.invalidate('settings:*');
    if (key.includes('category') || key.includes('kitchen') || key.includes('restaurant')) {
      memoryCache.invalidate('products:*');
      memoryCache.invalidate('categories:*');
    }

    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
