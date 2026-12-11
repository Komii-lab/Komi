"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuthStore } from "@/lib/stores/auth";
import { SubscriptionAccessStatus } from "@/lib/services/subscription-guard";
import { shouldPausePolling, IDLE_TIMEOUTS } from "@/lib/hooks/usePollingGuard";

export function useSubscriptionStatus() {
  const { user, isHydrated } = useAuthStore();
  const [status, setStatus] = useState<SubscriptionAccessStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const isFetchingRef = useRef(false);
  const expiryTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastTriggeredExpiryRef = useRef<string | null>(null);

  const userRole = user?.role;
  const userIsSuper = Boolean(user?.isSuperAdmin || userRole === "superadmin");
  const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || (user as any)?.accountId || "";

  const fetchStatus = useCallback(async (forceRefresh = false) => {
    if (!isHydrated) return;

    // SuperAdmin master users nunca son bloqueados
    if (userIsSuper) {
      setIsSuperAdmin(true);
      setLoading(false);
      return;
    }

    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      const headers: Record<string, string> = {};
      if (tenantTarget) headers["x-restaurant-id"] = tenantTarget;

      const params = new URLSearchParams();
      if (tenantTarget) params.set("slug", tenantTarget);
      if (forceRefresh) params.set("refresh", "true");
      params.set("_t", String(Date.now()));

      const res = await fetch(`/api/tenant/subscription-status?${params.toString()}`, {
        headers,
        cache: "no-store",
      });

      const json = await res.json();
      if (json.ok && json.data) {
        setStatus(json.data);
        setIsSuperAdmin(Boolean(json.isSuperAdmin));
      }
    } catch (err) {
      console.warn("[useSubscriptionStatus] Error al verificar suscripción:", err);
    } finally {
      isFetchingRef.current = false;
      setLoading(false);
    }
  }, [isHydrated, userIsSuper, tenantTarget]);

  // Carga inicial, sondeo periódico (30s) y escucha al reactivar pestaña
  useEffect(() => {
    fetchStatus();

    const interval = setInterval(() => {
      if (shouldPausePolling(IDLE_TIMEOUTS.staff)) return;
      fetchStatus();
    }, 30000);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchStatus();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [fetchStatus]);

  // Temporizador de precisión sin bucle infinito si hay desfase entre reloj local y servidor
  useEffect(() => {
    if (expiryTimerRef.current) {
      clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }

    if (status?.nextBillingDate && !status.isBlocked) {
      const expTime = new Date(status.nextBillingDate).getTime();
      const diffMs = expTime - Date.now();

      if (!isNaN(expTime) && diffMs > 0 && diffMs <= 86400000) {
        expiryTimerRef.current = setTimeout(() => {
          fetchStatus(true);
        }, diffMs + 500);
      } else if (!isNaN(expTime) && diffMs <= 0 && lastTriggeredExpiryRef.current !== status.nextBillingDate) {
        lastTriggeredExpiryRef.current = status.nextBillingDate;
        expiryTimerRef.current = setTimeout(() => {
          fetchStatus(true);
        }, 1500);
      }
    } else if (status?.isBlocked) {
      lastTriggeredExpiryRef.current = null;
    }

    return () => {
      if (expiryTimerRef.current) {
        clearTimeout(expiryTimerRef.current);
        expiryTimerRef.current = null;
      }
    };
  }, [status, fetchStatus]);

  const isBlocked = Boolean(!isSuperAdmin && status?.isBlocked);
  const refetch = useCallback(() => fetchStatus(true), [fetchStatus]);

  return {
    status,
    loading,
    isBlocked,
    isSuperAdmin,
    refetch,
  };
}
