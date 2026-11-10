"use client";

import PendingOrdersSection from "@/components/admin/sections/PendingOrdersSection";

export default function AdminPendingOrdersPage() {
  return (
    <PendingOrdersSection
      title="Pedidos Pendientes (Delivery & Para Llevar)"
      subtitle="Visualiza, cobra y gestiona pedidos pendientes de entrega y despacho en tu restaurante."
    />
  );
}
