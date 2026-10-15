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

/**
 * Genera todas las variantes de clave con las que el logo pudo haberse
 * guardado (el dueño guarda con su slug tal cual, p.ej. `acc_mi_negocio`,
 * mientras otros usuarios resuelven `mi-negocio`). Se prueban en orden
 * hasta encontrar la que tenga logo.
 */
function tenantVariants(raw: string): string[] {
  const out: string[] = [];
  const push = (v: string) => {
    const s = (v || "").trim().toLowerCase();
    if (s && !out.includes(s)) out.push(s);
  };
  push(raw);
  if (SLUG_ALIASES[raw]) push(SLUG_ALIASES[raw]);
  const noAcc = raw.replace(/^acc_/, "");
  push(noAcc);
  push(noAcc.replace(/_/g, "-"));
  push(noAcc.replace(/-/g, "_"));
  push(`acc_${noAcc.replace(/-/g, "_")}`);
  push(`acc_${noAcc.replace(/_/g, "-")}`);
  return out;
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
  const variantsKey = tenantVariants(rawTenant).join("|");
  const restaurantName = user?.restaurantName || "";

  const sanitize = useCallback(
    (b: BusinessBranding | null): BusinessBranding | null => {
      if (!b) return null;
      let logo = (b.logoUrl || "").trim();
      const name = (b.businessName || "").trim();
      if (!logo && !name) return null;
      // No mostrar el logo por defecto de Que Bravazo en otros negocios
      const variants = variantsKey.split("|");
      const isOtherTenant =
        variants.length > 0 &&
        !variants.includes("quebravazo") &&
        !restaurantName.toLowerCase().includes("bravazo");
      if (logo && isOtherTenant && isQueBravazoLogo(logo)) logo = "";
      if (!logo && !name) return null;
      return { logoUrl: logo, businessName: name };
    },
    [variantsKey, restaurantName]
  );

  const readLocal = useCallback((): BusinessBranding | null => {
    try {
      if (typeof window === "undefined") return null;
      const variants = variantsKey.split("|").filter(Boolean);
      const keys: string[] = [];
      for (const v of variants) keys.push(`restaurant_settings_${v}`);
      // La página de ajustes también guarda una copia genérica al guardar
      keys.push("restaurant_settings");
      for (const key of keys) {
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
  }, [variantsKey]);

  useEffect(() => {
    let cancelled = false;

    const apply = (b: BusinessBranding | null) => {
      if (cancelled) return;
      const clean = sanitize(b);
      if (clean) setBranding(clean);
    };

    apply(readLocal());

    // Probar en el servidor todas las variantes de slug hasta dar con la que tenga logo
    const variants = variantsKey.split("|").filter(Boolean);
    let stopped = false;
    (async () => {
      for (const slug of variants) {
        if (stopped || cancelled) return;
        try {
          const res = await fetch(
            `/api/admin/settings?key=restaurant_settings&slug=${encodeURIComponent(slug)}`,
            { headers: { "x-restaurant-id": slug } }
          );
          const json = await res.json();
          const val = json?.value;
          if (val && (val.logo_url || val.name)) {
            if (val.logo_url) stopped = true;
            apply({
              logoUrl: String(val.logo_url || ""),
              businessName: String(val.name || ""),
            });
            if (stopped) {
              // Cachear localmente para cargas instantáneas
              try {
                localStorage.setItem(
                  `restaurant_settings_${slug}`,
                  JSON.stringify(val)
                );
              } catch {}
              return;
            }
          }
        } catch {}
      }
    })();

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
  }, [variantsKey, readLocal, sanitize]);

  return {
    logoUrl: branding.logoUrl,
    businessName: branding.businessName || restaurantName || "",
  };
}
