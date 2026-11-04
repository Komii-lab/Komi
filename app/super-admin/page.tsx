"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/stores/auth";
import AccessDenied from "@/components/superadmin/AccessDenied";
import OverviewSection from "@/components/superadmin/OverviewSection";
import NotificationsSection from "@/components/superadmin/NotificationsSection";
import AccountsSection from "@/components/superadmin/AccountsSection";
import UsersSection from "@/components/superadmin/UsersSection";
import UserProfitsSection from "@/components/superadmin/UserProfitsSection";
import SubscriptionsSection from "@/components/superadmin/SubscriptionsSection";
import PendingPaymentsSection from "@/components/superadmin/PendingPaymentsSection";
import PlansSection from "@/components/superadmin/PlansSection";
import PaymentsHistorySection from "@/components/superadmin/PaymentsHistorySection";
import AnalyticsSection from "@/components/superadmin/AnalyticsSection";
import SunatBillingSection from "@/components/superadmin/SunatBillingSection";
import PresetBannersSection from "@/components/superadmin/PresetBannersSection";
import ApkDownloadSection from "@/components/superadmin/ApkDownloadSection";

function SuperAdminPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, isHydrated, isSuperAdminUser } = useAuthStore();

  const [authorized, setAuthorized] = useState<boolean | null>(null);

  const currentTab = searchParams?.get("tab") || "overview";

  useEffect(() => {
    if (!isHydrated) return;

    const userEmail = (user?.email || "").toLowerCase().trim();
    const isSuper =
      isSuperAdminUser() ||
      user?.role === "superadmin" ||
      user?.isSuperAdmin === true ||
      userEmail === "superadmin@komi.app" ||
      userEmail === "marlonpecho264@gmail.com" ||
      userEmail === "mp@mp.com" ||
      userEmail === "mp@mpecho.com";

    setAuthorized(isSuper);
  }, [isHydrated, user, isSuperAdminUser]);

  const handleNavigateTab = (tab: string) => {
    router.push(`/super-admin?tab=${tab}`);
  };

  if (!isHydrated || authorized === null) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-4 text-stone-400">
        <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs uppercase tracking-widest">Verificando credenciales de acceso...</p>
      </div>
    );
  }

  // Si no está autorizado, bloquear con pantalla 403
  if (!authorized) {
    return <AccessDenied />;
  }

  // Renderizar la sección correspondiente
  switch (currentTab) {
    case "notifications":
      return <NotificationsSection />;
    case "accounts":
      return <AccountsSection />;
    case "users":
      return <UsersSection />;
    case "user-profits":
      return <UserProfitsSection />;
    case "subscriptions":
      return <SubscriptionsSection />;
    case "subscription-payments":
      return <PendingPaymentsSection />;
    case "plans":
      return <PlansSection />;
    case "payments":
      return <PaymentsHistorySection />;
    case "sunat":
      return <SunatBillingSection />;
    case "banners":
      return <PresetBannersSection />;
    case "apk":
      return <ApkDownloadSection />;
    case "analytics":
      return <AnalyticsSection />;
    case "overview":
    default:
      return <OverviewSection onNavigateTab={handleNavigateTab} />;
  }
}

export default function SuperAdminPage() {
  return (
    <Suspense fallback={
      <div className="py-24 flex flex-col items-center justify-center gap-4 text-stone-400">
        <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <SuperAdminPageContent />
    </Suspense>
  );
}
