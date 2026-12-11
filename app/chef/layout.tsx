"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useAuthStore, syncKomiNativeSession } from "@/lib/stores/auth";
import {
  CookingPot,
  ClipboardCheck,
  BookOpen,
  Calendar,
  User,
  LogOut,
  ExternalLink,
  Menu,
  X,
  ChevronDown,
  ChevronUp,
  Settings,
} from "lucide-react";
import { useSubscriptionStatus } from "@/lib/hooks/useSubscriptionStatus";
import SubscriptionBlockedModal from "@/components/subscription/SubscriptionBlockedModal";
import { BusinessLogoImage, BusinessName, BusinessAvatar } from "@/components/shared/BusinessLogo";

export default function ChefLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoggedIn, logout, isHydrated } = useAuthStore();
  const { status: subStatus, isBlocked, refetch: refetchSub } = useSubscriptionStatus();

  // Sincronizar sesión con el servicio nativo de Android para alertas de cocina
  useEffect(() => {
    if (user) {
      syncKomiNativeSession(user);
    }
  }, [user]);

  // Estado de colapso de la barra lateral (Mini-rail vs Expandido)
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false); // Móvil drawer
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [hasOnlineStore, setHasOnlineStore] = useState<boolean>(false);

  // Acordeones de Cocina y Carta
  const [cocinaOpen, setCocinaOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(true);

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
              useAuthStore.getState().setUser({ ...user, permissions: freshPerms });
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

  // Recordar preferencia de colapso en escritorio/tablets
  useEffect(() => {
    const saved = localStorage.getItem("chef_sidebar_collapsed");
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
      localStorage.setItem("chef_sidebar_collapsed", String(next));
      return next;
    });
  };

  useEffect(() => {
    if (!isHydrated) return;
    if (!isLoggedIn || !user) {
      router.replace("/login");
      return;
    }
    if (user.role !== "chef" && user.role !== "admin" && user.role !== "owner") {
      router.replace("/");
      return;
    }
  }, [isHydrated, isLoggedIn, user, router]);

  if (!isHydrated) {
    return (
      <div className="min-h-screen bg-stone-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-stone-400 text-sm">Cargando panel cocina...</p>
        </div>
      </div>
    );
  }

  if (user?.role !== "chef" && user?.role !== "admin" && user?.role !== "owner") return null;

  // Bloqueo estricto por suscripción inactiva, cancelada o vencida
  if (isBlocked && subStatus) {
    return <SubscriptionBlockedModal statusData={subStatus} onRefresh={refetchSub} />;
  }

  const isKdsActive = pathname === "/chef";
  const isDespachosActive = pathname.startsWith("/chef/despachos");
  const isDailyMenuActive = pathname.startsWith("/chef/menu-dia");
  const isCartaActive = pathname === "/chef/carta";
  const isPerfilActive = pathname.startsWith("/chef/perfil");

  const isCocinaSection = isKdsActive || isDespachosActive;
  const isMenuSection = isDailyMenuActive || isCartaActive;

  const getPageTitle = () => {
    if (isKdsActive) return "Cocina / Comandas en Vivo (KDS)";
    if (isDespachosActive) return "Cocina / Historial de Despachos";
    if (isDailyMenuActive) return "Carta & Cocina / Menú del Día";
    if (isCartaActive) return "Carta & Cocina / Disponibilidad & Carta";
    if (isPerfilActive) return "Mi Perfil";
    return "Panel Cocina";
  };

  const getRoleLabel = () => {
    if (user?.role === "chef") return "Cocinero";
    if (user?.role === "owner") return "Dueño";
    if (user?.role === "admin") return "Administrador";
    return "Personal Cocina";
  };

  const FUNCTIONAL_TAB_MAP: Record<string, string[]> = {
    "tab.kds": ["kds.view", "kds.update_status"],
    "tab.despachos": ["kds.dispatch.view"],
    "tab.menu_dia": ["chef.menu_dia.manage"],
    "tab.products": ["menu.manage", "menu.view", "menu.delete", "chef.stock.toggle"],
  };

  const canAccess = (perm: string) => {
    if (!user) return false;
    if (user.role === "owner" || user.role === "admin" || user.role === "superadmin") return true;
    if (!user.permissions || user.permissions.length === 0) return true;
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
                  <div className="relative w-14 h-14 rounded-full overflow-hidden bg-white shadow-md border border-orange-500/30 shrink-0">
                    <BusinessLogoImage />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-400 border border-orange-500/30">
                        Cocina
                      </span>
                    </div>
                    <BusinessName className="text-xs text-white font-bold truncate" />
                    <span className="text-[10px] text-stone-400 font-medium truncate">
                      Pantalla KDS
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

              {/* Fila 2: Indicador En línea + Botón Colapsar (Solo visible en escritorio) */}
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-400 font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  En línea
                </span>

                <button
                  type="button"
                  onClick={toggleCollapsed}
                  title="Colapsar menú lateral"
                  className="hidden md:flex p-1.5 rounded-xl border border-stone-700/80 hover:bg-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer"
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
              <div className="relative w-9 h-9 rounded-full overflow-hidden bg-white shadow-md border border-orange-500/30 shrink-0">
                <BusinessLogoImage />
              </div>

              <button
                type="button"
                onClick={toggleCollapsed}
                title="Expandir menú lateral"
                className="p-2 rounded-xl border-2 border-orange-500/70 bg-orange-500/10 text-orange-400 hover:bg-orange-500/20 transition-all cursor-pointer shadow-sm shadow-orange-500/20"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="18" height="18" x="3" y="3" rx="3" />
                  <path d="M9 3v18" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {/* Navegación Principal del Cocinero */}
        <nav className={`flex-1 py-3 space-y-1.5 overflow-y-auto overflow-x-hidden no-scrollbar ${effectivelyCollapsed ? "px-2 flex flex-col items-center" : "px-3"}`}>
          {/* 1. SECCIÓN COCINA (KDS + Historial de Despachos) */}
          {(canAccess("tab.kds") || canAccess("tab.despachos")) && (
            <div className={effectivelyCollapsed ? "w-full flex justify-center" : "w-full"}>
              <button
                type="button"
                onClick={() => {
                  if (effectivelyCollapsed) {
                    setIsCollapsed(false);
                    setCocinaOpen(true);
                  } else {
                    setCocinaOpen(!cocinaOpen);
                  }
                }}
                title="Cocina (KDS, Despachos)"
                className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                  isCocinaSection
                    ? "bg-orange-500/15 text-orange-400 border border-orange-500/30 font-bold"
                    : "text-stone-400 hover:text-white hover:bg-stone-800/50"
                } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isCocinaSection ? "bg-orange-500/20 text-orange-400" : "text-stone-400"
                }`}>
                  <CookingPot size={19} />
                </div>
                {!effectivelyCollapsed && (
                  <>
                    <span className="flex-1 text-left">Cocina</span>
                    <ChevronDown
                      size={15}
                      className={`transition-transform duration-200 text-stone-400 ${
                        cocinaOpen ? "rotate-0" : "-rotate-90"
                      }`}
                    />
                  </>
                )}
              </button>

              {/* Submenú de Cocina */}
              {!effectivelyCollapsed && cocinaOpen && (
                <div className="pl-6 pr-1 pt-1.5 pb-1 space-y-1 animate-in fade-in slide-in-from-top-1 duration-150">
                  {canAccess("tab.kds") && (
                    <Link
                      href="/chef"
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isKdsActive
                          ? "bg-orange-500/15 text-orange-400 font-bold border border-orange-500/20"
                          : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                      }`}
                    >
                      <CookingPot size={14} className={isKdsActive ? "text-orange-400" : "text-stone-500"} />
                      <span>Comandas en Vivo (KDS)</span>
                    </Link>
                  )}

                  {canAccess("tab.despachos") && (
                    <Link
                      href="/chef/despachos"
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isDespachosActive
                          ? "bg-orange-500/15 text-orange-400 font-bold border border-orange-500/20"
                          : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                      }`}
                    >
                      <ClipboardCheck size={14} className={isDespachosActive ? "text-orange-400" : "text-stone-500"} />
                      <span>Historial de Despachos</span>
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 2. SECCIÓN CARTA & COCINA (Menú del Día, Disponibilidad/Carta) */}
          {(canAccess("tab.menu_dia") || canAccess("tab.products")) && (
            <div className={effectivelyCollapsed ? "w-full flex justify-center" : "w-full"}>
              <button
                type="button"
                onClick={() => {
                  if (effectivelyCollapsed) {
                    setIsCollapsed(false);
                    setMenuOpen(true);
                  } else {
                    setMenuOpen(!menuOpen);
                  }
                }}
                title="Carta & Cocina"
                className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                  isMenuSection
                    ? "bg-orange-500/15 text-orange-400 border border-orange-500/30 font-bold"
                    : "text-stone-400 hover:text-white hover:bg-stone-800/50"
                } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isMenuSection ? "bg-orange-500/20 text-orange-400" : "text-stone-400"
                }`}>
                  <BookOpen size={19} />
                </div>
                {!effectivelyCollapsed && (
                  <>
                    <span className="flex-1 text-left">Carta & Cocina</span>
                    <ChevronDown
                      size={15}
                      className={`transition-transform duration-200 text-stone-400 ${
                        menuOpen ? "rotate-0" : "-rotate-90"
                      }`}
                    />
                  </>
                )}
              </button>

              {/* Submenú de Carta & Cocina */}
              {!effectivelyCollapsed && menuOpen && (
                <div className="pl-6 pr-1 pt-1.5 pb-1 space-y-1 animate-in fade-in slide-in-from-top-1 duration-150">
                  {canAccess("tab.menu_dia") && (
                    <Link
                      href="/chef/menu-dia"
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isDailyMenuActive
                          ? "bg-orange-500/15 text-orange-400 font-bold border border-orange-500/20"
                          : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                      }`}
                    >
                      <Calendar size={14} className={isDailyMenuActive ? "text-orange-400" : "text-stone-500"} />
                      <span>Menú del Día (Porciones)</span>
                    </Link>
                  )}

                  {canAccess("tab.products") && (
                    <Link
                      href="/chef/carta"
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isCartaActive
                          ? "bg-orange-500/15 text-orange-400 font-bold border border-orange-500/20"
                          : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                      }`}
                    >
                      <BookOpen size={14} className={isCartaActive ? "text-orange-400" : "text-stone-500"} />
                      <span>Disponibilidad / Carta</span>
                    </Link>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Enlace rápido: Ver Carta Online (Solo si el negocio tiene habilitado el módulo) */}
          {hasOnlineStore && (
            <div className="pt-2">
              <Link
                href={`/t/${user?.storeSlug || "quebravazo"}`}
                target="_blank"
                title="Ver Carta Online (Pestaña nueva)"
                className={`flex items-center gap-3 rounded-2xl text-xs font-semibold text-stone-400 hover:text-orange-400 hover:bg-stone-800/50 transition-all ${
                  effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2 w-full"
                }`}
              >
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-stone-400 hover:text-orange-400">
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
                  href="/chef/perfil"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    setSidebarOpen(false);
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isPerfilActive
                      ? "bg-orange-500/15 text-orange-400 font-bold border border-orange-500/20"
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
            className={`rounded-2xl bg-stone-900/90 hover:bg-stone-800/90 border border-stone-800 hover:border-orange-500/30 transition-all flex items-center gap-2.5 cursor-pointer text-left ${
              effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "p-2.5 w-full"
            } ${accountMenuOpen ? "border-orange-500/50 bg-stone-800/80 ring-1 ring-orange-500/30" : ""}`}
          >
            <BusinessAvatar
              name={user?.name}
              email={user?.email}
              fallbackLetter="C"
              className="w-8 h-8 rounded-full bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400 shrink-0 font-bold text-xs"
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
                    accountMenuOpen ? "rotate-180 text-orange-400" : ""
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
              {user?.name || "Cocinero"}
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

        {/* BARRA INFERIOR NATIVA PARA MÓVIL (COCINA / KDS) */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-stone-900/95 backdrop-blur-lg border-t border-stone-800/90 px-3 py-1 flex items-center justify-around pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-2xl">
          <Link
            href="/chef"
            className={`flex flex-col items-center gap-0.5 px-4 py-1 rounded-xl transition-all ${
              pathname === "/chef" || pathname.startsWith("/waiter/kds")
                ? "text-amber-400 font-bold bg-amber-500/10"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            <CookingPot size={19} />
            <span className="text-[10px] font-semibold">Cocina KDS</span>
          </Link>

          <Link
            href="/admin/menu"
            className={`flex flex-col items-center gap-0.5 px-4 py-1 rounded-xl transition-all ${
              pathname.startsWith("/admin/menu")
                ? "text-amber-400 font-bold bg-amber-500/10"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            <BookOpen size={19} />
            <span className="text-[10px] font-semibold">Carta</span>
          </Link>

          <Link
            href="/waiter/perfil"
            className={`flex flex-col items-center gap-0.5 px-4 py-1 rounded-xl transition-all ${
              pathname.startsWith("/waiter/perfil")
                ? "text-amber-400 font-bold bg-amber-500/10"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            <User size={19} />
            <span className="text-[10px] font-semibold">Perfil</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              logout();
              router.push("/login");
            }}
            className="flex flex-col items-center gap-0.5 px-4 py-1 rounded-xl text-rose-400 hover:text-rose-300 transition-all cursor-pointer"
          >
            <LogOut size={19} />
            <span className="text-[10px] font-semibold">Salir</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
