import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

interface SectionRule {
  slug: string;
  keywords: string[];
}

const SECTIONS: SectionRule[] = [
  { slug: 'combos', keywords: ['combo', 'promo', 'oferta', 'happy hour', '2x1'] },
  { slug: 'platos-fuertes', keywords: ['pollo', 'broaster', 'hamburguesa', 'alita', 'presa', 'comida', 'platillo', 'fritura', 'parrilla', 'carne', 'chicharron', 'lomo'] },
  { slug: 'postres', keywords: ['postre', 'dulce', 'helado', 'pie', 'torta'] },
  { slug: 'ensaladas', keywords: ['ensalada', 'verdura', 'vegetal', 'salad'] },
  { slug: 'salsas', keywords: ['salsa', 'crema', 'aderezo', 'mayonesa', 'ketchup', 'mostaza'] },
  { slug: 'caldos', keywords: ['caldo', 'sopa', 'consome'] },
  { slug: 'platos-a-la-carta', keywords: ['plato a la carta', 'a la carta'] },
  { slug: 'cocteles', keywords: ['trago', 'coctel', 'licor', 'ron', 'pisco', 'vodka', 'whisky', 'marciano', 'mike'] },
  { slug: 'bebidas', keywords: ['gaseosa', 'bebida', 'refresco', 'cola', 'agua', 'jugo', 'cerveza'] },
];

function matchCategorySlug(title: string): string | null {
  const lower = (title || '').toLowerCase();
  for (const s of SECTIONS) {
    if (s.keywords.some((kw) => lower.includes(kw))) return s.slug;
  }
  return null;
}

export async function POST(req: Request) {
  // Operación pesada (re-mapea hasta 1000 productos): límite estricto.
  const rl = checkRateLimit(req, { group: 'admin:products:auto-map', limit: 10 });
  if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

  const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin'] });
  if (!auth.authorized) {
    return unauthorizedAdminResponse(auth.error);
  }

  const tenant = await resolveTenantFromRequest(req);
  const tenantId = tenant.id;
  const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');
  const supabase = createAdminClient();

  let categoriesQuery = supabase.from('categories').select('id, slug').limit(300);
  let productsQuery = supabase
    .from('product_mappings')
    .select('id, title, category_id')
    .limit(1000);

  if (isDefault) {
    categoriesQuery = categoriesQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
    productsQuery = productsQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
  } else {
    categoriesQuery = categoriesQuery.eq('restaurant_id', tenantId);
    productsQuery = productsQuery.eq('restaurant_id', tenantId);
  }

  const [categoriesRes, productsRes] = await Promise.all([categoriesQuery, productsQuery]);

  if (categoriesRes.error) return NextResponse.json({ error: categoriesRes.error.message }, { status: 500 });
  if (productsRes.error) return NextResponse.json({ error: productsRes.error.message }, { status: 500 });

  const categories = categoriesRes.data || [];
  const slugToId = new Map(categories.map((c: any) => [c.slug, c.id]));
  const defaultCatId = categories[0]?.id || null;

  const products = productsRes.data || [];

  // Agrupar por categoría destino para hacer 1 UPDATE por categoría (antes: 1 por producto).
  const updatesByCategory = new Map<string, string[]>();
  for (const p of products) {
    if (p.category_id) continue;
    const matchedSlug = matchCategorySlug(p.title);
    const targetCatId = (matchedSlug ? slugToId.get(matchedSlug) : null) || defaultCatId;
    if (!targetCatId) continue;
    const ids = updatesByCategory.get(targetCatId) || [];
    ids.push(p.id);
    updatesByCategory.set(targetCatId, ids);
  }

  let updatedCount = 0;
  const CHUNK = 200;
  for (const [categoryId, ids] of updatesByCategory) {
    for (let i = 0; i < ids.length; i += CHUNK) {
      const chunk = ids.slice(i, i + CHUNK);
      const { error } = await supabase
        .from('product_mappings')
        .update({ category_id: categoryId })
        .in('id', chunk);
      if (!error) updatedCount += chunk.length;
    }
  }

  return NextResponse.json({ success: true, updated: updatedCount, total: products.length });
}
