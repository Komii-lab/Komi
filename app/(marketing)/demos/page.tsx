"use client";

import React, { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  UtensilsCrossed,
  CreditCard,
  ChefHat,
  ShoppingBag,
  Laptop,
  Tablet,
  Smartphone,
  Maximize2,
  X,
  ArrowLeft,
} from "lucide-react";
import {
  AdminDemoView,
  WaiterDemoView,
  CashierDemoView,
  ChefDemoView,
  StorefrontDemoView,
  BusinessType,
} from "@/components/demos/DemoRoleViews";
import { pushEvent } from "@/lib/analytics";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type RoleKey = "admin" | "waiter" | "cashier" | "chef" | "store";
type DeviceKey = "laptop" | "tablet" | "mobile";

interface Role {
  key: RoleKey;
  label: string;
  sublabel: string;
  icon: React.ElementType;
  color: string;
  bgColor: string;
  borderColor: string;
}

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------
const ROLES: Role[] = [
  {
    key: "admin",
    label: "Dueño / Admin",
    sublabel: "Panel de control",
    icon: LayoutDashboard,
    color: "text-orange-400",
    bgColor: "bg-orange-500/10",
    borderColor: "border-orange-500/40",
  },
  {
    key: "waiter",
    label: "Mesero",
    sublabel: "Toma de pedidos",
    icon: UtensilsCrossed,
    color: "text-amber-400",
    bgColor: "bg-amber-500/10",
    borderColor: "border-amber-500/40",
  },
  {
    key: "cashier",
    label: "Cajero",
    sublabel: "Cobros y caja",
    icon: CreditCard,
    color: "text-green-400",
    bgColor: "bg-green-500/10",
    borderColor: "border-green-500/40",
  },
  {
    key: "chef",
    label: "Cocinero (KDS)",
    sublabel: "Despacho cocina",
    icon: ChefHat,
    color: "text-red-400",
    bgColor: "bg-red-500/10",
    borderColor: "border-red-500/40",
  },
  {
    key: "store",
    label: "Carta Digital",
    sublabel: "Menú QR / Delivery",
    icon: ShoppingBag,
    color: "text-purple-400",
    bgColor: "bg-purple-500/10",
    borderColor: "border-purple-500/40",
  },
];

const DEVICES: { key: DeviceKey; label: string; icon: React.ElementType }[] = [
  { key: "laptop", label: "Laptop", icon: Laptop },
  { key: "tablet", label: "Tablet", icon: Tablet },
  { key: "mobile", label: "Móvil", icon: Smartphone },
];

const BUSINESS_OPTIONS: { key: BusinessType; label: string; plan: string; icon: string; sub: string }[] = [
  { key: "sangucheria", label: "Sanguchería y Burgers", plan: "Starter S/79", icon: "SANGUCHE", sub: "El Bajonero" },
  { key: "cevicheria", label: "Cevichería y Restobar", plan: "Pro S/149", icon: "CEVICHE", sub: "El Arrecife Marino" },
  { key: "criollo", label: "Caldos, Criollo y Broaster", plan: "Pro S/149", icon: "CRIOLLO", sub: "El Rincón de la Gallina" },
  { key: "restobar", label: "Restobar y Grill", plan: "Pro S/149", icon: "RESTOBAR", sub: "¡Qué Bravazo!" },
];

// ---------------------------------------------------------------------------
// Demo content renderer
// ---------------------------------------------------------------------------
function DemoContent({
  role,
  compact,
  businessType = "sangucheria",
}: {
  role: RoleKey;
  compact?: boolean;
  businessType?: BusinessType;
}) {
  switch (role) {
    case "admin":
      return <AdminDemoView isCompact={compact} businessType={businessType} />;
    case "waiter":
      return <WaiterDemoView isCompact={compact} businessType={businessType} />;
    case "cashier":
      return <CashierDemoView isCompact={compact} businessType={businessType} />;
    case "chef":
      return <ChefDemoView isCompact={compact} businessType={businessType} />;
    case "store":
      return <StorefrontDemoView isCompact={compact} businessType={businessType} />;
  }
}

