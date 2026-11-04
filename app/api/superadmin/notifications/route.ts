import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { verifySuperAdminAuth, unauthorizedResponse } from '@/lib/services/superadmin-auth';
import { checkRateLimit, rateLimitedResponse } from '@/lib/security/rate-limit';
import { memoryCache } from '@/lib/cache/memory-cache';

const LIMA_TIMEZONE = 'America/Lima';
// La sección es de solo lectura y no necesita tiempo real al segundo.
// Cachear evita que cada apertura/refresh del panel vuelva a descargar los pedidos.
const NOTIFICATIONS_CACHE_SECONDS = 120;
const SALES_WINDOW_DAYS = 7;

type OrderRow = {
  restaurant_id: string | null;
  total: number | string | null;
  status: string | null;
  created_at: string;
};

type AdminUserRow = {
  id: string;
  name: string | null;
  email: string | null;
  role: string | null;
  restaurant_id: string | null;
  created_at: string | null;
};

type EventRow = {
  id: string;
  page_path: string | null;
  source: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

type RestaurantRow = {
  id: string;
  name: string | null;
  phone: string | null;
};

type OwnerRow = {
  restaurant_id: string | null;
  name: string | null;
};

type AccountAgg = {
  id: string;
  orders: number;
  total: number;
  firstSaleAt: string;
};

type DayAgg = {
  date: string;
  orders: number;
  total: number;
  firstSaleAt: string;
  accounts: Map<string, AccountAgg>;
};

function limaDateKey(dateString: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: LIMA_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(dateString));
    const value = (type: string) => parts.find((part) => part.type === type)?.value || '';
    return `${value('year')}-${value('month')}-${value('day')}`;
  } catch {
    return dateString.slice(0, 10);
  }
}

function uniqueIds(ids: Array<string | null | undefined>): string[] {
  return Array.from(new Set(ids.filter((id): id is string => Boolean(id && id.trim()))));
}

function roleLabel(role?: string | null): string {
  switch ((role || '').toLowerCase()) {
    case 'owner':
      return 'Dueño';
    case 'admin':
      return 'Administrador';
    case 'cashier':
      return 'Cajero';
    case 'chef':
      return 'Cocinero';
    case 'staff':
      return 'Mozo / Staff';
    case 'superadmin':
      return 'Super Admin';
    default:
      return role || 'Usuario';
  }
}

