"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CashierMenuPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/cashier");
  }, [router]);

  return (
    <div className="min-h-[50vh] flex items-center justify-center text-stone-400 text-sm">
      Redirigiendo a punto de venta...
    </div>
  );
}
