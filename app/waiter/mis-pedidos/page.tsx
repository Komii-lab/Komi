"use client";

import AdminOrdersSection from "@/components/admin/sections/OrdersSection";

export default function WaiterOrdersPage() {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
      <AdminOrdersSection
        showNavButtons={false}
        onlyCurrentUser={true}
        title="Historial de Pedidos"
        subtitle="Visualiza y gestiona únicamente las ventas y pedidos realizados por ti."
      />
    </div>
  );
}
