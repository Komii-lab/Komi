import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { resolveTenantFromRequest } from '@/lib/tenant-resolver';
import { checkTenantSubscriptionAccess } from '@/lib/services/subscription-guard';
import { memoryCache } from '@/lib/cache/memory-cache';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';
import { upsertCustomerFromOrder } from '@/lib/services/customers-upsert';
import { verifyAdminAuth, unauthorizedAdminResponse } from '@/lib/security/admin-auth';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-restaurant-id, x-idempotency-key',
};

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders,
  });
}

export async function GET(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'orders:poll', limit: 600 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, {
      allowedRoles: ['owner', 'admin', 'superadmin', 'chef', 'cashier', 'staff'],
    });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const tenant = await resolveTenantFromRequest(req);
    const tenantId = tenant.id;
    const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');

    const { searchParams } = new URL(req.url);
    const waiterId = searchParams.get('waiter_id');
    const status = searchParams.get('status');
    const includeArchived = searchParams.get('archived') === 'true';
    const activeOnly = searchParams.get('active_only') === 'true' || searchParams.get('active') === 'true';
    const limitParam = searchParams.get('limit');
    const limit = limitParam ? Math.min(300, Math.max(1, parseInt(limitParam))) : (activeOnly ? 100 : 200);
    // Polling incremental: solo filas creadas o actualizadas desde este instante
    // (reduce ~95% el egress frente a descargar todo en cada intervalo)
    const updatedSince = searchParams.get('updated_since');

    const supabase = createAdminClient();

    // Obtener los usuarios asociados a este restaurante con caché de 2 minutos
    const userIds = await memoryCache.getOrSet(
      `tenant:staff_user_ids:${tenantId}`,
      async () => {
        const { data: restUsers } = await supabase
          .from('admin_users')
          .select('id')
          .eq('restaurant_id', tenantId);
        return (restUsers || []).map((u: any) => u.id);
      },
      120
    );

    let ordersData: any[] = [];
    let success = false;

    // Límite de tiempo para órdenes activas (últimas 48 horas) para no escanear histórico
    const activeTimeThreshold = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();

    // Intento 1: Filtrar usando restaurant_id (si la columna existe en waiter_orders)
    try {
      let query = supabase
        .from('waiter_orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (updatedSince) {
        // Polling incremental: traer TODOS los pedidos modificados recientemente
        // (incluyendo archivados, cancelados y pagados) para que las pantallas activas
        // sincronicen el cambio y eliminen comandas entregadas o mesas liberadas.
        query = query.gte('updated_at', updatedSince);
      } else {
        if (!includeArchived) query = query.eq('archived', false);
        if (activeOnly) {
          // Incluir pedidos activos en preparación/entrega O pedidos que aún no han sido cobrados
          query = query
            .or('status.in.(pending,confirmed,preparing,served,completed),payment_status.eq.pending')
            .neq('status', 'cancelled')
            .gte('created_at', activeTimeThreshold);
        } else if (status) {
          query = query.eq('status', status);
        }
      }

      if (waiterId) query = query.eq('waiter_id', waiterId);

      if (!isDefault) {
        if (userIds.length > 0) {
          query = query.or(`restaurant_id.eq.${tenantId},waiter_id.in.(${userIds.join(',')})`);
        } else {
          query = query.eq('restaurant_id', tenantId);
        }
      } else {
        query = query.eq('restaurant_id', tenantId);
      }

      const { data, error } = await query;
      if (!error && data) {
        ordersData = data;
        success = true;
      }
    } catch {}

    // Fallback: Si no existe la columna restaurant_id en waiter_orders, filtrar por waiter_id de admin_users
    if (!success) {
      let fallbackQuery = supabase
        .from('waiter_orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

      if (updatedSince) {
        fallbackQuery = fallbackQuery.gte('updated_at', updatedSince);
      } else {
        if (!includeArchived) fallbackQuery = fallbackQuery.eq('archived', false);
        if (activeOnly) {
          fallbackQuery = fallbackQuery
            .or('status.in.(pending,confirmed,preparing,served),payment_status.eq.pending')
            .neq('status', 'cancelled')
            .gte('created_at', activeTimeThreshold);
        } else if (status) {
          fallbackQuery = fallbackQuery.eq('status', status);
        }
      }

      if (waiterId) fallbackQuery = fallbackQuery.eq('waiter_id', waiterId);

      if (!isDefault) {
        if (userIds.length > 0) {
          fallbackQuery = fallbackQuery.in('waiter_id', userIds);
          const { data } = await fallbackQuery;
          ordersData = data || [];
        } else {
          ordersData = [];
        }
      } else {
        const { data } = await fallbackQuery;
        // Para Qué Bravazo, excluir órdenes pertenecientes a otros restaurantes
        const otherIds = await memoryCache.getOrSet('admin:other_tenant_user_ids', async () => {
          const { data: otherUsers } = await supabase
            .from('admin_users')
            .select('id')
            .neq('restaurant_id', tenantId)
            .not('restaurant_id', 'is', null);
          return (otherUsers || []).map((u: any) => u.id);
        }, 120);
        const otherSet = new Set(otherIds);
        ordersData = (data || []).filter((o: any) => !otherSet.has(o.waiter_id));
      }
    }

    const yapeKey = isDefault ? 'yape_config' : `yape_config_${tenant.slug}`;
    const { globalConfig, ownerMapData } = await memoryCache.getOrSet(
      `tenant:yape_configs:${tenant.slug || tenantId}`,
      async () => {
        const [globalRes, ownersRes] = await Promise.all([
          supabase.from('site_settings').select('value').eq('key', yapeKey).maybeSingle(),
          supabase.from('admin_users').select('id, yape_qr_url, yape_name').eq('role', 'owner'),
        ]);
        return {
          globalConfig: globalRes.data?.value ?? { qr_url: '', name: tenant.name || 'Komi Restobar' },
          ownerMapData: (ownersRes.data || []).map((o: any) => ({
            id: o.id,
            qr_url: o.yape_qr_url || '',
            name: o.yape_name || '',
          })),
        };
      },
      60
    );

    const ownerMap = new Map<string, { qr_url: string; name: string }>();
    for (const o of ownerMapData) {
      ownerMap.set(o.id, { qr_url: o.qr_url, name: o.name });
    }

    const orders = ordersData.map((order: any) => {
      const ownerYape = ownerMap.get(order.waiter_id);
      const yapeConfig = ownerYape && (ownerYape.qr_url || ownerYape.name)
        ? { qr_url: ownerYape.qr_url || globalConfig.qr_url || '', name: ownerYape.name || globalConfig.name || tenant.name }
        : globalConfig;

      const normalizedItems = (order.items || []).map((it: any) => {
        const isBarOrSnack = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina|cuzque[ñn]a|cusque[ñn]a|pilsen|cristal|corona|heineken|trident|chicle|sublime|triangulo|inka corn|inka chips|lays|pringles|doritos?|chizitos?|tortees|fanta|sprite|coca|inka kola|monster|red bull|powerade|gatorade|san mateo|san luis|cielo|socosani|whisky|ron|vodka|tequila|pisco/i.test(
          String(it.title || '')
        );
        const skip =
          it.send_to_kitchen === false
            ? true
            : it.skip_kitchen !== undefined && it.skip_kitchen !== null
            ? Boolean(it.skip_kitchen)
            : isBarOrSnack;

        return {
          ...it,
          skip_kitchen: skip,
        };
      });

      return { ...order, items: normalizedItems, yape_config: yapeConfig };
    });

    return NextResponse.json({ data: orders }, { headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500, headers: corsHeaders });
  }
}

