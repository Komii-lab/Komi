import { Suspense } from "react";
import CashRegisterSection from "@/components/cashier/CashRegisterSection";

export const metadata = {
  title: "Caja y Arqueo | Mesero",
  description: "Control de arqueo y movimientos de caja habilitados para mesero",
};

export default function WaiterCajaPage() {
  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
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
