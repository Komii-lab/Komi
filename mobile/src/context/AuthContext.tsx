import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL, supabase } from '../config/supabase';
import { setApiAuthToken } from '../services/api';

export interface MobileUserProfile {
  uid: string;
  id?: string;
  token?: string;
  email: string;
  name: string;
  dni?: string;
  role: 'staff' | 'waiter' | 'cashier' | 'admin' | 'owner' | 'chef' | 'superadmin';
  isSuperAdmin?: boolean;
  restaurantId: string;
  restaurantName?: string;
  storeSlug?: string;
  permissions?: string[];
  isImpersonating?: boolean;
}

interface AuthContextType {
  user: MobileUserProfile | null;
  isLoading: boolean;
  login: (dniOrEmail: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
  switchRestaurantContext: (restaurantId: string, storeSlug: string, restaurantName: string) => Promise<void>;
  enterRestaurantAsOwner: (restaurantId: string, storeSlug: string, restaurantName: string) => Promise<void>;
  exitToSuperAdmin: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  login: async () => ({ success: false }),
  logout: async () => {},
  hasPermission: () => false,
  switchRestaurantContext: async () => {},
  enterRestaurantAsOwner: async () => {},
  exitToSuperAdmin: async () => {},
});

const AUTH_STORAGE_KEY = '@komi_staff_user_session';

interface KomiNativeBridge {
  nativePost?: (url: string, jsonBody: string) => string;
  setSessionData?: (
    restaurantId: string,
    restaurantSlug: string,
    restaurantName: string,
    role: string,
    userName: string,
    userId: string
  ) => void;
  setSessionToken?: (token: string) => void;
  clearSession?: () => void;
}

function getKomiNative(): KomiNativeBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { KomiNative?: KomiNativeBridge }).KomiNative;
}

