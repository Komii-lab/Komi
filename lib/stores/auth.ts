import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User } from 'firebase/auth';

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  phone?: string;
  dni?: string;
  role: 'client' | 'staff' | 'admin' | 'chef' | 'owner' | 'cashier' | 'superadmin';
  isSuperAdmin?: boolean;
  tenantId?: string;
  accountId?: string;
  storeSlug?: string;
  restaurantId?: string;
  restaurantName?: string;
  branch?: string;
  permissions?: string[];
}

interface AuthState {
  // Estado
  isLoggedIn: boolean;
  isLoading: boolean;
  user: UserProfile | null;
  firebaseUser: User | null;
  isHydrated: boolean;
  
  // Acciones
  setUser: (user: UserProfile | null) => void;
  setFirebaseUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setHydrated: (hydrated: boolean) => void;
  login: (user: UserProfile) => void;
  logout: () => void;
  
  // Helpers
  isStaff: () => boolean;
  isAdmin: () => boolean;
  isClient: () => boolean;
  isOwner: () => boolean;
  isSuperAdminUser: () => boolean;
  hasPermission: (permission: string) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      // Estado inicial
      isLoggedIn: false,
      isLoading: true,
      user: null,
      firebaseUser: null,
      isHydrated: false,
      
      // Setters
      setUser: (user) => {
        set({ user, isLoggedIn: !!user });
        syncKomiNativeSession(user);
      },
      setFirebaseUser: (firebaseUser) => set({ firebaseUser }),
      setLoading: (isLoading) => set({ isLoading }),
      setHydrated: (isHydrated) => {
        set({ isHydrated });
        if (isHydrated) {
          syncKomiNativeSession(get().user);
        }
      },
      
      // Login
      login: (user) => {
        set({ 
          user, 
          isLoggedIn: true,
          isLoading: false 
        });
        syncKomiNativeSession(user);
      },
      
      // Logout - limpia estado local y cookie del servidor
      logout: () => {
        syncKomiNativeSession(null);
        if (typeof window !== 'undefined') {
          try {
            localStorage.removeItem('active_account_id');
            localStorage.removeItem('active_store_slug');
            document.cookie = 'active_account_id=; path=/; max-age=0;';
            document.cookie = 'active_store_slug=; path=/; max-age=0;';
          } catch {}
        }
        fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
        set({ 
          user: null, 
          firebaseUser: null, 
          isLoggedIn: false, 
          isLoading: false 
        });
      },
      
      // Helpers para verificar rol
      isStaff: () => {
        const { user } = get();
        return user?.role === 'staff' || user?.role === 'admin';
      },
      
      isAdmin: () => {
        const { user } = get();
        return user?.role === 'admin' || user?.role === 'owner' || user?.role === 'superadmin';
      },
      
      isOwner: () => {
        const { user } = get();
        return user?.role === 'owner' || user?.role === 'superadmin';
      },

      isSuperAdminUser: () => {
        const { user } = get();
        return !!user?.isSuperAdmin || user?.role === 'superadmin' || user?.email === 'superadmin@komi.app';
      },
      
      isClient: () => {
        const { user } = get();
        return user?.role === 'client';
      },

      hasPermission: (permission: string) => {
        const { user } = get();
        if (!user) return false;
        if (user.role === 'owner' || user.role === 'superadmin') return true;
        if (!user.permissions || !Array.isArray(user.permissions)) return false;
        if (user.permissions.includes(permission)) return true;

        const FUNCTIONAL_TAB_MAP: Record<string, string[]> = {
          'tab.pos': ['pos.orders.checkout', 'pos.orders.create', 'pos.orders.takeaway', 'pos.orders.cancel', 'pos.price.modify'],
          'tab.mesas': ['pos.orders.create', 'pos.orders.takeaway'],
          'tab.pending_orders': ['pos.orders.checkout', 'pos.orders.create', 'pos.orders.takeaway', 'pos.orders.cancel'],
          'tab.orders': ['pos.orders.create', 'pos.orders.checkout', 'pos.orders.cancel'],
          'tab.kds': ['kds.view', 'kds.update_status'],
          'tab.despachos': ['kds.dispatch.view'],
          'tab.menu_dia': ['chef.menu_dia.manage'],
          'tab.products': ['menu.manage', 'menu.view', 'menu.delete'],
          'tab.categories': ['menu.categories.manage'],
          'tab.caja': ['cash.shift.manage', 'cash.expenses.register', 'cash.reports.view'],
          'tab.store': ['admin.settings.manage'],
          'tab.staff': ['admin.staff.manage'],
          'tab.settings': ['admin.settings.manage', 'admin.tables.manage'],
          'tab.dashboard': ['admin.dashboard.view'],
        };

        const related = FUNCTIONAL_TAB_MAP[permission];
        if (related && related.some((p) => user.permissions?.includes(p))) {
          return true;
        }

        return false;
      },
    }),
    {
      name: 'ventify-auth',
      partialize: (state) => ({ 
        user: state.user,
        isLoggedIn: state.isLoggedIn 
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.setHydrated(true);
        }
      },
    }
  )
);

export function syncKomiNativeSession(user: UserProfile | null) {
  if (typeof window === 'undefined') return;
  try {
    const native = (window as any).KomiNative;
    if (!native) return;

    if (user && user.uid) {
      const restId = user.restaurantId || user.tenantId || user.accountId || '';
      const restSlug = user.storeSlug || '';
      const restName = user.restaurantName || '';
      const role = user.isSuperAdmin ? 'superadmin' : (user.role || 'staff');
      const name = user.name || '';
      const uid = user.uid || '';

      if (typeof native.setSessionDataWithEmail === 'function') {
        native.setSessionDataWithEmail(restId, restSlug, restName, role, name, uid, user.email || '');
      } else if (typeof native.setSessionData === 'function') {
        native.setSessionData(restId, restSlug, restName, role, name, uid);
      } else if (typeof native.setStaffSessionWithCookie === 'function') {
        native.setStaffSessionWithCookie(restId, role, name, uid, '');
      } else if (typeof native.setStaffSession === 'function') {
        native.setStaffSession(restId, role, name, uid);
      }
    } else {
      if (typeof native.clearSession === 'function') {
        native.clearSession();
      } else if (typeof native.stopBackgroundService === 'function') {
        native.stopBackgroundService();
      }
    }
  } catch (err) {
    console.warn('[KomiNative] Error sincronizando sesión nativa:', err);
  }
}