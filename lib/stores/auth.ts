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
      setUser: (user) => set({ user, isLoggedIn: !!user }),
      setFirebaseUser: (firebaseUser) => set({ firebaseUser }),
      setLoading: (isLoading) => set({ isLoading }),
      setHydrated: (isHydrated) => set({ isHydrated }),
      
      // Login
      login: (user) => {
        set({ 
          user, 
          isLoggedIn: true,
          isLoading: false 
        });
      },
      
      // Logout - limpia estado local y cookie del servidor
      logout: () => {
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
        if (Array.isArray(user.permissions)) {
          return user.permissions.includes(permission);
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