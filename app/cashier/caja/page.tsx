import { Suspense } from "react";
import CashRegisterSection from "@/components/cashier/CashRegisterSection";

export const metadata = {
  title: "Control de Caja | ¡Qué Bravazo!",
  description: "Monitoreo en vivo de efectivo, métodos de pago, egresos y arqueo de turnos",
};

export default function CashierCajaPage() {
  return (
    <div className="w-full">
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-24">
            <div className="w-9 h-9 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          </div>
        }
      >
        <CashRegisterSection />
      </Suspense>
    </div>
  );
}
