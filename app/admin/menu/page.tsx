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

  const tabs = [
    { key: "products", href: "/admin/menu?tab=products", label: "Productos", icon: Utensils },
    { key: "categories", href: "/admin/menu?tab=categories", label: "Categorías", icon: FolderKanban },
    { key: "menu", href: "/admin/menu?tab=menu", label: "Menú del Día & Horarios", icon: CalendarClock },
  ] as const;

  return (
    <div className="w-full space-y-4 sm:space-y-5">
      {/* Sub-navegación rápida: en móvil solo la activa muestra texto, las demás solo icono */}
      <div className="flex items-center gap-1.5 p-1 bg-stone-900/90 border border-stone-800 rounded-2xl w-full sm:w-fit">
        {tabs.map((item) => {
          const Icon = item.icon;
          const isActive = activeKey === item.key;
          return (
            <Link
              key={item.key}
              href={item.href}
              title={item.label}
              aria-label={item.label}
              className={`flex items-center justify-center gap-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                isActive
                  ? "flex-1 sm:flex-initial px-3.5 py-2 bg-amber-500 text-black shadow-sm"
                  : "w-10 h-9 sm:w-auto sm:h-auto sm:px-3.5 sm:py-2 text-stone-400 hover:text-white hover:bg-stone-800/70 shrink-0"
              }`}
            >
              <Icon size={15} className="shrink-0" />
              <span className={isActive ? "inline truncate" : "hidden sm:inline"}>
                {item.label}
              </span>
            </Link>
          );
        })}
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