function needsKitchen(items: any[]): boolean {
  return items.some((item) => !item.skip_kitchen);
}

async function findExistingOrderByIdempotencyKey(
  supabase: ReturnType<typeof createAdminClient>,
  tenantId: string,
  idempotencyKey: string
) {
  try {
    const { data, error } = await supabase
      .from('waiter_orders')
      .select('*')
      .eq('restaurant_id', tenantId)
      .eq('idempotency_key', idempotencyKey)
      .limit(1)
      .maybeSingle();
    if (!error && data) return data;
  } catch {
    // Ignorar si la columna idempotency_key aún no existe en BD
  }
  return null;
}

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'orders:create', limit: 120 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifyAdminAuth(req, {
      allowedRoles: ['owner', 'admin', 'superadmin', 'chef', 'cashier', 'staff'],
    });
    if (!auth.authorized) return unauthorizedAdminResponse(auth.error);

    const tenant = await resolveTenantFromRequest(req);
    const tenantId = tenant.id;

    // Verificar si el restaurante tiene suscripción activa (SuperAdmin exento para soporte/impersonación)
    if (!auth.user?.isSuperAdmin) {
      const subAccess = await checkTenantSubscriptionAccess(tenant);
      if (subAccess.isBlocked) {
        return NextResponse.json(
          {
            error: subAccess.message || `Suscripción inactiva o cancelada (${subAccess.title}). Regulariza tu plan para registrar pedidos.`,
            subscription_blocked: true,
            subscription_status: subAccess.status,
          },
          { status: 403, headers: corsHeaders }
        );
      }
    }

    const body = await req.json();
    const {
      waiter_id,
      waiter_name,
      table_number,
      order_type,
      items,
      subtotal,
      takeaway_charge,
      total,
      customer_name,
      customer_phone,
      customer_doc,
      customer_doc_type,
      customer_id,
      payment_method,
      payment_status,
      status: explicitStatus,
    } = body;

    if (!order_type || !Array.isArray(items) || items.length === 0 || subtotal === undefined || total === undefined) {
      return NextResponse.json({ error: 'El pedido debe incluir al menos un producto.' }, { status: 400, headers: corsHeaders });
    }

    const bodyKey = typeof body.idempotency_key === 'string' ? body.idempotency_key.trim() : '';
    const headerKey = (req.headers.get('x-idempotency-key') || '').trim();
    const idempotencyKey = (bodyKey || headerKey).slice(0, 120);
    const idempotencyCacheKey = idempotencyKey ? `order:idem:${tenantId}:${idempotencyKey}` : '';

    const supabase = createAdminClient();

    if (idempotencyKey) {
      const cached = memoryCache.get<Record<string, unknown>>(idempotencyCacheKey);
      if (cached) {
        return NextResponse.json({ data: cached, deduplicated: true }, { status: 200, headers: corsHeaders });
      }

      const existing = await findExistingOrderByIdempotencyKey(supabase, tenantId, idempotencyKey);
      if (existing) {
        memoryCache.set(idempotencyCacheKey, existing, 900);
        return NextResponse.json({ data: existing, deduplicated: true }, { status: 200, headers: corsHeaders });
      }
    }

    // Si el pedido se intenta registrar directamente como pagado/cobrado, la caja debe estar abierta
    if (payment_status === 'paid') {
      const isDefault = Boolean(tenant.is_default || tenant.slug === 'quebravazo');
      const activeShiftKey = isDefault ? 'komi_active_cash_shift' : `komi_active_cash_shift_${tenant.slug}`;
      const supabaseCheck = createAdminClient();
      const { data: shiftSetting } = await supabaseCheck
        .from('site_settings')
        .select('value')
        .eq('key', activeShiftKey)
        .maybeSingle();

      let activeShift = shiftSetting?.value;
      if (!activeShift || activeShift.status !== 'open') {
        try {
          const { data: dbShift } = await supabaseCheck
            .from('cash_shifts')
            .select('*')
            .eq('restaurant_id', tenant.id)
            .eq('status', 'open')
            .order('opened_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          if (dbShift) {
            activeShift = dbShift;
          }
        } catch {}
      }

      if (!activeShift || activeShift.status !== 'open') {
        return NextResponse.json(
          {
            error: 'No se pueden procesar cobros ni ventas con la caja cerrada. Por favor apertura un turno de caja en el módulo de Caja.',
            cash_closed: true,
          },
          { status: 400, headers: corsHeaders }
        );
      }
    }

    const normalizedItems = (items || []).map((it: any) => {
      const isBarOrSnack = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina|cuzque[ñn]a|cusque[ñn]a|pilsen|cristal|corona|heineken|trident|chicle|sublime|triangulo|inka corn|inka chips|lays|pringles|doritos?|chizitos?|tortees|fanta|sprite|coca|inka kola|monster|red bull|powerade|gatorade|san mateo|san luis|cielo|socosani|whisky|ron|vodka|tequila|pisco/i.test(
        String(it.title || '')
      );
      const skip =
        it.send_to_kitchen === false
          ? true
          : it.skip_kitchen !== undefined && it.skip_kitchen !== null
          ? Boolean(it.skip_kitchen)
          : isBarOrSnack;

      return {
        ...it,
        skip_kitchen: skip,
      };
    });

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    let safeWaiterId: string | null = (waiter_id && uuidRegex.test(waiter_id)) ? waiter_id : null;

    // If waiter_id is not a valid UUID, find an admin/owner user ID for this restaurant as fallback
    if (!safeWaiterId) {
      const { data: adminUser } = await supabase
        .from('admin_users')
        .select('id')
        .eq('restaurant_id', tenantId)
        .limit(1)
        .maybeSingle();
      if (adminUser?.id) {
        safeWaiterId = adminUser.id;
      } else {
        const { data: anyAdmin } = await supabase
          .from('admin_users')
          .select('id')
          .limit(1)
          .maybeSingle();
        if (anyAdmin?.id) safeWaiterId = anyAdmin.id;
      }
    }

    const finalPaymentStatus = payment_status === 'paid' ? 'paid' : 'pending';
    let status = explicitStatus || (finalPaymentStatus === 'paid' ? 'served' : needsKitchen(normalizedItems) ? 'confirmed' : 'served');
    if (status === 'completed') status = 'served';

    const finalOrderType = order_type === 'delivery' ? 'delivery' : order_type === 'mesa' ? 'mesa' : 'llevar';
    const finalTableNumber = finalOrderType === 'mesa' ? (table_number || null) : null;

    const itemsSum = normalizedItems.reduce(
      (acc: number, it: any) => acc + (Number(it.price) || 0) * (Number(it.quantity) || 1),
      0
    );
    const calculatedTotal = itemsSum + (Number(takeaway_charge) || 0);
    const isStaff = Boolean((body as any).is_staff_consumption);
    const safeTotal = isStaff ? 0 : (Number(total) > 0 ? Number(total) : calculatedTotal);

    const insertPayload: any = {
      waiter_name: waiter_name || 'Caja Principal',
      table_number: finalTableNumber,
      order_type: finalOrderType,
      items: normalizedItems,
      subtotal: subtotal !== undefined && Number(subtotal) > 0 ? Number(subtotal) : itemsSum,
      takeaway_charge: takeaway_charge || 0,
      total: safeTotal,
      customer_name: customer_name || '',
      customer_phone: customer_phone || '',
      customer_doc: customer_doc || '',
      customer_doc_type: customer_doc_type || '',
      status,
      payment_status: finalPaymentStatus,
      archived: body.archived !== undefined ? Boolean(body.archived) : (finalPaymentStatus === 'paid' && finalOrderType === 'mesa'),
      restaurant_id: tenantId,
    };

    const uuidRegexCustomer = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (customer_id && uuidRegexCustomer.test(String(customer_id))) {
      insertPayload.customer_id = customer_id;
    } else if (customer_phone || customer_doc) {
      const autoCustomerId = await upsertCustomerFromOrder(supabase, {
        restaurantId: tenantId,
        name: customer_name,
        phone: customer_phone,
        docType: customer_doc_type,
        docNumber: customer_doc,
      });
      if (autoCustomerId) {
        insertPayload.customer_id = autoCustomerId;
      }
    }

    if (safeWaiterId) {
      insertPayload.waiter_id = safeWaiterId;
    }
    if (idempotencyKey) {
      insertPayload.idempotency_key = idempotencyKey;
    }
    if (payment_method) {
      const pm = String(payment_method).toLowerCase().trim();
      if (pm.includes('efectivo') || pm === 'cash') insertPayload.payment_method = 'efectivo';
      else if (pm.includes('plin')) insertPayload.payment_method = 'plin';
      else if (pm.includes('tarjeta') || pm.includes('card') || pm.includes('pos') || pm.includes('culqi')) insertPayload.payment_method = 'tarjeta';
      else if (pm.includes('mixto')) insertPayload.payment_method = 'mixto';
      else if (pm.includes('transfer')) insertPayload.payment_method = 'transferencia';
      else insertPayload.payment_method = 'yape';
    }

    // 1. INTENTO TRANSACCIONAL ATÓMICO (RPC PostgreSQL con FOR UPDATE)
    try {
      const { data: rpcData, error: rpcError } = await supabase.rpc('process_order_sale', {
        p_order: insertPayload,
      });

      if (!rpcError && rpcData) {
        if (idempotencyKey) {
          memoryCache.set(idempotencyCacheKey, rpcData, 900);
        }
        memoryCache.invalidate(`products:catalog:${tenant?.slug || tenantId}`);
        memoryCache.invalidate('products:*');
        return NextResponse.json({ data: rpcData }, { status: 201, headers: corsHeaders });
      }

      if (rpcError && rpcError.code === '23505' && idempotencyKey) {
        const existing = await findExistingOrderByIdempotencyKey(supabase, tenantId, idempotencyKey);
        if (existing) {
          memoryCache.set(idempotencyCacheKey, existing, 900);
          return NextResponse.json({ data: existing, deduplicated: true }, { status: 200, headers: corsHeaders });
        }
      }

      if (rpcError && rpcError.message && rpcError.message.includes('Stock insuficiente')) {
        return NextResponse.json({ error: rpcError.message }, { status: 409, headers: corsHeaders });
      }
    } catch (rpcEx) {
      console.warn('RPC process_order_sale no disponible, usando fallback secuencial:', rpcEx);
    }

    // 2. FALLBACK SECUENCIAL (En caso de que la migración RPC aún no esté aplicada en la BD)
    let insertRes = await supabase
      .from('waiter_orders')
      .insert(insertPayload)
      .select()
      .single();

    for (let attempt = 0; attempt < 3 && insertRes.error; attempt++) {
      const errMsg = insertRes.error.message || '';
      const errCode = insertRes.error.code || '';

      if (errCode === '23505' && idempotencyKey) {
        const existing = await findExistingOrderByIdempotencyKey(supabase, tenantId, idempotencyKey);
        if (existing) {
          memoryCache.set(idempotencyCacheKey, existing, 900);
          return NextResponse.json({ data: existing, deduplicated: true }, { status: 200, headers: corsHeaders });
        }
        break;
      }

      let stripped = false;
      if (errMsg.includes('restaurant_id') && 'restaurant_id' in insertPayload) {
        delete insertPayload.restaurant_id;
        stripped = true;
      } else if (errMsg.includes('idempotency_key') && 'idempotency_key' in insertPayload) {
        delete insertPayload.idempotency_key;
        stripped = true;
      } else if (
        /customer_phone|customer_doc|customer_doc_type|customer_id|doc_type/i.test(errMsg) &&
        ('customer_phone' in insertPayload ||
          'customer_doc' in insertPayload ||
          'customer_doc_type' in insertPayload ||
          'customer_id' in insertPayload)
      ) {
        delete insertPayload.customer_phone;
        delete insertPayload.customer_doc;
        delete insertPayload.customer_doc_type;
        delete insertPayload.customer_id;
        stripped = true;
      }

      if (!stripped) break;

      insertRes = await supabase
        .from('waiter_orders')
        .insert(insertPayload)
        .select()
        .single();
    }

    if (insertRes.error) return NextResponse.json({ error: insertRes.error.message }, { status: 500, headers: corsHeaders });

    if (idempotencyKey && insertRes.data) {
      memoryCache.set(idempotencyCacheKey, insertRes.data, 900);
    }

    // Descontar stock en segundo plano (asíncrono y en paralelo) para responder de inmediato
    if (insertRes.data && Array.isArray(normalizedItems) && normalizedItems.length > 0) {
      deductStockFromItems(supabase, tenantId, tenant?.slug, normalizedItems).catch((stockErr) => {
        console.warn('Error en deducción asíncrona de stock:', stockErr);
      });
    }

    return NextResponse.json({ data: insertRes.data }, { status: 201, headers: corsHeaders });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500, headers: corsHeaders });
  }
}

