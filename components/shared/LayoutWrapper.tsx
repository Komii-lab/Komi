"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Navbar from "@/components/shared/Navbar";
import { Toast } from "@/components/ui/Toast";
import { KomiDialog } from "@/components/ui/KomiDialog";
import { GlobalCartDrawer } from "@/components/shared/GlobalCartDrawer";
import { OpsNotificationBanner } from "@/components/shared/OpsNotificationBanner";
import { useProductStore } from "@/lib/stores/products";

export function LayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const initProducts = useProductStore((s) => s.init);

  const isHome = pathname === '/';
  const isKomiStore = pathname?.startsWith('/t') || pathname?.startsWith('/tienda') || pathname?.startsWith('/delivery');
  const isInternalApp = pathname?.startsWith('/super-admin') ||
                        pathname?.startsWith('/cashier') ||
                        pathname?.startsWith('/waiter') || 
                        pathname?.startsWith('/chef') || 
                        pathname?.startsWith('/admin') ||
                        pathname?.startsWith('/owner');

  const noNavbar = isHome ||
                   isKomiStore ||
                   isInternalApp ||
                   pathname === '/login' || 
                   pathname === '/register' ||
                   pathname?.startsWith('/delivery/checkout') ||
                   pathname?.startsWith('/demos') ||
                   pathname?.startsWith('/restaurantes');

  const isLegalOrPublicInfo = pathname?.startsWith('/terminos-y-condiciones') ||
                              pathname?.startsWith('/politicas-de-privacidad') ||
                              pathname?.startsWith('/politicas-de-cookies') ||
                              pathname?.startsWith('/terms') ||
                              pathname?.startsWith('/privacy') ||
                              pathname?.startsWith('/cookies');

  useEffect(() => {
    if (!noNavbar && !isLegalOrPublicInfo) {
      initProducts();
    }
  }, [initProducts, noNavbar, isLegalOrPublicInfo]);

  return (
    <>
      {!noNavbar && <Navbar />}
      <main className={noNavbar || isHome ? '' : 'pb-20 md:pb-0 md:pt-16'}>
        {children}
      </main>
      <OpsNotificationBanner />
      <Toast />
      <KomiDialog />
      {!isHome && !isKomiStore && !isInternalApp && <GlobalCartDrawer />}
    </>
  );
}