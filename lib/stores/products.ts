import { create, type StoreApi } from 'zustand';
import { Product } from '@/types';
import { fetchProducts } from '@/lib/api/products';

interface ProductsState {
  products: Product[];
  currentSlug: string | null;
  loading: boolean;
  loaded: boolean;
  init: (slugOrId?: string) => Promise<Product[]>;
  refresh: (slugOrId?: string) => Promise<Product[]>;
  decreaseStock: (items: Array<{ id?: string; title?: string; quantity: number }>) => void;
}

let inFlightFetch: Promise<Product[]> | null = null;
let inFlightTarget: string | null = null;
let requestSeq = 0;

async function doFetch(
  set: StoreApi<ProductsState>['setState'],
  slugOrId?: string,
  forceRefresh = false
): Promise<Product[]> {
  const target = slugOrId || null;
  if (!forceRefresh && inFlightFetch && inFlightTarget === target) {
    return inFlightFetch;
  }

  const seq = ++requestSeq;
  set({ loading: true });
  const fetchPromise = fetchProducts(slugOrId, forceRefresh);
  inFlightFetch = fetchPromise;
  inFlightTarget = target;

  try {
    const data = await fetchPromise;
    if (seq === requestSeq) {
      set({ products: data, loaded: true, loading: false, currentSlug: target });
    }
    return data;
  } catch {
    if (seq === requestSeq) {
      set({ loading: false });
    }
    return [];
  } finally {
    if (inFlightFetch === fetchPromise) {
      inFlightFetch = null;
      inFlightTarget = null;
    }
  }
}

export const useProductStore = create<ProductsState>((set, get) => ({
  products: [],
  currentSlug: null,
  loading: false,
  loaded: false,
  init: (slugOrId?: string) => {
    if (get().loaded && !get().loading && get().currentSlug === (slugOrId || null)) {
      return Promise.resolve(get().products);
    }
    return doFetch(set, slugOrId, false);
  },
  refresh: (slugOrId?: string) => {
    return doFetch(set, slugOrId, true);
  },
  decreaseStock: (items: Array<{ id?: string; title?: string; quantity: number }>) => {
    set((state) => ({
      products: state.products.map((p) => {
        const soldItem = items.find(
          (it) => (it.id && (it.id === p.id || it.id === p.sku)) ||
                  (it.title && it.title.trim().toLowerCase() === p.title.trim().toLowerCase())
        );
        if (!soldItem) return p;
        // Si el producto no controla stock (track_stock === false o stock === null), nunca decrementar
        if (p.track_stock === false || p.stock === null || p.stock === undefined) {
          return p;
        }
        const currentStock = Number(p.stock);
        return {
          ...p,
          stock: Math.max(0, currentStock - (soldItem.quantity || 1)),
        };
      }),
    }));
  },
}));
