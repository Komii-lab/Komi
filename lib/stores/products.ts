import { create } from 'zustand';
import { Product } from '@/types';
import { fetchProducts } from '@/lib/api/products';

interface ProductsState {
  products: Product[];
  currentSlug: string | null;
  loading: boolean;
  loaded: boolean;
  init: (slugOrId?: string) => void;
  refresh: (slugOrId?: string) => void;
  decreaseStock: (items: Array<{ id?: string; title?: string; quantity: number }>) => void;
}

let inFlightFetch: Promise<Product[]> | null = null;
let inFlightTarget: string | null = null;

async function doFetch(set: any, slugOrId?: string) {
  const target = slugOrId || null;
  if (inFlightFetch && inFlightTarget === target) {
    return inFlightFetch;
  }

  set({ loading: true });
  inFlightTarget = target;
  inFlightFetch = fetchProducts(slugOrId);

  try {
    const data = await inFlightFetch;
    set({ products: data, loaded: true, loading: false, currentSlug: target });
    return data;
  } catch {
    set({ loading: false });
    return [];
  } finally {
    inFlightFetch = null;
    inFlightTarget = null;
  }
}

export const useProductStore = create<ProductsState>((set, get) => ({
  products: [],
  currentSlug: null,
  loading: false,
  loaded: false,
  init: (slugOrId?: string) => {
    if (get().loaded && !get().loading && get().currentSlug === (slugOrId || null)) {
      return;
    }
    doFetch(set, slugOrId);
  },
  refresh: (slugOrId?: string) => {
    doFetch(set, slugOrId);
  },
  decreaseStock: (items: Array<{ id?: string; title?: string; quantity: number }>) => {
    set((state) => ({
      products: state.products.map((p) => {
        const soldItem = items.find(
          (it) => (it.id && (it.id === p.id || it.id === p.sku)) ||
                  (it.title && it.title.trim().toLowerCase() === p.title.trim().toLowerCase())
        );
        if (!soldItem) return p;
        const currentStock = p.stock !== undefined ? p.stock : 50;
        return {
          ...p,
          stock: Math.max(0, currentStock - (soldItem.quantity || 1)),
        };
      }),
    }));
  },
}));
