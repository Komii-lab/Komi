"use client";

import { useEffect } from "react";
import { isWhatsAppUrl, trackWhatsAppClick } from "@/lib/analytics/whatsapp";

const WHATSAPP_SELECTOR =
  'a[href*="wa.me"], a[href*="api.whatsapp.com"], a[href*="whatsapp://"], [data-whatsapp]';

/**
 * Escucha globalmente cualquier clic en botones/enlaces de WhatsApp de toda la web.
 * Se monta una sola vez en el layout raíz.
 */
export function WhatsAppClickTracker() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      const element = target.closest<HTMLElement>(WHATSAPP_SELECTOR);
      if (!element) return;

      const anchor = element.closest<HTMLAnchorElement>("a[href]");
      const href =
        element.getAttribute("data-whatsapp-url") ||
        anchor?.getAttribute("href") ||
        "";

      if (href && !isWhatsAppUrl(href) && !element.hasAttribute("data-whatsapp")) {
        return;
      }

      trackWhatsAppClick(element.getAttribute("data-whatsapp") || "link", {
        href,
        text: (element.textContent || "").trim().slice(0, 120),
      });
    };

    document.addEventListener("click", handleClick, true);

    // Cubre los botones que abren WhatsApp con window.open(...) desde un handler.
    const originalOpen = window.open;
    const patchedOpen = function (
      url?: string | URL,
      target?: string,
      features?: string
    ): Window | null {
      const urlString = typeof url === "string" ? url : url?.toString() || "";
      if (isWhatsAppUrl(urlString)) {
        trackWhatsAppClick("window_open", { href: urlString.slice(0, 300) });
      }
      return originalOpen.call(window, url, target, features);
    };
    window.open = patchedOpen;

    return () => {
      document.removeEventListener("click", handleClick, true);
      if (window.open === patchedOpen) {
        window.open = originalOpen;
      }
    };
  }, []);

  return null;
}
