// lib/api/products.ts
import { Product, OrderPayload } from '@/types';

export const fetchProducts = async (slugOrId?: string, forceRefresh = false): Promise<Product[]> => {
  try {
    let target = slugOrId;
    if (!target && typeof window !== 'undefined') {
      try {
        const { useAuthStore } = await import('@/lib/stores/auth');
        const u = useAuthStore.getState().user;
        target = u?.storeSlug || u?.restaurantId || u?.accountId;
      } catch {}
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (target) {
      headers['x-restaurant-id'] = target;
    }

    // Por defecto NO se fuerza refresh: se aprovecha la caché del servidor (2 min)
    // para evitar lecturas masivas a Supabase. Solo se invalida bajo demanda.
    const params = new URLSearchParams();
    if (target) params.set('slug', target);
    if (forceRefresh) params.set('refresh', 'true');
    const qs = params.toString();
    const url = `/api/products${qs ? `?${qs}` : ''}`;

    const response = await fetch(url, {
      method: 'GET',
      headers,
      cache: forceRefresh ? 'no-store' : 'default',
    });

    if (!response.ok) {
      return [];
    }

    const json = await response.json();
    return json.data || [];
  } catch (error) {
    console.error('Error fetching products:', error);
    return [];
  }
};

async function getTenantHeadersAndQs(slugOrId?: string): Promise<{ headers: Record<string, string>; qs: string }> {
  let target = slugOrId;
  if (!target && typeof window !== 'undefined') {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      target = urlParams.get('slug') || urlParams.get('storeSlug') || undefined;

      if (!target) {
        const localSlug = localStorage.getItem('active_store_slug');
        if (localSlug) target = localSlug.trim();
      }

      if (!target) {
        const cookieSlug = document.cookie.match(/active_store_slug=([^;]+)/)?.[1];
        if (cookieSlug) target = decodeURIComponent(cookieSlug).trim();
      }

      if (!target) {
        const { useAuthStore } = await import('@/lib/stores/auth');
        const u = useAuthStore.getState().user;
        target = u?.storeSlug || u?.restaurantId || u?.accountId;
      }
    } catch {}
  }
  if (target === 'acc_que_bravazo') {
    target = '383d5fba-ff21-49f7-9736-0c86a383bdab';
  }
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (target) headers['x-restaurant-id'] = target;
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(target || '');
  const qs = target
    ? (isUUID
        ? `?restaurantId=${encodeURIComponent(target)}&slug=${encodeURIComponent(target)}`
        : `?slug=${encodeURIComponent(target)}`)
    : '';
  return { headers, qs };
}

export const createProduct = async (
  productData: Partial<Product> & { category_id?: string; menu_types?: string[] },
  tenantSlugOrId?: string
) => {
  const { headers, qs } = await getTenantHeadersAndQs(tenantSlugOrId);
  const response = await fetch(`/api/admin/product-mappings${qs}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(productData),
    cache: 'no-store',
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error || 'Error al crear el producto');
  }

  return response.json();
};

export const updateProduct = async (id: string, productData: Record<string, any>, tenantSlugOrId?: string) => {
  const { headers, qs } = await getTenantHeadersAndQs(tenantSlugOrId);
  const response = await fetch(`/api/admin/product-mappings/${id}${qs}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(productData),
    cache: 'no-store',
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error || 'Error al actualizar el producto');
  }

  return response.json();
};

export const deleteProduct = async (id: string, tenantSlugOrId?: string) => {
  const { headers, qs } = await getTenantHeadersAndQs(tenantSlugOrId);
  const response = await fetch(`/api/admin/product-mappings/${id}${qs}`, {
    method: 'DELETE',
    headers,
    cache: 'no-store',
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error || 'Error al eliminar el producto');
  }

  return response.json();
};

export const createOrder = async (payload: OrderPayload): Promise<any> => {
  try {
    const { headers, qs } = await getTenantHeadersAndQs();
    const response = await fetch(`/api/orders${qs}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'No se pudo registrar el pedido');
    }

    return await response.json();
  } catch (error) {
    throw error;
  }
};
