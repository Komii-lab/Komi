import CashRegisterSection from "@/components/cashier/CashRegisterSection";

export const metadata = {
  title: "Control de Caja y Finanzas | ¡Qué Bravazo!",
  description: "Monitoreo en vivo de efectivo, métodos de pago, egresos y arqueo de turnos",
};

export default function AdminCajaPage() {
  return (
    <div className="w-full">
      <CashRegisterSection />
    </div>
  );
}