export async function GET(req: Request) {
  try {
    const rl = checkRateLimit(req, { group: 'superadmin:notifications', limit: 90 });
    if (rl.limited) return rateLimitedResponse(rl.retryAfterSec);

    const auth = await verifySuperAdminAuth(req);
    if (!auth.authorized) return unauthorizedResponse(auth.error);

    const supabase = createAdminClient();

    // ---------------------------------------------------------------------
    // 1. Ventas agrupadas por día (una tarjeta por día, no una por venta)
    // ---------------------------------------------------------------------
    const orders = await memoryCache.getOrSet<OrderRow[]>(
      `superadmin:notifications:orders:${SALES_WINDOW_DAYS}d`,
      async () => {
        const since = new Date(Date.now() - SALES_WINDOW_DAYS * 86400000).toISOString();
        const { data: ordersData } = await supabase
          .from('waiter_orders')
          .select('restaurant_id,total,status,created_at')
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(1500);
        return (ordersData || []) as OrderRow[];
      },
      NOTIFICATIONS_CACHE_SECONDS
    );
    const days = new Map<string, DayAgg>();

    for (const order of orders) {
      if (!order?.created_at) continue;
      if ((order.status || '').toLowerCase() === 'cancelled') continue;

      const date = limaDateKey(order.created_at);
      const accountId = (order.restaurant_id || '').trim() || 'sin_cuenta';
      const amount = Number(order.total || 0);

      let day = days.get(date);
      if (!day) {
        day = {
          date,
          orders: 0,
          total: 0,
          firstSaleAt: order.created_at,
          accounts: new Map(),
        };
        days.set(date, day);
      }

      day.orders += 1;
      day.total += amount;
      if (new Date(order.created_at).getTime() < new Date(day.firstSaleAt).getTime()) {
        day.firstSaleAt = order.created_at;
      }

      let account = day.accounts.get(accountId);
      if (!account) {
        account = { id: accountId, orders: 0, total: 0, firstSaleAt: order.created_at };
        day.accounts.set(accountId, account);
      }
      account.orders += 1;
      account.total += amount;
      if (new Date(order.created_at).getTime() < new Date(account.firstSaleAt).getTime()) {
        account.firstSaleAt = order.created_at;
      }
    }

    const allAccountIds = uniqueIds(
      Array.from(days.values()).flatMap((day) => Array.from(day.accounts.keys()))
    );

    const restaurantMap = new Map<string, RestaurantRow>();
    const ownerMap = new Map<string, string>();

    if (allAccountIds.length > 0) {
      const { data: restaurantsData } = await supabase
        .from('restaurants')
        .select('id,name,phone')
        .in('id', allAccountIds);
      for (const restaurant of (restaurantsData || []) as RestaurantRow[]) {
        restaurantMap.set(restaurant.id, restaurant);
      }

      const { data: ownersData } = await supabase
        .from('admin_users')
        .select('restaurant_id,name')
        .eq('role', 'owner')
        .in('restaurant_id', allAccountIds);
      for (const owner of (ownersData || []) as OwnerRow[]) {
        if (owner.restaurant_id && owner.name && !ownerMap.has(owner.restaurant_id)) {
          ownerMap.set(owner.restaurant_id, owner.name);
        }
      }
    }

    const salesDays = Array.from(days.values())
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((day) => {
        const accounts = Array.from(day.accounts.values())
          .sort((a, b) => b.total - a.total)
          .slice(0, 5)
          .map((account) => {
            const restaurant = restaurantMap.get(account.id);
            return {
              id: account.id,
              name: restaurant?.name || (account.id === 'sin_cuenta' ? 'Cuenta sin identificar' : 'Cuenta'),
              phone: restaurant?.phone || '',
              owner: ownerMap.get(account.id) || '',
              orders: account.orders,
              total: Math.round(account.total * 100) / 100,
              firstSaleAt: account.firstSaleAt,
            };
          });

        return {
          date: day.date,
          orders: day.orders,
          total: Math.round(day.total * 100) / 100,
          firstSaleAt: day.firstSaleAt,
          accountCount: day.accounts.size,
          accounts,
        };
      });

    // ---------------------------------------------------------------------
    // 2. Usuarios nuevos (últimos 50, sin superadmins)
    // ---------------------------------------------------------------------
    const users = await memoryCache.getOrSet<AdminUserRow[]>(
      'superadmin:notifications:new-users',
      async () => {
        const { data: usersData } = await supabase
          .from('admin_users')
          .select('id,name,email,role,restaurant_id,created_at')
          .order('created_at', { ascending: false })
          .limit(50);
        return ((usersData || []) as AdminUserRow[]).filter(
          (user) => (user.role || '').toLowerCase() !== 'superadmin'
        );
      },
      NOTIFICATIONS_CACHE_SECONDS
    );
    const userRestaurantIds = uniqueIds(users.map((user) => user.restaurant_id));

    const userRestaurantMap = new Map<string, RestaurantRow>();
    if (userRestaurantIds.length > 0) {
      const { data: userRestaurants } = await supabase
        .from('restaurants')
        .select('id,name,phone')
        .in('id', userRestaurantIds);
      for (const restaurant of (userRestaurants || []) as RestaurantRow[]) {
        userRestaurantMap.set(restaurant.id, restaurant);
      }
    }

    const newUsers = users.map((user) => {
      const restaurant = user.restaurant_id ? userRestaurantMap.get(user.restaurant_id) : undefined;
      return {
        id: user.id,
        name: user.name || user.email || 'Usuario sin nombre',
        email: user.email || '',
        role: user.role || '',
        roleLabel: roleLabel(user.role),
        restaurantId: user.restaurant_id || '',
        restaurantName: restaurant?.name || '',
        restaurantPhone: restaurant?.phone || '',
        createdAt: user.created_at || '',
      };
    });

    // ---------------------------------------------------------------------
    // 3. Clics en botones de WhatsApp
    // ---------------------------------------------------------------------
    const events = await memoryCache.getOrSet<EventRow[]>(
      'superadmin:notifications:whatsapp-clicks',
      async () => {
        const { data: eventsData, error: eventsError } = await supabase
          .from('saas_activity_events')
          .select('id,page_path,source,metadata,created_at')
          .eq('event_type', 'whatsapp_click')
          .order('created_at', { ascending: false })
          .limit(100);

        if (eventsError) {
          console.warn('[SuperAdmin Notifications] Eventos WhatsApp:', eventsError.message);
          return [];
        }
        return (eventsData || []) as EventRow[];
      },
      NOTIFICATIONS_CACHE_SECONDS
    );

    const whatsappClicks = events.map((event) => ({
      id: event.id,
      pagePath: event.page_path || '/',
      source: event.source || 'link',
      metadata: event.metadata || {},
      createdAt: event.created_at,
    }));

    return NextResponse.json({
      ok: true,
      data: {
        salesDays,
        newUsers,
        whatsappClicks,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err ?? '');
    console.error('[SuperAdmin Notifications] Error:', message);
    return NextResponse.json(
      { ok: false, error: message || 'Error cargando notificaciones' },
      { status: 500 }
    );
  }
}
