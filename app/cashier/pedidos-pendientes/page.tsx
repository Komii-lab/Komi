"use client";

import PendingOrdersSection from "@/components/admin/sections/PendingOrdersSection";

export default function CashierPendingOrdersPage() {
  return (
    <PendingOrdersSection
      title="Caja / Pedidos Pendientes (Delivery & Para Llevar)"
      subtitle="Cobra pedidos de contraentrega, gestiona despachos de delivery y entregas para llevar."
    />
  );
}
