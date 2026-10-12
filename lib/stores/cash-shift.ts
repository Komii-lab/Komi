import { create } from 'zustand';

export interface CashShiftData {
  id: string;
  status: 'open' | 'closed';
  opened_at: string;
  closed_at?: string;
  initial_amount: number;
  initial_yape_amount?: number;
  cashier_name: string;
  cashier_id?: string;
  notes?: string;
}

export interface CashShiftSummary {
  totalInCash: number;
  initialAmount: number;
  initialYapeAmount?: number;
  totalInYape?: number;
  totalSales: number;
  salesCount: number;
  avgTicket: number;
  hoursActive: number;
  minsActive: number;
  startTimeFormatted?: string;
  totalEgresos: number;
  totalAdelantos: number;
  totalIngresos: number;
}

interface CashShiftState {
  isOpen: boolean;
  activeShift: CashShiftData | null;
  summary: CashShiftSummary | null;
  isLoading: boolean;
  lastFetchedAt: number | null;
  setShiftStatus: (isOpen: boolean, activeShift?: CashShiftData | null, summary?: CashShiftSummary | null) => void;
  fetchShiftStatus: (tenantTarget?: string) => Promise<{ isOpen: boolean; activeShift: CashShiftData | null }>;
}

export const useCashShiftStore = create<CashShiftState>((set, get) => ({
  isOpen: false,
  activeShift: null,
  summary: null,
  isLoading: false,
  lastFetchedAt: null,

  setShiftStatus: (isOpen, activeShift = null, summary = null) => {
    set({
      isOpen,
      activeShift,
      summary,
      lastFetchedAt: Date.now(),
    });
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          'komi_cash_shift_state',
          JSON.stringify({ isOpen, activeShiftId: activeShift?.id || null, timestamp: Date.now() })
        );
      } catch {}
    }
  },

  fetchShiftStatus: async (tenantTarget?: string) => {
    set({ isLoading: true });
    try {
      const headers: Record<string, string> = {};
      if (tenantTarget) headers['x-restaurant-id'] = tenantTarget;
      const qs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : '';

      const res = await fetch(`/api/admin/cash-shift${qs}`, { headers, cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const isOpen = Boolean(data?.isOpen);
        const activeShift = data?.activeShift || null;
        const summary = data?.summary || null;

        set({
          isOpen,
          activeShift,
          summary,
          isLoading: false,
          lastFetchedAt: Date.now(),
        });

        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(
              'komi_cash_shift_state',
              JSON.stringify({ isOpen, activeShiftId: activeShift?.id || null, timestamp: Date.now() })
            );
          } catch {}
        }
        return { isOpen, activeShift };
      }
    } catch (e) {
      console.warn('Error fetching cash shift status:', e);
    } finally {
      set({ isLoading: false });
    }
    return { isOpen: get().isOpen, activeShift: get().activeShift };
  },
}));
