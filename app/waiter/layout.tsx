"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useAuthStore, syncKomiNativeSession } from "@/lib/stores/auth";
import {
  ShoppingBag,
  ClipboardList,
  User,
  LogOut,
  ExternalLink,
  Menu,
  X,
  Utensils,
  ChevronDown,
  ChevronUp,
  Settings,
  BookOpen,
  Calendar,
  Calculator,
  Coins,
  Flame,
  LayoutDashboard,
  Clock,
} from "lucide-react";
import { DEFAULT_ROLE_PERMISSIONS } from "@/app/admin/staff/page";
import { useSubscriptionStatus } from "@/lib/hooks/useSubscriptionStatus";
import SubscriptionBlockedModal from "@/components/subscription/SubscriptionBlockedModal";
import { BusinessLogoImage, BusinessName, BusinessAvatar } from "@/components/shared/BusinessLogo";

export default function WaiterLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoggedIn, isHydrated, logout, setUser } = useAuthStore();
  const { status: subStatus, isBlocked, refetch: refetchSub } = useSubscriptionStatus();

  // Sincronizar sesión con servicio nativo de Android para alertas de pedidos
  useEffect(() => {
    if (user) {
      syncKomiNativeSession(user);
    }
  }, [user]);

  // Sincronizar permisos en tiempo real si el administrador o dueño los modificó
  useEffect(() => {
    if (!user) return;
    const syncPermissions = () => {
      fetch("/api/admin/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, dni: (user as any).dni }),
      })
        .then(async (r) => {
          const res = await r.json().catch(() => ({}));
          if (r.status === 401 || r.status === 403 || res?.admin === false) {
            logout();
            router.replace("/login");
            return;
          }
          if (res.user?.permissions && user) {
            const freshPerms = res.user.permissions;
            const currentPerms = user.permissions || [];
            if (JSON.stringify(freshPerms) !== JSON.stringify(currentPerms)) {
              setUser({ ...user, permissions: freshPerms });
            }
          }
        })
        .catch(() => {});
    };

    syncPermissions();
    window.addEventListener("focus", syncPermissions);
    window.addEventListener("komi_permissions_updated", syncPermissions);
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "komi_permissions_updated_at") {
        syncPermissions();
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("focus", syncPermissions);
      window.removeEventListener("komi_permissions_updated", syncPermissions);
      window.removeEventListener("storage", handleStorage);
    };
  }, [user?.email, (user as any)?.dni]);

  // Estado de colapso de la barra lateral (Mini-rail vs Expandido)
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false); // Móvil drawer
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [hasOnlineStore, setHasOnlineStore] = useState<boolean>(false);

  // Verificar si el negocio tiene permiso para Tienda Online / Carta Digital
  useEffect(() => {
    let isMounted = true;
    const checkModuleAccess = async () => {
      try {
        const effectiveSlug = user?.storeSlug || "";
        const effectiveRestId = user?.restaurantId || (user as any)?.accountId || "";
        const res = await fetch(
          `/api/admin/modules/status?slug=${encodeURIComponent(effectiveSlug)}&restaurantId=${encodeURIComponent(effectiveRestId)}`
        );
        const json = await res.json();
        if (isMounted && json.ok && json.has_online_store !== undefined) {
          setHasOnlineStore(Boolean(json.has_online_store));
        }
      } catch (e) {
        if (isMounted) setHasOnlineStore(false);
      }
    };

    checkModuleAccess();

    const handleSync = () => checkModuleAccess();
    window.addEventListener("komi_store_settings_updated", handleSync);
    window.addEventListener("storage", (e) => {
      if (e.key === "komi_store_settings_updated" || e.key === "komi_modules_updated_at") {
        handleSync();
      }
    });

    return () => {
      isMounted = false;
      window.removeEventListener("komi_store_settings_updated", handleSync);
    };
  }, [user?.storeSlug, user?.restaurantId, (user as any)?.accountId]);

  const [isMobileScreen, setIsMobileScreen] = useState(false);
  useEffect(() => {
    const checkMobile = () => setIsMobileScreen(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // Recordar preferencia de colapso en localStorage (solo para escritorio)
  useEffect(() => {
    const saved = localStorage.getItem("waiter_sidebar_collapsed");
    if (saved !== null) {
      setIsCollapsed(saved === "true");
    } else if (typeof window !== "undefined" && window.innerWidth >= 768 && window.innerWidth < 1024) {
      setIsCollapsed(true);
    }
  }, []);

  // En pantallas móviles (< 768px), el drawer siempre se renderiza completamente expandido con textos legibles
  const effectivelyCollapsed = isCollapsed && !isMobileScreen;

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("waiter_sidebar_collapsed", String(next));
      return next;
    });
  };

  useEffect(() => {
    if (!isHydrated) return;
    if (!isLoggedIn || !user) {
      router.replace("/login");
      return;
    }
    if (user.role !== "staff" && user.role !== "admin" && user.role !== "owner") {
      router.replace("/");
      return;
    }
  }, [isHydrated, isLoggedIn, user, router]);

  if (!isHydrated) {
    return (
      <div className="min-h-screen bg-stone-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-stone-400 text-sm">Cargando panel mesero...</p>
        </div>
      </div>
    );
  }

  if (user?.role !== "staff" && user?.role !== "admin" && user?.role !== "owner") return null;

  // Bloqueo estricto por suscripción inactiva, cancelada o vencida
  if (isBlocked && subStatus) {
    return <SubscriptionBlockedModal statusData={subStatus} onRefresh={refetchSub} />;
  }

  const isPosActive = pathname === "/waiter";
  const isPendingOrdersActive = pathname.startsWith("/waiter/pedidos-pendientes");
  const isOrdersActive = pathname.startsWith("/waiter/mis-pedidos");
  const isDailyMenuActive = pathname.startsWith("/waiter/menu-dia");
  const isPerfilActive = pathname.startsWith("/waiter/perfil");

  const getPageTitle = () => {
    if (isPosActive) return "Ventas / Tomar Pedido (Mesas)";
    if (isPendingOrdersActive) return "Ventas / Pedidos Pendientes";
    if (isOrdersActive) return "Ventas / Historial de Pedidos";
    if (isDailyMenuActive) return "Carta & Cocina / Menú del Día";
    if (isPerfilActive) return "Mi Perfil";
    return "Panel Mesero";
  };

  const getRoleLabel = () => {
    if (user?.role === "owner") return "Dueño";
    if (user?.role === "cashier") return "Cajero";
    if (user?.role === "admin") return "Administrador";
    return "Mesero";
  };

  const FUNCTIONAL_TAB_MAP: Record<string, string[]> = {
    "tab.pos": ["pos.orders.checkout", "pos.orders.create", "pos.orders.takeaway", "pos.orders.cancel", "pos.price.modify"],
    "tab.mesas": ["pos.orders.create", "pos.orders.takeaway"],
    "tab.pending_orders": ["pos.orders.checkout", "pos.orders.create", "pos.orders.takeaway", "pos.orders.cancel"],
    "tab.orders": ["pos.orders.create", "pos.orders.checkout", "pos.orders.cancel"],
    "tab.kds": ["kds.view", "kds.update_status"],
    "tab.despachos": ["kds.dispatch.view"],
    "tab.menu_dia": ["chef.menu_dia.manage"],
    "tab.products": ["menu.manage", "menu.view", "menu.delete"],
    "tab.categories": ["menu.categories.manage"],
    "tab.caja": ["cash.shift.manage", "cash.expenses.register", "cash.reports.view"],
    "tab.store": ["admin.settings.manage"],
    "tab.staff": ["admin.staff.manage"],
    "tab.settings": ["admin.settings.manage", "admin.tables.manage"],
    "tab.dashboard": ["admin.dashboard.view"],
  };

  const canAccess = (perm: string) => {
    if (!user) return false;
    if (user.role === "owner" || user.role === "admin" || user.role === "superadmin") return true;
    if (!user.permissions || user.permissions.length === 0) {
      // Si el usuario no tiene permisos configurados, usar los permisos por defecto de su rol
      return (DEFAULT_ROLE_PERMISSIONS[user.role] || []).includes(perm);
    }
    return user.permissions.includes(perm);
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

      {/* SIDEBAR FIJO (Expandible w-64 / Mini-Rail w-20 en escritorio, Drawer completo en móvil) */}
      <aside
        className={`
          flex flex-col bg-stone-900 border-r border-stone-800 flex-shrink-0 h-[100dvh] max-h-[100dvh] z-50 transition-all duration-300 ease-in-out
          max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:w-72 max-md:shadow-2xl
          ${sidebarOpen ? "max-md:translate-x-0" : "max-md:-translate-x-full"}
          md:relative md:translate-x-0
          ${effectivelyCollapsed ? "md:w-20" : "md:w-64"}
        `}
      >
        {/* Cabecera Sidebar (Logo Komi + Nombre + Botón Colapsar / Expandir) */}
        <div className="p-4 border-b border-stone-800/80 flex-shrink-0">
          {!effectivelyCollapsed ? (
            <div className="space-y-3">
              {/* Fila 1: Logo + Nombre Komi */}
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative w-14 h-14 rounded-full overflow-hidden bg-white shadow-md border border-amber-500/30 shrink-0">
                    <BusinessLogoImage />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                        Meseros
                      </span>
                    </div>
                    <BusinessName className="text-xs text-white font-bold truncate" />
                    <span className="text-[10px] text-stone-400 font-medium truncate">
                      Panel de Atención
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

              {/* Fila 2: Indicador En línea + Botón Colapsar */}
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-400 font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  En línea
                </span>

                <button
                  type="button"
                  onClick={() => {
                    if (isMobileScreen) {
                      setSidebarOpen(false);
                    } else {
                      toggleCollapsed();
                    }
                  }}
                  title={isMobileScreen ? "Cerrar menú lateral" : "Colapsar menú lateral"}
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
                <BusinessLogoImage />
              </div>

              <button
                type="button"
                onClick={toggleCollapsed}
                title="Expandir menú lateral"
                className="p-2 rounded-xl border-2 border-amber-500/70 bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 transition-all cursor-pointer shadow-sm shadow-amber-500/20"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="18" height="18" x="3" y="3" rx="3" />
                  <path d="M9 3v18" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {/* Navegación Principal del Mesero */}
        <nav className={`flex-1 py-3 space-y-1.5 overflow-y-auto overflow-x-hidden no-scrollbar ${effectivelyCollapsed ? "px-2 flex flex-col items-center" : "px-3"}`}>
          {/* 1. Tomar Pedido (Mesas) */}
          {canAccess("tab.mesas") && (
            <Link
              href="/waiter"
              onClick={() => setSidebarOpen(false)}
              title="Tomar Pedido (Mesas)"
              className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all group ${
                isPosActive
                  ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/30"
                  : "text-stone-400 hover:text-white hover:bg-stone-800/50"
              } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isPosActive ? "bg-amber-500/20 text-amber-400" : "text-stone-400 group-hover:text-amber-400"}`}>
                <Utensils size={19} />
              </div>
              {!effectivelyCollapsed && <span>Tomar Pedido (Mesas)</span>}
            </Link>
          )}

          {/* Pedidos Pendientes */}
          {canAccess("tab.pending_orders") && (
            <Link
              href="/waiter/pedidos-pendientes"
              onClick={() => setSidebarOpen(false)}
              title="Pedidos Pendientes"
              className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all group ${
                isPendingOrdersActive
                  ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/30"
                  : "text-stone-400 hover:text-white hover:bg-stone-800/50"
              } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isPendingOrdersActive ? "bg-amber-500/20 text-amber-400" : "text-stone-400 group-hover:text-amber-400"}`}>
                <Clock size={19} />
              </div>
              {!effectivelyCollapsed && <span>Pedidos Pendientes</span>}
            </Link>
          )}

          {/* 2. Historial de Pedidos */}
          {canAccess("tab.orders") && (
            <Link
              href="/waiter/mis-pedidos"
              onClick={() => setSidebarOpen(false)}
              title="Historial de Pedidos"
              className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all group ${
                isOrdersActive
                  ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/30"
                  : "text-stone-400 hover:text-white hover:bg-stone-800/50"
              } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isOrdersActive ? "bg-amber-500/20 text-amber-400" : "text-stone-400 group-hover:text-amber-400"}`}>
                <ClipboardList size={19} />
              </div>
              {!effectivelyCollapsed && <span>Historial de Pedidos</span>}
            </Link>
          )}

          {/* 3. Menú del Día */}
          {canAccess("tab.menu_dia") && (
            <Link
              href="/waiter/menu-dia"
              onClick={() => setSidebarOpen(false)}
              title="Menú del Día (Porciones)"
              className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all group ${
                isDailyMenuActive
                  ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/30"
                  : "text-stone-400 hover:text-white hover:bg-stone-800/50"
              } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isDailyMenuActive ? "bg-amber-500/20 text-amber-400" : "text-stone-400 group-hover:text-amber-400"}`}>
                <Calendar size={19} />
              </div>
              {!effectivelyCollapsed && <span>Menú del Día</span>}
            </Link>
          )}

          {/* Módulos Habilitados por Permisos */}
          {canAccess("tab.pos") && (
            <Link
              href="/waiter/pos"
              onClick={() => setSidebarOpen(false)}
              title="Punto de Venta (POS)"
              className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all group ${
                pathname.startsWith("/waiter/pos")
                  ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/30"
                  : "text-stone-400 hover:text-white hover:bg-stone-800/50"
              } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${pathname.startsWith("/waiter/pos") ? "bg-amber-500/20 text-amber-400" : "text-stone-400 group-hover:text-amber-400"}`}>
                <Calculator size={19} />
              </div>
              {!effectivelyCollapsed && <span>Punto de Venta (POS)</span>}
            </Link>
          )}

          {canAccess("tab.caja") && (
            <Link
              href="/waiter/caja"
              onClick={() => setSidebarOpen(false)}
              title="Caja y Arqueo"
              className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all group ${
                pathname.startsWith("/waiter/caja")
                  ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/30"
                  : "text-stone-400 hover:text-white hover:bg-stone-800/50"
              } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${pathname.startsWith("/waiter/caja") ? "bg-amber-500/20 text-amber-400" : "text-stone-400 group-hover:text-amber-400"}`}>
                <Coins size={19} />
              </div>
              {!effectivelyCollapsed && <span>Caja y Arqueo</span>}
            </Link>
          )}

          {canAccess("tab.kds") && (
            <Link
              href="/waiter/kds"
              onClick={() => setSidebarOpen(false)}
              title="Cocina (KDS)"
              className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all group ${
                pathname.startsWith("/waiter/kds")
                  ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/30"
                  : "text-stone-400 hover:text-white hover:bg-stone-800/50"
              } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${pathname.startsWith("/waiter/kds") ? "bg-amber-500/20 text-amber-400" : "text-stone-400 group-hover:text-amber-400"}`}>
                <Flame size={19} />
              </div>
              {!effectivelyCollapsed && <span>Cocina (KDS)</span>}
            </Link>
          )}

          {canAccess("tab.products") && (
            <Link
              href="/admin/menu"
              onClick={() => setSidebarOpen(false)}
              title="Carta & Menú"
              className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all group ${
                pathname.startsWith("/admin/menu")
                  ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/30"
                  : "text-stone-400 hover:text-white hover:bg-stone-800/50"
              } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${pathname.startsWith("/admin/menu") ? "bg-amber-500/20 text-amber-400" : "text-stone-400 group-hover:text-amber-400"}`}>
                <BookOpen size={19} />
              </div>
              {!effectivelyCollapsed && <span>Carta & Menú</span>}
            </Link>
          )}

          {canAccess("tab.dashboard") && (
            <Link
              href="/admin"
              onClick={() => setSidebarOpen(false)}
              title="Panel / Dashboard"
              className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all group ${
                pathname === "/admin"
                  ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/30"
                  : "text-stone-400 hover:text-white hover:bg-stone-800/50"
              } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${pathname === "/admin" ? "bg-amber-500/20 text-amber-400" : "text-stone-400 group-hover:text-amber-400"}`}>
                <LayoutDashboard size={19} />
              </div>
              {!effectivelyCollapsed && <span>Dashboard</span>}
            </Link>
          )}

          {/* Enlace rápido: Ver Carta Online (Solo si el negocio tiene habilitado el módulo) */}
          {hasOnlineStore && (
            <div className="pt-2">
              <Link
                href={`/t/${user?.storeSlug || "quebravazo"}`}
                target="_blank"
                title="Ver Carta Online (Pestaña nueva)"
                className={`flex items-center gap-3 rounded-2xl text-xs font-semibold text-stone-400 hover:text-amber-400 hover:bg-stone-800/50 transition-all ${
                  effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2 w-full"
                }`}
              >
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-stone-400 hover:text-amber-400">
                  <ExternalLink size={17} />
                </div>
                {!effectivelyCollapsed && <span>Ver Carta Digital (QR)</span>}
              </Link>
            </div>
          )}
        </nav>

        {/* Sección Inferior del Sidebar (Perfil de Usuario y Popover Mi Cuenta) */}
        <div className={`relative border-t border-stone-800/80 flex-shrink-0 bg-stone-950/90 ${effectivelyCollapsed ? "p-2 flex flex-col items-center" : "p-3 sm:p-3.5"} pb-[max(1rem,env(safe-area-inset-bottom))]`}>
          {/* Menú Desplegable "Mi Cuenta" */}
          {accountMenuOpen && (
            <>
              {/* Backdrop para cerrar con clic afuera */}
              <div
                className="fixed inset-0 z-40"
                onClick={() => setAccountMenuOpen(false)}
              />
              <div className={`absolute bottom-full mb-2 z-50 bg-stone-900 border border-stone-800 rounded-2xl shadow-2xl p-1.5 animate-in fade-in slide-in-from-bottom-2 duration-150 ${
                effectivelyCollapsed ? "left-2 w-56" : "left-3 right-3 sm:left-3.5 sm:right-3.5"
              }`}>
                <div className="px-3 py-2 border-b border-stone-800/70 mb-1">
                  <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                    Mi Cuenta
                  </p>
                  <p className="text-xs font-semibold text-white truncate mt-0.5">
                    {user?.name || user?.email}
                  </p>
                </div>

                <Link
                  href="/waiter/perfil"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    setSidebarOpen(false);
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isPerfilActive
                      ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                      : "text-stone-300 hover:text-white hover:bg-stone-800/80"
                  }`}
                >
                  <Settings size={15} className="text-stone-400" />
                  <span>Configuración</span>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    logout();
                    router.push("/login");
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-400 hover:text-white hover:bg-rose-600/90 transition-all cursor-pointer mt-1"
                >
                  <LogOut size={15} />
                  <span>Salir</span>
                </button>
              </div>
            </>
          )}

          {/* Tarjeta de Usuario Trigger */}
          <button
            type="button"
            onClick={() => setAccountMenuOpen(!accountMenuOpen)}
            title="Mi Cuenta"
            className={`rounded-2xl bg-stone-900/90 hover:bg-stone-800/90 border border-stone-800 hover:border-amber-500/30 transition-all flex items-center gap-2.5 cursor-pointer text-left ${
              effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "p-2.5 w-full"
            } ${accountMenuOpen ? "border-amber-500/50 bg-stone-800/80 ring-1 ring-amber-500/30" : ""}`}
          >
            <BusinessAvatar
              name={user?.name}
              email={user?.email}
              fallbackLetter="M"
              className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 font-bold text-xs"
            />

            {!effectivelyCollapsed && (
              <>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-white font-semibold truncate leading-tight">
                    {user?.name || user?.email}
                  </p>
                  <p className="text-[10px] text-stone-400 font-medium truncate mt-0.5">
                    {getRoleLabel()}
                  </p>
                </div>
                <ChevronUp
                  size={15}
                  className={`text-stone-400 transition-transform duration-200 shrink-0 ${
                    accountMenuOpen ? "rotate-180 text-amber-400" : ""
                  }`}
                />
              </>
            )}
          </button>
        </div>
      </aside>

      {/* ÁREA DE CONTENIDO PRINCIPAL */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Header Superior Móvil / Tablet */}
        <header className="h-14 border-b border-stone-800 bg-stone-900/90 backdrop-blur-md px-4 flex items-center justify-between flex-shrink-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="p-2 -ml-1 text-stone-400 hover:text-white rounded-xl hover:bg-stone-800 md:hidden"
              title="Abrir menú"
            >
              <Menu size={20} />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-bold text-white tracking-tight">
                {getPageTitle()}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-800/80 border border-stone-700/60 text-xs text-stone-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {user?.name || "Mesero"}
            </span>

            {hasOnlineStore && (
              <Link
                href={`/t/${user?.storeSlug || "quebravazo"}`}
                target="_blank"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white text-xs font-semibold transition-colors"
              >
                <ExternalLink size={13} />
                <span>Ver Carta</span>
              </Link>
            )}
          </div>
        </header>

        {/* Contenido de la Página */}
        <main className="flex-1 min-w-0 h-[calc(100vh-3.5rem)] overflow-y-auto bg-stone-950 relative pb-16 md:pb-0">
          {children}
        </main>

        {/* BARRA INFERIOR NATIVA PARA MÓVIL (PULGAR / 1 MANO) */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-stone-900/95 backdrop-blur-lg border-t border-stone-800/90 px-1 py-1 flex items-center justify-around pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-2xl">
          <Link
            href="/waiter"
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-all ${
              pathname === "/waiter"
                ? "text-amber-400 font-bold bg-amber-500/10"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            <Utensils size={19} />
            <span className="text-[10px] font-semibold">Mesas</span>
          </Link>

          <Link
            href="/waiter/pedidos-pendientes"
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-all ${
              pathname.startsWith("/waiter/pedidos-pendientes")
                ? "text-amber-400 font-bold bg-amber-500/10"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            <Clock size={19} />
            <span className="text-[10px] font-semibold">Comandas</span>
          </Link>

          {canAccess("tab.kds") && (
            <Link
              href="/waiter/kds"
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-all ${
                pathname.startsWith("/waiter/kds")
                  ? "text-amber-400 font-bold bg-amber-500/10"
                  : "text-stone-400 hover:text-stone-200"
              }`}
            >
              <Flame size={19} />
              <span className="text-[10px] font-semibold">Cocina</span>
            </Link>
          )}

          {canAccess("tab.products") && (
            <Link
              href="/admin/menu"
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-all ${
                pathname.startsWith("/admin/menu")
                  ? "text-amber-400 font-bold bg-amber-500/10"
                  : "text-stone-400 hover:text-stone-200"
              }`}
            >
              <BookOpen size={19} />
              <span className="text-[10px] font-semibold">Carta</span>
            </Link>
          )}

          <Link
            href="/waiter/perfil"
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-all ${
              pathname.startsWith("/waiter/perfil")
                ? "text-amber-400 font-bold bg-amber-500/10"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            <User size={19} />
            <span className="text-[10px] font-semibold">Perfil</span>
          </Link>
        </nav>
      </div>
    </div>
  );
}