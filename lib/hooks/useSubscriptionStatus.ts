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

  const userRole = user?.role;
  // Solo los superadministradores de la plataforma poseen bypass maestro.
  // Los administradores de restaurante (ej: mp@mp.com para ¡Qué Bravazo!) se rigen por la vigencia real de su cuenta.
  const userIsSuper = Boolean(
    user?.isSuperAdmin || 
    userRole === "superadmin" || 
    user?.email === "superadmin@komi.app" ||
    user?.email === "marlonpecho264@gmail.com"
  );
  const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || (user as any)?.accountId || "";

  const fetchStatus = useCallback(async () => {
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

      const sep = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}&` : "?";
      const res = await fetch(`/api/tenant/subscription-status${sep}_t=${Date.now()}`, {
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

  // Temporizador de alta precisión: dispara el bloqueo en el segundo exacto que vence
  useEffect(() => {
    if (expiryTimerRef.current) {
      clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }

    if (status?.nextBillingDate && !status.isBlocked) {
      const expTime = new Date(status.nextBillingDate).getTime();
      const diffMs = expTime - Date.now();

      if (diffMs > 0 && diffMs <= 86400000) {
        expiryTimerRef.current = setTimeout(() => {
          fetchStatus();
        }, diffMs + 500);
      } else if (diffMs <= 0) {
        fetchStatus();
      }
    }

    return () => {
      if (expiryTimerRef.current) {
        clearTimeout(expiryTimerRef.current);
        expiryTimerRef.current = null;
      }
    };
  }, [status, fetchStatus]);

  // Si la fecha de vencimiento ya expiró en el reloj local, bloquear de inmediato
  const isLocallyExpired = Boolean(
    status?.nextBillingDate &&
    new Date(status.nextBillingDate).getTime() <= Date.now()
  );

  const isBlocked = Boolean(!isSuperAdmin && (status?.isBlocked || isLocallyExpired));

  return {
    status: isLocallyExpired && status && !status.isBlocked
      ? {
          ...status,
          isBlocked: true,
          status: 'past_due' as const,
          reason: 'past_due' as const,
          title: 'Suscripción Vencida',
          message: `El periodo de suscripción (${status.planName}) ha llegado a su fecha de corte. Regulariza tu membresía para continuar operando.`,
        }
      : status,
    loading,
    isBlocked,
    isSuperAdmin,
    refetch: fetchStatus,
  };
}
