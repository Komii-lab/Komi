"use client";

import React, { Suspense } from "react";
import { Loader2 } from "lucide-react";
import StoreSettingsPanel from "@/components/admin/StoreSettingsPanel";

export default function StoreSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
            <p className="text-xs text-stone-400">Cargando Tienda Online...</p>
          </div>
        </div>
      }
    >
      <StoreSettingsPanel />
    </Suspense>
  );
}
