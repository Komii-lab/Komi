"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/stores/auth";
import dynamic from "next/dynamic";
import SaasHeader from "@/components/saas/SaasHeader";
import SaasHero from "@/components/saas/SaasHero";

// Lazy-loaded components por debajo del primer pantallazo (Code Splitting progresivo)
const SaasComparison = dynamic(() => import("@/components/saas/SaasComparison"));
const SaasFeatures = dynamic(() => import("@/components/saas/SaasFeatures"));
const SaasCalculator = dynamic(() => import("@/components/saas/SaasCalculator"));
const SaasPricing = dynamic(() => import("@/components/saas/SaasPricing"));
const SaasFaq = dynamic(() => import("@/components/saas/SaasFaq"));
const SaasCta = dynamic(() => import("@/components/saas/SaasCta"));
const SaasFooter = dynamic(() => import("@/components/saas/SaasFooter"));
const SaasWhatsAppButton = dynamic(() => import("@/components/saas/SaasWhatsAppButton"), { ssr: false });

export default function SaasLandingPage() {
  const router = useRouter();
  const { user, isLoggedIn, isHydrated } = useAuthStore();

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Si la aplicación se abre desde el acceso directo instalado / PWA / Standalone / Capacitor Nativo
    const isCapacitor = Boolean(
      (window as any).Capacitor?.isNativePlatform?.() || (window as any).Capacitor
    );
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true ||
      document.referrer.includes("android-app://") ||
      isCapacitor;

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

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://komi-lab.vercel.app';

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        "name": "Komi",
        "operatingSystem": "Web, iOS, Android",
        "applicationCategory": "BusinessApplication",
        "description": "Sistema operativo y software para restaurantes, pollerías, restobares y cafeterías en Perú. Comandero móvil, cocina KDS en vivo, menú QR y punto de venta.",
        "url": siteUrl,
        "image": `${siteUrl}/principal.png`,
        "offers": {
          "@type": "AggregateOffer",
          "priceCurrency": "PEN",
          "lowPrice": "79",
          "highPrice": "299",
          "offerCount": "3"
        },
        "aggregateRating": {
          "@type": "AggregateRating",
          "ratingValue": "4.9",
          "reviewCount": "128",
          "bestRating": "5",
          "worstRating": "1"
        }
      },
      {
        "@type": "Organization",
        "name": "Komi",
        "url": siteUrl,
        "logo": `${siteUrl}/logokomi.png`,
        "contactPoint": {
          "@type": "ContactPoint",
          "telephone": "+51-983-495-868",
          "contactType": "sales",
          "areaServed": "PE",
          "availableLanguage": "Spanish"
        }
      },
      {
        "@type": "FAQPage",
        "mainEntity": [
          {
            "@type": "Question",
            "name": "¿Qué pasa si se corta el internet en pleno servicio?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Tu operación no se detiene. Komi cuenta con arquitectura offline-first con sincronización automática en segundo plano: los mozos pueden seguir enviando comandas y registrando pedidos en red local interna o mediante datos móviles (4G/5G)."
            }
          },
          {
            "@type": "Question",
            "name": "¿Necesito comprar impresoras o pantallas especiales?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "No, cero inversión forzosa. Komi corre en cualquier navegador de smartphones, tablets o laptops que tu equipo ya tenga. Es compatible con impresoras térmicas USB/Bluetooth o pantalla KDS para cocina 100% sin papel."
            }
          },
          {
            "@type": "Question",
            "name": "¿Cómo funciona la carta QR y el cobro con Yape o Plin?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Tus clientes escanean el código QR en la mesa o entran a tu enlace de delivery, seleccionan sus platos y pagan directamente a tu número o QR de Yape/Plin configurado en el panel sin comisiones de intermediarios."
            }
          },
          {
            "@type": "Question",
            "name": "¿Puedo manejar más de un restaurante o varias sucursales?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Sí. La plataforma está construida con arquitectura multi-tenant para gestionar múltiples locales bajo una misma cuenta, ver reportes consolidados y comparar el rendimiento de cada sede."
            }
          },
          {
            "@type": "Question",
            "name": "¿Cómo acceden los meseros y el personal de cocina?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "El personal ingresa con su número de DNI o credenciales individuales asignadas por el administrador. Cada perfil tiene permisos estrictos según su rol."
            }
          },
          {
            "@type": "Question",
            "name": "¿Cómo inicio a operar mi restaurante con Komi?",
            "acceptedAnswer": {
              "@type": "Answer",
              "text": "Te registras en minutos, configuras tu carta digital y asignas tus mesas o zonas de delivery. Nuestro equipo te asiste en la migración de tus platos para que comiences a atender pedidos el mismo día."
            }
          }
        ]
      }
    ]
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-white selection:bg-orange-500 selection:text-white overflow-x-hidden w-full max-w-[100vw] relative">
      {/* Schema.org Datos Estructurados JSON-LD para Google Rich Snippets */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Header SaaS con accesos directos y navegación */}
      <SaasHeader />

      {/* Hero Section con simulador interactivo de módulos */}
      <SaasHero />

      {/* Garantías y Comparativa Operativa: Antes vs. Con Komi */}
      <SaasComparison />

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

      {/* Botón Flotante de WhatsApp para conversión y atención directa */}
      <SaasWhatsAppButton />
    </div>
  );
}
