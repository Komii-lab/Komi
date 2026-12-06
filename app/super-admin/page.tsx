"use client";

import { Suspense } from "react";
import dynamic from "next/dynamic";
import { useSearchParams, useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/stores/auth";
import AccessDenied from "@/components/superadmin/AccessDenied";

function TabLoadingFallback() {
  return (
    <div className="py-24 flex flex-col items-center justify-center gap-4 text-stone-400">
      <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

const OverviewSection = dynamic(
  () => import("@/components/superadmin/OverviewSection"),
  { loading: () => <TabLoadingFallback /> }
);
const NotificationsSection = dynamic(
  () => import("@/components/superadmin/NotificationsSection"),
  { loading: () => <TabLoadingFallback /> }
);
const AccountsSection = dynamic(
  () => import("@/components/superadmin/AccountsSection"),
  { loading: () => <TabLoadingFallback /> }
);
const UsersSection = dynamic(
  () => import("@/components/superadmin/UsersSection"),
  { loading: () => <TabLoadingFallback /> }
);
const UserProfitsSection = dynamic(
  () => import("@/components/superadmin/UserProfitsSection"),
  { loading: () => <TabLoadingFallback /> }
);
const SubscriptionsSection = dynamic(
  () => import("@/components/superadmin/SubscriptionsSection"),
  { loading: () => <TabLoadingFallback /> }
);
const PendingPaymentsSection = dynamic(
  () => import("@/components/superadmin/PendingPaymentsSection"),
  { loading: () => <TabLoadingFallback /> }
);
const PlansSection = dynamic(
  () => import("@/components/superadmin/PlansSection"),
  { loading: () => <TabLoadingFallback /> }
);
const PaymentsHistorySection = dynamic(
  () => import("@/components/superadmin/PaymentsHistorySection"),
  { loading: () => <TabLoadingFallback /> }
);
const AnalyticsSection = dynamic(
  () => import("@/components/superadmin/AnalyticsSection"),
  { loading: () => <TabLoadingFallback /> }
);
const SunatBillingSection = dynamic(
  () => import("@/components/superadmin/SunatBillingSection"),
  { loading: () => <TabLoadingFallback /> }
);
const PresetBannersSection = dynamic(
  () => import("@/components/superadmin/PresetBannersSection"),
  { loading: () => <TabLoadingFallback /> }
);
const ApkDownloadSection = dynamic(
  () => import("@/components/superadmin/ApkDownloadSection"),
  { loading: () => <TabLoadingFallback /> }
);

function SuperAdminPageContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, isHydrated, isSuperAdminUser } = useAuthStore();

  const currentTab = searchParams?.get("tab") || "overview";

  const authorized = isHydrated
    ? isSuperAdminUser() ||
      user?.role === "superadmin" ||
      user?.isSuperAdmin === true
    : null;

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
