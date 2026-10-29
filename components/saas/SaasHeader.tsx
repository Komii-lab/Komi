"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { 
  UtensilsCrossed, 
  Menu as MenuIcon, 
  X, 
  Smartphone, 
  ChefHat, 
  Store, 
  LayoutDashboard,
  CreditCard,
  ArrowRight, 
  LogIn, 
  ChevronDown,
  Play,
  Download,
} from "lucide-react";
import DownloadAppModal from "./DownloadAppModal";
import { pushEvent } from "@/lib/analytics";

export default function SaasHeader() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demosDropdown, setDemosDropdown] = useState(false);
  const [showDownloadModal, setShowDownloadModal] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const demoRoles = [
    {
      href: "/demos?role=admin",
      icon: LayoutDashboard,
      label: "Dueño / Admin",
      desc: "Dashboard y métricas en vivo",
      color: "bg-orange-500/20 text-orange-400",
    },
    {
      href: "/demos?role=waiter",
      icon: Smartphone,
      label: "Mesero",
      desc: "Toma de pedidos en mesa",
      color: "bg-amber-500/20 text-amber-400",
    },
    {
      href: "/demos?role=cashier",
      icon: CreditCard,
      label: "Cajero / POS",
      desc: "Cobros y cierre de caja",
      color: "bg-green-500/20 text-green-400",
    },
    {
      href: "/demos?role=chef",
      icon: ChefHat,
      label: "Cocina (KDS)",
      desc: "Despacho en tiempo real",
      color: "bg-red-500/20 text-red-400",
    },
    {
      href: "/demos?role=store",
      icon: Store,
      label: "Carta Digital QR",
      desc: "Menú y delivery propio",
      color: "bg-purple-500/20 text-purple-400",
    },
  ];

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? "bg-neutral-950/80 backdrop-blur-md border-b border-white/10 shadow-lg shadow-black/20 py-3"
          : "bg-transparent border-b border-transparent py-5"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          {/* Logo y Marca */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="relative w-11 h-11 rounded-full overflow-hidden bg-white shadow-lg shadow-orange-500/10 group-hover:scale-105 transition-transform border border-orange-500/30 shrink-0">
              <Image
                src="/logokomi.png"
                alt="Komi"
                fill
                className="object-cover scale-[1.2] object-center"
                unoptimized
                priority
              />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-white text-lg tracking-tight leading-tight">KOMI.COM</span>
              <span className="text-[11px] text-neutral-400 font-medium hidden sm:inline-block">
                Software Operativo para Restaurantes y Bares
              </span>
            </div>
          </Link>

          {/* Enlaces Desktop */}
          <nav className="hidden md:flex items-center gap-7">
            <a
              href="#modulos"
              className="text-sm font-medium text-neutral-300 hover:text-white transition-colors"
            >
              Módulos
            </a>

            {/* Dropdown Demos en Vivo → /demos */}
            <div
              className="relative"
              onMouseEnter={() => setDemosDropdown(true)}
              onMouseLeave={() => setDemosDropdown(false)}
            >
              <Link
                href="/demos"
                className="flex items-center gap-1.5 text-sm font-medium text-neutral-300 hover:text-white transition-colors py-1"
              >
                <Play className="w-3.5 h-3.5 text-orange-400 fill-orange-400" />
                <span>Demos en Vivo</span>
                <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
              </Link>

              {demosDropdown && (
                <div className="absolute top-full left-0 w-72 bg-neutral-900 border border-neutral-800 rounded-xl shadow-2xl p-2.5 space-y-0.5 animate-in fade-in zoom-in-95 duration-150">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500 px-2 pb-1.5 pt-0.5">
                    Elige un rol para ver la demo
                  </p>
                  {demoRoles.map((role) => {
                    const Icon = role.icon;
                    return (
                      <Link
                        key={role.href}
                        href={role.href}
                        onClick={() => pushEvent('demo_click', { role: role.label, location: 'header_dropdown' })}
                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-neutral-800/80 transition-colors text-neutral-300 hover:text-white"
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${role.color}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold text-white">{role.label}</p>
                          <p className="text-[11px] text-neutral-400">{role.desc}</p>
                        </div>
                      </Link>
                    );
                  })}
                  <div className="border-t border-neutral-800 pt-2 mt-1">
                    <Link
                      href="/demos"
                      onClick={() => pushEvent('demo_click', { role: 'all', location: 'header_dropdown' })}
                      className="flex items-center justify-center gap-1.5 w-full py-1.5 rounded-lg text-xs font-semibold text-orange-400 hover:bg-orange-500/10 transition-colors"
                    >
                      Ver todas las demos →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <a
              href="#tienda-online"
              className="text-sm font-medium text-neutral-300 hover:text-white transition-colors"
            >
              Tienda Online
            </a>

            <a
              href="#precios"
              className="text-sm font-medium text-neutral-300 hover:text-white transition-colors"
            >
              Planes
            </a>

            <a
              href="#faq"
              className="text-sm font-medium text-neutral-300 hover:text-white transition-colors"
            >
              FAQ
            </a>
          </nav>

          {/* Acciones Header (visibles desde tablets md en adelante) */}
          <div className="hidden md:flex items-center gap-2 lg:gap-3.5">
            <Link
              href="/login"
              className="flex items-center gap-1.5 px-3 lg:px-4 py-2 text-xs lg:text-sm font-medium text-neutral-300 hover:text-white bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 rounded-lg transition-all"
            >
              <LogIn className="w-4 h-4" />
              <span>Acceso</span>
            </Link>

            <Link
              href="/register"
              onClick={() => pushEvent('cta_click', { target: 'register', location: 'header' })}
              className="relative overflow-hidden group flex items-center gap-1.5 px-3.5 lg:px-5 py-2 text-xs lg:text-sm font-semibold text-white bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 rounded-lg shadow-lg shadow-orange-600/30 hover:shadow-orange-600/50 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              {/* Shimmer diagonal sweep en hover */}
              <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none -skew-x-12" />
              <UtensilsCrossed className="w-4 h-4 shrink-0 relative z-10" />
              <span className="whitespace-nowrap relative z-10">Registrarse</span>
              <ArrowRight className="w-3.5 h-3.5 hidden lg:inline-block relative z-10 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          {/* Acceso directo + Menú Hamburguesa Móvil */}
          <div className="flex md:hidden items-center gap-1.5">
            <Link
              href="/login"
              className="flex items-center gap-1.5 px-3 min-h-[40px] py-2 text-xs font-semibold text-neutral-200 bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 rounded-lg transition-all"
            >
              <LogIn className="w-3.5 h-3.5 text-orange-400" />
              <span>Acceso</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center text-neutral-400 hover:text-white focus:outline-none cursor-pointer"
              aria-label={mobileMenuOpen ? "Cerrar menú" : "Abrir menú"}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <MenuIcon className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Overlay de Fondo Móvil */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 md:hidden animate-in fade-in duration-200"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Menú Móvil Desplegable */}
      {mobileMenuOpen && (
        <div className="fixed inset-x-0 top-0 z-50 md:hidden bg-neutral-950/98 backdrop-blur-2xl border-b border-neutral-800 px-4 pt-4 pb-8 space-y-4 max-h-[100dvh] overflow-y-auto shadow-2xl animate-in slide-in-from-top-2 duration-200">
          {/* Header dentro del menú móvil con botón de cierre garantizado */}
          <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
            <div className="flex items-center gap-2.5">
              <div className="relative w-8 h-8 rounded-full overflow-hidden bg-white border border-orange-500/30 shrink-0">
                <Image
                  src="/logokomi.png"
                  alt="Komi"
                  fill
                  className="object-cover scale-[1.2] object-center"
                  unoptimized
                />
              </div>
              <span className="font-bold text-white text-base tracking-tight">KOMI.COM</span>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="p-2 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-300 hover:text-white hover:bg-neutral-800 cursor-pointer transition-colors"
              aria-label="Cerrar menú"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-1 pt-1">
            <a
              href="#modulos"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-base font-medium text-neutral-300 hover:text-white hover:bg-neutral-900 rounded-lg"
            >
              Módulos del Sistema
            </a>
            <Link
              href="/demos"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-base font-medium text-neutral-300 hover:text-white hover:bg-neutral-900 rounded-lg"
            >
              Demos en Vivo
            </Link>
            <a
              href="#tienda-online"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-base font-medium text-neutral-300 hover:text-white hover:bg-neutral-900 rounded-lg"
            >
              Tienda Online
            </a>
            <a
              href="#precios"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-base font-medium text-neutral-300 hover:text-white hover:bg-neutral-900 rounded-lg"
            >
              Planes &amp; Precios
            </a>
            <a
              href="#faq"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-base font-medium text-neutral-300 hover:text-white hover:bg-neutral-900 rounded-lg"
            >
              Preguntas Frecuentes
            </a>
          </div>

          <div className="border-t border-neutral-800 pt-4 space-y-2">
            <div className="text-xs font-bold text-neutral-500 uppercase tracking-wider px-3 mb-2">
              Demos por rol:
            </div>
            <div className="grid grid-cols-2 gap-2">
              {demoRoles.map((role) => {
                const Icon = role.icon;
                return (
                  <Link
                    key={role.href}
                    href={role.href}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      pushEvent('demo_click', { role: role.label, location: 'mobile_menu' });
                    }}
                    className="flex items-center gap-2 p-2 rounded-lg bg-neutral-900 border border-neutral-800"
                  >
                    <Icon className="w-4 h-4 text-neutral-400 shrink-0" />
                    <span className="text-[11px] font-medium text-neutral-200 truncate">{role.label}</span>
                  </Link>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 mt-4 pt-4 border-t border-neutral-800">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShowDownloadModal(true);
                  pushEvent('download_modal_open', { location: 'mobile_menu' });
                }}
                className="flex items-center justify-center gap-2 py-2.5 px-3 min-h-[48px] rounded-lg bg-neutral-900 border border-orange-500/40 text-sm font-semibold text-neutral-200 hover:text-white cursor-pointer"
              >
                <Download className="w-4 h-4 text-orange-400" />
                <span>Descargar App</span>
              </button>
              <Link
                href="/register"
                onClick={() => {
                  setMobileMenuOpen(false);
                  pushEvent('cta_click', { target: 'register', location: 'mobile_menu' });
                }}
                className="relative overflow-hidden group flex items-center justify-center gap-2 py-2.5 px-3 min-h-[48px] rounded-lg bg-gradient-to-r from-orange-600 to-amber-600 text-sm font-semibold text-white shadow-lg active:scale-[0.98] transition-all"
              >
                {/* Shimmer diagonal sweep en hover */}
                <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out bg-gradient-to-r from-transparent via-white/30 to-transparent pointer-events-none -skew-x-12" />
                <UtensilsCrossed className="w-4 h-4 relative z-10" />
                <span className="relative z-10">Registrarse</span>
              </Link>
            </div>
          </div>
        </div>
      )}
      <DownloadAppModal open={showDownloadModal} onClose={() => setShowDownloadModal(false)} />
    </header>
  );
}
