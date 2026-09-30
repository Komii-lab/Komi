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
}

async function doFetch(set: any, slugOrId?: string) {
  set({ loading: true });
  try {
    const data = await fetchProducts(slugOrId);
    set({ products: data, loaded: true, loading: false, currentSlug: slugOrId || null });
  } catch {
    set({ loading: false });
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
}));
