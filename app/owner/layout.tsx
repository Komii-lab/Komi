"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin");
  }, [router]);

  return (
    <div className="min-h-screen bg-stone-950 flex items-center justify-center text-stone-400 text-sm">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p>Redirigiendo al Panel de Administración...</p>
      </div>
    </div>
  );
}
