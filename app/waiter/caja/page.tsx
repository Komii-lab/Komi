import { Suspense } from "react";
import CashRegisterSection from "@/components/cashier/CashRegisterSection";

export const metadata = {
  title: "Caja y Arqueo | Mesero",
  description: "Control de arqueo y movimientos de caja habilitados para mesero",
};

export default function WaiterCajaPage() {
  return (
    <div className="w-full px-3 sm:px-5 py-3.5 sm:py-5">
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