async function deductStockFromItems(
  supabase: any,
  tenantId: string | null | undefined,
  tenantSlug: string | null | undefined,
  normalizedItems: any[]
) {
  try {
    await Promise.all(
      normalizedItems.map(async (item) => {
        try {
          const qty = Number(item.quantity) || 1;
          const productId = item.product_id;
          const itemTitle = String(item.title || '').trim();

          // Buscar el producto en product_mappings
          let prodQuery = supabase
            .from('product_mappings')
            .select('id, ventify_id, title, stock, extra_data');

          if (tenantId) {
            prodQuery = prodQuery.eq('restaurant_id', tenantId);
          }

          if (productId) {
            prodQuery = prodQuery.or(`id.eq.${productId},ventify_id.eq.${productId}`);
          } else if (itemTitle) {
            prodQuery = prodQuery.ilike('title', itemTitle);
          }

          const { data: matchedProds } = await prodQuery.limit(1);
          let matchedProd = matchedProds?.[0];

          if (!matchedProd && itemTitle && tenantId) {
            const { data: titleMatched } = await supabase
              .from('product_mappings')
              .select('id, ventify_id, title, stock, extra_data')
              .eq('restaurant_id', tenantId)
              .ilike('title', itemTitle)
              .limit(1);
            matchedProd = titleMatched?.[0];
          }

          if (matchedProd) {
            // Si el producto no controla stock (ej. comidas / platos preparados de cocina)
            // o tiene stock null o track_stock === false, NO descontar stock
            const track_stock = matchedProd.extra_data?.track_stock !== undefined
              ? Boolean(matchedProd.extra_data.track_stock)
              : (matchedProd.stock !== null);

            if (!track_stock || matchedProd.stock === null) {
              return; // Es plato preparado o sin control de inventario
            }

            const currentStock = Number(matchedProd.stock || 0);
            const newStock = Math.max(0, currentStock - qty);
            const extraData = matchedProd.extra_data || {};

            await supabase
              .from('product_mappings')
              .update({
                stock: newStock,
                extra_data: {
                  ...extraData,
                  stock: newStock,
                },
                updated_at: new Date().toISOString(),
              })
              .eq('id', matchedProd.id);
          }
        } catch (itemErr) {
          console.warn('Error descontando item individual de stock:', itemErr);
        }
      })
    );

    // Invalidar caché de productos para que las consultas posteriores reflejen el stock actualizado
    memoryCache.invalidate(`products:catalog:${tenantSlug || tenantId}`);
    memoryCache.invalidate('products:*');
  } catch (err) {
    console.warn('Error en deductStockFromItems:', err);
  }
}

