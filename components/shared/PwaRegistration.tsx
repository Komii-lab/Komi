"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Download } from "lucide-react";

export function PwaRegistration() {
  const pathname = usePathname();
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [showIosHint, setShowIosHint] = useState<boolean>(() => {
    // Inicializador perezoso: evita setState dentro del efecto (iOS no dispara beforeinstallprompt).
    try {
      if (typeof window === "undefined") return false;
      const ua = window.navigator.userAgent || "";
      const isIos = /iPad|iPhone|iPod/.test(ua);
      const isStandalone =
        window.matchMedia?.("(display-mode: standalone)").matches ||
        (window.navigator as any)?.standalone === true;
      return Boolean(
        isIos &&
          !isStandalone &&
          !window.location.pathname.startsWith("/t/") &&
          localStorage.getItem("pwa_ios_hint_dismissed") !== "true"
      );
    } catch {
      return false;
    }
  });

  // No mostrar el banner de instalación en las páginas de tienda online de los negocios (/t/*)
  const isStorefront = pathname?.startsWith("/t/");

  useEffect(() => {
    // 1. Registrar Service Worker
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          console.log("[PWA] Service Worker registrado correctamente:", reg.scope);
        })
        .catch((err) => {
          console.warn("[PWA] Error al registrar Service Worker:", err);
        });
    }

    // 2. Capturar evento de instalación del navegador
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      // Guardarlo globalmente para que el modal "Descargar App" del footer
      // pueda disparar la instalación directa aunque el evento ya haya pasado.
      try {
        (window as any).__komiInstallPrompt = e;
        window.dispatchEvent(new Event("komi_install_available"));
      } catch {}
      if (typeof window !== "undefined" && localStorage.getItem("pwa_dismissed") === "true") {
        return;
      }
      if (!window.location.pathname.startsWith("/t/")) {
        setShowInstallBanner(true);
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`[PWA] Elección de instalación: ${outcome}`);
    setDeferredPrompt(null);
    setShowInstallBanner(false);
    if (typeof window !== "undefined") localStorage.setItem("pwa_dismissed", "true");
  };

  const handleDismiss = () => {
    setShowInstallBanner(false);
    if (typeof window !== "undefined") localStorage.setItem("pwa_dismissed", "true");
  };

  const handleDismissIosHint = () => {
    setShowIosHint(false);
    if (typeof window !== "undefined") localStorage.setItem("pwa_ios_hint_dismissed", "true");
  };

  if (showIosHint && !isStorefront) {
    return (
      <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-50 animate-in fade-in slide-in-from-bottom duration-300 pb-[env(safe-area-inset-bottom)]">
        <div className="bg-stone-900 border border-stone-800 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center justify-between gap-3 max-w-sm backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-600/20 border border-orange-500/30 flex items-center justify-center shrink-0">
              <Download className="text-orange-500 w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold leading-tight">Usar como app en iPhone</p>
              <p className="text-[11px] text-stone-400">En Safari pulsa Compartir → Añadir a pantalla de inicio</p>
            </div>
          </div>
          <button
            onClick={handleDismissIosHint}
            className="text-stone-400 hover:text-white text-xs p-2.5 min-w-[44px] min-h-[44px] rounded-lg cursor-pointer shrink-0"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>
      </div>
    );
  }

  if (!showInstallBanner || isStorefront) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-50 animate-in fade-in slide-in-from-bottom duration-300">
      <div className="bg-stone-900 border border-stone-800 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center justify-between gap-3 max-w-sm backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-600/20 border border-orange-500/30 flex items-center justify-center shrink-0">
            <Download className="text-orange-500 w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold leading-tight">Instalar Aplicación</p>
            <p className="text-[11px] text-stone-400">Instala Komi en tu pantalla de inicio o escritorio</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleInstallClick}
            className="bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold px-3 py-1.5 rounded-xl transition-all cursor-pointer shadow-lg shadow-orange-600/20"
          >
            Instalar
          </button>
          <button
            onClick={handleDismiss}
            className="text-stone-400 hover:text-white text-xs p-1.5 rounded-lg cursor-pointer"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
