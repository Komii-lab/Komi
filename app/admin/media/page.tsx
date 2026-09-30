"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function AdminMediaRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin/settings/store?tab=media");
  }, [router]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3">
      <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
      <p className="text-stone-400 text-sm font-medium">
        Redirigiendo a Configuración / Tienda Online...
      </p>
    </div>
  );
}
