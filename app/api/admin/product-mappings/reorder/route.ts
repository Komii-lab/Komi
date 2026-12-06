import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';

export async function POST(req: Request) {
  const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
  if (!auth.authorized) {
    return unauthorizedAdminResponse(auth.error);
  }

  try {
    const body = await req.json();
    const items: Array<{ ventify_id?: string; id?: string; display_order: number }> = Array.isArray(body)
      ? body
      : Array.isArray(body?.items)
      ? body.items
      : [];

    if (items.length === 0) {
      return NextResponse.json({ error: 'No se recibieron productos para reordenar' }, { status: 400 });
    }

    const supabase = createAdminClient();
    const tenant = await resolveTenantFromRequest(req);
    const targetRestId = auth.user?.restaurantId || tenant.id;

    const BATCH_SIZE = 15;
    const results: Array<{ ok: boolean }> = [];
    const nowIso = new Date().toISOString();

    for (let i = 0; i < items.length; i += BATCH_SIZE) {
      const chunk = items.slice(i, i + BATCH_SIZE);
      const chunkResults = await Promise.all(
        chunk.map(async (item) => {
          const key = item.ventify_id || item.id;
          if (!key) return { ok: false };
          const order = Number.isFinite(Number(item.display_order)) ? Number(item.display_order) : 0;

          const { error } = await supabase
            .from('product_mappings')
            .update({ display_order: order, updated_at: nowIso })
            .eq('ventify_id', key)
            .eq('restaurant_id', targetRestId);

          if (error) {
            // Fallback: por id en caso de que ventify_id no coincida
            const { error: idError } = await supabase
              .from('product_mappings')
              .update({ display_order: order, updated_at: nowIso })
              .eq('id', key)
              .eq('restaurant_id', targetRestId);
            return { ok: !idError };
          }
          return { ok: true };
        })
      );
      results.push(...chunkResults);
    }

    const failed = results.filter((r) => !r.ok).length;
    memoryCache.invalidate('products:*');

    return NextResponse.json({ success: true, updated: results.length - failed, failed });
  } catch (err: any) {
    console.error('Error in product-mappings reorder:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
