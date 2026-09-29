"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useAuthStore } from "@/lib/stores/auth";
import {
  LayoutDashboard,
  UtensilsCrossed,
  ClipboardList,
  Users,
  ImageIcon,
  FolderTree,
  CalendarCheck,
  ExternalLink,
  LogOut,
  ChevronDown,
  Menu,
  X,
  AlertTriangle,
  ShoppingBag,
  CookingPot,
  Utensils,
  Settings,
  Grid2X2,
  Receipt,
  Store,
  Building2,
  Wallet,
  Coins,
  ArrowDownRight,
  FileText,
  ShieldAlert,
} from "lucide-react";

function AdminLayoutInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, isLoggedIn, logout, isHydrated } = useAuthStore();
  
  const [verifying, setVerifying] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [verifyError, setVerifyError] = useState(false);
  
  // Estado de colapso de la barra lateral (Mini-rail vs Expandido)
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false); // Móvil drawer

  // Acordeón de Ventas (Tomar Pedido, POS, Pedidos, Cocina)
  const isVentasSection =
    pathname.startsWith("/admin/mesas") ||
    pathname.startsWith("/admin/pos") ||
    pathname.startsWith("/admin/orders") ||
    pathname.startsWith("/admin/kds") ||
    pathname.startsWith("/chef");
  const [ventasOpen, setVentasOpen] = useState(isVentasSection);

  // Acordeón de Finanzas (Caja, Egresos, Informes, Facturación)
  const isFinanzasSection =
    pathname.startsWith("/admin/caja") ||
    (pathname.startsWith("/admin/settings/store") && searchParams?.get("tab") === "billing");
  const [finanzasOpen, setFinanzasOpen] = useState(true);

  // Acordeón de Carta / Menú
  const isMenuSection = pathname.startsWith("/admin/menu");
  const [menuOpen, setMenuOpen] = useState(false);

  // Acordeón de Tienda Online (Ver Tienda, Configuración, Multimedia)
  const isTiendaSection =
    pathname.startsWith("/admin/settings/store") ||
    pathname.startsWith("/admin/media") ||
    pathname.startsWith("/t/");
  const [tiendaOpen, setTiendaOpen] = useState(isTiendaSection);
  const [storeSlug, setStoreSlug] = useState("quebravazo");

  useEffect(() => {
    const loadSlug = () => {
      try {
        const saved = localStorage.getItem("komi_store_settings");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.slug) setStoreSlug(parsed.slug);
        }
      } catch {}
      fetch("/api/admin/settings?key=komi_store_settings")
        .then((r) => r.json())
        .then((res) => {
          if (res?.value?.slug) {
            setStoreSlug(res.value.slug);
          }
        })
        .catch(() => {});
    };

    loadSlug();
    window.addEventListener("komi_store_settings_updated", loadSlug);
    return () => window.removeEventListener("komi_store_settings_updated", loadSlug);
  }, []);

  // Acordeón de Configuración (Negocio, Personal y Mesas)
  const isBusinessSettingsActive = pathname === "/admin/settings";
  const isTablesConfigActive = pathname.startsWith("/admin/settings/tables") || pathname.startsWith("/admin/tables");
  const isSettingsSection = isBusinessSettingsActive || pathname.startsWith("/admin/staff") || isTablesConfigActive;
  const [settingsOpen, setSettingsOpen] = useState(isSettingsSection);

  // Recordar preferencia de colapso en localStorage
  useEffect(() => {
    const saved = localStorage.getItem("admin_sidebar_collapsed");
    if (saved !== null) {
      setIsCollapsed(saved === "true");
    }
  }, []);

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("admin_sidebar_collapsed", String(next));
      return next;
    });
  };

  // Granular Tab Permissions Checker
  const canAccessTab = (tabPerm: string) => {
    if (!user) return true;
    if (user.role === "owner" || user.role === "superadmin") return true;
    if (!user.permissions || user.permissions.length === 0) return true;
    return user.permissions.includes(tabPerm);
  };

  const hasAnyVentasTab =
    canAccessTab("tab.mesas") ||
    canAccessTab("tab.pos") ||
    canAccessTab("tab.orders") ||
    canAccessTab("tab.kds");

  const hasAnyMenuTab =
    canAccessTab("tab.products") ||
    canAccessTab("tab.categories") ||
    canAccessTab("tab.menu_dia");

  const hasAnyConfigTab =
    canAccessTab("tab.settings") ||
    canAccessTab("tab.staff");

  useEffect(() => {
    if (!isHydrated) return;
    if (!isLoggedIn || !user) {
      router.replace("/login");
      return;
    }
    if (user.role !== "admin" && user.role !== "owner" && user.role !== "superadmin") {
      const hasAnyAdminTab = Array.isArray(user.permissions) && user.permissions.some((p: string) => p.startsWith("tab."));
      if (!hasAnyAdminTab) {
        router.replace("/");
        return;
      }
    }
    fetch("/api/admin/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email }),
    })
      .then((r) => r.json())
      .then((res) => {
        if (res.admin) {
          setAuthorized(true);
        } else if (res.error) {
          setVerifyError(true);
        } else {
          setAuthorized(false);
        }
      })
      .catch(() => {
        setVerifyError(true);
      })
      .finally(() => setVerifying(false));
  }, [isHydrated, isLoggedIn, user, router]);

  if (!isHydrated || verifying) {
    return (
      <div className="min-h-screen bg-stone-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-stone-400 text-sm">Cargando panel...</p>
        </div>
      </div>
    );
  }

  if (!authorized && !verifyError) {
    return (
      <div className="min-h-screen bg-stone-950 flex items-center justify-center p-8">
        <div className="bg-stone-900 border border-stone-800 rounded-2xl p-8 max-w-md text-center">
          <div className="w-16 h-16 bg-rose-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <LogOut className="w-7 h-7 text-rose-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Acceso denegado</h2>
          <p className="text-stone-400 text-sm leading-relaxed mb-6">
            Tu email <span className="text-amber-400 font-semibold">{user?.email}</span> no está registrado como administrador.
          </p>
          <button
            onClick={() => { logout(); router.push("/login"); }}
            className="px-6 py-3 bg-stone-800 hover:bg-stone-700 text-white rounded-xl transition-colors text-sm font-medium"
          >
            Intentar con otro usuario
          </button>
        </div>
      </div>
    );
  }

  const isDashboardActive = pathname === "/admin";
  const isOrdersActive = pathname.startsWith("/admin/orders");
  const isMesasActive = pathname.startsWith("/admin/mesas");
  const isStaffActive = pathname.startsWith("/admin/staff");
  const isMediaActive = pathname.startsWith("/admin/media");
  const isPosActive = pathname.startsWith("/admin/pos");
  const isCajaActive = pathname.startsWith("/admin/caja");
  const isKdsActive = pathname.startsWith("/admin/kds") || pathname.startsWith("/chef");
  const isStoreSettingsActive = pathname.startsWith("/admin/settings/store");

  const currentTab = searchParams?.get("tab") || "products";
  const isProductosActive = isMenuSection && (currentTab === "products" || !searchParams?.get("tab"));
  const isCategoriasActive = isMenuSection && currentTab === "categories";
  const isMenuTabActive = isMenuSection && (currentTab === "menu" || currentTab === "daily" || currentTab === "schedules");

  const getPageTitle = () => {
    if (isDashboardActive) return "Dashboard";
    if (isCajaActive) return "Finanzas / Control de Caja";
    if (isMenuSection) {
      if (isCategoriasActive) return "Carta & Menú / Categorías";
      if (isMenuTabActive) return "Carta & Menú / Menú del Día & Horarios";
      return "Carta & Menú / Productos";
    }
    if (isMesasActive) return "Ventas / Tomar Pedido (Mesas)";
    if (isPosActive) return "Ventas / Punto de Venta (POS)";
    if (isOrdersActive) return "Ventas / Historial de Pedidos";
    if (isKdsActive) return "Ventas / Cocina (KDS)";
    if (isStaffActive) return "Configuración / Personal";
    if (isTablesConfigActive) return "Configuración / Distribución de Mesas";
    if (isStoreSettingsActive) return "Tienda Online / Configuración";
    if (isMediaActive) return "Tienda Online / Multimedia & Banners";
    if (isSettingsSection) return "Configuración";
    return "Panel Admin";
  };

  return (
    <div className="fixed inset-0 h-screen h-[100dvh] w-screen bg-stone-950 flex overflow-hidden select-none z-30">
      {/* Overlay Móvil */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR FIJO (Expandible w-64 / Mini-Rail w-20) */}
      <aside
        className={`
          flex flex-col bg-stone-900 border-r border-stone-800 flex-shrink-0 h-[100dvh] max-h-[100dvh] z-50 transition-all duration-300 ease-in-out
          max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:w-72 max-md:shadow-2xl
          ${sidebarOpen ? 'max-md:translate-x-0' : 'max-md:-translate-x-full'}
          md:relative md:translate-x-0
          ${isCollapsed ? 'md:w-20' : 'md:w-64'}
        `}
      >
        {/* Cabecera Sidebar (Logo + Nombre + Botón Colapsar / Expandir) */}
        <div className="p-4 border-b border-stone-800/80 flex-shrink-0">
          {!isCollapsed ? (
            <div className="space-y-3">
              {/* Fila 1: Logo + Nombre */}
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative w-9 h-9 rounded-full overflow-hidden bg-white shadow-md border border-amber-500/30 shrink-0">
                    <Image
                      src="/logokomi.png"
                      alt="Komi"
                      fill
                      className="object-cover scale-[1.2] object-center"
                      unoptimized
                    />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                        POS
                      </span>
                    </div>
                    <span className="text-[10px] text-stone-400 font-medium truncate">Panel Administrativo</span>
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

              {/* Fila 2: Indicador En línea + Botón Colapsar */}
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-400 font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  En línea
                </span>

                <button
                  type="button"
                  onClick={toggleCollapsed}
                  title="Colapsar menú lateral"
                  className="p-1.5 rounded-xl border border-stone-700/80 hover:bg-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="18" height="18" x="3" y="3" rx="3" />
                    <path d="M9 3v18" />
                  </svg>
                </button>
              </div>
            </div>
          ) : (
            /* Modo Colapsado (Mini-Rail) */
            <div className="flex flex-col items-center gap-3 py-1">
              <div className="relative w-9 h-9 rounded-full overflow-hidden bg-white shadow-md border border-amber-500/30 shrink-0">
                <Image
                  src="/logokomi.png"
                  alt="Komi"
                  fill
                  className="object-cover scale-[1.2] object-center"
                  unoptimized
                />
              </div>

              <button
                type="button"
                onClick={toggleCollapsed}
                title="Expandir menú lateral"
                className="p-2 rounded-xl border-2 border-blue-500/70 bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 transition-all cursor-pointer shadow-sm shadow-blue-500/20"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="18" height="18" x="3" y="3" rx="3" />
                  <path d="M9 3v18" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {/* Navegación Principal Organizada Semánticamente */}
        <nav className={`flex-1 py-3 space-y-1.5 overflow-y-auto overflow-x-hidden no-scrollbar ${isCollapsed ? "px-2 flex flex-col items-center" : "px-3"}`}>
          {/* 1. Dashboard */}
          {canAccessTab("tab.dashboard") && (
            <Link
              href="/admin"
              title="Dashboard"
              className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all group ${
                isDashboardActive
                  ? "bg-blue-600/20 text-blue-400 shadow-sm border border-blue-500/30 font-bold"
                  : "text-stone-400 hover:text-white hover:bg-stone-800/50"
              } ${isCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isDashboardActive ? "bg-blue-500/20 text-blue-400" : "text-stone-400 group-hover:text-white"}`}>
                <LayoutDashboard size={19} />
              </div>
              {!isCollapsed && <span>Dashboard</span>}
            </Link>
          )}

          {/* 2. VENTAS (Acordeón: Tomar Pedido, Punto de Venta, Pedidos, Cocina) */}
          {hasAnyVentasTab && (
            <div className={isCollapsed ? "w-full flex justify-center" : "w-full"}>
              <button
                type="button"
                onClick={() => {
                  if (isCollapsed) {
                    setIsCollapsed(false);
                    setVentasOpen(true);
                  } else {
                    setVentasOpen(!ventasOpen);
                  }
                }}
                title="Ventas (Mesas, POS, Pedidos, Cocina)"
                className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                  isVentasSection
                    ? "bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold"
                    : "text-stone-400 hover:text-white hover:bg-stone-800/50"
                } ${isCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isVentasSection ? "bg-amber-500/20 text-amber-400" : "text-stone-400"
                }`}>
                  <ShoppingBag size={19} />
                </div>
                {!isCollapsed && (
                  <>
                    <span className="flex-1 text-left">Ventas</span>
                    <ChevronDown
                      size={15}
                      className={`transition-transform duration-200 text-stone-400 ${
                        ventasOpen ? "rotate-0" : "-rotate-90"
                      }`}
                    />
                  </>
                )}
              </button>

              {/* Submenú de Ventas */}
              {!isCollapsed && ventasOpen && (
                <div className="pl-6 pr-1 pt-1.5 pb-1 space-y-1 animate-in fade-in slide-in-from-top-1 duration-150">
                  {canAccessTab("tab.mesas") && (
                    <Link
                      href="/admin/mesas"
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isMesasActive
                          ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                          : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                      }`}
                    >
                      <Utensils size={14} className={isMesasActive ? "text-amber-400" : "text-stone-500"} />
                      <span>Tomar Pedido (Mesas)</span>
                    </Link>
                  )}

                  {canAccessTab("tab.pos") && (
                    <Link
                      href="/admin/pos"
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isPosActive
                          ? "bg-emerald-500/15 text-emerald-400 font-bold border border-emerald-500/20"
                          : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                      }`}
                    >
                      <Receipt size={14} className={isPosActive ? "text-emerald-400" : "text-stone-500"} />
                      <span>Punto de Venta (POS)</span>
                    </Link>
                  )}

                  {canAccessTab("tab.orders") && (
                    <Link
                      href="/admin/orders"
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isOrdersActive
                          ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                          : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                      }`}
                    >
                      <ClipboardList size={14} className={isOrdersActive ? "text-amber-400" : "text-stone-500"} />
                      <span>Historial de Pedidos</span>
                    </Link>
                  )}

                  {canAccessTab("tab.kds") && (
                    <Link
                      href="/admin/kds"
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isKdsActive
                          ? "bg-orange-500/15 text-orange-400 font-bold border border-orange-500/20"
                          : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                      }`}
                    >
                      <CookingPot size={14} className={isKdsActive ? "text-orange-400" : "text-stone-500"} />
                      <span>Cocina (KDS)</span>
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3. CARTA / MENÚ (Acordeón Desplegable con Productos, Categorías y Menú) */}
          {hasAnyMenuTab && (
            <div className={isCollapsed ? "w-full flex justify-center" : "w-full"}>
              <button
                type="button"
                onClick={() => {
                  if (isCollapsed) {
                    setIsCollapsed(false);
                    setMenuOpen(true);
                  } else {
                    setMenuOpen(!menuOpen);
                  }
                }}
                title="Carta (Productos, Categorías, Menú)"
                className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                  isMenuSection
                    ? "bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold"
                    : "text-stone-400 hover:text-white hover:bg-stone-800/50"
                } ${isCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isMenuSection ? "bg-amber-500/20 text-amber-400" : "text-stone-400"
                }`}>
                  <UtensilsCrossed size={19} />
                </div>
                {!isCollapsed && (
                  <>
                    <span className="flex-1 text-left">Carta & Menú</span>
                    <ChevronDown
                      size={15}
                      className={`transition-transform duration-200 text-stone-400 ${
                        menuOpen ? "rotate-0" : "-rotate-90"
                      }`}
                    />
                  </>
                )}
              </button>

              {/* Submenú de Carta */}
              {!isCollapsed && menuOpen && (
                <div className="pl-6 pr-1 pt-1.5 pb-1 space-y-1 animate-in fade-in slide-in-from-top-1 duration-150">
                  {canAccessTab("tab.products") && (
                    <Link
                      href="/admin/menu?tab=products"
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isProductosActive
                          ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                          : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                      }`}
                    >
                      <UtensilsCrossed size={14} className={isProductosActive ? "text-amber-400" : "text-stone-500"} />
                      <span>Productos</span>
                    </Link>
                  )}

                  {canAccessTab("tab.categories") && (
                    <Link
                      href="/admin/menu?tab=categories"
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isCategoriasActive
                          ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                          : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                      }`}
                    >
                      <FolderTree size={14} className={isCategoriasActive ? "text-amber-400" : "text-stone-500"} />
                      <span>Categorías</span>
                    </Link>
                  )}

                  {canAccessTab("tab.menu_dia") && (
                    <Link
                      href="/admin/menu?tab=menu"
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isMenuTabActive
                          ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                          : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                      }`}
                    >
                      <CalendarCheck size={14} className={isMenuTabActive ? "text-amber-400" : "text-stone-500"} />
                      <span>Menú del Día & Horarios</span>
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 4. FINANZAS (Acordeón Dedicado: Caja, Egresos, Informes, Facturación) */}
          {canAccessTab("tab.caja") && (
            <div className={isCollapsed ? "w-full flex justify-center" : "w-full"}>
              <button
                type="button"
                onClick={() => {
                  if (isCollapsed) {
                    setIsCollapsed(false);
                    setFinanzasOpen(true);
                  } else {
                    setFinanzasOpen(!finanzasOpen);
                  }
                }}
                title="Finanzas (Caja, Egresos, Informes, Facturación)"
                className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                  isFinanzasSection
                    ? "bg-blue-600/15 text-blue-400 border border-blue-500/30 font-bold"
                    : "text-stone-400 hover:text-white hover:bg-stone-800/50"
                } ${isCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isFinanzasSection ? "bg-blue-500/20 text-blue-400" : "text-stone-400"
                  }`}
                >
                  <Coins size={19} />
                </div>
                {!isCollapsed && (
                  <>
                    <span className="flex-1 text-left">Finanzas</span>
                    <ChevronDown
                      size={15}
                      className={`transition-transform duration-200 text-stone-400 ${
                        finanzasOpen ? "rotate-0" : "-rotate-90"
                      }`}
                    />
                  </>
                )}
              </button>

              {/* Submenú de Finanzas */}
              {!isCollapsed && finanzasOpen && (
                <div className="pl-6 pr-1 pt-1.5 pb-1 space-y-1 animate-in fade-in slide-in-from-top-1 duration-150">
                  <Link
                    href="/admin/caja"
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                      isCajaActive && (!searchParams?.get("tab") || searchParams?.get("tab") === "dashboard")
                        ? "bg-blue-600/20 text-blue-400 font-bold border border-blue-500/20"
                        : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                    }`}
                  >
                    <Wallet size={14} className={isCajaActive && (!searchParams?.get("tab") || searchParams?.get("tab") === "dashboard") ? "text-blue-400" : "text-stone-500"} />
                    <span>Caja</span>
                  </Link>

                  <Link
                    href="/admin/caja?tab=egresos"
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                      isCajaActive && searchParams?.get("tab") === "egresos"
                        ? "bg-blue-600/20 text-blue-400 font-bold border border-blue-500/20"
                        : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                    }`}
                  >
                    <ArrowDownRight size={14} className={isCajaActive && searchParams?.get("tab") === "egresos" ? "text-blue-400" : "text-stone-500"} />
                    <span>Egresos</span>
                  </Link>

                  <Link
                    href="/admin/caja?tab=cierres"
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                      isCajaActive && searchParams?.get("tab") === "cierres"
                        ? "bg-blue-600/20 text-blue-400 font-bold border border-blue-500/20"
                        : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                    }`}
                  >
                    <FileText size={14} className={isCajaActive && searchParams?.get("tab") === "cierres" ? "text-blue-400" : "text-stone-500"} />
                    <span>Informes</span>
                  </Link>

                  <Link
                    href="/admin/settings/store?tab=billing"
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                      pathname.startsWith("/admin/settings/store") && searchParams?.get("tab") === "billing"
                        ? "bg-blue-600/20 text-blue-400 font-bold border border-blue-500/20"
                        : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                    }`}
                  >
                    <Receipt size={14} className={pathname.startsWith("/admin/settings/store") && searchParams?.get("tab") === "billing" ? "text-blue-400" : "text-stone-500"} />
                    <span>Facturación</span>
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* 5. TIENDA ONLINE (Sección Dedicada: Ver Tienda, Configuración y Multimedia) */}
          {canAccessTab("tab.store") && (
            <div className={isCollapsed ? "w-full flex justify-center" : "w-full"}>
              <button
                type="button"
                onClick={() => {
                  if (isCollapsed) {
                    setIsCollapsed(false);
                    setTiendaOpen(true);
                  } else {
                    setTiendaOpen(!tiendaOpen);
                  }
                }}
                title="Tienda Online (Ver Tienda, Configuración, Multimedia)"
                className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                  isTiendaSection
                    ? "bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold"
                    : "text-stone-400 hover:text-white hover:bg-stone-800/50"
                } ${isCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isTiendaSection ? "bg-amber-500/20 text-amber-400" : "text-stone-400"
                  }`}
                >
                  <Store size={19} />
                </div>
                {!isCollapsed && (
                  <>
                    <span className="flex-1 text-left">Tienda Online</span>
                    <ChevronDown
                      size={15}
                      className={`transition-transform duration-200 text-stone-400 ${
                        tiendaOpen ? "rotate-0" : "-rotate-90"
                      }`}
                    />
                  </>
                )}
              </button>

              {/* Submenú de Tienda Online */}
              {!isCollapsed && tiendaOpen && (
                <div className="pl-6 pr-1 pt-1.5 pb-1 space-y-1 animate-in fade-in slide-in-from-top-1 duration-150">
                  <Link
                    href={`/t/${storeSlug || "quebravazo"}`}
                    target="_blank"
                    className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 border border-transparent hover:border-emerald-500/20 transition-all group"
                  >
                    <div className="flex items-center gap-2.5">
                      <ExternalLink size={14} className="text-emerald-400" />
                      <span>Ver Tienda Online</span>
                    </div>
                    <span className="text-[10px] bg-emerald-500/20 px-1.5 py-0.5 rounded text-emerald-400 font-bold">
                      Abrir
                    </span>
                  </Link>

                  <Link
                    href="/admin/settings/store"
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                      isStoreSettingsActive
                        ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                        : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                    }`}
                  >
                    <Settings size={14} className={isStoreSettingsActive ? "text-amber-400" : "text-stone-500"} />
                    <span>Configuración de Tienda</span>
                  </Link>

                  <Link
                    href="/admin/media"
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                      isMediaActive
                        ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                        : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                    }`}
                  >
                    <ImageIcon size={14} className={isMediaActive ? "text-amber-400" : "text-stone-500"} />
                    <span>Multimedia & Banners</span>
                  </Link>
                </div>
              )}
            </div>
          )}

          {/* 6. CONFIGURACIÓN (Acordeón con Negocio, Personal y Mesas) */}
          {hasAnyConfigTab && (
            <div className={isCollapsed ? "w-full flex justify-center" : "w-full"}>
              <button
                type="button"
                onClick={() => {
                  if (isCollapsed) {
                    setIsCollapsed(false);
                    setSettingsOpen(true);
                  } else {
                    setSettingsOpen(!settingsOpen);
                  }
                }}
                title="Configuración (Negocio, Personal, Mesas)"
                className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                  isSettingsSection
                    ? "bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold"
                    : "text-stone-400 hover:text-white hover:bg-stone-800/50"
                } ${isCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isSettingsSection ? "bg-amber-500/20 text-amber-400" : "text-stone-400"
                }`}>
                  <Settings size={19} />
                </div>
                {!isCollapsed && (
                  <>
                    <span className="flex-1 text-left">Configuración</span>
                    <ChevronDown
                      size={15}
                      className={`transition-transform duration-200 text-stone-400 ${
                        settingsOpen ? "rotate-0" : "-rotate-90"
                      }`}
                    />
                  </>
                )}
              </button>

              {/* Submenú de Configuración */}
              {!isCollapsed && settingsOpen && (
                <div className="pl-6 pr-1 pt-1.5 pb-1 space-y-1 animate-in fade-in slide-in-from-top-1 duration-150">
                  {canAccessTab("tab.settings") && (
                    <Link
                      href="/admin/settings"
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isBusinessSettingsActive
                          ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                          : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                      }`}
                    >
                      <Building2 size={14} className={isBusinessSettingsActive ? "text-amber-400" : "text-stone-500"} />
                      <span>Datos del Negocio & Sistema</span>
                    </Link>
                  )}

                  {canAccessTab("tab.staff") && (
                    <Link
                      href="/admin/staff"
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isStaffActive
                          ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                          : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                      }`}
                    >
                      <Users size={14} className={isStaffActive ? "text-amber-400" : "text-stone-500"} />
                      <span>Personal / Usuarios</span>
                    </Link>
                  )}

                  {canAccessTab("tab.settings") && (
                    <Link
                      href="/admin/settings/tables"
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isTablesConfigActive
                          ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                          : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                      }`}
                    >
                      <Grid2X2 size={14} className={isTablesConfigActive ? "text-amber-400" : "text-stone-500"} />
                      <span>Distribución de Mesas</span>
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Enlace al Centro Super Admin 360° (Exclusivo únicamente para el Super Administrador global de la plataforma SaaS) */}
          {(user?.role === "superadmin" || Boolean(user?.isSuperAdmin)) && (
            <div className="pt-2">
              <Link
                href="/super-admin"
                title="Centro Super Admin 360°"
                className={`flex items-center gap-3 rounded-2xl text-xs font-bold bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-amber-500/15 border border-amber-500/30 text-amber-300 hover:from-amber-500/25 hover:to-orange-500/25 hover:text-white transition-all shadow-sm ${
                  isCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                  <ShieldAlert size={16} />
                </div>
                {!isCollapsed && (
                  <div className="flex-1 flex items-center justify-between min-w-0">
                    <span className="truncate">Super Admin 360°</span>
                    <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-200 font-extrabold shrink-0">
                      SaaS
                    </span>
                  </div>
                )}
              </Link>
            </div>
          )}
        </nav>

        {/* Sección Inferior del Sidebar (Perfil de Usuario y Logout) */}
        <div className={`border-t border-stone-800/80 flex-shrink-0 bg-stone-950/90 ${isCollapsed ? "p-2 flex flex-col items-center gap-2" : "p-3 sm:p-3.5 space-y-2"} pb-[max(1rem,env(safe-area-inset-bottom))]`}>
          {/* Tarjeta de Usuario */}
          <div
            className={`rounded-2xl bg-stone-900/90 border border-stone-800 flex items-center gap-2.5 ${
              isCollapsed ? "w-11 h-11 justify-center p-0" : "p-2.5 w-full"
            }`}
          >
            <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 font-bold text-xs">
              {user?.name?.charAt(0) || user?.email?.charAt(0) || "A"}
            </div>

            {!isCollapsed && (
              <div className="flex-1 min-w-0">
                <p className="text-xs text-white font-semibold truncate leading-tight">
                  {user?.name || user?.email}
                </p>
                <p className="text-[10px] text-stone-400 font-medium truncate mt-0.5">
                  {user?.role === "owner" ? "Dueño / Propietario" : user?.role === "superadmin" ? "Super Admin" : "Administrador"}
                </p>
              </div>
            )}
          </div>

          {/* Botón Cerrar Sesión prominente, accesible y 100% visible */}
          {!isCollapsed && (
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

          {/* Botón de logout en modo colapsado */}
          {isCollapsed && (
            <button
              type="button"
              onClick={() => { logout(); router.push("/login"); }}
              className="w-10 h-10 rounded-xl flex items-center justify-center text-rose-400 bg-rose-500/10 hover:bg-rose-600 hover:text-white border border-rose-500/20 transition-all cursor-pointer"
              title="Cerrar sesión"
            >
              <LogOut size={16} />
            </button>
          )}
        </div>
      </aside>

      {/* Contenedor Principal (Con Scroll Independiente en el main) */}
      <div className="flex-1 flex flex-col h-screen h-[100dvh] max-w-full overflow-hidden">
        {/* Barra Superior Fija */}
        <header className="h-14 lg:h-16 flex items-center gap-3 px-4 lg:px-6 border-b border-stone-800/80 bg-stone-950/80 backdrop-blur-md flex-shrink-0 shadow-sm z-30">
          {/* Botón Hamburger solo en móvil */}
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 -ml-1 rounded-lg text-stone-400 hover:text-stone-200 hover:bg-stone-800 transition-colors md:hidden cursor-pointer"
            aria-label={sidebarOpen ? 'Cerrar menú' : 'Abrir menú'}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          {/* Título de la sección actual */}
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-white tracking-tight">
              {getPageTitle()}
            </span>
          </div>

          <div className="flex-1" />

          {/* Perfil & Logout Header */}
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline text-xs text-stone-400 font-medium">
              {user?.name || user?.email}
            </span>
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-black text-xs font-bold shadow-md shadow-amber-500/20">
              {user?.name?.charAt(0) || user?.email?.charAt(0) || "A"}
            </div>
            <button
              onClick={() => { logout(); router.push("/login"); }}
              className="p-1.5 rounded-lg text-stone-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
              title="Cerrar sesión"
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>

        {/* ÚNICA ÁREA SCROLLEABLE */}
        <main className={`flex-1 relative ${isPosActive || isMesasActive ? "overflow-hidden p-0" : "overflow-y-auto p-4 sm:p-6 lg:p-8 pb-20 md:pb-8"}`}>
          {verifyError && !authorized && (
            <div className="mb-6 p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-300">
                <span className="font-semibold">Verificación de servidor no disponible.</span>{" "}
                Accediendo con credenciales locales.{" "}
                <button
                  onClick={() => { logout(); router.push("/login"); }}
                  className="underline hover:text-amber-200"
                >
                  Iniciar sesión con otro usuario
                </button>
              </div>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-stone-950 flex items-center justify-center text-stone-400">Cargando...</div>}>
      <AdminLayoutInner>{children}</AdminLayoutInner>
    </Suspense>
  );
}
