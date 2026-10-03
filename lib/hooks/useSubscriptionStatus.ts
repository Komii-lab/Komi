"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuthStore } from "@/lib/stores/auth";
import { SubscriptionAccessStatus } from "@/lib/services/subscription-guard";

export function useSubscriptionStatus() {
  const { user, isHydrated } = useAuthStore();
  const [status, setStatus] = useState<SubscriptionAccessStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const isFetchingRef = useRef(false);

  const userRole = user?.role;
  const userIsSuper = Boolean(
    user?.isSuperAdmin || 
    userRole === "superadmin" || 
    user?.email === "superadmin@komi.app" ||
    user?.email === "marlonpecho264@gmail.com" ||
    user?.email === "mp@mp.com" ||
    user?.email === "mp@mpecho.com"
  );
  const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || (user as any)?.accountId || "";

  const fetchStatus = useCallback(async () => {
    if (!isHydrated) return;

    // SuperAdmin master users never get blocked and do not require external HTTP checks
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

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const isBlocked = Boolean(!isSuperAdmin && status?.isBlocked);

  return {
    status,
    loading,
    isBlocked,
    isSuperAdmin,
    refetch: fetchStatus,
  };
}
