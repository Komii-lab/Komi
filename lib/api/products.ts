// lib/api/products.ts
import { Product, OrderPayload } from '@/types';

export const fetchProducts = async (slugOrId?: string): Promise<Product[]> => {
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

    const url = target ? `/api/products?slug=${encodeURIComponent(target)}` : '/api/products';
    const response = await fetch(url, {
      method: 'GET',
      headers,
      cache: 'no-store'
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

export const createProduct = async (productData: Partial<Product> & { category_id?: string; menu_types?: string[] }) => {
  const response = await fetch('/api/admin/product-mappings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(productData),
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error || 'Error al crear el producto');
  }

  return response.json();
};

export const updateProduct = async (id: string, productData: Record<string, any>) => {
  const response = await fetch(`/api/admin/product-mappings/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(productData),
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error || 'Error al actualizar el producto');
  }

  return response.json();
};

export const deleteProduct = async (id: string) => {
  const response = await fetch(`/api/admin/product-mappings/${id}`, {
    method: 'DELETE',
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error || 'Error al eliminar el producto');
  }

  return response.json();
};

export const createOrder = async (payload: OrderPayload): Promise<any> => {
  try {
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