// ---------------------------------------------------------------------------
// Scaled screen helper
// ---------------------------------------------------------------------------
function ScaledScreen({
  naturalWidth,
  screenW,
  screenH,
  children,
}: {
  naturalWidth: number;
  screenW: number;
  screenH: number;
  children: React.ReactNode;
}) {
  const scale = screenW / naturalWidth;
  return (
    <div
      style={{ width: screenW, height: screenH, overflow: "hidden", position: "relative" }}
      className="rounded-lg bg-stone-950"
    >
      <div
        style={{
          width: naturalWidth,
          height: Math.round(screenH / scale),
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          overflow: "auto",
        }}
      >
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Window width hook for responsive frame sizing
// ---------------------------------------------------------------------------
function useWindowWidth() {
  const [width, setWidth] = useState<number>(() => (typeof window !== "undefined" ? window.innerWidth : 1200));
  useEffect(() => {
    const handleResize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);
  return width;
}

// ---------------------------------------------------------------------------
// Laptop Frame  (screen: responsive up to 860×540, renders content at 1280px wide)
// ---------------------------------------------------------------------------
function LaptopFrame({
  children,
  onExpand,
}: {
  children: React.ReactNode;
  onExpand: () => void;
}) {
  const winWidth = useWindowWidth();
  const SCREEN_W = Math.max(280, Math.min(860, winWidth - 36));
  const SCREEN_H = Math.round((SCREEN_W / 860) * 540);
  const NATURAL_W = 1280;
  const bezelW = Math.min(winWidth - 16, SCREEN_W + 24);
  const baseW = Math.min(winWidth - 8, SCREEN_W + 80);
  const footW = Math.min(SCREEN_W * 0.4, 300);

  return (
    <div className="flex flex-col items-center select-none max-w-full overflow-hidden px-1">
      {/* Screen bezel */}
      <div
        className="relative bg-stone-800 rounded-t-2xl border border-stone-600 border-b-0 p-2 shadow-2xl max-w-full"
        style={{ width: bezelW }}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-2 mb-2">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500" />
            <div className="w-3 h-3 rounded-full bg-yellow-500" />
            <div className="w-3 h-3 rounded-full bg-green-500" />
          </div>
          <div className="w-2.5 h-2.5 rounded-full bg-stone-600 border border-stone-500" />
          <button
            onClick={onExpand}
            className="flex items-center gap-1 text-xs text-stone-400 hover:text-white transition-colors bg-stone-700 hover:bg-stone-600 rounded px-2 py-0.5"
          >
            <Maximize2 className="w-3 h-3" />
            <span>Agrandar</span>
          </button>
        </div>
        <ScaledScreen naturalWidth={NATURAL_W} screenW={SCREEN_W} screenH={SCREEN_H}>
          {children}
        </ScaledScreen>
      </div>
      {/* Base */}
      <div
        className="bg-stone-700 rounded-b-lg border border-stone-600 border-t-0 max-w-full"
        style={{ width: baseW, height: 14 }}
      />
      <div
        className="bg-stone-600 rounded-b-xl max-w-full"
        style={{ width: footW, height: 7 }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tablet Frame  (screen: responsive up to 420×580, renders content at 768px wide)
// ---------------------------------------------------------------------------
function TabletFrame({
  children,
  onExpand,
}: {
  children: React.ReactNode;
  onExpand: () => void;
}) {
  const winWidth = useWindowWidth();
  const SCREEN_W = Math.max(260, Math.min(420, winWidth - 48));
  const SCREEN_H = Math.round((SCREEN_W / 420) * 580);
  const NATURAL_W = 768;
  const shellW = Math.min(winWidth - 16, SCREEN_W + 36);

  return (
    <div className="relative flex flex-col items-center select-none max-w-full px-1">
      <div
        className="relative bg-stone-800 rounded-[36px] border-[6px] border-stone-600 shadow-2xl flex flex-col items-center py-5 px-3 max-w-full"
        style={{ width: shellW, minHeight: SCREEN_H + 70 }}
      >
        {/* Camera */}
        <div className="w-2.5 h-2.5 rounded-full bg-stone-600 mb-3 shrink-0" />
        {/* Screen */}
        <ScaledScreen naturalWidth={NATURAL_W} screenW={SCREEN_W} screenH={SCREEN_H}>
          {children}
        </ScaledScreen>
        {/* Home bar */}
        <div className="w-20 h-1.5 rounded-full bg-stone-600 mt-4 shrink-0" />
      </div>
      {/* Expand button */}
      <button
        onClick={onExpand}
        className="mt-3 flex items-center gap-1.5 text-sm text-stone-400 hover:text-white transition-colors bg-stone-800 hover:bg-stone-700 border border-stone-700 rounded-lg px-3 py-1.5"
      >
        <Maximize2 className="w-4 h-4" />
        <span>Agrandar</span>
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Mobile Frame  (screen: 280×590, renders content at 640px wide)
// ---------------------------------------------------------------------------
function MobileFrame({
  children,
  onExpand,
}: {
  children: React.ReactNode;
  onExpand: () => void;
}) {
  const winWidth = useWindowWidth();
  const SCREEN_W = Math.max(240, Math.min(280, winWidth - 48));
  const SCREEN_H = Math.round((SCREEN_W / 280) * 590);
  const NATURAL_W = 640;
  const shellW = Math.min(winWidth - 16, SCREEN_W + 36);

  return (
    <div className="relative flex flex-col items-center select-none max-w-full px-1">
      <div
        className="relative bg-stone-800 rounded-[48px] border-[6px] border-stone-600 shadow-2xl flex flex-col items-center py-4 px-2 max-w-full"
        style={{ width: shellW, minHeight: SCREEN_H + 80 }}
      >
        {/* Notch */}
        <div className="w-20 h-5 rounded-b-2xl bg-stone-900 mb-3 shrink-0 flex items-center justify-center">
          <div className="w-2.5 h-2.5 rounded-full bg-stone-700" />
        </div>
        {/* Screen */}
        <ScaledScreen naturalWidth={NATURAL_W} screenW={SCREEN_W} screenH={SCREEN_H}>
          {children}
        </ScaledScreen>
        {/* Gesture bar */}
        <div className="w-16 h-1.5 rounded-full bg-stone-600 mt-4 shrink-0" />
      </div>
      {/* Expand button */}
      <button
        onClick={onExpand}
        className="mt-3 flex items-center gap-1.5 text-sm text-stone-400 hover:text-white transition-colors bg-stone-800 hover:bg-stone-700 border border-stone-700 rounded-lg px-3 py-1.5"
      >
        <Maximize2 className="w-4 h-4" />
        <span>Agrandar</span>
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Modal
// ---------------------------------------------------------------------------
function DeviceModal({
  isOpen,
  onClose,
  device,
  role,
  businessType = "sangucheria",
}: {
  isOpen: boolean;
  onClose: () => void;
  device: DeviceKey;
  role: RoleKey;
  businessType?: BusinessType;
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const winWidth = useWindowWidth();
  if (!isOpen) return null;
  const maxAvailableModalW = Math.max(260, winWidth - 36);

  // Each device: screenW/H = the modal's visible screen area, naturalW = what content renders at
  const cfg: Record<DeviceKey, {
    screenW: number; screenH: number; naturalW: number;
    bezelW: number; rounded: string; bezel: string;
  }> = {
    laptop: {
      screenW: Math.min(1100, maxAvailableModalW),
      screenH: Math.round((Math.min(1100, maxAvailableModalW) / 1100) * 660),
      naturalW: 1280,
      bezelW: Math.min(1124, maxAvailableModalW + 24),
      rounded: "rounded-2xl",
      bezel: "p-3",
    },
    tablet: {
      screenW: Math.min(560, maxAvailableModalW),
      screenH: Math.round((Math.min(560, maxAvailableModalW) / 560) * 780),
      naturalW: 768,
      bezelW: Math.min(600, maxAvailableModalW + 36),
      rounded: "rounded-[40px]",
      bezel: "p-4 sm:p-5",
    },
    mobile: {
      // Same ratio as small frame (640→186), scaled up: 640→390 (scale 0.61)
      screenW: Math.min(390, maxAvailableModalW),
      screenH: Math.round((Math.min(390, maxAvailableModalW) / 390) * 740),
      naturalW: 640,
      bezelW: Math.min(440, maxAvailableModalW + 36),
      rounded: "rounded-[52px]",
      bezel: "p-3",
    },
  };

  const c = cfg[device];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col items-center gap-3"
        onClick={(e) => e.stopPropagation()}
        style={{ maxHeight: "98vh", maxWidth: "98vw" }}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between w-full px-1">
          <div className="text-white font-semibold text-sm opacity-80 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" />
            Demo en vivo · {DEVICES.find((d) => d.key === device)?.label}
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/register"
              className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-400 text-white text-sm font-semibold px-4 py-1.5 rounded-lg transition-colors"
            >
              <UtensilsCrossed className="w-4 h-4" />
              Empezar Gratis
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar modal de demo"
              className="w-9 h-9 rounded-full bg-stone-800 hover:bg-red-500/20 hover:text-red-400 border border-stone-700 flex items-center justify-center text-stone-200 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Device shell */}
        <div
          className={`bg-stone-800 border-4 border-stone-600 shadow-2xl ${c.rounded} ${c.bezel} flex flex-col items-center`}
          style={{ width: c.bezelW, maxWidth: "96vw" }}
        >
          {/* Top bezel decoration */}
          {device === "laptop" && (
            <div className="flex items-center gap-1.5 self-start mb-2">
              <div className="w-3 h-3 rounded-full bg-red-500" />
              <div className="w-3 h-3 rounded-full bg-yellow-500" />
              <div className="w-3 h-3 rounded-full bg-green-500" />
            </div>
          )}
          {device === "tablet" && (
            <div className="w-3 h-3 rounded-full bg-stone-600 mb-3 shrink-0" />
          )}
          {device === "mobile" && (
            <div className="w-20 h-5 rounded-b-2xl bg-stone-900 mb-2 shrink-0 flex items-center justify-center">
              <div className="w-2 h-2 rounded-full bg-stone-700" />
            </div>
          )}

          {/* Screen — scaled content */}
          <ScaledScreen
            naturalWidth={c.naturalW}
            screenW={c.screenW}
            screenH={c.screenH}
          >
            <DemoContent role={role} businessType={businessType} />
          </ScaledScreen>

          {/* Bottom bezel decoration */}
          {(device === "tablet" || device === "mobile") && (
            <div className="w-16 h-1.5 rounded-full bg-stone-600 mt-3 shrink-0" />
          )}
        </div>

        {/* Laptop base */}
        {device === "laptop" && (
          <div className="flex flex-col items-center -mt-1">
            <div
              className="bg-stone-700 rounded-b-lg border-x border-b border-stone-600"
              style={{ width: c.bezelW + 40, height: 10 }}
            />
            <div
              className="bg-stone-600 rounded-b-xl"
              style={{ width: 220, height: 5 }}
            />
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="text-stone-400 hover:text-white text-xs underline cursor-pointer py-1"
        >
          Cerrar vista ampliada (o presiona ESC)
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Page Content
// ---------------------------------------------------------------------------
function DemosPageContent() {
  const searchParams = useSearchParams();
  const roleParam = searchParams.get("role") as RoleKey | null;

  const [userRole, setUserRole] = useState<RoleKey | null>(null);
  const activeRole: RoleKey = (
    roleParam && ["admin", "waiter", "cashier", "chef", "store"].includes(roleParam)
      ? (roleParam as RoleKey)
      : userRole || "admin"
  );
  const setActiveRole = (r: RoleKey) => setUserRole(r);

  const [activeDevice, setActiveDevice] = useState<DeviceKey>(() => (
    typeof window !== "undefined" && window.innerWidth < 768 ? "mobile" : "laptop"
  ));
  const [businessType, setBusinessType] = useState<BusinessType>("sangucheria");
  const [modalOpen, setModalOpen] = useState(false);

  const openModal = useCallback(() => setModalOpen(true), []);
  const closeModal = useCallback(() => setModalOpen(false), []);

  const currentRole = ROLES.find((r) => r.key === activeRole)!;

  return (
    <div className="min-h-screen bg-stone-950 text-white flex flex-col">
      {/* ------------------------------------------------------------------ */}
      {/* Top Navbar                                                          */}
      {/* ------------------------------------------------------------------ */}
      <header className="sticky top-0 z-40 bg-stone-950/90 backdrop-blur-md border-b border-stone-800 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <Image
              src="/logokomi.png"
              alt="Komi"
              width={32}
              height={32}
              className="rounded-lg"
              unoptimized
            />
            <span className="font-bold text-lg tracking-tight">Komi</span>
          </Link>
          <span className="hidden sm:block text-stone-600 text-lg">·</span>
          <span className="hidden sm:block text-stone-400 text-sm">Hub de Demos</span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-1.5 text-stone-400 hover:text-white text-sm transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Inicio</span>
          </Link>
          <Link
            href="/register"
            className="flex items-center gap-1.5 bg-orange-500 hover:bg-orange-400 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors"
          >
            <UtensilsCrossed className="w-4 h-4" />
            <span>Registrarme Gratis</span>
          </Link>
        </div>
      </header>

      {/* ------------------------------------------------------------------ */}
      {/* Body: Sidebar + Main Area                                           */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar -------------------------------------------------------- */}
        <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-stone-800 bg-stone-900/40 p-4 gap-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-stone-500 mb-1 px-1">
            Elige un Rol
          </p>
          {ROLES.map((role) => {
            const Icon = role.icon;
            const isActive = activeRole === role.key;
            return (
              <button
                key={role.key}
                onClick={() => {
                  setActiveRole(role.key);
                  pushEvent('demo_role_change', { role: role.key, role_label: role.label, location: 'demos_sidebar' });
                }}
                className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl border text-left transition-all ${
                  isActive
                    ? `${role.bgColor} ${role.borderColor} ${role.color}`
                    : "border-transparent text-stone-400 hover:bg-stone-800 hover:text-white"
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    isActive ? role.bgColor : "bg-stone-800"
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isActive ? role.color : "text-stone-500"}`} />
                </div>
                <div>
                  <p className={`text-sm font-semibold leading-tight ${isActive ? role.color : ""}`}>
                    {role.label}
                  </p>
                  <p className="text-xs text-stone-500 mt-0.5">{role.sublabel}</p>
                </div>
              </button>
            );
          })}

          <div className="mt-auto pt-4 border-t border-stone-800">
            <Link
              href="/register"
              onClick={() => pushEvent('cta_click', { target: 'register', location: 'demos_sidebar' })}
              className="flex items-center justify-center gap-2 w-full bg-orange-500 hover:bg-orange-400 text-white text-sm font-semibold py-2.5 rounded-xl transition-colors"
            >
              <UtensilsCrossed className="w-4 h-4" />
              Empezar Gratis
            </Link>
            <p className="text-center text-xs text-stone-600 mt-2">
              14 días de prueba · Sin tarjeta
            </p>
          </div>
        </aside>

        {/* Main content --------------------------------------------------- */}
        <main className="flex-1 overflow-auto p-4 lg:p-8 flex flex-col items-center gap-6">
          {/* Mobile role picker */}
          <div className="flex lg:hidden w-full gap-2 overflow-x-auto pb-1 no-scrollbar">
            {ROLES.map((role) => {
              const Icon = role.icon;
              const isActive = activeRole === role.key;
              return (
                <button
                  key={role.key}
                  onClick={() => {
                    setActiveRole(role.key);
                    pushEvent('demo_role_change', { role: role.key, role_label: role.label, location: 'demos_mobile_picker' });
                  }}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl border shrink-0 text-sm font-medium transition-all ${
                    isActive
                      ? `${role.bgColor} ${role.borderColor} ${role.color}`
                      : "border-stone-700 text-stone-400 bg-stone-900"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{role.label}</span>
                </button>
              );
            })}
          </div>

          {/* Business Archetype Switcher */}
          <div className="w-full max-w-5xl bg-stone-900/70 border border-stone-800 p-3.5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-lg">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
                <span className="text-xs font-bold uppercase tracking-wider text-orange-400">Restaurante de Ejemplo</span>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">Explora la experiencia según el giro del negocio y su plan configurado:</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {BUSINESS_OPTIONS.map((b) => {
                const isSelected = businessType === b.key;
                return (
                  <button
                    key={b.key}
                    onClick={() => {
                      setBusinessType(b.key);
                      pushEvent('demo_archetype_change', { archetype: b.key, label: b.label });
                    }}
                    className={`flex items-center gap-2 p-2 rounded-xl text-left border transition-all text-xs ${
                      isSelected
                        ? "bg-orange-500/15 border-orange-500/60 text-white font-medium shadow-sm shadow-orange-500/10"
                        : "border-stone-800 bg-stone-950/40 text-stone-400 hover:border-stone-700 hover:text-stone-200"
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center shrink-0 text-orange-400">
                      <UtensilsCrossed className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-xs">{b.sub}</p>
                      <p className="text-[10px] text-stone-400 truncate">{b.plan}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Role title */}
          <div className="w-full max-w-5xl">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${currentRole.bgColor}`}>
                <currentRole.icon className={`w-5 h-5 ${currentRole.color}`} />
              </div>
              <div>
                <h1 className="text-xl font-bold">{currentRole.label}</h1>
                <p className="text-stone-400 text-sm">{currentRole.sublabel} · Demo interactiva en tiempo real</p>
              </div>
            </div>
          </div>

          {/* Device selector */}
          <div className="flex gap-2">
            {DEVICES.map((dev) => {
              const Icon = dev.icon;
              const isActive = activeDevice === dev.key;
              return (
                <button
                  key={dev.key}
                  onClick={() => setActiveDevice(dev.key)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-medium transition-all ${
                    isActive
                      ? "bg-orange-500/10 border-orange-500/40 text-orange-400"
                      : "border-stone-700 text-stone-400 hover:border-stone-500 hover:text-stone-300"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {dev.label}
                </button>
              );
            })}
          </div>

          {/* Device frame + right panel */}
          <div className="flex flex-col xl:flex-row items-center xl:items-start justify-center gap-6 w-full">

            {/* Device frame — shrinks to its natural size */}
            <div className="flex items-center justify-center shrink-0">
              {activeDevice === "laptop" && (
                <LaptopFrame onExpand={openModal}>
                  <DemoContent role={activeRole} businessType={businessType} />
                </LaptopFrame>
              )}
              {activeDevice === "tablet" && (
                <TabletFrame onExpand={openModal}>
                  <DemoContent role={activeRole} businessType={businessType} />
                </TabletFrame>
              )}
              {activeDevice === "mobile" && (
                <MobileFrame onExpand={openModal}>
                  <DemoContent role={activeRole} businessType={businessType} />
                </MobileFrame>
              )}
            </div>

            {/* Right panel: note + CTA */}
            <div className="flex flex-col gap-4 w-full xl:w-64 shrink-0 xl:pt-8">
              {/* Disclaimer */}
              <div className="bg-stone-900/60 border border-stone-800 rounded-xl p-4">
                <p className="text-stone-400 text-xs leading-relaxed">
                  <span className="block text-stone-300 font-semibold text-sm mb-1">Datos de ejemplo</span>
                  Todos los datos mostrados son ficticios y sólo tienen fines demostrativos.
                  La demo es completamente interactiva — prueba hacer clic en los elementos.
                </p>
              </div>

              {/* CTA */}
              <div className="bg-gradient-to-b from-orange-600/10 to-orange-500/5 border border-orange-500/20 rounded-xl p-5">
                <p className="font-bold text-base mb-1 text-white">¿Te convenciste?</p>
                <p className="text-stone-400 text-xs mb-4 leading-relaxed">
                  Crea tu cuenta gratis y empieza a usar Komi hoy mismo en tu restaurante.
                </p>
                <Link
                  href="/register"
                  onClick={() => pushEvent('cta_click', { target: 'register', location: 'demos_side_panel' })}
                  className="flex items-center justify-center gap-2 bg-orange-500 hover:bg-orange-400 text-white font-semibold px-4 py-2.5 rounded-xl transition-colors text-sm w-full"
                >
                  <UtensilsCrossed className="w-4 h-4 shrink-0" />
                  <span>Crear mi Restaurante Gratis</span>
                </Link>
                <p className="text-center text-xs text-stone-600 mt-2">14 días · Sin tarjeta</p>
              </div>
            </div>

          </div>
        </main>

      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Modal                                                               */}
      {/* ------------------------------------------------------------------ */}
      <DeviceModal
        isOpen={modalOpen}
        onClose={closeModal}
        device={activeDevice}
        role={activeRole}
        businessType={businessType}
      />
    </div>
  );
}

export default function DemosPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-stone-950 flex items-center justify-center text-stone-400">Cargando demos...</div>}>
      <DemosPageContent />
    </React.Suspense>
  );
}
