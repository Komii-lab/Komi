import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { memoryCache } from '@/lib/cache/memory-cache';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';

const DEFAULT_NON_FOOD_PATTERNS = [
  'bebida', 'gaseosa', 'refresco', 'cerveza', 'trago', 'coctel', 'jugo', 'agua', 'vino', 'snack', 'postre', 'empaquetado'
];

export async function GET(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'admin:categories:read', limit: 120 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const tenant = await resolveTenantFromRequest(req);
    const tenantId = tenant.id;
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');

    const { searchParams } = new URL(req.url);
    if (searchParams.get('refresh') === 'true') {
      memoryCache.invalidate('categories:*');
    }

    const cacheKey = `categories:admin_all:${tenant.slug || tenantId}`;
    const enrichedData = await memoryCache.getOrSet(
      cacheKey,
      async () => {
        const supabase = createAdminClient();

        let catQuery = supabase.from('categories').select('*');
        if (isDefault) {
          catQuery = catQuery.or(`restaurant_id.eq.${tenantId},restaurant_id.is.null`);
        } else {
          catQuery = catQuery.eq('restaurant_id', tenantId);
        }

        const [catRes, settingsRes] = await Promise.all([
          catQuery
            .order('display_order', { ascending: true })
            .order('name', { ascending: true })
            .limit(300),
          supabase
            .from('site_settings')
            .select('value')
            .eq('key', 'category_kitchen_settings')
            .maybeSingle(),
        ]);

        if (catRes.error) throw new Error(catRes.error.message);

        let finalCats = catRes.data || [];
        if (!isDefault) {
          const dummyCatNames = ['Platos Principales', 'Bebidas & Refrescos'];
          const dummyCats = finalCats.filter((c: any) => dummyCatNames.includes(c.name));
          if (dummyCats.length > 0) {
            await supabase
              .from('categories')
              .delete()
              .eq('restaurant_id', tenantId)
              .in('id', dummyCats.map((c: any) => c.id));
            finalCats = finalCats.filter((c: any) => !dummyCatNames.includes(c.name));
          }
        }

        const savedOverrides = (settingsRes.data?.value as Record<string, { charges_taper?: boolean; send_to_kitchen?: boolean }>) || {};

        return finalCats.map((cat: any) => {
          const isBeverage = DEFAULT_NON_FOOD_PATTERNS.some(
            (pat) => cat.name?.toLowerCase().includes(pat) || cat.slug?.toLowerCase().includes(pat)
          );
          const override = savedOverrides[cat.id] || savedOverrides[cat.slug] || {};

          const charges_taper =
            cat.charges_taper !== undefined && cat.charges_taper !== null
              ? Boolean(cat.charges_taper)
              : override.charges_taper !== undefined
              ? Boolean(override.charges_taper)
              : !isBeverage;

          const send_to_kitchen =
            cat.send_to_kitchen !== undefined && cat.send_to_kitchen !== null
              ? Boolean(cat.send_to_kitchen)
              : override.send_to_kitchen !== undefined
              ? Boolean(override.send_to_kitchen)
              : !isBeverage;

          return {
            ...cat,
            charges_taper,
            send_to_kitchen,
          };
        });
      },
      600 // 10 minutos
    );

    return NextResponse.json({ data: enrichedData });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await verifyAdminAuth(req, { allowedRoles: ['owner', 'admin', 'superadmin', 'chef'] });
  if (!auth.authorized) {
    return unauthorizedAdminResponse(auth.error);
  }
  try {
    const body = await req.json();
    const tenant = await resolveTenantFromRequest(req);
    // Priorizar tenant.id explícito del request (query/header), fallback a auth.user
    const targetRestId = tenant?.id || auth.user?.restaurantId;
    const supabase = createAdminClient();

    const cleanName = (body.name || '').trim();
    if (!cleanName) {
      return NextResponse.json({ error: 'El nombre de la categoría es obligatorio' }, { status: 400 });
    }

    // 1. Si ya existe una categoría con este mismo nombre para este restaurante, retornarla (idempotente)
    if (targetRestId) {
      const { data: existingCat } = await supabase
        .from('categories')
        .select('*')
        .eq('restaurant_id', targetRestId)
        .ilike('name', cleanName)
        .maybeSingle();

      if (existingCat) {
        return NextResponse.json(
          {
            data: {
              ...existingCat,
              charges_taper: existingCat.charges_taper ?? body.charges_taper ?? true,
              send_to_kitchen: existingCat.send_to_kitchen ?? body.send_to_kitchen ?? true,
            },
          },
          { status: 200 }
        );
      }
    }

    // 2. Generar slug base limpio (sin tildes, minúsculas, guiones)
    const baseSlug = (body.slug || cleanName)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'categoria';

    // 3. Garantizar slug único globalmente (para evitar conflicto con categories_slug_key)
    let finalSlug = baseSlug;
    const { data: slugTaken } = await supabase
      .from('categories')
      .select('id, restaurant_id')
      .eq('slug', finalSlug)
      .maybeSingle();

    if (slugTaken) {
      // Si el slug ya existe y pertenece al mismo restaurante, retornar esa categoría
      if (targetRestId && slugTaken.restaurant_id === targetRestId) {
        const { data: fullCat } = await supabase
          .from('categories')
          .select('*')
          .eq('id', slugTaken.id)
          .single();
        if (fullCat) {
          return NextResponse.json(
            {
              data: {
                ...fullCat,
                charges_taper: fullCat.charges_taper ?? body.charges_taper ?? true,
                send_to_kitchen: fullCat.send_to_kitchen ?? body.send_to_kitchen ?? true,
              },
            },
            { status: 200 }
          );
        }
      }

      // Si pertenece a otro restaurante, agregar sufijo del tenant o identificador único
      const tenantSuffix = (tenant.slug || targetRestId?.slice(0, 6) || '').replace(/[^a-z0-9]/g, '');
      finalSlug = `${baseSlug}-${tenantSuffix || 'cat'}`;

      const { data: slugTaken2 } = await supabase
        .from('categories')
        .select('id')
        .eq('slug', finalSlug)
        .maybeSingle();

      if (slugTaken2) {
        finalSlug = `${baseSlug}-${Math.random().toString(36).substring(2, 7)}`;
      }
    }

    const insertPayload: Record<string, any> = {
      name: cleanName,
      slug: finalSlug,
      description: body.description || '',
      display_order: body.display_order ?? 0,
      is_active: body.is_active ?? true,
      menu_type: body.menu_type || 'ambos',
      image: body.image || '',
      restaurant_id: targetRestId,
    };

    // Intentar con columnas dedicadas
    let hasColumnSupport = true;
    let { data, error } = await supabase
      .from('categories')
      .insert({
        ...insertPayload,
        charges_taper: body.charges_taper ?? true,
        send_to_kitchen: body.send_to_kitchen ?? true,
      })
      .select()
      .single();

    if (error && (error.message.includes('column') || error.code === '42703')) {
      hasColumnSupport = false;
      // Reintentar sin las columnas nuevas
      const retry = await supabase
        .from('categories')
        .insert(insertPayload)
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

    // Reintento de emergencia si aún colisiona la clave única del slug (código 23505)
    if (error && (error.code === '23505' || error.message.includes('unique') || error.message.includes('slug'))) {
      const emergencySlug = `${baseSlug}-${Date.now().toString(36)}`;
      const retryPayload = { ...insertPayload, slug: emergencySlug };
      const emergencyRetry = await supabase
        .from('categories')
        .insert((hasColumnSupport ? {
          ...retryPayload,
          charges_taper: body.charges_taper ?? true,
          send_to_kitchen: body.send_to_kitchen ?? true,
        } : retryPayload) as any)
        .select()
        .single();
      data = emergencyRetry.data;
      error = emergencyRetry.error;
    }

    if (error) {
      console.error('[POST /api/admin/categories Error]:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Si la tabla no tiene las columnas directamente, persistir en site_settings
    if (!hasColumnSupport && data) {
      try {
        const { data: currentSettings } = await supabase
          .from('site_settings')
          .select('value')
          .eq('key', 'category_kitchen_settings')
          .single();

        const currentMap = (currentSettings?.value as Record<string, any>) || {};
        currentMap[data.id] = {
          charges_taper: body.charges_taper ?? true,
          send_to_kitchen: body.send_to_kitchen ?? true,
        };

        await supabase
          .from('site_settings')
          .upsert({ key: 'category_kitchen_settings', value: currentMap }, { onConflict: 'key' });
      } catch (saveErr) {
        console.warn('Error saving category override settings', saveErr);
      }
    }

    // Invalidar caché de categorías y catálogo de productos
    memoryCache.invalidate('categories:*');
    memoryCache.invalidate('products:*');

    return NextResponse.json(
      {
        data: {
          ...data,
          charges_taper: body.charges_taper ?? true,
          send_to_kitchen: body.send_to_kitchen ?? true,
        },
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('[POST /api/admin/categories Catch Error]:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
