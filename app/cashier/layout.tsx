"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { useAuthStore, syncKomiNativeSession } from "@/lib/stores/auth";
import {
  ShoppingBag,
  Receipt,
  ClipboardList,
  Clock,
  Wallet,
  ArrowDownRight,
  FileText,
  Coins,
  UtensilsCrossed,
  User,
  LogOut,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Settings,
  Menu,
  X,
} from "lucide-react";
import { useSubscriptionStatus } from "@/lib/hooks/useSubscriptionStatus";
import SubscriptionBlockedModal from "@/components/subscription/SubscriptionBlockedModal";
import { BusinessLogoImage, BusinessName, BusinessAvatar } from "@/components/shared/BusinessLogo";

function CashierLayoutInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, isLoggedIn, isHydrated, logout } = useAuthStore();
  const { status: subStatus, isBlocked, refetch: refetchSub } = useSubscriptionStatus();

  // Sincronizar sesión con el servicio nativo de Android para alertas de caja
  useEffect(() => {
    if (user) {
      syncKomiNativeSession(user);
    }
  }, [user]);

  // Verificar vigencia real del usuario en base de datos
  useEffect(() => {
    if (!user) return;
    const verifyStaff = () => {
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
          }
        })
        .catch(() => {});
    };
    verifyStaff();
    window.addEventListener("focus", verifyStaff);
    return () => window.removeEventListener("focus", verifyStaff);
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

  // Acordeones abiertos por defecto
  const [ventasOpen, setVentasOpen] = useState(true);
  const [finanzasOpen, setFinanzasOpen] = useState(true);

  // Recordar preferencia de colapso en localStorage
  useEffect(() => {
    const saved = localStorage.getItem("cashier_sidebar_collapsed");
    if (saved !== null) {
      setIsCollapsed(saved === "true");
    }
  }, []);

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("cashier_sidebar_collapsed", String(next));
      return next;
    });
  };

  useEffect(() => {
    if (!isHydrated) return;
    if (!isLoggedIn || !user) {
      router.replace("/login");
      return;
    }
    if (user.role !== "cashier" && user.role !== "admin" && user.role !== "owner") {
      router.replace("/");
      return;
    }
  }, [isHydrated, isLoggedIn, user, router]);

  if (!isHydrated) {
    return (
      <div className="min-h-screen bg-stone-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-stone-400 text-sm">Cargando panel de caja...</p>
        </div>
      </div>
    );
  }

  if (user?.role !== "cashier" && user?.role !== "admin" && user?.role !== "owner") return null;

  // Bloqueo estricto por suscripción inactiva, cancelada o vencida
  if (isBlocked && subStatus) {
    return <SubscriptionBlockedModal statusData={subStatus} onRefresh={refetchSub} />;
  }

  const isPosActive = pathname === "/cashier";
  const isPendingOrdersActive = pathname.startsWith("/cashier/pedidos-pendientes");
  const isOrdersActive = pathname.startsWith("/cashier/pedidos") && !isPendingOrdersActive;
  const isVentasSection = isPosActive || isPendingOrdersActive || isOrdersActive;

  const currentTab = searchParams?.get("tab");
  const isCajaMain = pathname.startsWith("/cashier/caja");
  const isCajaActive = isCajaMain && (!currentTab || currentTab === "dashboard");
  const isEgresosActive = isCajaMain && currentTab === "egresos";
  const isCierresActive = isCajaMain && currentTab === "cierres";
  const isFinanzasSection = isCajaMain;

  const isPerfilActive = pathname.startsWith("/cashier/perfil");

  const getPageTitle = () => {
    if (isPosActive) return "Ventas / Punto de Venta (POS)";
    if (isPendingOrdersActive) return "Ventas / Pedidos Pendientes";
    if (isOrdersActive) return "Ventas / Historial de Pedidos";
    if (isEgresosActive) return "Finanzas / Egresos de Caja";
    if (isCierresActive) return "Finanzas / Informes y Cierres";
    if (isCajaActive) return "Finanzas / Control de Caja";
    if (isPerfilActive) return "Mi Perfil";
    return "Panel Cajero";
  };

  const getRoleLabel = () => {
    if (user?.role === "owner") return "Dueño";
    if (user?.role === "admin") return "Administrador";
    return "Cajero";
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
                  <div className="relative w-14 h-14 rounded-full overflow-hidden bg-white shadow-md border border-emerald-500/30 shrink-0">
                    <BusinessLogoImage />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                        Caja
                      </span>
                    </div>
                    <BusinessName className="text-xs text-white font-bold truncate" />
                    <span className="text-[10px] text-stone-400 font-medium truncate">Panel de Facturación & Cobro</span>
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
              <div className="relative w-9 h-9 rounded-full overflow-hidden bg-white shadow-md border border-emerald-500/30 shrink-0">
                <BusinessLogoImage />
              </div>

              <button
                type="button"
                onClick={toggleCollapsed}
                title="Expandir menú lateral"
                className="p-2 rounded-xl border-2 border-emerald-500/70 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 transition-all cursor-pointer shadow-sm shadow-emerald-500/20"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect width="18" height="18" x="3" y="3" rx="3" />
                  <path d="M9 3v18" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {/* Navegación Principal del Cajero Organizada por Secciones */}
        <nav className={`flex-1 py-3 space-y-1.5 overflow-y-auto overflow-x-hidden no-scrollbar ${isCollapsed ? "px-2 flex flex-col items-center" : "px-3"}`}>
          {/* 1. SECCIÓN VENTAS (POS + Historial de Pedidos) */}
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
              title="Ventas (POS, Historial)"
              className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                isVentasSection
                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-bold"
                  : "text-stone-400 hover:text-white hover:bg-stone-800/50"
              } ${isCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isVentasSection ? "bg-emerald-500/20 text-emerald-400" : "text-stone-400"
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
                <Link
                  href="/cashier"
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isPosActive
                      ? "bg-emerald-500/15 text-emerald-400 font-bold border border-emerald-500/20"
                      : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                  }`}
                >
                  <Receipt size={14} className={isPosActive ? "text-emerald-400" : "text-stone-500"} />
                  <span>Punto de Venta (POS)</span>
                </Link>

                <Link
                  href="/cashier/pedidos-pendientes"
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isPendingOrdersActive
                      ? "bg-emerald-500/15 text-emerald-400 font-bold border border-emerald-500/20"
                      : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                  }`}
                >
                  <Clock size={14} className={isPendingOrdersActive ? "text-emerald-400" : "text-stone-500"} />
                  <span>Pedidos Pendientes</span>
                </Link>

                <Link
                  href="/cashier/pedidos"
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isOrdersActive
                      ? "bg-emerald-500/15 text-emerald-400 font-bold border border-emerald-500/20"
                      : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                  }`}
                >
                  <ClipboardList size={14} className={isOrdersActive ? "text-emerald-400" : "text-stone-500"} />
                  <span>Historial de Pedidos</span>
                </Link>
              </div>
            )}
          </div>

          {/* 2. SECCIÓN FINANZAS (Caja, Egresos, Informes) */}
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
              title="Finanzas (Caja, Egresos, Informes)"
              className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                isFinanzasSection
                  ? "bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold"
                  : "text-stone-400 hover:text-white hover:bg-stone-800/50"
              } ${isCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isFinanzasSection ? "bg-amber-500/20 text-amber-400" : "text-stone-400"
              }`}>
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
                  href="/cashier/caja"
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isCajaActive
                      ? "bg-amber-500/20 text-amber-400 font-bold border border-amber-500/20"
                      : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                  }`}
                >
                  <Wallet size={14} className={isCajaActive ? "text-amber-400" : "text-stone-500"} />
                  <span>Caja & Arqueo</span>
                </Link>

                <Link
                  href="/cashier/caja?tab=egresos"
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isEgresosActive
                      ? "bg-amber-500/20 text-amber-400 font-bold border border-amber-500/20"
                      : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                  }`}
                >
                  <ArrowDownRight size={14} className={isEgresosActive ? "text-amber-400" : "text-stone-500"} />
                  <span>Egresos & Adelantos</span>
                </Link>

                <Link
                  href="/cashier/caja?tab=cierres"
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isCierresActive
                      ? "bg-amber-500/20 text-amber-400 font-bold border border-amber-500/20"
                      : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                  }`}
                >
                  <FileText size={14} className={isCierresActive ? "text-amber-400" : "text-stone-500"} />
                  <span>Informes & Cierres</span>
                </Link>
              </div>
            )}
          </div>

          {/* 5. Enlace rápido: Ver Tienda Online (solo si el negocio tiene activo el módulo) */}
          {hasOnlineStore && (
            <div className="pt-2">
              <Link
                href={`/t/${user?.storeSlug || "quebravazo"}`}
                target="_blank"
                title="Ver Tienda Online (Pestaña nueva)"
                className={`flex items-center gap-3 rounded-2xl text-xs font-semibold text-stone-400 hover:text-emerald-400 hover:bg-stone-800/50 transition-all ${
                  isCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2 w-full"
                }`}
              >
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-stone-400 hover:text-emerald-400">
                  <ExternalLink size={17} />
                </div>
                {!isCollapsed && <span>Ver Carta Digital (QR)</span>}
              </Link>
            </div>
          )}
        </nav>

        {/* Sección Inferior del Sidebar (Perfil de Usuario y Popover Mi Cuenta) */}
        <div className={`relative border-t border-stone-800/80 flex-shrink-0 bg-stone-950/90 ${isCollapsed ? "p-2 flex flex-col items-center" : "p-3 sm:p-3.5"} pb-[max(1rem,env(safe-area-inset-bottom))]`}>
          {/* Menú Desplegable "Mi Cuenta" */}
          {accountMenuOpen && (
            <>
              {/* Backdrop para cerrar con clic afuera */}
              <div
                className="fixed inset-0 z-40"
                onClick={() => setAccountMenuOpen(false)}
              />
              <div className={`absolute bottom-full mb-2 z-50 bg-stone-900 border border-stone-800 rounded-2xl shadow-2xl p-1.5 animate-in fade-in slide-in-from-bottom-2 duration-150 ${
                isCollapsed ? "left-2 w-56" : "left-3 right-3 sm:left-3.5 sm:right-3.5"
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
                  href="/cashier/perfil"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    setSidebarOpen(false);
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    isPerfilActive
                      ? "bg-emerald-500/15 text-emerald-400 font-bold border border-emerald-500/20"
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
            className={`rounded-2xl bg-stone-900/90 hover:bg-stone-800/90 border border-stone-800 hover:border-emerald-500/30 transition-all flex items-center gap-2.5 cursor-pointer text-left ${
              isCollapsed ? "w-11 h-11 justify-center p-0" : "p-2.5 w-full"
            } ${accountMenuOpen ? "border-emerald-500/50 bg-stone-800/80 ring-1 ring-emerald-500/30" : ""}`}
          >
            <BusinessAvatar
              name={user?.name}
              email={user?.email}
              fallbackLetter="C"
              className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 font-bold text-xs"
            />

            {!isCollapsed && (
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
                    accountMenuOpen ? "rotate-180 text-emerald-400" : ""
                  }`}
                />
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Contenedor Principal */}
      <div className="flex-1 flex flex-col h-screen h-[100dvh] max-w-full overflow-hidden">
        {/* Barra Superior Fija (Oculta en desktop cuando está en POS para aprovechar pantalla completa) */}
        <header className={`${isPosActive ? "flex md:hidden" : "flex"} h-14 lg:h-16 items-center gap-3 px-4 lg:px-6 border-b border-stone-800/80 bg-stone-950/80 backdrop-blur-md flex-shrink-0 shadow-sm z-30`}>
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 -ml-1 rounded-lg text-stone-400 hover:text-stone-200 hover:bg-stone-800 transition-colors md:hidden cursor-pointer"
            aria-label={sidebarOpen ? 'Cerrar menú' : 'Abrir menú'}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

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
            <BusinessAvatar
              name={user?.name}
              email={user?.email}
              fallbackLetter="C"
              className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-black text-xs font-bold shadow-md shadow-emerald-500/20"
            />
            <button
              onClick={() => { logout(); router.push("/login"); }}
              className="p-1.5 rounded-lg text-stone-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
              title="Cerrar sesión"
            >
              <LogOut size={16} />
            </button>
          </div>
        </header>

        {/* ÚNICA ÁREA DE CONTENIDO */}
        <main className={`flex-1 ${isPosActive ? "overflow-hidden p-0 pb-16 md:pb-0" : "overflow-y-auto p-4 sm:p-6 lg:p-8 pb-24 md:pb-8"}`}>
          {children}
        </main>

        {/* BARRA INFERIOR NATIVA PARA MÓVIL (CAJERO) */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-stone-900/95 backdrop-blur-lg border-t border-stone-800/90 px-2 py-1 flex items-center justify-around pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-2xl">
          <Link
            href="/cashier"
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-all ${
              pathname === "/cashier"
                ? "text-teal-400 font-bold bg-teal-500/10"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            <Wallet size={19} />
            <span className="text-[10px] font-semibold">Caja</span>
          </Link>

          <Link
            href="/cashier/pedidos-pendientes"
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-all ${
              pathname.startsWith("/cashier/pedidos-pendientes")
                ? "text-teal-400 font-bold bg-teal-500/10"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            <Clock size={19} />
            <span className="text-[10px] font-semibold">Por Cobrar</span>
          </Link>

          <Link
            href="/cashier/ventas"
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-all ${
              pathname.startsWith("/cashier/ventas")
                ? "text-teal-400 font-bold bg-teal-500/10"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            <Receipt size={19} />
            <span className="text-[10px] font-semibold">Ventas</span>
          </Link>

          <Link
            href="/cashier/perfil"
            className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-all ${
              pathname.startsWith("/cashier/perfil")
                ? "text-teal-400 font-bold bg-teal-500/10"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            <User size={19} />
            <span className="text-[10px] font-semibold">Perfil</span>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-stone-400 hover:text-teal-400 transition-all cursor-pointer"
          >
            <Menu size={19} />
            <span className="text-[10px] font-semibold">Menú</span>
          </button>
        </nav>
      </div>
    </div>
  );
}

export default function CashierLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-stone-950 flex items-center justify-center text-stone-400">Cargando...</div>}>
      <CashierLayoutInner>{children}</CashierLayoutInner>
    </Suspense>
  );
}
