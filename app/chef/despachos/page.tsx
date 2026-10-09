"use client";

import AdminOrders from "@/components/admin/sections/OrdersSection";

export default function ChefDespachosPage() {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
      <AdminOrders
        showNavButtons={false}
        onlyCurrentUser={false}
        title="Historial de Despachos"
        subtitle="Registro y auditoría de comandas despachadas y órdenes de cocina."
      />
    </div>
  );
}
