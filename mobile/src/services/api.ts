import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../config/supabase';
import { broadcastOpsEvent } from './realtime';

export interface Category {
  id: string;
  name: string;
  sort_order?: number;
}

export interface Product {
  id: string;
  title: string;
  price: number;
  category_id?: string;
  category_name?: string;
  image_url?: string;
  stock?: number | null;
  track_stock?: boolean;
  takeaway_tax_enabled?: boolean;
  taper_price?: number;
  is_active?: boolean;
}

export interface OrderItem {
  id: string;
  product_id: string;
  title: string;
  price: number;
  quantity: number;
  notes?: string;
  takeaway?: boolean;
}

export interface TableItem {
  id: string;
  name: string;
  number: string;
  status: 'libre' | 'ocupada' | 'cuenta' | 'atendida';
  currentOrderId?: string;
  currentTotal?: number;
  itemsCount?: number;
  waiterName?: string;
  orderCreatedAt?: string;
  orderStatus?: 'pending' | 'confirmed' | 'preparing' | 'served';
  orderItems?: any[];
}

export interface OrderSalePayload {
  order_id?: string;
  restaurant_id: string;
  waiter_id?: string;
  waiter_name: string;
  table_number?: string;
  order_type: 'mesa' | 'llevar';
  items: OrderItem[];
  subtotal: number;
  takeaway_charge: number;
  total: number;
  customer_name?: string;
  customer_phone?: string;
  customer_doc?: string;
  customer_doc_type?: string;
  doc_type?: string;
  status: string;
  payment_status: 'pending' | 'paid';
  payment_method?: string;
  notes?: string;
  deduct_stock?: boolean;
}

let memoryToken = '';

export function setApiAuthToken(token: string) {
  memoryToken = token || '';
}

async function getAuthToken(): Promise<string> {
  if (memoryToken) return memoryToken;
  try {
    const raw = await AsyncStorage.getItem('@komi_staff_user_session');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.token) {
        memoryToken = parsed.token;
        return parsed.token;
      }
    }
  } catch {}
  return '';
}

async function getStoreSlug(): Promise<string> {
  try {
    const raw = await AsyncStorage.getItem('@komi_staff_user_session');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.storeSlug) return parsed.storeSlug;
    }
  } catch {}
  return 'quebravazo';
}

async function getRestaurantId(): Promise<string> {
  try {
    const raw = await AsyncStorage.getItem('@komi_staff_user_session');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.restaurantId) return parsed.restaurantId;
    }
  } catch {}
  return '';
}

