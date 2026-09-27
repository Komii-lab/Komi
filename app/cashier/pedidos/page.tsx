"use client";

import AdminOrders from "@/components/admin/sections/OrdersSection";

export default function CashierOrdersPage() {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
      <AdminOrders
        showNavButtons={false}
        onlyCurrentUser={true}
        title="Historial de Ventas (Cajero)"
        subtitle="Visualiza y gestiona las ventas y comprobantes emitidos en tu caja."
      />
    </div>
  );
}
