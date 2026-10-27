import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { guardPublicRateLimit } from '@/lib/security/api-guard';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';

// GET: la tienda online y el admin necesitan las portadas/galería activas de su propio restaurante
export async function GET(req: Request) {
  const limited = guardPublicRateLimit(req, 'media:read', 120);
  if (limited) return limited;

  const tenant = await resolveTenantFromRequest(req);
  const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');
  const supabase = createAdminClient();

  let query = supabase
    .from('media')
    .select('id, type, url, alt_text, section, display_order, is_active, created_at, restaurant_id')
    .eq('is_active', true);

  if (isDefault) {
    query = query.or(`restaurant_id.eq.${tenant.id},restaurant_id.is.null`);
  } else if (tenant.id) {
    query = query.eq('restaurant_id', tenant.id);
  }

  const { data, error } = await query
    .order('display_order')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(
    { data },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
  );
}

export async function POST(req: Request) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const body = await req.json();
    const tenant = await resolveTenantFromRequest(req);
    const targetRestId = auth.user?.restaurantId || tenant.id;
    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from('media')
      .insert({
        type: body.type,
        url: body.url,
        alt_text: body.alt_text || '',
        section: body.section || 'hero',
        display_order: body.display_order ?? 0,
        is_active: body.is_active ?? true,
        restaurant_id: targetRestId || null,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ data }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