async function mobileRequest<T = any>(
  endpoint: string,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET',
  body?: any,
  overrideToken?: string
): Promise<T> {
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;
  const token = overrideToken || (await getAuthToken());
  const restId = await getRestaurantId();
  const jsonBody = body !== undefined && body !== null ? JSON.stringify(body) : '';

  // 1. Android Bridge nativo (KomiNativeBridge) - Bypasea CORS y cookies
  if (typeof window !== 'undefined' && (window as any).KomiNative?.nativeRequest) {
    try {
      const raw = (window as any).KomiNative.nativeRequest(method, url, jsonBody, token);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch (err) {
      console.warn('KomiNative.nativeRequest error, fallback to fetch:', err);
    }
  }

  // 2. Fallback fetch HTTP para navegador o emulador
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (restId) {
    headers['x-restaurant-id'] = restId;
    headers['x-account-id'] = restId;
  }

  const res = await fetch(url, {
    method,
    headers,
    body: method !== 'GET' && body !== undefined && body !== null ? jsonBody : undefined,
  });

  return await res.json();
}

let productsCache: { data: Product[]; timestamp: number } | null = null;

export const RestaurantApi = {
  // 1. Obtener Productos Reales del Catálogo
  async getProducts(restaurantId?: string, forceRefresh = false): Promise<Product[]> {
    const now = Date.now();
    if (!forceRefresh && productsCache && now - productsCache.timestamp < 15000) {
      return productsCache.data;
    }

    const slug = await getStoreSlug();
    const restId = restaurantId || (await getRestaurantId());
    const qParts = [];
    if (slug) qParts.push(`slug=${encodeURIComponent(slug)}`);
    if (restId) qParts.push(`restaurantId=${encodeURIComponent(restId)}`);
    const qs = qParts.length > 0 ? `?${qParts.join('&')}` : '';

    let rawList: any[] = [];
    try {
      const res = await mobileRequest(`/api/products${qs}`);
      rawList = res?.data || [];
    } catch {}

    // Fallback a /api/admin/product-mappings si /api/products retornó vacío
    if (rawList.length === 0) {
      try {
        const adminRes = await mobileRequest(`/api/admin/product-mappings${qs}`);
        rawList = adminRes?.products || adminRes?.data || [];
      } catch {}
    }

    const mapped: Product[] = rawList.map((p: any) => ({
      id: String(p.id),
      title: p.title || 'Producto',
      price: Number(p.price) || 0,
      category_id: String(p.category_id || p.category || 'General'),
      category_name: String(p.category_name || p.category || 'General'),
      image_url: p.image || undefined,
      stock: p.stock !== undefined && p.stock !== null ? Number(p.stock) : null,
      track_stock: Boolean(p.track_stock),
      is_active: p.is_active !== false,
      takeaway_tax_enabled: Boolean(p.charges_taper),
      taper_price: 1.0,
    }));

    productsCache = { data: mapped, timestamp: now };
    return mapped;
  },

  // 2. Obtener Categorías Reales derivadas de los productos
  async getCategories(restaurantId?: string): Promise<Category[]> {
    try {
      const products = await this.getProducts(restaurantId);
      const uniqueNames = Array.from(
        new Set(
          products
            .map((p) => (p.category_name || '').trim())
            .filter((name) => name && name.toLowerCase() !== 'todos' && name.toLowerCase() !== 'all')
        )
      );

      return [
        { id: 'all', name: 'Todos', sort_order: 0 },
        ...uniqueNames.map((name, idx) => ({
          id: name,
          name: name,
          sort_order: idx + 1,
        })),
      ];
    } catch (e) {
      console.warn('Error generating categories:', e);
      return [{ id: 'all', name: 'Todos', sort_order: 0 }];
    }
  },

  // 3. Procesar Venta / Enviar Comanda a Cocina / Cobrar
  async processSale(payload: OrderSalePayload) {
    productsCache = null; // invalidar caché de stock
    const slug = await getStoreSlug();
    const restId = payload.restaurant_id || (await getRestaurantId());

    // A. Cobro de una comanda existente
    if (payload.order_id && payload.payment_status === 'paid') {
      const pm = payload.payment_method || 'efectivo';
      let result: any = null;
      try {
        const payRes = await mobileRequest(
          `/api/waiter/orders/${payload.order_id}/payment`,
          'PUT',
          { payment_method: pm }
        );
        if (payRes?.data) result = payRes.data;
        if (payRes?.error && !payRes.error.includes('404')) throw new Error(payRes.error);
      } catch (err: any) {
        // Fallback robusto a PUT /api/waiter/orders/${id}
        const putRes = await mobileRequest(`/api/waiter/orders/${payload.order_id}`, 'PUT', {
          payment_status: 'paid',
          payment_method: pm,
          status: 'served',
          archived: payload.order_type === 'mesa',
        });
        if (putRes?.error) throw new Error(putRes.error);
        result = putRes?.data || putRes;
      }

      // Notificar instantáneamente a todos los dispositivos en <150ms
      broadcastOpsEvent(slug, restId, 'order_paid', {
        orderId: payload.order_id,
        tableNumber: payload.table_number,
        total: payload.total,
      }).catch(() => {});

      return result;
    }

    // B. Agregar más platos a una comanda existente
    if (payload.order_id && payload.payment_status !== 'paid') {
      const putRes = await mobileRequest(`/api/waiter/orders/${payload.order_id}`, 'PUT', {
        items: payload.items,
        subtotal: payload.subtotal,
        takeaway_charge: payload.takeaway_charge || 0,
        total: payload.total,
        status: 'pending', // Vuelve a alertar a cocina para que preparen los nuevos platos
      });
      if (putRes?.error) throw new Error(putRes.error);

      // Despertar KDS de cocina de inmediato
      broadcastOpsEvent(slug, restId, 'order_status_updated', {
        orderId: payload.order_id,
        tableNumber: payload.table_number,
        status: 'pending',
      }).catch(() => {});

      return putRes?.data || putRes;
    }

    // C. Registro de nueva comanda / orden
    const res = await mobileRequest('/api/waiter/orders', 'POST', {
      restaurant_id: restId,
      waiter_id: payload.waiter_id,
      waiter_name: payload.waiter_name,
      table_number: payload.table_number,
      order_type: payload.order_type,
      items: payload.items,
      subtotal: payload.subtotal,
      takeaway_charge: payload.takeaway_charge || 0,
      total: payload.total,
      customer_name: payload.customer_name || '',
      customer_phone: payload.customer_phone || '',
      customer_doc: payload.customer_doc || '',
      customer_doc_type: payload.customer_doc_type || '',
      payment_method: payload.payment_method,
      payment_status: payload.payment_status,
      status: payload.status || 'pending',
      notes: payload.notes || '',
    });

    if (res?.error) {
      throw new Error(res.error);
    }

    const createdId = String(res?.data?.id || res?.id || '');

    // Despertar KDS de cocina, mozo y cajero inmediatamente por Realtime Broadcast
    broadcastOpsEvent(slug, restId, 'order_created', {
      orderId: createdId,
      tableNumber: payload.table_number,
      orderType: payload.order_type,
      waiterName: payload.waiter_name,
      total: payload.total,
    }).catch(() => {});

    return res?.data || res;
  },

  // 3.1 Obtener una comanda individual por su ID
  async getOrder(orderId: string) {
    const res = await mobileRequest(`/api/waiter/orders/${orderId}`);
    return res?.data || null;
  },

  // 4. Obtener Mesas Reales y Comandas Activas
  async getTablesWithOrders(restaurantId?: string): Promise<TableItem[]> {
    const slug = await getStoreSlug();
    let tables: TableItem[] = [];

    try {
      const res = await mobileRequest(`/api/admin/tables?slug=${encodeURIComponent(slug)}`);
      if (res?.data?.tables && Array.isArray(res.data.tables) && res.data.tables.length > 0) {
        tables = res.data.tables
          .filter((t: any) => t.is_active !== false)
          .map((t: any) => ({
            id: String(t.id || `table_${t.number}`),
            name: String(t.label || `Mesa ${t.number}`),
            number: String(t.number),
            status: 'libre' as const,
          }));
      }
    } catch (e) {
      console.warn('Error fetching tables from API:', e);
    }

    // Fallback garantizado: las 5 mesas reales de Que Bravazo
    if (tables.length === 0) {
      tables = [
        { id: 'table_1', name: 'Mesa 1', number: '1', status: 'libre' },
        { id: 'table_2', name: 'Mesa 2', number: '2', status: 'libre' },
        { id: 'table_3', name: 'Mesa 3', number: '3', status: 'libre' },
        { id: 'table_4', name: 'Mesa 4', number: '4', status: 'libre' },
        { id: 'table_5', name: 'Mesa 5', number: '5', status: 'libre' },
      ];
    }

    // Comandas activas para marcar mesas ocupadas
    try {
      const ordersRes = await mobileRequest('/api/waiter/orders?active=true');
      const orders = ordersRes?.data || [];
      if (Array.isArray(orders) && orders.length > 0) {
        orders.forEach((ord: any) => {
          if (ord.status === 'cancelled' || ord.payment_status === 'paid') return;
          const found = tables.find((t) => String(t.number) === String(ord.table_number));
          if (found) {
            found.status = 'ocupada';
            found.currentOrderId = ord.id;
            found.currentTotal = Number(ord.total) || 0;
            found.itemsCount = Array.isArray(ord.items) ? ord.items.length : 0;
            found.waiterName = ord.waiter_name || '';
            found.orderCreatedAt = ord.created_at || '';
            found.orderStatus = ord.status;
            found.orderItems = ord.items;
          }
        });
      }
    } catch (e) {
      console.warn('Error syncing active table orders:', e);
    }

    return tables;
  },

  // 5. Órdenes Activas
  async getActiveOrders(restaurantId?: string) {
    const res = await mobileRequest('/api/waiter/orders?active=true');
    return res?.data || [];
  },

  // 5.1 Todas las órdenes (activas e histórico reciente)
  async getAllOrders(restaurantId?: string, limit = 120) {
    const res = await mobileRequest(`/api/waiter/orders?limit=${limit}`);
    return res?.data || [];
  },

  // 6. Turnos de Caja
  async getActiveCashShift(restaurantId?: string) {
    const res = await mobileRequest('/api/admin/cash-shift');
    return res?.activeShift || null;
  },

  async openCashShift(restaurantId: string, cashierName: string, initialCash: number, initialYape: number) {
    const res = await mobileRequest('/api/admin/cash-shift', 'POST', {
      action: 'open_shift',
      initial_amount: initialCash,
      initial_yape_amount: initialYape,
      cashier_name: cashierName,
    });
    if (res?.error) throw new Error(res.error);
    return res?.shift;
  },

  async closeCashShift(shiftId: string, realCash: number, realYape: number, notes: string) {
    const res = await mobileRequest('/api/admin/cash-shift', 'POST', {
      action: 'close_shift',
      counted_cash: realCash,
      counted_yape: realYape,
      notes,
    });
    if (res?.error) throw new Error(res.error);
    return res;
  },

  // 7. Movimientos de Caja
  async getShiftMovements(shiftId?: string, restaurantId?: string) {
    const res = await mobileRequest('/api/admin/cash-shift');
    return res?.allMovements || [];
  },

  async addCashMovement(movement: {
    shift_id?: string;
    restaurant_id: string;
    type: 'ingreso' | 'egreso' | 'adelanto';
    amount: number;
    description: string;
    responsible: string;
  }) {
    const res = await mobileRequest('/api/admin/cash-shift', 'POST', {
      action: 'add_movement',
      type: movement.type,
      amount: movement.amount,
      reason: movement.description,
      responsible: movement.responsible,
    });
    if (res?.error) throw new Error(res.error);
    return res?.movement;
  },

  // 8. Actualizar Estado de Comanda (Cocina KDS / Mozo)
  async updateOrderStatus(orderId: string, status: 'pending' | 'preparing' | 'served' | 'cancelled' | 'completed') {
    const res = await mobileRequest(`/api/waiter/orders/${orderId}`, 'PUT', {
      status,
      archived: status === 'cancelled' || status === 'completed',
    });
    if (res?.error) throw new Error(res.error);

    const slug = await getStoreSlug();
    const restId = await getRestaurantId();
    broadcastOpsEvent(slug, restId, status === 'served' ? 'order_ready' : 'order_status_updated', {
      orderId,
      status,
    }).catch(() => {});

    return res?.data || res;
  },

  // 8.1 Actualizar Platos Individuales (Tachar platos listos en Cocina)
  async updateOrderItems(orderId: string, items: any[]) {
    const res = await mobileRequest(`/api/waiter/orders/${orderId}`, 'PUT', {
      items,
    });
    if (res?.error) throw new Error(res.error);

    const slug = await getStoreSlug();
    const restId = await getRestaurantId();
    broadcastOpsEvent(slug, restId, 'order_status_updated', {
      orderId,
      items,
    }).catch(() => {});

    return res?.data || res;
  },

  // 8.2 Limpiar Pantalla de Cocina (Despachar comandas masivamente)
  async clearChefOrders(restaurantId?: string) {
    const slug = await getStoreSlug();
    const res = await mobileRequest(`/api/chef/clear-orders?slug=${encodeURIComponent(slug)}`, 'POST');
    if (res?.error) throw new Error(res.error);
    const restId = restaurantId || (await getRestaurantId());
    broadcastOpsEvent(slug, restId, 'order_delivered', {}).catch(() => {});
    return res;
  },

  // 9. Órdenes Activas para Cocina (KDS)
  async getChefOrders(restaurantId?: string) {
    const slug = await getStoreSlug();
    const res = await mobileRequest(`/api/waiter/orders?active_only=true&limit=150&slug=${encodeURIComponent(slug)}`);
    return res?.data || [];
  },

  // 9.1 Historial de Despachos de Cocina
  async getChefDispatchedOrders(restaurantId?: string) {
    const slug = await getStoreSlug();
    const res = await mobileRequest(`/api/waiter/orders?status=served&limit=80&slug=${encodeURIComponent(slug)}`);
    return res?.data || [];
  },

  // 10. Métricas del Día para Dueño/Admin
  async getTodaySalesMetrics(restaurantId?: string) {
    const res = await mobileRequest('/api/admin/cash-shift');
    const summary = res?.summary || {};
    const paymentMethods = res?.paymentMethods || [];
    const digitalMethods = paymentMethods.filter((m: any) => m.key !== 'efectivo');
    const digitalTotal = digitalMethods.reduce(
      (sum: number, m: any) => sum + (Number(m.amount) || 0),
      0
    );

    return {
      totalSold: Number(summary.totalSales) || 0,
      cashInHand: Number(summary.totalInCash) || 0,
      digitalSales: digitalTotal,
      averageTicket: Number(summary.avgTicket) || 0,
      attendedOrdersCount: Number(summary.salesCount) || 0,
      uniqueTablesCount: new Set((res?.recentSales || []).map((s: any) => s.table).filter(Boolean)).size,
    };
  },

  // 11. Alertas de Stock para Dueño/Admin
  async getStockAlerts(restaurantId?: string) {
    const products = await this.getProducts(restaurantId);
    return products
      .filter((p) => p.track_stock && p.stock !== null && p.stock !== undefined && p.stock <= 5)
      .map((p) => ({
        id: p.id,
        title: p.title,
        price: p.price,
        stock: Number(p.stock) || 0,
        isOutOfStock: (Number(p.stock) || 0) <= 0,
        isLowStock: (Number(p.stock) || 0) > 0 && (Number(p.stock) || 0) <= 5,
      }));
  },

  // 12. Ventas del Turno para Cajero / Dueño
  async getShiftOrders(restaurantId?: string, shiftOpenedAt?: string) {
    const res = await mobileRequest('/api/admin/cash-shift');
    const sales = res?.recentSales || [];
    return sales.map((s: any) => ({
      id: s.id,
      code: s.code,
      total: Number(s.amount) || 0,
      payment_method: s.payment_method,
      customer_name: s.customer,
      table_number: s.table,
      waiter_name: s.cashier,
      created_at: s.time,
      items: s.items || [],
    }));
  },

  // 13. Obtener Catálogo Completo de la Carta para Dueño
  async getAdminCatalog(restaurantId?: string): Promise<{ products: Product[]; categories: Category[] }> {
    const slug = await getStoreSlug();
    const restId = restaurantId || (await getRestaurantId());
    const qParts = [];
    if (slug) qParts.push(`slug=${encodeURIComponent(slug)}`);
    if (restId) qParts.push(`restaurantId=${encodeURIComponent(restId)}`);
    const qs = qParts.length > 0 ? `?${qParts.join('&')}` : '';

    let rawProducts: any[] = [];
    let rawCategories: any[] = [];

    try {
      const adminRes = await mobileRequest(`/api/admin/product-mappings${qs}`);
      rawProducts = adminRes?.products || adminRes?.data || [];
      rawCategories = adminRes?.categories || [];
    } catch {}

    if (rawProducts.length === 0) {
      try {
        const res = await mobileRequest(`/api/products${qs}`);
        rawProducts = res?.data || [];
      } catch {}
    }

    const mappedProducts: Product[] = rawProducts.map((p: any) => ({
      id: String(p.id),
      title: p.title || 'Producto',
      price: Number(p.price) || 0,
      category_id: String(p.category_id || p.category || 'General'),
      category_name: String(p.category_name || p.category || 'General'),
      image_url: p.image || undefined,
      stock: p.stock !== undefined && p.stock !== null ? Number(p.stock) : null,
      track_stock: Boolean(p.track_stock),
      is_active: p.is_active !== false,
      takeaway_tax_enabled: Boolean(p.charges_taper),
      taper_price: 1.0,
    }));

    return {
      products: mappedProducts,
      categories: rawCategories.map((c: any) => ({ id: String(c.id), name: c.name })),
    };
  },

  // 14. Modificar Disponibilidad de Producto en Carta
  async toggleProductAvailability(productId: string, isActive: boolean) {
    productsCache = null;
    const res = await mobileRequest('/api/admin/product-mappings', 'POST', {
      id: productId,
      is_active: isActive,
    });
    if (res?.error) throw new Error(res.error);
    return res;
  },

  // 15. Modificar Precio y Stock de un Producto
  async updateProductPriceAndStock(productId: string, price: number, stock: number | null, trackStock = false) {
    productsCache = null;
    const res = await mobileRequest('/api/admin/product-mappings', 'POST', {
      id: productId,
      price,
      stock,
      track_stock: trackStock,
    });
    if (res?.error) throw new Error(res.error);
    return res;
  },

  // 16. Crear Producto Nuevo en Carta (Dueño / Admin)
  async createProduct(product: {
    title: string;
    price: number;
    category_id?: string;
    category?: string;
    stock?: number | null;
    track_stock?: boolean;
    description?: string;
  }) {
    productsCache = null; // invalidar caché local
    const restId = await getRestaurantId();
    const res = await mobileRequest('/api/admin/product-mappings', 'POST', {
      title: product.title.trim(),
      price: Number(product.price) || 0,
      category_id: product.category_id || undefined,
      stock: product.track_stock ? (Number(product.stock) || 0) : null,
      track_stock: Boolean(product.track_stock),
      description: product.description || '',
      restaurant_id: restId,
      is_active: true,
    });
    if (res?.error) throw new Error(res.error);
    return res?.data || res;
  },

  // 17. Métricas Globales para Super Administrador
  async getSuperAdminOverview() {
    const res = await mobileRequest('/api/superadmin/overview');
    if (!res || res.ok === false || res.error) {
      const err: any = new Error(res?.error || 'No se pudieron cargar las métricas globales');
      err.code = res?.code;
      throw err;
    }
    return res.data || null;
  },

  // 18. Cuentas y Restaurantes Registrados para Super Administrador
  async getSuperAdminAccounts() {
    const res = await mobileRequest('/api/superadmin/accounts');
    if (!res || res.ok === false || res.error) {
      const err: any = new Error(res?.error || 'No se pudieron cargar las cuentas SaaS');
      err.code = res?.code;
      throw err;
    }
    return res.data || [];
  },

  // 19. Suscripciones y Pagos para Super Administrador
  async getSuperAdminSubscriptions() {
    const res = await mobileRequest('/api/superadmin/subscriptions');
    if (!res || res.ok === false || res.error) {
      const err: any = new Error(res?.error || 'No se pudieron cargar las suscripciones');
      err.code = res?.code;
      throw err;
    }
    return res.data || [];
  },
};
