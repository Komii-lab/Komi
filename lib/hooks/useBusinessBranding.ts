"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuthStore } from "@/lib/stores/auth";

export interface BusinessBranding {
  logoUrl: string;
  businessName: string;
}

const SLUG_ALIASES: Record<string, string> = {
  acc_el_bajonero: "el-bajonero",
  acc_arrecife_marino: "el-arrecife",
  acc_rincon_criollo: "el-rincon-criollo",
  acc_que_bravazo: "quebravazo",
};

function normalizeTenant(raw: string): string {
  if (!raw) return "";
  if (SLUG_ALIASES[raw]) return SLUG_ALIASES[raw];
  return raw.replace(/^acc_/, "").replace(/_/g, "-");
}

function isQueBravazoLogo(url: string): boolean {
  const l = String(url || "").toLowerCase();
  return (
    l.includes("que_bravazo") ||
    l.includes("que-bravazo") ||
    l.includes("quebravazo") ||
    l.includes("logokomi")
  );
}

/**
 * Resuelve la identidad visual del negocio (logo + nombre que puso el dueño
 * en Configuración → Apariencia) para mostrarla dentro del sistema
 * (sidebar de admin/dueño, cocina, mesero y cajero) en vez del logo de Komi.
 */
export function useBusinessBranding(): BusinessBranding {
  const { user } = useAuthStore();
  const [branding, setBranding] = useState<BusinessBranding>({
    logoUrl: "",
    businessName: "",
  });

  const rawTenant =
    user?.storeSlug || (user as any)?.restaurantId || (user as any)?.accountId || "";
  const tenantTarget = normalizeTenant(rawTenant);

  const readLocal = useCallback((): BusinessBranding | null => {
    try {
      if (typeof window === "undefined") return null;
      const candidates = [
        tenantTarget ? `restaurant_settings_${tenantTarget}` : "",
        rawTenant && rawTenant !== tenantTarget ? `restaurant_settings_${rawTenant}` : "",
        tenantTarget === "quebravazo" || !tenantTarget ? "restaurant_settings" : "",
      ].filter(Boolean) as string[];
      for (const key of candidates) {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.logo_url || parsed.name)) {
          return {
            logoUrl: String(parsed.logo_url || ""),
            businessName: String(parsed.name || ""),
          };
        }
      }
    } catch {}
    return null;
  }, [tenantTarget, rawTenant]);

  useEffect(() => {
    let cancelled = false;

    const apply = (b: BusinessBranding | null) => {
      if (!b || cancelled) return;
      let logo = (b.logoUrl || "").trim();
      // No mostrar el logo por defecto de Que Bravazo en otros negocios
      const isOtherTenant =
        tenantTarget &&
        !["quebravazo"].includes(tenantTarget) &&
        !(user?.restaurantName || "").toLowerCase().includes("bravazo");
      if (logo && isOtherTenant && isQueBravazoLogo(logo)) logo = "";
      setBranding({
        logoUrl: logo,
        businessName: (b.businessName || "").trim(),
      });
    };

    apply(readLocal());

    const slugQuery = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : "";
    fetch(`/api/admin/settings?key=restaurant_settings${slugQuery}`, {
      headers: tenantTarget ? { "x-restaurant-id": tenantTarget } : {},
    })
      .then((r) => r.json())
      .then((res) => {
        if (res?.value) {
          apply({
            logoUrl: String(res.value.logo_url || ""),
            businessName: String(res.value.name || ""),
          });
        }
      })
      .catch(() => {});

    const refresh = () => apply(readLocal());
    window.addEventListener("storage", refresh);
    window.addEventListener("komi_store_settings_updated", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", refresh);
      window.removeEventListener("komi_store_settings_updated", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [tenantTarget, readLocal, user?.restaurantName]);

  return {
    logoUrl: branding.logoUrl,
    businessName: branding.businessName || user?.restaurantName || "",
  };
}