function isJwtValid(token?: string): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    let base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) base64 += '=';
    const json = typeof atob === 'function' ? atob(base64) : '';
    if (!json) return true;
    const payload = JSON.parse(json);
    if (payload?.exp && Number(payload.exp) * 1000 <= Date.now()) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<MobileUserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    loadStoredSession();
  }, []);

  const loadStoredSession = async () => {
    try {
      const stored = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
      if (stored) {
        const parsed: MobileUserProfile = JSON.parse(stored);
        if (!isJwtValid(parsed.token)) {
          await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
          setApiAuthToken('');
          setUser(null);
          return;
        }
        const isSuper = Boolean(
          parsed.isSuperAdmin === true ||
          parsed.role === 'superadmin'
        );
        if (isSuper) {
          parsed.role = 'superadmin';
          parsed.isSuperAdmin = true;
          if (!parsed.isImpersonating) {
            parsed.restaurantId = '';
            parsed.restaurantName = '';
            parsed.storeSlug = '';
          }
        }
        setUser(parsed);
        if (parsed.token) {
          setApiAuthToken(parsed.token);
          try {
            const native = getKomiNative();
            if (parsed.token.trim()) {
              native?.setSessionToken?.(parsed.token);
            }
            native?.setSessionData?.(
              parsed.restaurantId,
              parsed.storeSlug || '',
              parsed.restaurantName || '',
              parsed.role,
              parsed.name,
              parsed.uid
            );
          } catch (nativeErr) {
            console.warn('Error sincronizando sesión con KomiNative:', nativeErr);
          }
        }
      }
    } catch (e) {
      console.warn('Error loading stored session:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (dniOrEmail: string, password: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const query = dniOrEmail.trim();
      let data: any = null;

      // 1. Intentar primero por el Bridge Nativo de Android (cero problemas de CORS / WebView)
      if (typeof window !== 'undefined' && (window as any).KomiNative?.nativePost) {
        try {
          const raw = (window as any).KomiNative.nativePost(
            `${API_BASE_URL}/api/admin/login`,
            JSON.stringify({ dni: query, email: query, password })
          );
          if (raw) {
            data = JSON.parse(raw);
          }
        } catch (bridgeErr) {
          console.warn('KomiNative.nativePost falló, intentando fetch:', bridgeErr);
        }
      }

      // 2. Si no hay Bridge o falló, usar fetch HTTP estándar
      if (!data) {
        const res = await fetch(`${API_BASE_URL}/api/admin/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dni: query, email: query, password }),
        });

        data = await res.json();
      }

      if (!data || !data.ok) {
        return { success: false, error: data?.error || 'Credenciales incorrectas' };
      }

      const rawUser = data.user;
      const isSuperUser = Boolean(
        rawUser.role === 'superadmin' ||
        rawUser.isSuperAdmin === true
      );
      const userRole = isSuperUser ? 'superadmin' : (rawUser.role || 'staff');

      const profile: MobileUserProfile = {
        uid: rawUser.uid || rawUser.id,
        id: rawUser.id || rawUser.uid,
        token: data.token || '',
        email: rawUser.email || '',
        name: rawUser.name || 'Personal',
        dni: rawUser.dni || query,
        role: userRole,
        isSuperAdmin: isSuperUser,
        isImpersonating: false,
        restaurantId: isSuperUser ? '' : (rawUser.restaurantId || rawUser.accountId || rawUser.tenantId || '383d5fba-ff21-49f7-9736-0c86a383bdab'),
        restaurantName: isSuperUser ? '' : (rawUser.restaurantName || 'Mi Restaurante'),
        storeSlug: isSuperUser ? '' : (rawUser.storeSlug || ''),
        permissions: rawUser.permissions || [],
      };

      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(profile));
      if (profile.token) {
        setApiAuthToken(profile.token);
      }

      // Sincronizar de inmediato con el servicio nativo de notificaciones Android
      try {
        const native = getKomiNative();
        if (profile.token && profile.token.trim()) {
          native?.setSessionToken?.(profile.token);
        }
        native?.setSessionData?.(
          profile.restaurantId,
          profile.storeSlug || '',
          profile.restaurantName || '',
          profile.role,
          profile.name,
          profile.uid
        );
      } catch (nativeErr) {
        console.warn('Error notificando sesión a KomiNative:', nativeErr);
      }

      setUser(profile);
      return { success: true };
    } catch (err: any) {
      console.error('Error en login:', err);
      return { success: false, error: 'Error de conexión con el servidor. Revisa tu internet.' };
    }
  };

  const switchRestaurantContext = async (restaurantId: string, storeSlug: string, restaurantName: string) => {
    if (!user) return;
    const updated: MobileUserProfile = {
      ...user,
      restaurantId,
      storeSlug,
      restaurantName,
    };
    await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updated));
    setUser(updated);
    try {
      if (typeof window !== 'undefined' && (window as any).KomiNative?.setSessionData) {
        (window as any).KomiNative.setSessionData(
          restaurantId,
          storeSlug,
          restaurantName,
          user.role,
          user.name,
          user.uid
        );
      }
    } catch {}
  };

  const enterRestaurantAsOwner = async (restaurantId: string, storeSlug: string, restaurantName: string) => {
    if (!user) return;
    const updated: MobileUserProfile = {
      ...user,
      restaurantId,
      storeSlug,
      restaurantName,
      isImpersonating: true,
    };
    await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updated));
    setUser(updated);
    try {
      if (typeof window !== 'undefined' && (window as any).KomiNative?.setSessionData) {
        (window as any).KomiNative.setSessionData(
          restaurantId,
          storeSlug,
          restaurantName,
          'owner',
          user.name,
          user.uid
        );
      }
    } catch {}
  };

  const exitToSuperAdmin = async () => {
    if (!user) return;
    const updated: MobileUserProfile = {
      ...user,
      restaurantId: '',
      restaurantName: '',
      storeSlug: '',
      isImpersonating: false,
    };
    await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updated));
    setUser(updated);
    try {
      if (typeof window !== 'undefined' && (window as any).KomiNative?.setSessionData) {
        (window as any).KomiNative.setSessionData(
          '',
          '',
          '',
          'superadmin',
          user.name,
          user.uid
        );
      }
    } catch {}
  };

  const logout = async () => {
    try {
      setApiAuthToken('');
      await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
      if (typeof window !== 'undefined' && (window as any).KomiNative?.clearSession) {
        (window as any).KomiNative.clearSession();
      }
      await fetch(`${API_BASE_URL}/api/admin/logout`, { method: 'POST' }).catch(() => {});
    } catch {}
    setUser(null);
  };

  const hasPermission = (perm: string): boolean => {
    if (!user) return false;
    if (user.role === 'owner' || user.role === 'superadmin' || user.role === 'admin') return true;
    return Boolean(user.permissions && user.permissions.includes(perm));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        logout,
        hasPermission,
        switchRestaurantContext,
        enterRestaurantAsOwner,
        exitToSuperAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

