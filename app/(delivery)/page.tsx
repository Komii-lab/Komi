"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/stores/auth";
import SaasHeader from "@/components/saas/SaasHeader";
import SaasHero from "@/components/saas/SaasHero";
import SaasLiveDemos from "@/components/saas/SaasLiveDemos";
import SaasFeatures from "@/components/saas/SaasFeatures";
import SaasCalculator from "@/components/saas/SaasCalculator";
import SaasPricing from "@/components/saas/SaasPricing";
import SaasFaq from "@/components/saas/SaasFaq";
import SaasCta from "@/components/saas/SaasCta";
import SaasFooter from "@/components/saas/SaasFooter";

export default function SaasLandingPage() {
  const router = useRouter();
  const { user, isLoggedIn, isHydrated } = useAuthStore();

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Si la aplicación se abre desde el acceso directo instalado / PWA / Standalone
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true ||
      document.referrer.includes("android-app://");

    if (isStandalone) {
      if (isLoggedIn && user?.role) {
        if (user.role === "admin" || user.role === "owner") router.replace("/admin");
        else if (user.role === "staff") router.replace("/waiter");
        else if (user.role === "chef") router.replace("/chef");
        else if (user.role === "cashier") router.replace("/cashier");
        else if (user.role === "superadmin") router.replace("/super-admin");
        else router.replace("/login");
      } else {
        router.replace("/login");
      }
    }
  }, [isLoggedIn, user, router]);

  return (
    <div className="min-h-screen bg-neutral-950 text-white selection:bg-orange-500 selection:text-white overflow-x-hidden w-full max-w-[100vw] relative">
      {/* Header SaaS con accesos directos y navegación */}
      <SaasHeader />

      {/* Hero Section con simulador interactivo de módulos */}
      <SaasHero />

      {/* Demos en Vivo interactivas (Mesero, Cocina KDS, Carta QR, Dueño) */}
      <SaasLiveDemos />

      {/* Módulos y Ventajas Competitivas */}
      <SaasFeatures />

      {/* Calculadora Interactiva de Ahorro frente a Apps de Delivery */}
      <SaasCalculator />

      {/* Planes y Precios Transparentes */}
      <SaasPricing />

      {/* Preguntas Frecuentes Acordeón */}
      <SaasFaq />

      {/* Banner de Conversión Pre-Footer */}
      <SaasCta />

      {/* Footer SaaS */}
      <SaasFooter />
    </div>
  );
}
