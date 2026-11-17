"use client";

import { useEffect, useState, useRef, Suspense } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useAuthStore, syncKomiNativeSession } from "@/lib/stores/auth";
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
  ChevronUp,
  Menu,
  X,
  ShoppingBag,
  CookingPot,
  Utensils,
  Clock,
  Bike,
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
  BarChart3,
} from "lucide-react";
import { useSubscriptionStatus } from "@/lib/hooks/useSubscriptionStatus";
import SubscriptionBlockedModal from "@/components/subscription/SubscriptionBlockedModal";
import { BusinessLogoImage, BusinessName, BusinessAvatar } from "@/components/shared/BusinessLogo";

function AdminLayoutInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, isLoggedIn, logout, isHydrated, setUser } = useAuthStore();
  const { status: subStatus, isBlocked, refetch: refetchSub } = useSubscriptionStatus();
  
  const [verifying, setVerifying] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  // Sincronizar sesión con el servicio nativo de Android para alertas de administrador/dueño
  useEffect(() => {
    if (user) {
      syncKomiNativeSession(user);
    }
  }, [user]);

  
  // Estado de colapso de la barra lateral (Mini-rail vs Expandido)
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false); // Móvil drawer
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [isMobileScreen, setIsMobileScreen] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobileScreen(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  // En pantallas móviles (< 768px), el drawer siempre permanece expandido y legible
  const effectivelyCollapsed = isCollapsed && !isMobileScreen;

  // Secciones del Menú Lateral
  const isVentasSection =
    pathname.startsWith("/admin/mesas") ||
    pathname.startsWith("/admin/pos") ||
    pathname.startsWith("/admin/pedidos-pendientes") ||
    pathname.startsWith("/admin/orders") ||
    pathname.startsWith("/admin/kds") ||
    pathname.startsWith("/chef");

  const isFinanzasSection =
    pathname.startsWith("/admin/caja") ||
    pathname.startsWith("/admin/informes");

  const isMenuSection = pathname.startsWith("/admin/menu");

  const isBusinessSettingsActive = pathname === "/admin/settings";
  const isStoreSettingsActive = pathname.startsWith("/admin/settings/store");
  const isMediaActive = pathname.startsWith("/admin/media");
  const isStaffActive = pathname.startsWith("/admin/staff");
  const isTablesConfigActive = pathname.startsWith("/admin/settings/tables") || pathname.startsWith("/admin/tables");
  const isSettingsSection = isBusinessSettingsActive || isStoreSettingsActive || isMediaActive || isStaffActive || isTablesConfigActive;

  type SidebarSectionKey = "ventas" | "menu" | "finanzas" | "settings";

  // Determinar la sección que corresponde a la ruta actual
  const getCurrentSection = (): SidebarSectionKey | null => {
    if (
      pathname.startsWith("/admin/mesas") ||
      pathname.startsWith("/admin/pos") ||
      pathname.startsWith("/admin/pedidos-pendientes") ||
      pathname.startsWith("/admin/orders") ||
      pathname.startsWith("/admin/kds") ||
      pathname.startsWith("/chef")
    ) return "ventas";
    if (pathname.startsWith("/admin/menu")) return "menu";
    if (pathname.startsWith("/admin/caja") || pathname.startsWith("/admin/informes")) return "finanzas";
    if (
      pathname === "/admin/settings" ||
      pathname.startsWith("/admin/settings/store") ||
      pathname.startsWith("/admin/media") ||
      pathname.startsWith("/admin/staff") ||
      pathname.startsWith("/admin/settings/tables") ||
      pathname.startsWith("/admin/tables")
    ) return "settings";
    return null;
  };

  // Solo UNA sección puede estar abierta a la vez en el menú expandido (si se abre una, se cierra la otra)
  const [openSection, setOpenSection] = useState<SidebarSectionKey | null>(() => getCurrentSection());

  // Estado para el menú flotante / popover cuando la barra lateral está colapsada (Mini-Rail)
  const [collapsedFlyout, setCollapsedFlyout] = useState<SidebarSectionKey | null>(null);
  const flyoutCloseTimerRef = useRef<NodeJS.Timeout | null>(null);

  const openFlyout = (sec: SidebarSectionKey) => {
    if (!effectivelyCollapsed) return;
    if (flyoutCloseTimerRef.current) {
      clearTimeout(flyoutCloseTimerRef.current);
      flyoutCloseTimerRef.current = null;
    }
    setCollapsedFlyout(sec);
  };

  const scheduleCloseFlyout = () => {
    if (flyoutCloseTimerRef.current) {
      clearTimeout(flyoutCloseTimerRef.current);
    }
    flyoutCloseTimerRef.current = setTimeout(() => {
      setCollapsedFlyout(null);
    }, 250);
  };

  const handleFlyoutNavigate = (href: string) => {
    if (flyoutCloseTimerRef.current) {
      clearTimeout(flyoutCloseTimerRef.current);
      flyoutCloseTimerRef.current = null;
    }
    setCollapsedFlyout(null);
    router.push(href);
  };

  useEffect(() => {
    if (!collapsedFlyout) return;
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('[data-sidebar-flyout="true"]')) {
        setCollapsedFlyout(null);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [collapsedFlyout]);

  // Sincronizar automáticamente la sección activa al cambiar de ruta
  useEffect(() => {
    const cur = getCurrentSection();
    if (cur) {
      setOpenSection(cur);
    }
  }, [pathname]);

  const toggleSection = (sec: SidebarSectionKey) => {
    setOpenSection((prev) => (prev === sec ? null : sec));
  };

  const ventasOpen = openSection === "ventas";
  const menuOpen = openSection === "menu";
  const finanzasOpen = openSection === "finanzas";
  const settingsOpen = openSection === "settings";

  // Slug y estado del módulo de Tienda Online (gestionado por Super Admin)
  const [storeSlug, setStoreSlug] = useState("");
  const [storeModuleActive, setStoreModuleActive] = useState<boolean | null>(null);

  useEffect(() => {
    const loadStoreModuleAndSlug = async () => {
      // 1. Prioridad: el storeSlug asignado a la cuenta del usuario autenticado
      let currentSlug = (user?.storeSlug || "").trim();

      // 2. Si no viene en el user, intentar localStorage específico por tenant o genérico solo si coincide
      if (!currentSlug) {
        try {
          if (user?.restaurantId) {
            const savedTenant = localStorage.getItem(`komi_store_settings_${user.restaurantId}`);
            if (savedTenant) {
              const parsed = JSON.parse(savedTenant);
              if (parsed?.slug) currentSlug = parsed.slug;
            }
          }
          if (!currentSlug) {
            const saved = localStorage.getItem("komi_store_settings");
            if (saved) {
              const parsed = JSON.parse(saved);
              if (parsed?.slug) currentSlug = parsed.slug;
            }
          }
        } catch {}
      }

      if (currentSlug) {
        setStoreSlug(currentSlug);
      }

      // 3. Consultar a la API de módulos con el identificador real del restaurante
      try {
        const effectiveSlug = currentSlug || user?.storeSlug || "";
        const effectiveRestId = user?.restaurantId || user?.accountId || "";
        const res = await fetch(
          `/api/admin/modules/status?slug=${encodeURIComponent(effectiveSlug)}&restaurantId=${encodeURIComponent(effectiveRestId)}`
        );
        const json = await res.json();
        if (json.ok) {
          if (json.has_online_store !== undefined) {
            setStoreModuleActive(Boolean(json.has_online_store));
          }
          // Si el backend conoce el slug real de este restaurante, actualizarlo de inmediato
          if (json.slug) {
            setStoreSlug(json.slug);
          }
        }
      } catch (err) {
        console.warn("Could not load store module status", err);
      }
    };

    loadStoreModuleAndSlug();

    const handleSync = () => loadStoreModuleAndSlug();
    window.addEventListener("komi_store_settings_updated", handleSync);
    window.addEventListener("storage", (e) => {
      if (e.key === "komi_store_settings_updated" || e.key === "komi_modules_updated_at") {
        handleSync();
      }
    });

    return () => {
      window.removeEventListener("komi_store_settings_updated", handleSync);
    };
  }, [user?.storeSlug, user?.restaurantId, user?.accountId]);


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

  // Granular Tab Permissions Checker
  const canAccessTab = (tabPerm: string) => {
    if (!user) return true;
    if (user.role === "superadmin") return true;

    // La Tienda Online requiere que el Super Admin haya habilitado el módulo para este restaurante
    if (tabPerm === "tab.store") {
      // 1. Si el Super Admin deshabilitó el módulo para la tienda, NADIE en la tienda puede acceder
      if (storeModuleActive === false) {
        return false;
      }
      // 2. Si el módulo está activo para la tienda:
      if (storeModuleActive === true) {
        if (user.role === "owner" || user.role === "admin") return true;
        if (Array.isArray(user.permissions)) {
          return user.permissions.includes("tab.store") || user.permissions.includes("admin.settings.manage");
        }
        return true;
      }
      // 3. Mientras carga el estado del módulo desde el servidor:
      if (Array.isArray(user.permissions)) {
        return user.permissions.includes("tab.store") || user.permissions.includes("admin.settings.manage");
      }
      return false;
    }

    if (user.role === "owner") return true;
    if (!user.permissions || user.permissions.length === 0) return true;
    return user.permissions.includes(tabPerm);
  };

  const hasAnyVentasTab =
    canAccessTab("tab.mesas") ||
    canAccessTab("tab.pos") ||
    canAccessTab("tab.pending_orders") ||
    canAccessTab("tab.orders") ||
    canAccessTab("tab.kds");

  const hasAnyMenuTab =
    canAccessTab("tab.products") ||
    canAccessTab("tab.categories") ||
    canAccessTab("tab.menu_dia");

  const hasAnyConfigTab =
    canAccessTab("tab.settings") ||
    canAccessTab("tab.store") ||
    canAccessTab("tab.staff");

  useEffect(() => {
    if (!isHydrated) return;
    if (!isLoggedIn || !user) {
      router.replace("/login");
      return;
    }
    if (user.role !== "admin" && user.role !== "owner" && user.role !== "superadmin") {
      const hasAnyAdminAccess = Array.isArray(user.permissions) && (
        user.permissions.some((p: string) => p.startsWith("tab.")) ||
        user.permissions.some((p: string) => p.startsWith("pos.") || p.startsWith("kds.") || p.startsWith("menu.") || p.startsWith("cash.") || p.startsWith("admin."))
      );
      if (!hasAnyAdminAccess) {
        router.replace("/");
        return;
      }
    }
    const syncVerify = () => {
      fetch("/api/admin/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, dni: (user as any).dni }),
      })
        .then((r) => r.json())
        .then((res) => {
          if (res.admin) {
            setAuthorized(true);
            if (res.user?.permissions && user) {
              const freshPerms = res.user.permissions;
              const currentPerms = user.permissions || [];
              if (JSON.stringify(freshPerms) !== JSON.stringify(currentPerms)) {
                setUser({ ...user, permissions: freshPerms });
              }
            }
          } else {
            // El servidor es la única fuente de verdad: sin verificación válida no hay acceso.
            setAuthorized(false);
          }
        })
        .catch(() => {
          setAuthorized(false);
        })
        .finally(() => setVerifying(false));
    };

    syncVerify();
    window.addEventListener("focus", syncVerify);
    window.addEventListener("komi_permissions_updated", syncVerify);
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "komi_permissions_updated_at") {
        syncVerify();
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("focus", syncVerify);
      window.removeEventListener("komi_permissions_updated", syncVerify);
      window.removeEventListener("storage", handleStorage);
    };
  }, [isHydrated, isLoggedIn, user?.email, (user as any)?.dni, user?.role, router]);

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

  if (!authorized) {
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

  // Bloqueo estricto por suscripción inactiva, cancelada o vencida
  if (isBlocked && subStatus) {
    return <SubscriptionBlockedModal statusData={subStatus} onRefresh={refetchSub} />;
  }

  const isDashboardActive = pathname === "/admin";
  const isClientesActive = pathname.startsWith("/admin/clientes");
  const isPendingOrdersActive = pathname.startsWith("/admin/pedidos-pendientes");
  const isOrdersActive = pathname.startsWith("/admin/orders");
  const isMesasActive = pathname.startsWith("/admin/mesas");
  const isPosActive = pathname.startsWith("/admin/pos");
  const isCajaActive = pathname.startsWith("/admin/caja");
  const isInformesActive = pathname.startsWith("/admin/informes");
  const isKdsActive = pathname.startsWith("/admin/kds") || pathname.startsWith("/chef");

  const currentTab = searchParams?.get("tab") || "products";
  const isProductosActive = isMenuSection && (currentTab === "products" || !searchParams?.get("tab"));
  const isCategoriasActive = isMenuSection && currentTab === "categories";
  const isMenuTabActive = isMenuSection && (currentTab === "menu" || currentTab === "daily" || currentTab === "schedules");

  const getPageTitle = () => {
    if (isDashboardActive) return "Dashboard";
    if (isClientesActive) return "Clientes";
    if (isInformesActive) return "Finanzas / Informes & Reportes";
    if (isCajaActive) return "Finanzas / Control de Caja";
    if (isMenuSection) {
      if (isCategoriasActive) return "Carta & Menú / Categorías";
      if (isMenuTabActive) return "Carta & Menú / Menú del Día & Horarios";
      return "Carta & Menú / Productos";
    }
    if (isMesasActive) return "Ventas / Tomar Pedido (Mesas)";
    if (isPosActive) return "Ventas / Punto de Venta (POS)";
    if (isPendingOrdersActive) return "Ventas / Pedidos Pendientes";
    if (isOrdersActive) return "Ventas / Historial de Pedidos";
    if (isKdsActive) return "Ventas / Cocina (KDS)";
    if (isStaffActive) return "Configuración / Personal";
    if (isTablesConfigActive) return "Configuración / Distribución de Mesas";
    if (isStoreSettingsActive || isMediaActive) return "Configuración / Tienda Online";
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
          ${effectivelyCollapsed ? 'md:w-20' : 'md:w-64'}
        `}
      >
        {/* Cabecera Sidebar (Logo + Nombre + Botón Colapsar / Expandir) */}
        <div className="p-4 border-b border-stone-800/80 flex-shrink-0">
          {!effectivelyCollapsed ? (
            <div className="space-y-3">
              {/* Fila 1: Logo + Nombre */}
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative w-14 h-14 rounded-full overflow-hidden bg-white shadow-md border border-amber-500/30 shrink-0">
                    <BusinessLogoImage />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                        POS
                      </span>
                    </div>
                    <BusinessName className="text-xs text-white font-bold truncate" />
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

        {/* Navegación Principal Organizada Semánticamente */}
        <nav className={`flex-1 py-3 space-y-1.5 no-scrollbar ${effectivelyCollapsed ? "px-2 flex flex-col items-center overflow-visible" : "px-3 overflow-y-auto overflow-x-hidden"}`}>
          {/* Enlace Volver a Modo Mesero (si es staff) */}
          {user?.role === "staff" && (
            <Link
              href="/waiter"
              onClick={() => setSidebarOpen(false)}
              title="Panel Mesero"
              className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all group text-amber-400/90 hover:text-amber-300 hover:bg-amber-500/10 border border-amber-500/20 mb-2 ${
                effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2 w-full"
              }`}
            >
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-amber-500/20 text-amber-400">
                <Utensils size={18} />
              </div>
              {!effectivelyCollapsed && <span className="text-xs font-bold">Vista Mesero</span>}
            </Link>
          )}

          {/* 1. Dashboard */}
          {canAccessTab("tab.dashboard") && (
            <Link
              href="/admin"
              onClick={() => setSidebarOpen(false)}
              title="Dashboard"
              className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all group ${
                isDashboardActive
                  ? "bg-orange-500/15 text-orange-400 shadow-sm border border-orange-500/30 font-bold"
                  : "text-stone-400 hover:text-white hover:bg-stone-800/50"
              } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isDashboardActive ? "bg-orange-500/20 text-orange-400" : "text-stone-400 group-hover:text-white"}`}>
                <LayoutDashboard size={19} />
              </div>
              {!effectivelyCollapsed && <span>Dashboard</span>}
            </Link>
          )}

          {/* 2. CLIENTES */}
          {["owner", "admin", "superadmin"].includes(user?.role || "") && (
            <Link
              href="/admin/clientes"
              onClick={() => setSidebarOpen(false)}
              title="Clientes"
              className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all group ${
                isClientesActive
                  ? "bg-orange-500/15 text-orange-400 shadow-sm border border-orange-500/30 font-bold"
                  : "text-stone-400 hover:text-white hover:bg-stone-800/50"
              } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${isClientesActive ? "bg-orange-500/20 text-orange-400" : "text-stone-400 group-hover:text-white"}`}>
                <Users size={19} />
              </div>
              {!effectivelyCollapsed && <span>Clientes</span>}
            </Link>
          )}

          {/* 3. VENTAS (Acordeón Exclusivo + Popover Flotante en modo Colapsado) */}
          {hasAnyVentasTab && (
            <div
              data-sidebar-flyout="true"
              className={effectivelyCollapsed ? "w-full flex justify-center relative" : "w-full"}
              onMouseEnter={() => openFlyout("ventas")}
              onMouseLeave={scheduleCloseFlyout}
            >
              <button
                type="button"
                onClick={() => {
                  if (effectivelyCollapsed) {
                    if (flyoutCloseTimerRef.current) clearTimeout(flyoutCloseTimerRef.current);
                    setCollapsedFlyout((prev) => (prev === "ventas" ? null : "ventas"));
                  } else {
                    toggleSection("ventas");
                  }
                }}
                title="Ventas (Mesas, POS, Pedidos, Cocina)"
                className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                  isVentasSection
                    ? "bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold"
                    : "text-stone-400 hover:text-white hover:bg-stone-800/50"
                } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isVentasSection ? "bg-amber-500/20 text-amber-400" : "text-stone-400"
                }`}>
                  <ShoppingBag size={19} />
                </div>
                {!effectivelyCollapsed && (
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

              {/* Submenú de Ventas (Modo Expandido) */}
              {!effectivelyCollapsed && ventasOpen && (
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

                  {canAccessTab("tab.pending_orders") && (
                    <Link
                      href="/admin/pedidos-pendientes"
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isPendingOrdersActive
                          ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                          : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                      }`}
                    >
                      <Clock size={14} className={isPendingOrdersActive ? "text-amber-400" : "text-stone-500"} />
                      <span>Pedidos Pendientes</span>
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

              {/* Flyout Flotante en Modo Colapsado */}
              {effectivelyCollapsed && collapsedFlyout === "ventas" && (
                <div
                  data-sidebar-flyout="true"
                  className="absolute left-full top-0 pl-2.5 z-[999] w-64 pointer-events-auto animate-in fade-in zoom-in-95 duration-150"
                  onMouseEnter={() => openFlyout("ventas")}
                  onMouseLeave={scheduleCloseFlyout}
                >
                  <div className="bg-stone-900 border border-stone-800 rounded-2xl shadow-2xl p-2.5">
                    <div className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-3 py-1.5 border-b border-stone-800/80 mb-1">
                      Ventas
                    </div>
                    <div className="space-y-0.5">
                      {canAccessTab("tab.mesas") && (
                        <Link
                          href="/admin/mesas"
                          onClick={(e) => {
                            e.preventDefault();
                            handleFlyoutNavigate("/admin/mesas");
                          }}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            isMesasActive
                              ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                              : "text-stone-300 hover:text-white hover:bg-stone-800"
                          }`}
                        >
                          <Utensils size={15} className={isMesasActive ? "text-amber-400" : "text-stone-400"} />
                          <span>Tomar Pedido (Mesas)</span>
                        </Link>
                      )}
                      {canAccessTab("tab.pos") && (
                        <Link
                          href="/admin/pos"
                          onClick={(e) => {
                            e.preventDefault();
                            handleFlyoutNavigate("/admin/pos");
                          }}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            isPosActive
                              ? "bg-emerald-500/15 text-emerald-400 font-bold border border-emerald-500/20"
                              : "text-stone-300 hover:text-white hover:bg-stone-800"
                          }`}
                        >
                          <Receipt size={15} className={isPosActive ? "text-emerald-400" : "text-stone-400"} />
                          <span>Punto de Venta (POS)</span>
                        </Link>
                      )}
                      {canAccessTab("tab.pending_orders") && (
                        <Link
                          href="/admin/pedidos-pendientes"
                          onClick={(e) => {
                            e.preventDefault();
                            handleFlyoutNavigate("/admin/pedidos-pendientes");
                          }}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            isPendingOrdersActive
                              ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                              : "text-stone-300 hover:text-white hover:bg-stone-800"
                          }`}
                        >
                          <Clock size={15} className={isPendingOrdersActive ? "text-amber-400" : "text-stone-400"} />
                          <span>Pedidos Pendientes</span>
                        </Link>
                      )}
                      {canAccessTab("tab.orders") && (
                        <Link
                          href="/admin/orders"
                          onClick={(e) => {
                            e.preventDefault();
                            handleFlyoutNavigate("/admin/orders");
                          }}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            isOrdersActive
                              ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                              : "text-stone-300 hover:text-white hover:bg-stone-800"
                          }`}
                        >
                          <ClipboardList size={15} className={isOrdersActive ? "text-amber-400" : "text-stone-400"} />
                          <span>Historial de Pedidos</span>
                        </Link>
                      )}
                      {canAccessTab("tab.kds") && (
                        <Link
                          href="/admin/kds"
                          onClick={(e) => {
                            e.preventDefault();
                            handleFlyoutNavigate("/admin/kds");
                          }}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            isKdsActive
                              ? "bg-orange-500/15 text-orange-400 font-bold border border-orange-500/20"
                              : "text-stone-300 hover:text-white hover:bg-stone-800"
                          }`}
                        >
                          <CookingPot size={15} className={isKdsActive ? "text-orange-400" : "text-stone-400"} />
                          <span>Cocina (KDS)</span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. CARTA / MENÚ (Acordeón Exclusivo + Popover Flotante en modo Colapsado) */}
          {hasAnyMenuTab && (
            <div
              data-sidebar-flyout="true"
              className={effectivelyCollapsed ? "w-full flex justify-center relative" : "w-full"}
              onMouseEnter={() => openFlyout("menu")}
              onMouseLeave={scheduleCloseFlyout}
            >
              <button
                type="button"
                onClick={() => {
                  if (effectivelyCollapsed) {
                    if (flyoutCloseTimerRef.current) clearTimeout(flyoutCloseTimerRef.current);
                    setCollapsedFlyout((prev) => (prev === "menu" ? null : "menu"));
                  } else {
                    toggleSection("menu");
                  }
                }}
                title="Carta (Productos, Categorías, Menú)"
                className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                  isMenuSection
                    ? "bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold"
                    : "text-stone-400 hover:text-white hover:bg-stone-800/50"
                } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isMenuSection ? "bg-amber-500/20 text-amber-400" : "text-stone-400"
                }`}>
                  <UtensilsCrossed size={19} />
                </div>
                {!effectivelyCollapsed && (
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

              {/* Submenú de Carta (Modo Expandido) */}
              {!effectivelyCollapsed && menuOpen && (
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

              {/* Flyout Flotante en Modo Colapsado */}
              {effectivelyCollapsed && collapsedFlyout === "menu" && (
                <div
                  data-sidebar-flyout="true"
                  className="absolute left-full top-0 pl-2.5 z-[999] w-64 pointer-events-auto animate-in fade-in zoom-in-95 duration-150"
                  onMouseEnter={() => openFlyout("menu")}
                  onMouseLeave={scheduleCloseFlyout}
                >
                  <div className="bg-stone-900 border border-stone-800 rounded-2xl shadow-2xl p-2.5">
                    <div className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-3 py-1.5 border-b border-stone-800/80 mb-1">
                      Carta & Menú
                    </div>
                    <div className="space-y-0.5">
                      {canAccessTab("tab.products") && (
                        <Link
                          href="/admin/menu?tab=products"
                          onClick={(e) => {
                            e.preventDefault();
                            handleFlyoutNavigate("/admin/menu?tab=products");
                          }}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            isProductosActive
                              ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                              : "text-stone-300 hover:text-white hover:bg-stone-800"
                          }`}
                        >
                          <UtensilsCrossed size={15} className={isProductosActive ? "text-amber-400" : "text-stone-400"} />
                          <span>Productos</span>
                        </Link>
                      )}
                      {canAccessTab("tab.categories") && (
                        <Link
                          href="/admin/menu?tab=categories"
                          onClick={(e) => {
                            e.preventDefault();
                            handleFlyoutNavigate("/admin/menu?tab=categories");
                          }}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            isCategoriasActive
                              ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                              : "text-stone-300 hover:text-white hover:bg-stone-800"
                          }`}
                        >
                          <FolderTree size={15} className={isCategoriasActive ? "text-amber-400" : "text-stone-400"} />
                          <span>Categorías</span>
                        </Link>
                      )}
                      {canAccessTab("tab.menu_dia") && (
                        <Link
                          href="/admin/menu?tab=menu"
                          onClick={(e) => {
                            e.preventDefault();
                            handleFlyoutNavigate("/admin/menu?tab=menu");
                          }}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            isMenuTabActive
                              ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                              : "text-stone-300 hover:text-white hover:bg-stone-800"
                          }`}
                        >
                          <CalendarCheck size={15} className={isMenuTabActive ? "text-amber-400" : "text-stone-400"} />
                          <span>Menú del Día & Horarios</span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. FINANZAS (Acordeón Exclusivo + Popover Flotante en modo Colapsado) */}
          {canAccessTab("tab.caja") && (
            <div
              data-sidebar-flyout="true"
              className={effectivelyCollapsed ? "w-full flex justify-center relative" : "w-full"}
              onMouseEnter={() => openFlyout("finanzas")}
              onMouseLeave={scheduleCloseFlyout}
            >
              <button
                type="button"
                onClick={() => {
                  if (effectivelyCollapsed) {
                    if (flyoutCloseTimerRef.current) clearTimeout(flyoutCloseTimerRef.current);
                    setCollapsedFlyout((prev) => (prev === "finanzas" ? null : "finanzas"));
                  } else {
                    toggleSection("finanzas");
                  }
                }}
                title="Finanzas (Caja, Egresos, Informes)"
                className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                  isFinanzasSection
                    ? "bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold"
                    : "text-stone-400 hover:text-white hover:bg-stone-800/50"
                } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isFinanzasSection ? "bg-amber-500/20 text-amber-400" : "text-stone-400"
                  }`}
                >
                  <Coins size={19} />
                </div>
                {!effectivelyCollapsed && (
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

              {/* Submenú de Finanzas (Modo Expandido) */}
              {!effectivelyCollapsed && finanzasOpen && (
                <div className="pl-6 pr-1 pt-1.5 pb-1 space-y-1 animate-in fade-in slide-in-from-top-1 duration-150">
                  <Link
                    href="/admin/caja"
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                      isCajaActive && (!searchParams?.get("tab") || searchParams?.get("tab") === "dashboard")
                        ? "bg-amber-500/20 text-amber-400 font-bold border border-amber-500/20"
                        : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                    }`}
                  >
                    <Wallet size={14} className={isCajaActive && (!searchParams?.get("tab") || searchParams?.get("tab") === "dashboard") ? "text-amber-400" : "text-stone-500"} />
                    <span>Caja</span>
                  </Link>

                  <Link
                    href="/admin/caja?tab=egresos"
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                      isCajaActive && searchParams?.get("tab") === "egresos"
                        ? "bg-amber-500/20 text-amber-400 font-bold border border-amber-500/20"
                        : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                    }`}
                  >
                    <ArrowDownRight size={14} className={isCajaActive && searchParams?.get("tab") === "egresos" ? "text-amber-400" : "text-stone-500"} />
                    <span>Egresos</span>
                  </Link>

                  <Link
                    href="/admin/informes"
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                      isInformesActive
                        ? "bg-amber-500/20 text-amber-400 font-bold border border-amber-500/20"
                        : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                    }`}
                  >
                    <BarChart3 size={14} className={isInformesActive ? "text-amber-400" : "text-stone-500"} />
                    <span>Informes</span>
                  </Link>
                </div>
              )}

              {/* Flyout Flotante en Modo Colapsado */}
              {effectivelyCollapsed && collapsedFlyout === "finanzas" && (
                <div
                  data-sidebar-flyout="true"
                  className="absolute left-full top-0 pl-2.5 z-[999] w-64 pointer-events-auto animate-in fade-in zoom-in-95 duration-150"
                  onMouseEnter={() => openFlyout("finanzas")}
                  onMouseLeave={scheduleCloseFlyout}
                >
                  <div className="bg-stone-900 border border-stone-800 rounded-2xl shadow-2xl p-2.5">
                    <div className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-3 py-1.5 border-b border-stone-800/80 mb-1">
                      Finanzas
                    </div>
                    <div className="space-y-0.5">
                      <Link
                        href="/admin/caja"
                        onClick={(e) => {
                          e.preventDefault();
                          handleFlyoutNavigate("/admin/caja");
                        }}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          isCajaActive && (!searchParams?.get("tab") || searchParams?.get("tab") === "dashboard")
                            ? "bg-amber-500/20 text-amber-400 font-bold border border-amber-500/20"
                            : "text-stone-300 hover:text-white hover:bg-stone-800"
                        }`}
                      >
                        <Wallet size={15} className="text-amber-400" />
                        <span>Caja</span>
                      </Link>

                      <Link
                        href="/admin/caja?tab=egresos"
                        onClick={(e) => {
                          e.preventDefault();
                          handleFlyoutNavigate("/admin/caja?tab=egresos");
                        }}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          isCajaActive && searchParams?.get("tab") === "egresos"
                            ? "bg-amber-500/20 text-amber-400 font-bold border border-amber-500/20"
                            : "text-stone-300 hover:text-white hover:bg-stone-800"
                        }`}
                      >
                        <ArrowDownRight size={15} className="text-amber-400" />
                        <span>Egresos</span>
                      </Link>

                      <Link
                        href="/admin/informes"
                        onClick={(e) => {
                          e.preventDefault();
                          handleFlyoutNavigate("/admin/informes");
                        }}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                          isInformesActive
                            ? "bg-amber-500/20 text-amber-400 font-bold border border-amber-500/20"
                            : "text-stone-300 hover:text-white hover:bg-stone-800"
                        }`}
                      >
                        <BarChart3 size={15} className="text-amber-400" />
                        <span>Informes</span>
                      </Link>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 5. CONFIGURACIÓN (Acordeón Exclusivo + Popover Flotante en modo Colapsado) */}
          {hasAnyConfigTab && (
            <div
              data-sidebar-flyout="true"
              className={effectivelyCollapsed ? "w-full flex justify-center relative" : "w-full"}
              onMouseEnter={() => { if (effectivelyCollapsed) openFlyout("settings"); }}
              onMouseLeave={() => { if (effectivelyCollapsed) scheduleCloseFlyout(); }}
            >
              <button
                type="button"
                onClick={() => {
                  if (flyoutCloseTimerRef.current) {
                    clearTimeout(flyoutCloseTimerRef.current);
                    flyoutCloseTimerRef.current = null;
                  }
                  if (effectivelyCollapsed) {
                    setCollapsedFlyout((prev) => (prev === "settings" ? null : "settings"));
                  } else {
                    toggleSection("settings");
                  }
                }}
                title="Configuración (Negocio, Tienda Online, Personal, Mesas)"
                className={`flex items-center gap-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                  isSettingsSection
                    ? "bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold"
                    : "text-stone-400 hover:text-white hover:bg-stone-800/50"
                } ${effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"}`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isSettingsSection ? "bg-amber-500/20 text-amber-400" : "text-stone-400"
                }`}>
                  <Settings size={19} />
                </div>
                {!effectivelyCollapsed && (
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

              {/* Submenú de Configuración (Modo Expandido) */}
              {!effectivelyCollapsed && settingsOpen && (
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

                  {canAccessTab("tab.store") && (
                    <div className="flex items-center gap-1">
                      <Link
                        href="/admin/settings/store"
                        className={`flex-1 flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                          isStoreSettingsActive || isMediaActive
                            ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                            : "text-stone-400 hover:text-white hover:bg-stone-800/60"
                        }`}
                      >
                        <Store size={14} className={isStoreSettingsActive || isMediaActive ? "text-amber-400" : "text-stone-500"} />
                        <span>Tienda Online</span>
                      </Link>
                      <Link
                        href={`/t/${user?.storeSlug || storeSlug || "quebravazo"}`}
                        target="_blank"
                        title="Ver Tienda Online en pestaña nueva"
                        className="p-2 rounded-xl text-stone-400 hover:text-amber-400 hover:bg-stone-800/80 transition-colors"
                      >
                        <ExternalLink size={13} />
                      </Link>
                    </div>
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

              {/* Flyout Flotante en Modo Colapsado */}
              {effectivelyCollapsed && collapsedFlyout === "settings" && (
                <div
                  data-sidebar-flyout="true"
                  className="absolute left-full top-0 pl-2.5 z-[999] w-64 pointer-events-auto animate-in fade-in zoom-in-95 duration-150"
                  onMouseEnter={() => openFlyout("settings")}
                  onMouseLeave={scheduleCloseFlyout}
                >
                  <div className="bg-stone-900 border border-stone-800 rounded-2xl shadow-2xl p-2.5">
                    <div className="text-[10px] font-bold text-stone-400 uppercase tracking-wider px-3 py-1.5 border-b border-stone-800/80 mb-1">
                      Configuración
                    </div>
                    <div className="space-y-0.5">
                      {canAccessTab("tab.settings") && (
                        <Link
                          href="/admin/settings"
                          onClick={(e) => {
                            e.preventDefault();
                            handleFlyoutNavigate("/admin/settings");
                          }}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            isBusinessSettingsActive
                              ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                              : "text-stone-300 hover:text-white hover:bg-stone-800"
                          }`}
                        >
                          <Building2 size={15} className="text-amber-400" />
                          <span>Datos del Negocio</span>
                        </Link>
                      )}
                      {canAccessTab("tab.store") && (
                        <Link
                          href="/admin/settings/store"
                          onClick={(e) => {
                            e.preventDefault();
                            handleFlyoutNavigate("/admin/settings/store");
                          }}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            isStoreSettingsActive || isMediaActive
                              ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                              : "text-stone-300 hover:text-white hover:bg-stone-800"
                          }`}
                        >
                          <Store size={15} className="text-amber-400" />
                          <span>Tienda Online</span>
                        </Link>
                      )}
                      {canAccessTab("tab.staff") && (
                        <Link
                          href="/admin/staff"
                          onClick={(e) => {
                            e.preventDefault();
                            handleFlyoutNavigate("/admin/staff");
                          }}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            isStaffActive
                              ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                              : "text-stone-300 hover:text-white hover:bg-stone-800"
                          }`}
                        >
                          <Users size={15} className="text-amber-400" />
                          <span>Personal / Usuarios</span>
                        </Link>
                      )}
                      {canAccessTab("tab.settings") && (
                        <Link
                          href="/admin/settings/tables"
                          onClick={(e) => {
                            e.preventDefault();
                            handleFlyoutNavigate("/admin/settings/tables");
                          }}
                          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            isTablesConfigActive
                              ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/20"
                              : "text-stone-300 hover:text-white hover:bg-stone-800"
                          }`}
                        >
                          <Grid2X2 size={15} className="text-amber-400" />
                          <span>Distribución de Mesas</span>
                        </Link>
                      )}
                    </div>
                  </div>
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
                  effectivelyCollapsed ? "w-11 h-11 justify-center p-0" : "px-3.5 py-2.5 w-full"
                }`}
              >
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                  <ShieldAlert size={16} />
                </div>
                {!effectivelyCollapsed && (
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
              <div className={`absolute bottom-full mb-2 z-50 bg-stone-900 border border-stone-800 rounded-2xl shadow-2xl p-1.5 animate-in fade-in slide-from-bottom-2 duration-150 ${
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
                  href="/admin/settings"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    setSidebarOpen(false);
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    pathname.startsWith("/admin/settings") || pathname.startsWith("/admin/configuracion")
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
              fallbackLetter="A"
              className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 font-bold text-xs"
            />

            {!effectivelyCollapsed && (
              <>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-white font-semibold truncate leading-tight">
                    {user?.name || user?.email}
                  </p>
                  <p className="text-[10px] text-stone-400 font-medium truncate mt-0.5">
                    {user?.role === "owner" ? "Dueño / Propietario" : user?.role === "superadmin" ? "Super Admin" : user?.role === "staff" ? "Mesero" : user?.role === "cashier" ? "Cajero" : user?.role === "chef" ? "Cocina" : "Administrador"}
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
            <BusinessAvatar
              name={user?.name}
              email={user?.email}
              fallbackLetter="A"
              className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-black text-xs font-bold shadow-md shadow-amber-500/20"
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

        {/* ÚNICA ÁREA SCROLLEABLE */}
        <main className={`flex-1 relative ${isPosActive || isMesasActive ? "overflow-hidden p-0 pb-16 md:pb-0" : "overflow-y-auto p-3 sm:p-5 lg:p-6 xl:p-8 pb-24 md:pb-8"}`}>
          {children}
        </main>

        {/* BARRA INFERIOR NATIVA PARA MÓVIL (ADMIN / DUEÑO) */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-stone-900/95 backdrop-blur-lg border-t border-stone-800/90 px-1 py-1 flex items-center justify-around pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-2xl">
          <Link
            href="/admin"
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl transition-all ${
              pathname === "/admin"
                ? "text-amber-400 font-bold bg-amber-500/10"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            <LayoutDashboard size={18} />
            <span className="text-[10px] font-semibold">Panel</span>
          </Link>

          <Link
            href="/admin/menu"
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl transition-all ${
              pathname.startsWith("/admin/menu")
                ? "text-amber-400 font-bold bg-amber-500/10"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            <UtensilsCrossed size={18} />
            <span className="text-[10px] font-semibold">Productos</span>
          </Link>

          <Link
            href="/waiter"
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl transition-all ${
              pathname === "/waiter" || pathname.startsWith("/admin/mesas")
                ? "text-amber-400 font-bold bg-amber-500/10"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            <Utensils size={18} />
            <span className="text-[10px] font-semibold">Mesas</span>
          </Link>

          <Link
            href="/cashier"
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl transition-all ${
              pathname.startsWith("/cashier") || pathname.startsWith("/admin/caja")
                ? "text-amber-400 font-bold bg-amber-500/10"
                : "text-stone-400 hover:text-stone-200"
            }`}
          >
            <Wallet size={18} />
            <span className="text-[10px] font-semibold">Caja</span>
          </Link>

          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-stone-400 hover:text-amber-400 transition-all cursor-pointer"
          >
            <Menu size={18} />
            <span className="text-[10px] font-semibold">Menú</span>
          </button>
        </nav>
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
