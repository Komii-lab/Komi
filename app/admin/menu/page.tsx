"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Utensils, FolderKanban, CalendarClock } from "lucide-react";
import AdminCategories from "@/components/admin/sections/CategoriesSection";
import AdminProducts from "@/components/admin/sections/ProductsSection";
import AdminUnifiedMenu from "@/components/admin/sections/MenuUnifiedSection";

function MenuContent() {
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab") || "products";

  const activeKey =
    tab === "categories"
      ? "categories"
      : tab === "menu" || tab === "daily" || tab === "schedules"
      ? "menu"
      : "products";

  return (
    <div className="w-full space-y-4 sm:space-y-5">
      {/* Sub-navegación rápida de Carta & Menú */}
      <div className="flex items-center gap-1.5 p-1 bg-stone-900/90 border border-stone-800 rounded-2xl w-full sm:w-fit overflow-x-auto no-scrollbar">
        <Link
          href="/admin/menu?tab=products"
          className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex-1 sm:flex-initial ${
            activeKey === "products"
              ? "bg-amber-500 text-black shadow-sm"
              : "text-stone-300 hover:text-white hover:bg-stone-800/70"
          }`}
        >
          <Utensils size={14} />
          <span>Productos</span>
        </Link>
        <Link
          href="/admin/menu?tab=categories"
          className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex-1 sm:flex-initial ${
            activeKey === "categories"
              ? "bg-amber-500 text-black shadow-sm"
              : "text-stone-300 hover:text-white hover:bg-stone-800/70"
          }`}
        >
          <FolderKanban size={14} />
          <span>Categorías</span>
        </Link>
        <Link
          href="/admin/menu?tab=menu"
          className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex-1 sm:flex-initial ${
            activeKey === "menu"
              ? "bg-amber-500 text-black shadow-sm"
              : "text-stone-300 hover:text-white hover:bg-stone-800/70"
          }`}
        >
          <CalendarClock size={14} />
          <span>Menú del Día & Horarios</span>
        </Link>
      </div>

      {activeKey === "categories" ? (
        <AdminCategories />
      ) : activeKey === "menu" ? (
        <AdminUnifiedMenu />
      ) : (
        <AdminProducts />
      )}
    </div>
  );
}

export default function AdminMenuPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24">
          <div className="w-9 h-9 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <MenuContent />
    </Suspense>
  );
}
