import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { guardPublicRateLimit } from '@/lib/security/api-guard';

// GET público: la tienda online necesita las portadas/galería activas.
// Solo se exponen registros activos y con un límite duro (anti mass-read).
export async function GET(req: Request) {
  const limited = guardPublicRateLimit(req, 'media:read', 120);
  if (limited) return limited;

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from('media')
    .select('id, type, url, alt_text, section, display_order, is_active, created_at')
    .eq('is_active', true)
    .order('display_order')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(
    { data },
    { headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600' } }
  );
}

export async function POST(req: Request) {
  try {
    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const body = await req.json();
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
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ data }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
