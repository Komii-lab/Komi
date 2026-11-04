"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { useAuthStore, syncKomiNativeSession } from "@/lib/stores/auth";
import {
  LayoutDashboard,
  Building2,
  Users,
  TrendingUp,
  CreditCard,
  FileCheck2,
  Layers,
  FileText,
  BarChart3,
  ShieldCheck,
  LogOut,
  ChevronDown,
  Menu,
  X,
  ExternalLink,
  Receipt,
  Settings2,
  Wallet,
  Store,
  Gauge,
  Zap,
  Image as ImageIcon,
  Smartphone,
  Bell,
} from "lucide-react";

function SuperAdminLayoutContent({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, isLoggedIn, isHydrated, logout } = useAuthStore();

  const [isCollapsed, setIsCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // En móvil el drawer es overlay: nunca debe verse "comprimido", solo abierto o cerrado.
  const [isMobile, setIsMobile] = useState(false);
  const [pinnedRailGroup, setPinnedRailGroup] = useState<string | null>(null);

  const currentTab = searchParams?.get("tab") || "overview";

  // Mantiene sincronizada la sesión nativa del APK (rol superadmin) para sus alertas globales.
  useEffect(() => {
    if (isHydrated) {
      syncKomiNativeSession(user);
    }
  }, [user, isHydrated]);

  // Cerrar flyout anclado al hacer clic fuera
  useEffect(() => {
    if (!pinnedRailGroup) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest("[data-rail-group]")) {
        setPinnedRailGroup(null);
      }
    };
    window.addEventListener("click", handleClickOutside);
    return () => window.removeEventListener("click", handleClickOutside);
  }, [pinnedRailGroup]);

  useEffect(() => {
    const saved = localStorage.getItem("superadmin_sidebar_collapsed");
    if (saved !== null) {
      setIsCollapsed(saved === "true");
    } else if (typeof window !== "undefined" && window.innerWidth >= 768 && window.innerWidth < 1024) {
      setIsCollapsed(true);
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // El rail comprimido solo aplica en desktop; en móvil siempre se muestra expandido.
  const showRail = isCollapsed && !isMobile;

  const toggleCollapsed = () => {
    // En móvil este botón está oculto; si llegara a llamarse, cierra el drawer.
    if (window.matchMedia("(max-width: 767px)").matches) {
      setSidebarOpen(false);
      return;
    }
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("superadmin_sidebar_collapsed", String(next));
      return next;
    });
  };

  // 4 secciones madre que agrupan las 11 subsecciones (menos scroll, mismo acceso vía ?tab=)
  const navGroups = [
    {
      id: "mando",
      label: "Mando",
      icon: Gauge,
      items: [
        { id: "overview", label: "Panel General", icon: LayoutDashboard },
        { id: "notifications", label: "Notificaciones", icon: Bell, tag: "LIVE" },
        { id: "user-profits", label: "Ganancias & Ranking", icon: TrendingUp, tag: "LIVE" },
        { id: "analytics", label: "Analítica Avanzada", icon: BarChart3 },
      ],
    },
    {
      id: "clientes",
      label: "Clientes",
      icon: Store,
      items: [
        { id: "accounts", label: "Cuentas / Tiendas", icon: Building2 },
        { id: "users", label: "Usuarios Globales", icon: Users },
      ],
    },
    {
      id: "caja",
      label: "Caja SaaS",
      icon: Wallet,
      items: [
        { id: "subscriptions", label: "Suscripciones", icon: CreditCard },
        { id: "subscription-payments", label: "Pagos Pendientes", icon: FileCheck2 },
        { id: "payments", label: "Historial de Pagos", icon: FileText },
        { id: "plans", label: "Gestión de Planes", icon: Layers },
      ],
    },
    {
      id: "plataforma",
      label: "Plataforma",
      icon: Settings2,
      items: [
        { id: "sunat", label: "Facturación SUNAT", icon: Receipt, tag: "PSE" },
        { id: "banners", label: "Banners y Portadas", icon: ImageIcon, tag: "Tienda" },
        { id: "apk", label: "App Android (APK)", icon: Smartphone, tag: "APK" },
      ],
    },
  ];


  // Grupo madre activo derivado de la pestaña actual
  const activeGroup = navGroups.find((g) => g.items.some((i) => i.id === currentTab)) || navGroups[0];

  // Acordeón: solo una sección madre abierta a la vez (persistida + auto-abre el grupo activo)
  const [openGroupId, setOpenGroupId] = useState<string | null>(() => {
    try {
      const raw = typeof window !== "undefined" ? localStorage.getItem("superadmin_nav_group_open") : null;
      if (raw) return raw;
    } catch { /* ignorar */ }
    return "mando";
  });

  // Al cambiar de pestaña, abrir su grupo madre y cerrar los demás
  useEffect(() => {
    const owner = navGroups.find((g) => g.items.some((i) => i.id === currentTab));
    if (owner && owner.id !== openGroupId) {
      setOpenGroupId(owner.id);
      try { localStorage.setItem("superadmin_nav_group_open", owner.id); } catch { /* ignorar */ }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTab]);

  const toggleGroup = (groupId: string) => {
    setOpenGroupId((prev) => {
      // Acordeón: si tocas la abierta se cierra, si tocas otra se abre solo esa
      const next = prev === groupId ? null : groupId;
      try {
        if (next) localStorage.setItem("superadmin_nav_group_open", next);
        else localStorage.removeItem("superadmin_nav_group_open");
      } catch { /* ignorar */ }
      return next;
    });
  };

  return (
    <div className="fixed inset-0 h-screen h-[100dvh] w-screen bg-stone-950 flex overflow-hidden select-none z-30">
      {/* Overlay Móvil */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/70 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR FIJO (Expandible w-64 / Mini-Rail w-20) */}
      <aside
        className={`
          flex flex-col bg-stone-900 border-r border-stone-800 flex-shrink-0 h-[100dvh] max-h-[100dvh] z-50 transition-all duration-300 ease-in-out
          max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:w-72 max-md:shadow-2xl
          ${sidebarOpen ? "max-md:translate-x-0" : "max-md:-translate-x-full"}
          md:relative md:translate-x-0
          ${showRail ? "md:w-20" : "md:w-64"}
        `}
      >
        {/* Cabecera Sidebar (Logo + Nombre + Botón Colapsar solo en desktop) */}
        <div className="p-4 border-b border-stone-800/80 flex-shrink-0">
          {!showRail ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative w-9 h-9 rounded-2xl overflow-hidden bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-stone-950 font-black shadow-md shadow-amber-500/20 shrink-0">
                    <ShieldCheck size={22} />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] uppercase font-black tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                        PANEL DE CONTROL
                      </span>
                    </div>
                    <span className="text-[11px] text-stone-400 font-medium truncate mt-0.5">
                      Komi SaaS Central
                    </span>
                  </div>
                </div>

                {/* Botón cerrar en móvil */}
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 md:hidden cursor-pointer"
                  title="Cerrar menú"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/25 text-[10px] text-cyan-400 font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                  Mando Central Activo
                </span>

                <button
                  type="button"
                  onClick={toggleCollapsed}
                  title="Comprimir menú lateral"
                  className="hidden md:block p-1.5 rounded-xl border border-stone-700/80 hover:bg-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="18" height="18" x="3" y="3" rx="3" />
                    <path d="M9 3v18" />
                  </svg>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 py-1">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-stone-950 font-black shadow-md shadow-amber-500/20 shrink-0">
                <ShieldCheck size={20} />
              </div>

              <button
                type="button"
                onClick={toggleCollapsed}
                title="Expandir menú lateral"
                className="hidden md:block p-2 rounded-xl border-2 border-amber-500/70 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-all cursor-pointer shadow-sm shadow-amber-500/20"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="18" height="18" x="3" y="3" rx="3" />
                  <path d="M9 3v18" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {/* Navegación agrupada en 4 secciones madre (acordeón en desktop, expandida en móvil) */}
        <nav className={`flex-1 ${showRail ? "overflow-visible px-2 flex flex-col items-center gap-3 py-4" : "py-3 px-3 space-y-2 overflow-y-auto overflow-x-hidden no-scrollbar"}`}>
          {showRail ? (
            // Rail colapsado: Solo los 4 iconos de Sección Madre con menú flotante (Flyout)
            navGroups.map((group) => {
              const GroupIcon = group.icon;
              const isGroupActive = group.items.some((i) => i.id === currentTab);
              const defaultTab = group.items[0]?.id || "overview";

              const isPinned = pinnedRailGroup === group.id;

              return (
                <div
                  key={group.id}
                  data-rail-group={group.id}
                  className="relative group/rail w-full flex justify-center"
                >
                  {/* Botón de la Sección Madre (Hover o Clic para fijar) */}
                  <button
                    type="button"
                    onClick={() => setPinnedRailGroup((prev) => (prev === group.id ? null : group.id))}
                    title={group.label}
                    className={`w-12 h-12 flex items-center justify-center rounded-2xl transition-all relative cursor-pointer ${
                      isGroupActive || isPinned
                        ? "bg-amber-500/20 text-amber-300 border-2 border-amber-500/50 shadow-md shadow-amber-500/20"
                        : "text-stone-400 hover:text-white hover:bg-stone-800/80 border border-transparent"
                    }`}
                  >
                    <GroupIcon size={20} />
                    {isGroupActive && (
                      <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-400 ring-2 ring-stone-900 animate-pulse" />
                    )}
                  </button>

                  {/* Menú Flotante hacia la derecha con PUENTE INVISIBLE continuo */}
                  <div
                    className={`absolute left-full top-0 -mt-1 pl-3 w-64 z-50 transition-all duration-150 ${
                      isPinned
                        ? "opacity-100 translate-x-0 pointer-events-auto"
                        : "opacity-0 -translate-x-1 pointer-events-none group-hover/rail:opacity-100 group-hover/rail:translate-x-0 group-hover/rail:pointer-events-auto"
                    }`}
                  >
                    {/* Zona de captura / puente invisible para que el cursor NUNCA pierda el hover */}
                    <div className="absolute inset-y-0 -left-3 w-6" />

                    <div className="rounded-2xl bg-stone-900/95 backdrop-blur-xl border border-stone-800 p-2 shadow-2xl">
                      <div className="px-3 py-2 border-b border-stone-800/80 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center">
                            <GroupIcon size={13} />
                          </span>
                          <span className="text-xs font-bold text-white uppercase tracking-wider">{group.label}</span>
                        </div>
                        <span className="text-[10px] font-bold text-stone-500 bg-stone-800/80 px-1.5 py-0.5 rounded">
                          {group.items.length}
                        </span>
                      </div>

                      <div className="py-1.5 space-y-1">
                        {group.items.map((item) => {
                          const ItemIcon = item.icon;
                          const isItemActive = currentTab === item.id;
                          return (
                            <Link
                              key={item.id}
                              href={`/super-admin?tab=${item.id}`}
                              onClick={() => {
                                setPinnedRailGroup(null);
                                setSidebarOpen(false);
                              }}
                              className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-all ${
                                isItemActive
                                  ? "bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30"
                                  : "text-stone-300 hover:text-white hover:bg-stone-800/80"
                              }`}
                            >
                              <ItemIcon size={15} className={isItemActive ? "text-amber-400" : "text-stone-400"} />
                              <span className="flex-1 truncate">{item.label}</span>
                              {item.tag && (
                                <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
                                  {item.tag}
                                </span>
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            navGroups.map((group) => {
              const GroupIcon = group.icon;
              const isExpanded = openGroupId === group.id;
              const hasActive = group.items.some((i) => i.id === currentTab);
              return (
                <div key={group.id} className={`rounded-2xl border transition-colors ${hasActive ? "border-amber-500/25 bg-amber-500/[0.04]" : "border-transparent"}`}>
                  {/* Cabecera madre colapsable */}
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={isExpanded}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl text-[11px] font-black uppercase tracking-wider transition-colors cursor-pointer ${
                      hasActive ? "text-amber-300" : "text-stone-500 hover:text-stone-200"
                    }`}
                  >
                    <span className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${hasActive ? "bg-amber-500/15 text-amber-400" : "bg-stone-800/70 text-stone-400"}`}>
                      <GroupIcon size={15} />
                    </span>
                    <span className="flex-1 text-left truncate">{group.label}</span>
                    <span className="text-[10px] font-bold text-stone-600 bg-stone-800/60 px-1.5 py-0.5 rounded-md">
                      {group.items.length}
                    </span>
                    <ChevronDown size={14} className={`shrink-0 transition-transform duration-200 ${isExpanded ? "" : "-rotate-90"}`} />
                  </button>

                  {/* Subsecciones hijas */}
                  {isExpanded && (
                    <div className="pb-1.5 px-1.5 space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = currentTab === item.id;
                        return (
                          <Link
                            key={item.id}
                            href={`/super-admin?tab=${item.id}`}
                            onClick={() => setSidebarOpen(false)}
                            title={item.label}
                            className={`flex items-center gap-2.5 rounded-xl text-xs font-semibold transition-all group ml-2 pl-2 pr-2.5 py-2 border-l-2 ${
                              isActive
                                ? "bg-amber-500/15 text-amber-200 font-bold border-l-amber-500 border-y border-r border-y-amber-500/30 border-r-amber-500/30 shadow-sm"
                                : "text-stone-400 hover:text-white hover:bg-stone-800/60 border-l-stone-800"
                            }`}
                          >
                            <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                              isActive ? "bg-amber-500/20 text-amber-400" : "text-stone-500 group-hover:text-amber-400"
                            }`}>
                              <Icon size={15} />
                            </span>
                            <span className="flex-1 truncate">{item.label}</span>
                            {item.tag && (
                              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
                                {item.tag}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </nav>

        {/* Sección Inferior del Sidebar (Perfil y Logout) */}
        <div className={`border-t border-stone-800/80 flex-shrink-0 bg-stone-950/90 ${showRail ? "p-2 flex flex-col items-center gap-2" : "p-3 sm:p-3.5 space-y-2"} pb-[max(1rem,env(safe-area-inset-bottom))]`}>
          <div
            className={`rounded-2xl bg-stone-900/90 border border-stone-800 flex items-center gap-2.5 ${
              showRail ? "w-11 h-11 justify-center p-0" : "p-2.5 w-full"
            }`}
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center text-stone-950 shrink-0 shadow-md shadow-amber-500/20">
              <Zap size={16} strokeWidth={2.5} />
            </div>

            {!showRail && (
              <div className="flex-1 min-w-0">
                <p className="text-xs text-white font-semibold truncate leading-tight">
                  {user?.name || "Super Admin"}
                </p>
                <p className="text-[10px] text-amber-400 font-bold truncate mt-0.5 uppercase tracking-wide">
                  Master Architect
                </p>
              </div>
            )}
          </div>

          {/* Botón Cerrar Sesión prominente, accesible y 100% visible */}
          {!showRail && (
            <button
              type="button"
              onClick={() => { logout(); router.push("/login"); }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold text-rose-400 hover:text-white bg-rose-500/10 hover:bg-rose-600 border border-rose-500/25 transition-all shadow-sm cursor-pointer active:scale-[0.98]"
              title="Cerrar sesión"
            >
              <LogOut size={15} className="shrink-0" />
              <span>Cerrar Sesión</span>
            </button>
          )}

          {showRail && (
            <button
              type="button"
              onClick={() => { logout(); router.push("/login"); }}
              className="w-10 h-10 rounded-xl hidden md:flex items-center justify-center text-rose-400 bg-rose-500/10 hover:bg-rose-600 hover:text-white border border-rose-500/20 transition-all cursor-pointer"
              title="Cerrar sesión"
            >
              <LogOut size={16} />
            </button>
          )}
        </div>
      </aside>

      {/* Contenedor Principal */}
      <div className="flex-1 flex flex-col h-screen h-[100dvh] max-w-full overflow-hidden">
        {/* Barra Superior */}
        <header className="h-14 lg:h-16 pt-[env(safe-area-inset-top)] flex items-center gap-2 sm:gap-3 px-3 sm:px-4 lg:px-6 border-b border-stone-800/80 bg-stone-950/90 backdrop-blur-md flex-shrink-0 shadow-sm z-30">
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 -ml-1 rounded-xl text-stone-400 hover:text-stone-200 hover:bg-stone-800 transition-colors md:hidden cursor-pointer shrink-0"
            aria-label={sidebarOpen ? 'Cerrar menú' : 'Abrir menú'}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs sm:text-sm font-black text-white tracking-tight truncate">
              Komi Multi-Tenant
            </span>
            <span className="text-stone-600 hidden sm:inline">•</span>
            <span className="text-[11px] sm:text-xs text-amber-400 font-bold hidden sm:inline whitespace-nowrap">
              Panel Central
            </span>
          </div>

          <div className="flex-1" />

          {/* Estado de Seguridad y Enlaces Rápidos */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-400 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Infraestructura Multi-Tenant Activa
            </span>

            <Link
              href="/t/quebravazo"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white text-[11px] sm:text-xs font-semibold border border-stone-800 transition-colors"
            >
              <ExternalLink size={13} />
              <span className="hidden xs:inline sm:inline">Tienda Demo</span>
            </Link>
          </div>
        </header>

        {/* Barra de Navegación Rápida Móvil: Opciones según sección activa */}
        <div className="md:hidden flex items-center gap-1.5 px-3 py-2 bg-stone-950/95 border-b border-stone-800/80 overflow-x-auto no-scrollbar scroll-smooth flex-shrink-0 z-20">
          {/* Opciones de la Sección: solo la activa abierta (expandida con texto), las demás solo iconos */}
          {activeGroup.items.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <Link
                key={item.id}
                href={`/super-admin?tab=${item.id}`}
                title={item.label}
                aria-label={item.label}
                className={`flex items-center justify-center rounded-xl transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? "gap-1.5 px-3 h-8.5 bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40 shadow-sm shadow-amber-500/10 text-[11px] whitespace-nowrap"
                    : "w-8.5 h-8.5 text-stone-400 hover:text-white bg-stone-900/90 hover:bg-stone-800 border border-stone-800/80 active:scale-95"
                }`}
              >
                <Icon size={14} className={isActive ? "text-amber-400 shrink-0" : "shrink-0"} />
                {isActive && (
                  <>
                    <span>{item.label}</span>
                    {item.tag && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-300 border border-amber-500/30 shrink-0">
                        {item.tag}
                      </span>
                    )}
                  </>
                )}
              </Link>
            );
          })}
        </div>

        {/* Área Scrolleable del Contenido Principal */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-5 lg:p-6 pb-[max(5.5rem,env(safe-area-inset-bottom))] md:pb-[max(2rem,env(safe-area-inset-bottom))]">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-stone-950 flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <SuperAdminLayoutContent>{children}</SuperAdminLayoutContent>
    </Suspense>
  );
}
