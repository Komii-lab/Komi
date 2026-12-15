"use client";

import { useEffect, useState, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { subscribeToRestaurantOps } from "@/lib/realtime/restaurant-realtime";
import {
  Wallet,
  ShoppingBag,
  CheckCircle2,
  Receipt,
  Clock,
  Calendar,
  DollarSign,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  Plus,
  Minus,
  Lock,
  Unlock,
  RefreshCw,
  Search,
  Filter,
  Eye,
  AlertCircle,
  FileText,
  Printer,
  X,
  CreditCard,
  Building2,
  Users,
  ArrowLeft
} from "lucide-react";
import { useAuthStore } from "@/lib/stores/auth";
import { shouldPausePolling, IDLE_TIMEOUTS } from "@/lib/hooks/usePollingGuard";

interface CashMovement {
  id: string;
  shift_id?: string;
  type: "egreso" | "ingreso" | "adelanto";
  amount: number;
  reason: string;
  category: string;
  receipt_type?: string;
  receipt_number?: string;
  responsible: string;
  created_at: string;
}

interface RecentSale {
  id: string;
  code: string;
  time: string;
  cashier: string;
  customer: string;
  table: string;
  amount: number;
  payment_method: string;
  items: any[];
}

interface PaymentMethodSummary {
  name: string;
  key: string;
  amount: number;
  count?: number;
  percent: number;
  color: string;
}

export default function CashRegisterSection() {
  const { user } = useAuthStore();
  const searchParams = useSearchParams();
  const urlTab = searchParams?.get("tab");
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"dashboard" | "ventas" | "egresos" | "cierres">("dashboard");

  useEffect(() => {
    if (urlTab === "egresos" || urlTab === "ventas" || urlTab === "cierres") {
      setActiveTab(urlTab as any);
    } else {
      setActiveTab("dashboard");
    }
  }, [urlTab]);

  const handleGoToEgresos = (type: "egreso" | "ingreso" | "adelanto" = "egreso") => {
    setInlineType(type);
    if (type === "adelanto") {
      setInlineCategory("Adelanto a Personal");
    } else {
      setInlineCategory("Otro");
    }
    setActiveTab("egresos");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", "egresos");
      window.history.pushState({}, "", url.toString());
    }
  };

  const handleGoToCaja = () => {
    setActiveTab("dashboard");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("tab");
      window.history.pushState({}, "", url.toString());
    }
  };

  // Datos de la API
  const [isOpen, setIsOpen] = useState(false);
  const [activeShift, setActiveShift] = useState<any>(null);
  const [summary, setSummary] = useState({
    totalInCash: 0,
    initialAmount: 0,
    totalSales: 0,
    salesCount: 0,
    avgTicket: 0,
    hoursActive: 0,
    minsActive: 0,
    startTimeFormatted: "08:00 AM",
    totalEgresos: 0,
    totalAdelantos: 0,
    totalIngresos: 0,
    reservasCount: 0,
    depositosReservas: 0,
    depositosPedidos: 0,
  });
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodSummary[]>([]);
  const [egresosList, setEgresosList] = useState<CashMovement[]>([]);
  const [recentSales, setRecentSales] = useState<RecentSale[]>([]);
  const [closedShifts, setClosedShifts] = useState<any[]>([]);
  const [waiterSales, setWaiterSales] = useState<Array<{ name: string; count: number; total: number }>>([]);
  const [closeModalTab, setCloseModalTab] = useState<"arqueo" | "metodos" | "meseros">("arqueo");

  // Modales
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [selectedSale, setSelectedSale] = useState<RecentSale | null>(null);

  // Form states
  const [initialAmountInput, setInitialAmountInput] = useState("100.00");
  const [initialYapeAmountInput, setInitialYapeAmountInput] = useState("");
  const [cashierNameInput, setCashierNameInput] = useState(user?.name || "Cajero Principal");
  const [movementAmountInput, setMovementAmountInput] = useState("");
  const [movementReasonInput, setMovementReasonInput] = useState("");
  const [movementCategoryInput, setMovementCategoryInput] = useState("Insumos");
  const [countedCashInput, setCountedCashInput] = useState("");
  const [countedYapeInput, setCountedYapeInput] = useState("");
  const [closingNotesInput, setClosingNotesInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewClosedShiftModal, setViewClosedShiftModal] = useState<any | null>(null);

  // Dedicated Inline Egresos Form States (para la vista de Egresos)
  const [inlineType, setInlineType] = useState<"egreso" | "adelanto" | "ingreso">("egreso");
  const [inlineAmount, setInlineAmount] = useState("");
  const [inlineCategory, setInlineCategory] = useState("Otro");
  const [inlineReceiptType, setInlineReceiptType] = useState("Sin comprobante");
  const [inlineReceiptNumber, setInlineReceiptNumber] = useState("");
  const [inlineDetail, setInlineDetail] = useState("");
  const [historyFilter, setHistoryFilter] = useState<"todos" | "egresos" | "adelantos" | "ingresos">("todos");
  const [submittingInline, setSubmittingInline] = useState(false);

  const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || '';
  const tenantHeaders: Record<string, string> = {};
  if (tenantTarget) tenantHeaders['x-restaurant-id'] = tenantTarget;
  const tenantQs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : '';

  const fetchCashData = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/admin/cash-shift${tenantQs}`, { headers: tenantHeaders });
      const data = await res.json();

      if (data) {
        setIsOpen(data.isOpen || false);
        setActiveShift(data.activeShift || null);
        if (data.summary) setSummary(data.summary);
        if (data.paymentMethods) setPaymentMethods(data.paymentMethods);
        if (data.waiterSales) setWaiterSales(data.waiterSales);
        if (data.egresosList) setEgresosList(data.egresosList);
        if (data.recentSales) setRecentSales(data.recentSales);
        if (data.closedShifts) setClosedShifts(data.closedShifts);
      }
    } catch (e) {
      console.error("Error al cargar datos de caja:", e);
    } finally {
      setLoading(false);
    }
  };

  const computedWaiters = useMemo(() => {
    if (waiterSales && waiterSales.length > 0) return waiterSales;
    const map: Record<string, { name: string; count: number; total: number }> = {};
    recentSales.forEach((s) => {
      const w = (s.cashier || "Caja / Mostrador").trim();
      if (!map[w]) map[w] = { name: w, count: 0, total: 0 };
      map[w].count += 1;
      map[w].total += s.amount;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [waiterSales, recentSales]);

  useEffect(() => {
    fetchCashData();

    // Sincronización instantánea en tiempo real por WebSocket
    const unsubscribeOps = subscribeToRestaurantOps(tenantTarget, "*", () => {
      fetchCashData();
    });

    const interval = setInterval(() => {
      if (shouldPausePolling(IDLE_TIMEOUTS.staff)) return;
      fetchCashData();
    }, 45000);

    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        fetchCashData();
      }
    };

    const handleSettingsUpdate = () => {
      fetchCashData();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("komi_payment_methods_updated", handleSettingsUpdate);

    return () => {
      unsubscribeOps();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("komi_payment_methods_updated", handleSettingsUpdate);
    };
  }, [tenantTarget]);

  // Métodos de pago deshabilitados en configuración local
  const visiblePaymentMethods = useMemo(() => {
    const disabledKeys = new Set<string>();
    if (typeof window !== "undefined") {
      try {
        const stored =
          localStorage.getItem(`komi_payment_methods_settings_${tenantTarget}`) ||
          localStorage.getItem("komi_payment_methods_settings");
        if (stored) {
          const cfg = JSON.parse(stored);
          if (cfg.methods && Array.isArray(cfg.methods)) {
            cfg.methods.forEach((m: any) => {
              if (m.enabled === false) {
                const k = (m.id || m.key || "").toLowerCase();
                disabledKeys.add(k);
                if (k === "tarjeta" || k === "culqi") {
                  disabledKeys.add("tarjeta");
                  disabledKeys.add("culqi");
                }
              }
            });
          }
        }
      } catch {}
    }

    return paymentMethods.filter((m) => {
      const isLocallyDisabled = disabledKeys.has(m.key.toLowerCase());
      const isServerDisabled = (m as any).enabled === false;
      // Si el método está desactivado y no tiene ventas en este turno (m.amount <= 0), no mostrarlo
      if ((isLocallyDisabled || isServerDisabled) && m.amount <= 0) {
        return false;
      }
      return true;
    });
  }, [paymentMethods, tenantTarget]);

  // Handlers para acciones de caja
  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/cash-shift${tenantQs}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify({
          action: "open_shift",
          initial_amount: parseFloat(initialAmountInput) || 0,
          initial_yape_amount: parseFloat(initialYapeAmountInput) || 0,
          cashier_name: cashierNameInput,
          cashier_id: user?.uid || "",
        }),
      });
      if (res.ok) {
        setShowOpenModal(false);
        setIsOpen(true);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("komi_cash_shift_updated", { detail: { isOpen: true } }));
        }
        await fetchCashData();
      } else {
        const errJson = await res.json().catch(() => ({}));
        alert(errJson.error || "Error al abrir la caja. Por favor intenta de nuevo.");
      }
    } catch (err: any) {
      alert("Error de conexión al abrir caja: " + (err.message || "Error desconocido"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddMovement = async (type: "egreso" | "ingreso") => {
    if (!movementAmountInput || parseFloat(movementAmountInput) <= 0) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/cash-shift${tenantQs}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify({
          action: "add_movement",
          type,
          amount: parseFloat(movementAmountInput) || 0,
          reason: movementReasonInput || (type === "egreso" ? "Egreso de caja" : "Ingreso extra"),
          category: movementCategoryInput,
          responsible: user?.name || "Cajero",
        }),
      });
      if (res.ok) {
        setMovementAmountInput("");
        setMovementReasonInput("");
        await fetchCashData();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/cash-shift${tenantQs}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify({
          action: "close_shift",
          counted_cash: parseFloat(countedCashInput) || 0,
          counted_yape: countedYapeInput.trim() !== "" ? parseFloat(countedYapeInput) : undefined,
          notes: closingNotesInput,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setShowCloseModal(false);
        setCountedCashInput("");
        setCountedYapeInput("");
        setClosingNotesInput("");
        setIsOpen(false);
        setActiveShift(null);
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("komi_cash_shift_updated", { detail: { isOpen: false } }));
        }
        if (data?.closedShift) {
          setViewClosedShiftModal(data.closedShift);
        }
        await fetchCashData();
      } else {
        const errJson = await res.json().catch(() => ({}));
        alert(errJson.error || "Error al cerrar la caja. Por favor verifica los datos e intenta de nuevo.");
      }
    } catch (err: any) {
      alert("Error de conexión al cerrar caja: " + (err.message || "Error desconocido"));
    } finally {
      setSubmitting(false);
    }
  };

  // Filtrado de ventas
  const filteredSales = useMemo(() => {
    if (!searchTerm.trim()) return recentSales;
    const q = searchTerm.toLowerCase();
    return recentSales.filter(
      (s) =>
        s.code.toLowerCase().includes(q) ||
        s.customer.toLowerCase().includes(q) ||
        s.table.toLowerCase().includes(q) ||
        s.payment_method.toLowerCase().includes(q)
    );
  }, [recentSales, searchTerm]);

  // Handler para registrar movimiento desde la vista dedicada de Egresos
  const handleRegisterInline = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(inlineAmount);
    if (!parsedAmount || parsedAmount <= 0) {
      alert("Por favor ingresa un monto válido mayor a 0.");
      return;
    }
    setSubmittingInline(true);
    try {
      const res = await fetch(`/api/admin/cash-shift${tenantQs}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify({
          action: "add_movement",
          type: inlineType,
          amount: parsedAmount,
          reason:
            inlineDetail.trim() ||
            (inlineType === "adelanto"
              ? "Adelanto a personal"
              : inlineType === "ingreso"
              ? "Ingreso extra"
              : "Egreso operativo"),
          category: inlineCategory,
          receipt_type: inlineReceiptType,
          receipt_number: inlineReceiptNumber.trim(),
          responsible: user?.name || "Cajero Principal",
        }),
      });
      if (res.ok) {
        setInlineAmount("");
        setInlineDetail("");
        setInlineReceiptNumber("");
        await fetchCashData();
      } else {
        const err = await res.json();
        alert(err.error || "Error al registrar movimiento");
      }
    } catch (err) {
      console.error(err);
      alert("Ocurrió un error al registrar el movimiento.");
    } finally {
      setSubmittingInline(false);
    }
  };

  // Filtrado del historial de movimientos en la vista de Egresos
  const filteredHistory = useMemo(() => {
    if (historyFilter === "egresos") {
      return egresosList.filter((m) => m.type === "egreso");
    }
    if (historyFilter === "adelantos") {
      return egresosList.filter((m) => m.type === "adelanto");
    }
    if (historyFilter === "ingresos") {
      return egresosList.filter((m) => m.type === "ingreso");
    }
    return egresosList;
  }, [egresosList, historyFilter]);

  return (
    <div className="space-y-4 sm:space-y-6 w-full pb-12 sm:pb-16 text-stone-200">
      {/* ========================================================================= */}
      {/* 1. TOP HEADER (SIN PESTAÑAS DUPLICADAS; CONTROLADO POR EL MENÚ LATERAL)   */}
      {/* ========================================================================= */}
      {activeTab === "egresos" ? (
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-2">
          {/* Título y Selector de Caja */}
          <div>
            <div className="flex items-center gap-3 mb-1">
              <button
                type="button"
                onClick={handleGoToCaja}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-800 text-stone-300 text-xs font-semibold transition-all cursor-pointer shadow-sm"
                title="Volver al panel principal de caja"
              >
                <ArrowLeft size={13} />
                <span>Volver a Caja</span>
              </button>
              <h2 className="text-2xl font-bold text-white tracking-tight">Egresos</h2>
            </div>
            <p className="text-xs text-stone-400 mt-1">
              Egresos operativos, adelantos de personal e ingresos extras. Salen o entran de la caja abierta.
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#121721] border border-stone-800 text-xs font-semibold text-stone-300">
                <CreditCard size={14} className="text-stone-400" />
                <span>
                  Registrar en:{" "}
                  <strong className="text-white">
                    {activeShift?.cashier_name || user?.name || "Marlon Pecho"} - S/{summary.totalInCash.toFixed(2)}
                  </strong>
                </span>
              </div>
              <div className="inline-flex items-center px-3 py-1.5 rounded-xl bg-stone-900 border border-stone-800 text-xs font-mono font-bold text-stone-300">
                Efectivo S/{summary.totalInCash.toFixed(2)}
              </div>
            </div>
          </div>

          {/* Badges de Totales: EGRESOS, ADELANTOS, INGRESOS */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* BADGE 1: EGRESOS */}
            <div className="px-4 py-2.5 rounded-xl bg-[#2a1215]/80 border border-rose-900/40 min-w-[110px]">
              <span className="text-[10px] font-bold text-rose-400 uppercase tracking-wider block">EGRESOS</span>
              <span className="text-base font-black font-mono text-rose-300">
                S/ {summary.totalEgresos.toFixed(2)}
              </span>
            </div>

            {/* BADGE 2: ADELANTOS */}
            <div className="px-4 py-2.5 rounded-xl bg-[#2b1f11]/80 border border-amber-900/40 min-w-[110px]">
              <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider block">ADELANTOS</span>
              <span className="text-base font-black font-mono text-amber-300">
                S/ {summary.totalAdelantos.toFixed(2)}
              </span>
            </div>

            {/* BADGE 3: INGRESOS */}
            <div className="px-4 py-2.5 rounded-xl bg-[#0f241a]/80 border border-emerald-900/40 min-w-[110px]">
              <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">INGRESOS</span>
              <span className="text-base font-black font-mono text-emerald-300">
                S/ {summary.totalIngresos.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 pb-1">
          {/* Título y Descripción de la Sección Activa */}
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base sm:text-xl font-black text-white tracking-tight flex items-center gap-2 truncate">
                {activeTab === "cierres" && <span>Informes y Cierres de Turno</span>}
                {activeTab === "ventas" && <span>Historial de Ventas del Turno</span>}
                {activeTab === "dashboard" && <span>Control de Caja y Finanzas</span>}
              </h2>
              <span
                className={`inline-flex sm:hidden items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-bold shrink-0 ${
                  isOpen
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                    : "bg-rose-500/10 border-rose-500/30 text-rose-400"
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${isOpen ? "bg-emerald-400 animate-pulse" : "bg-rose-400"}`} />
                {isOpen ? "Abierta" : "Cerrada"}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-stone-400 mt-0.5 line-clamp-1">
              {activeTab === "cierres" && "Auditoría de turnos cerrados, arqueos y diferencias"}
              {activeTab === "ventas" && "Listado en vivo de todas las transacciones cobradas"}
              {activeTab === "dashboard" && "Monitoreo en tiempo real de efectivo en gaveta, ventas y métodos de pago"}
            </p>
          </div>

          {/* Acciones Rápidas de Caja */}
          <div className="flex items-center justify-between sm:justify-end gap-2">
            {/* Indicador de Estado en Vivo (Desktop) */}
            <div
              className={`hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold ${
                isOpen
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-400"
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${isOpen ? "bg-emerald-400 animate-pulse" : "bg-rose-400"}`} />
              <span>{isOpen ? `Caja Abierta (Desde ${summary.startTimeFormatted})` : "Caja Cerrada"}</span>
            </div>

            <button
              type="button"
              onClick={fetchCashData}
              title="Refrescar datos"
              className="p-2 sm:p-2.5 rounded-xl bg-stone-900 border border-stone-800 hover:bg-stone-800 text-stone-400 hover:text-white transition-colors"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            </button>

            {!isOpen ? (
              <button
                type="button"
                onClick={() => setShowOpenModal(true)}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 sm:py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-900/30 transition-all cursor-pointer"
              >
                <Unlock size={15} />
                <span>Abrir Caja</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCountedCashInput(summary.totalInCash.toFixed(2));
                  setCloseModalTab("arqueo");
                  setShowCloseModal(true);
                }}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3.5 py-2 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-900/30 transition-all cursor-pointer"
                title="Arqueo de efectivo y cierre del turno"
              >
                <Lock size={14} />
                <span>Cerrar Caja</span>
              </button>
            )}
          </div>
        </div>
      )}

      {activeTab === "dashboard" && (
        isOpen ? (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {/* CARD 1: TOTAL EN CAJA */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-emerald-500/40 transition-all">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[9px] sm:text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Total en Caja
              </span>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20 shrink-0">
                <Wallet size={14} />
              </div>
            </div>
            <div className="mt-2 sm:mt-3">
              <div className="text-lg sm:text-2xl lg:text-3xl font-black text-emerald-400 font-mono tracking-tight truncate">
                S/{summary.totalInCash.toFixed(2)}
              </div>
              <div className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs text-stone-400 font-mono truncate">
                Inicial: S/{summary.initialAmount.toFixed(2)}
              </div>
            </div>
          </div>

          {/* CARD 2: VENTAS TOTALES */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-amber-500/40 transition-all">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[9px] sm:text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Ventas Totales
              </span>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center border border-amber-500/20 shrink-0">
                <ShoppingBag size={14} />
              </div>
            </div>
            <div className="mt-2 sm:mt-3">
              <div className="text-lg sm:text-2xl lg:text-3xl font-black text-white font-mono tracking-tight truncate">
                S/{summary.totalSales.toFixed(2)}
              </div>
              <div className="mt-0.5 sm:mt-1 flex items-center gap-1 text-[10px] sm:text-xs text-emerald-400 font-semibold">
                <ArrowUpRight size={12} />
                <span>+15.2% vs ayer</span>
              </div>
            </div>
          </div>

          {/* CARD 3: VENTAS DE HOY */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-teal-500/40 transition-all">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[9px] sm:text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Ventas de Hoy
              </span>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-teal-500/10 text-teal-400 flex items-center justify-center border border-teal-500/20 shrink-0">
                <CheckCircle2 size={14} />
              </div>
            </div>
            <div className="mt-2 sm:mt-3">
              <div className="text-lg sm:text-2xl lg:text-3xl font-black text-teal-400 font-mono tracking-tight">
                {summary.salesCount}
              </div>
              <div className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs text-stone-400">
                0 devoluciones
              </div>
            </div>
          </div>

          {/* CARD 4: TICKET PROMEDIO */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-orange-500/40 transition-all">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[9px] sm:text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Ticket Promedio
              </span>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-orange-500/10 text-orange-400 flex items-center justify-center border border-orange-500/20 shrink-0">
                <Receipt size={14} />
              </div>
            </div>
            <div className="mt-2 sm:mt-3">
              <div className="text-lg sm:text-2xl lg:text-3xl font-black text-white font-mono tracking-tight truncate">
                S/{summary.avgTicket.toFixed(2)}
              </div>
              <div className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs text-stone-400">
                {summary.salesCount} transacciones
              </div>
            </div>
          </div>

          {/* CARD 5: TIEMPO ACTIVO */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-purple-500/40 transition-all">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[9px] sm:text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Tiempo Activo
              </span>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center border border-purple-500/20 shrink-0">
                <Clock size={14} />
              </div>
            </div>
            <div className="mt-2 sm:mt-3">
              <div className="text-lg sm:text-2xl lg:text-3xl font-black text-white font-mono tracking-tight">
                {summary.hoursActive}h {summary.minsActive}m
              </div>
              <div className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs text-stone-400">
                Desde {summary.startTimeFormatted}
              </div>
            </div>
          </div>

          {/* CARD 6: RESERVAS HOY */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-amber-500/40 transition-all">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[9px] sm:text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Reservas Hoy
              </span>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center border border-amber-500/20 shrink-0">
                <Calendar size={14} />
              </div>
            </div>
            <div className="mt-2 sm:mt-3">
              <div className="text-lg sm:text-2xl lg:text-3xl font-black text-white font-mono tracking-tight">
                {summary.reservasCount}
              </div>
              <div className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs text-rose-400">
                -12.1% vs ayer
              </div>
            </div>
          </div>

          {/* CARD 7: DEPÓSITOS RESERVAS */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-orange-500/40 transition-all">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[9px] sm:text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Depósitos Reservas
              </span>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-orange-500/10 text-orange-400 flex items-center justify-center border border-orange-500/20 shrink-0">
                <Calendar size={14} />
              </div>
            </div>
            <div className="mt-2 sm:mt-3">
              <div className="text-lg sm:text-2xl lg:text-3xl font-black text-white font-mono tracking-tight truncate">
                S/{summary.depositosReservas.toFixed(2)}
              </div>
              <div className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs text-stone-400">
                0 reservas con anticipo
              </div>
            </div>
          </div>

          {/* CARD 8: DEPÓSITOS PEDIDOS */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-orange-500/40 transition-all">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[9px] sm:text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Depósitos Pedidos
              </span>
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-orange-500/10 text-orange-400 flex items-center justify-center border border-orange-500/20 shrink-0">
                <DollarSign size={14} />
              </div>
            </div>
            <div className="mt-2 sm:mt-3">
              <div className="text-lg sm:text-2xl lg:text-3xl font-black text-orange-400 font-mono tracking-tight truncate">
                S/{summary.depositosPedidos.toFixed(2)}
              </div>
              <div className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs text-stone-400">
                0 pedidos con anticipo
              </div>
            </div>
          </div>
        </div>

        {/* COLUMNAS DE MÉTODOS DE PAGO Y EGRESOS DEL TURNO */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {/* COLUMNA IZQUIERDA: MÉTODOS DE PAGO */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4 sm:space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-stone-800 text-stone-300 flex items-center justify-center">
                <CreditCard size={16} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white tracking-tight">Métodos de Pago</h3>
                <p className="text-xs text-stone-400">Distribución de ventas por método</p>
              </div>
            </div>

            {/* Listado de Métodos con Barras de Progreso */}
            <div className="space-y-4 pt-1">
              {visiblePaymentMethods.length === 0 ? (
                <div className="py-6 text-center text-xs text-stone-500">
                  No hay métodos de pago activos con movimientos en este turno.
                </div>
              ) : (
                visiblePaymentMethods.map((method) => (
                  <div key={method.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: method.color }}
                        />
                        <span className="font-semibold text-stone-300">{method.name}</span>
                        {(method as any).enabled === false && method.amount > 0 && (
                          <span className="text-[9px] bg-stone-800 text-stone-400 px-1.5 py-0.5 rounded">
                            Desactivado
                          </span>
                        )}
                      </div>
                      <span className="font-mono font-bold text-white">
                        S/{method.amount.toFixed(2)}
                      </span>
                    </div>

                    {/* Barra de progreso */}
                    <div className="w-full h-1.5 bg-stone-800/80 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(method.percent, method.amount > 0 ? 3 : 0)}%`,
                          backgroundColor: method.color,
                        }}
                      />
                    </div>
                    <div className="text-[10px] text-stone-400 font-mono">
                      {method.percent}% del total
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* COLUMNA DERECHA: EGRESOS Y ÚLTIMAS VENTAS */}
          <div className="space-y-4 sm:space-y-6">
            {/* BLOQUE: EGRESOS Y ADELANTOS */}
            <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-4 sm:p-6 shadow-sm space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-400 flex items-center justify-center shrink-0">
                    <ArrowDownRight size={18} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white tracking-tight">Egresos y adelantos</h3>
                    <p className="text-xs text-stone-400">
                      Se registran en Finanzas → Egresos. Salen del efectivo de esta caja.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => handleGoToEgresos("egreso")}
                  className="flex-1 py-2.5 px-4 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-all text-center cursor-pointer shadow-md shadow-rose-900/30 flex items-center justify-center gap-2"
                >
                  <ArrowDownRight size={15} />
                  <span>Registrar Egreso o Adelanto</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleGoToEgresos("egreso")}
                  className="py-2.5 px-4 bg-stone-900 hover:bg-stone-800 border border-stone-700/80 text-stone-300 rounded-xl text-xs font-bold transition-all text-center cursor-pointer"
                >
                  Ver Historial
                </button>
              </div>
            </div>

            {/* BLOQUE: ÚLTIMAS VENTAS */}
            <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-white tracking-tight">Últimas Ventas</h3>
                    <span className="px-2 py-0.5 rounded-full bg-stone-800 text-stone-300 text-[10px] font-bold font-mono">
                      {recentSales.length}
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 mt-0.5">Ventas generadas en esta caja</p>
                </div>
              </div>

              {/* Lista de Ventas Recientes */}
              <div className="space-y-2 max-h-[300px] overflow-y-auto no-scrollbar pr-1">
                {recentSales.length === 0 ? (
                  <div className="py-8 text-center text-xs text-stone-500">
                    Aún no se han registrado ventas en este turno.
                  </div>
                ) : (
                  recentSales.slice(0, 7).map((sale) => (
                    <div
                      key={sale.id}
                      onClick={() => setSelectedSale(sale)}
                      className="p-3 rounded-xl bg-stone-950/60 border border-stone-800/80 hover:border-stone-700 flex items-center justify-between transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-orange-500/10 text-orange-400 flex items-center justify-center shrink-0 border border-orange-500/20">
                          <Receipt size={14} />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-white text-xs truncate group-hover:text-orange-400 transition-colors">
                            {sale.code}
                          </div>
                          <div className="text-[10px] text-stone-400 truncate flex items-center gap-1">
                            <Clock size={10} className="shrink-0" />
                            <span>{sale.time} • {sale.cashier} • {sale.table}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono font-bold text-white text-xs">
                          S/{sale.amount.toFixed(2)}
                        </div>
                        <div className="text-[10px] text-stone-400 uppercase font-medium">
                          {sale.payment_method}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </>
    ) : (
      <div className="bg-[#121721] border border-stone-800/80 rounded-3xl p-8 sm:p-12 text-center shadow-xl space-y-6 max-w-2xl mx-auto my-6 animate-in fade-in zoom-in-95 duration-200">
        <div className="w-16 h-16 rounded-3xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto shadow-inner">
          <Lock size={30} strokeWidth={2.2} />
        </div>

        <div className="space-y-2">
          <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/25">
            Turno Inactivo
          </span>
          <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            La caja se encuentra actualmente cerrada
          </h3>
          <p className="text-xs sm:text-sm text-stone-400 max-w-md mx-auto leading-relaxed">
            No hay un turno operativo abierto. Para comenzar a tomar comandas en mesas, cobrar ventas en POS y visualizar las métricas de ingresos, debes aperturar la caja.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setShowOpenModal(true)}
            className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg shadow-emerald-900/30 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
          >
            <Unlock size={16} />
            <span>Abrir Caja Ahora</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("cierres")}
            className="w-full sm:w-auto px-5 py-3 bg-stone-900 hover:bg-stone-800 border border-stone-800 text-stone-300 hover:text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <FileText size={15} />
            <span>Ver Cierres Anteriores</span>
          </button>
        </div>

        {closedShifts.length > 0 && (
          <div className="mt-6 pt-6 border-t border-stone-800/80 text-left bg-stone-950/60 p-4 rounded-2xl border border-stone-800/80">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block mb-2">
              Último Turno Cerrado
            </span>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold text-white">
                  {closedShifts[0].cashier_name || "Cajero"}
                </span>
                <span className="text-stone-400 text-[11px] block sm:inline sm:ml-2">
                  Cerrado el {closedShifts[0].closed_at ? new Date(closedShifts[0].closed_at).toLocaleDateString([], { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "Fecha no disponible"}
                </span>
              </div>
              <div className="font-mono font-black text-amber-400 text-sm">
                Ventas: S/{Number(closedShifts[0].total_sales || 0).toFixed(2)}
              </div>
            </div>
          </div>
        )}
      </div>
    ))}

      {/* ========================================================================= */}
      {/* 4. VISTA: TAB VENTAS / TRANSACCIONES COMPLETAS                            */}
      {/* ========================================================================= */}
      {activeTab === "ventas" && (
        <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">Historial de Ventas del Turno</h3>
              <p className="text-xs text-stone-400">Todas las transacciones procesadas por caja</p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
              <input
                type="text"
                placeholder="Buscar por código, cliente..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          {/* Vista Desktop (Tabla) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-800 text-[11px] uppercase tracking-wider text-stone-400 bg-stone-950/40">
                <tr>
                  <th className="py-3 px-3">Código</th>
                  <th className="py-3 px-3">Hora</th>
                  <th className="py-3 px-3">Cliente</th>
                  <th className="py-3 px-3">Canal</th>
                  <th className="py-3 px-3">Método</th>
                  <th className="py-3 px-3">Cajero</th>
                  <th className="py-3 px-3 text-right">Total</th>
                  <th className="py-3 px-3 text-center">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800/50">
                {filteredSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-stone-800/30 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-white">{sale.code}</td>
                    <td className="py-3 px-3 text-stone-400 font-mono">{sale.time}</td>
                    <td className="py-3 px-3 text-stone-300 font-medium">{sale.customer}</td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-stone-800 text-stone-300 text-[10px]">
                        {sale.table}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-bold uppercase">
                        {sale.payment_method}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-stone-400">{sale.cashier}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-white">
                      S/{sale.amount.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedSale(sale)}
                        className="p-1.5 rounded-lg hover:bg-stone-800 text-stone-400 hover:text-white transition-colors"
                      >
                        <Eye size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Vista Movil (Tarjetas táctiles sin scroll lateral) */}
          <div className="block md:hidden space-y-3">
            {filteredSales.length === 0 ? (
              <div className="py-8 text-center text-xs text-stone-500 bg-stone-950/40 rounded-xl border border-stone-800/50">
                No se encontraron ventas para este turno.
              </div>
            ) : (
              filteredSales.map((sale) => (
                <div
                  key={sale.id}
                  className="bg-stone-950/60 border border-stone-800/80 rounded-xl p-3.5 space-y-2.5 transition-colors hover:border-stone-700"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-white text-xs">{sale.code}</span>
                      <span className="text-[11px] text-stone-400 font-mono">{sale.time}</span>
                    </div>
                    <span className="font-mono font-extrabold text-amber-400 text-sm">
                      S/{sale.amount.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-stone-300 font-medium truncate max-w-[180px]">{sale.customer}</span>
                    <span className="text-stone-400 text-[11px]">{sale.cashier}</span>
                  </div>

                  <div className="pt-2 border-t border-stone-800/60 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full bg-stone-800 text-stone-300 text-[10px]">
                        {sale.table}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-bold uppercase">
                        {sale.payment_method}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSale(sale)}
                      className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white text-xs font-medium flex items-center gap-1 transition-colors"
                    >
                      <Eye size={12} />
                      <span>Ver</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. VISTA: TAB EGRESOS / ADELANTOS / INGRESOS (DISEÑO COMPLETO PROFESIONAL) */}
      {/* ========================================================================= */}
      {activeTab === "egresos" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* COLUMNA IZQUIERDA: NUEVO REGISTRO (7 cols) */}
          <div className="lg:col-span-7 bg-[#121721] border border-stone-800/80 rounded-2xl p-5 sm:p-6 shadow-sm">
            <div className="mb-5">
              <h3 className="text-base font-bold text-white tracking-tight">Nuevo registro</h3>
              <p className="text-xs text-stone-400 mt-0.5">Elige el tipo. Los campos de al lado cambian solos.</p>
            </div>

            <form onSubmit={handleRegisterInline} className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* 3 TARJETAS DE TIPO (5 cols) */}
              <div className="md:col-span-5 space-y-2.5">
                {/* TIPO 1: EGRESO */}
                <button
                  type="button"
                  onClick={() => {
                    setInlineType("egreso");
                    setInlineCategory("Otro");
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    inlineType === "egreso"
                      ? "bg-[#1f1610] border-amber-500 shadow-md shadow-amber-500/10"
                      : "bg-[#0b0e14]/60 border-stone-800/80 hover:border-stone-700 text-stone-400"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        inlineType === "egreso" ? "bg-amber-500 text-black font-bold" : "bg-stone-800 text-stone-400"
                      }`}
                    >
                      <ArrowDownRight size={15} />
                    </div>
                    <span
                      className={`text-sm font-bold ${
                        inlineType === "egreso" ? "text-white" : "text-stone-200"
                      }`}
                    >
                      Egreso
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-400 mt-2 leading-relaxed">
                    Alquiler, servicios, movilidad... Baja la utilidad.
                  </p>
                </button>

                {/* TIPO 2: ADELANTO */}
                <button
                  type="button"
                  onClick={() => {
                    setInlineType("adelanto");
                    setInlineCategory("Adelanto a Personal");
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    inlineType === "adelanto"
                      ? "bg-[#1f1610] border-amber-500 shadow-md shadow-amber-500/10"
                      : "bg-[#0b0e14]/60 border-stone-800/80 hover:border-stone-700 text-stone-400"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        inlineType === "adelanto" ? "bg-amber-500 text-black font-bold" : "bg-stone-800 text-stone-400"
                      }`}
                    >
                      <Users size={15} />
                    </div>
                    <span
                      className={`text-sm font-bold ${
                        inlineType === "adelanto" ? "text-white" : "text-stone-200"
                      }`}
                    >
                      Adelanto
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-400 mt-2 leading-relaxed">
                    Se descuenta del sueldo en Nómina. No baja la utilidad.
                  </p>
                </button>

                {/* TIPO 3: INGRESO EXTRA */}
                <button
                  type="button"
                  onClick={() => {
                    setInlineType("ingreso");
                    setInlineCategory("Otro");
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    inlineType === "ingreso"
                      ? "bg-[#1f1610] border-amber-500 shadow-md shadow-amber-500/10"
                      : "bg-[#0b0e14]/60 border-stone-800/80 hover:border-stone-700 text-stone-400"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        inlineType === "ingreso" ? "bg-amber-500 text-black font-bold" : "bg-stone-800 text-stone-400"
                      }`}
                    >
                      <ArrowUpRight size={15} />
                    </div>
                    <span
                      className={`text-sm font-bold ${
                        inlineType === "ingreso" ? "text-white" : "text-stone-200"
                      }`}
                    >
                      Ingreso extra
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-400 mt-2 leading-relaxed">
                    Vuelto, fondo o ajuste. Entra a la caja.
                  </p>
                </button>
              </div>

              {/* CAMPOS DE FORMULARIO (7 cols) */}
              <div className="md:col-span-7 space-y-4">
                {/* MONTO */}
                <div>
                  <label className="block text-[11px] font-semibold text-stone-300 mb-1.5">Monto</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={inlineAmount}
                    onChange={(e) => setInlineAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0b0e14] border border-stone-800 rounded-xl text-sm font-mono font-bold text-white placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
                  />
                </div>

                {/* CATEGORÍA */}
                <div>
                  <label className="block text-[11px] font-semibold text-stone-300 mb-1.5">Categoría</label>
                  <select
                    value={inlineCategory}
                    onChange={(e) => setInlineCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0b0e14] border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500 transition-colors"
                  >
                    {inlineType === "egreso" && (
                      <>
                        <option value="Otro">Otro</option>
                        <option value="Insumos de Cocina">Insumos de Cocina</option>
                        <option value="Alquiler">Alquiler</option>
                        <option value="Servicios (Luz/Agua/Gas)">Servicios (Luz/Agua/Gas)</option>
                        <option value="Movilidad / Flete">Movilidad / Flete</option>
                        <option value="Mantenimiento">Mantenimiento</option>
                        <option value="Limpieza">Limpieza</option>
                        <option value="Marketing / Publicidad">Marketing / Publicidad</option>
                      </>
                    )}
                    {inlineType === "adelanto" && (
                      <>
                        <option value="Adelanto a Personal">Adelanto a Personal</option>
                        <option value="Sueldo / Nómina">Sueldo / Nómina</option>
                        <option value="Préstamo corto">Préstamo corto</option>
                        <option value="Comisiones">Comisiones</option>
                        <option value="Otro">Otro</option>
                      </>
                    )}
                    {inlineType === "ingreso" && (
                      <>
                        <option value="Otro">Otro</option>
                        <option value="Fondo de caja / Sencillo">Fondo de caja / Sencillo</option>
                        <option value="Ajuste de caja">Ajuste de caja</option>
                        <option value="Vuelto devuelto">Vuelto devuelto</option>
                        <option value="Aporte de dueño">Aporte de dueño</option>
                      </>
                    )}
                  </select>
                </div>

                {/* COMPROBANTE Y N.° DE COMPROBANTE */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-300 mb-1.5">Comprobante</label>
                    <select
                      value={inlineReceiptType}
                      onChange={(e) => setInlineReceiptType(e.target.value)}
                      className="w-full px-3 py-2.5 bg-[#0b0e14] border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500 transition-colors"
                    >
                      <option value="Sin comprobante">Sin comprobante</option>
                      <option value="Boleta">Boleta</option>
                      <option value="Factura">Factura</option>
                      <option value="Recibo por honorarios">Recibo por honorarios</option>
                      <option value="Ticket / Voucher">Ticket / Voucher</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-300 mb-1.5">N.° de comprobante</label>
                    <input
                      type="text"
                      placeholder="Opcional"
                      value={inlineReceiptNumber}
                      onChange={(e) => setInlineReceiptNumber(e.target.value)}
                      className="w-full px-3 py-2.5 bg-[#0b0e14] border border-stone-800 rounded-xl text-xs text-white placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
                    />
                  </div>
                </div>

                {/* DETALLE */}
                <div>
                  <label className="block text-[11px] font-semibold text-stone-300 mb-1.5">Detalle</label>
                  <input
                    type="text"
                    required
                    placeholder={
                      inlineType === "egreso"
                        ? "Ej: pago de agua"
                        : inlineType === "adelanto"
                        ? "Ej: adelanto a Carlos"
                        : "Ej: vuelto, fondo o ajuste"
                    }
                    value={inlineDetail}
                    onChange={(e) => setInlineDetail(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0b0e14] border border-stone-800 rounded-xl text-xs text-white placeholder-stone-600 focus:outline-none focus:border-amber-500 transition-colors"
                  />
                </div>

                {/* BOTÓN REGISTRAR */}
                <button
                  type="submit"
                  disabled={submittingInline}
                  className="w-full mt-2 py-3 px-4 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 active:scale-[0.99] text-black font-extrabold text-xs rounded-xl transition-all shadow-lg shadow-orange-500/20 disabled:opacity-50 cursor-pointer"
                >
                  {submittingInline
                    ? "Registrando..."
                    : inlineType === "egreso"
                    ? "Registrar egreso"
                    : inlineType === "adelanto"
                    ? "Registrar adelanto"
                    : "Registrar ingreso extra"}
                </button>
              </div>
            </form>
          </div>

          {/* COLUMNA DERECHA: HISTORIAL (5 cols) */}
          <div className="lg:col-span-5 bg-[#121721] border border-stone-800/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white tracking-tight">Historial</h3>
                <p className="text-xs text-stone-400">Movimientos de esta caja</p>
              </div>
            </div>

            {/* FILTROS DE HISTORIAL (PILLS) */}
            <div className="flex items-center gap-1.5 bg-[#0b0e14] p-1 rounded-xl border border-stone-800/80">
              {(["todos", "egresos", "adelantos", "ingresos"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setHistoryFilter(tab)}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer ${
                    historyFilter === tab
                      ? "bg-amber-500 text-black font-bold shadow-sm"
                      : "text-stone-400 hover:text-white hover:bg-stone-800/50"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* LISTA DE MOVIMIENTOS */}
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
              {filteredHistory.length === 0 ? (
                <div className="py-14 text-center text-xs text-stone-500">
                  No hay movimientos registrados en esta categoría.
                </div>
              ) : (
                filteredHistory.map((m) => {
                  const isNegative = m.type === "egreso" || m.type === "adelanto";
                  const formattedDate = new Date(m.created_at).toLocaleDateString("es-PE", {
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                    hour12: true,
                  });
                  return (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-xl bg-[#0b0e14]/80 border border-stone-800/80 hover:border-stone-700/80 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-white truncate">{m.reason}</div>
                        <div className="text-[11px] text-stone-400 flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span>{formattedDate}</span>
                          <span>•</span>
                          <span>{m.category}</span>
                          <span>•</span>
                          <span>{m.responsible}</span>
                          {m.receipt_number && (
                            <>
                              <span>•</span>
                              <span className="text-stone-300 font-mono text-[10px]">
                                {m.receipt_type}: {m.receipt_number}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div
                        className={`font-mono font-bold text-xs shrink-0 ${
                          isNegative ? "text-rose-400" : "text-emerald-400"
                        }`}
                      >
                        {isNegative ? "S/ -" : "S/ +"}{Number(m.amount).toFixed(2)}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. VISTA: TAB HISTORIAL DE CIERRES                                        */}
      {/* ========================================================================= */}
      {activeTab === "cierres" && (
        <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
          <div>
            <h3 className="text-base font-bold text-white tracking-tight">Historial de Turnos y Arqueos</h3>
            <p className="text-xs text-stone-400">Auditoría de aperturas, cierres y cuadres de caja</p>
          </div>

          {/* Vista Desktop (Tabla) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-800 text-[11px] uppercase tracking-wider text-stone-400 bg-stone-950/40">
                <tr>
                  <th className="py-3 px-3">Turno</th>
                  <th className="py-3 px-3">Apertura</th>
                  <th className="py-3 px-3">Cierre</th>
                  <th className="py-3 px-3">Cajero</th>
                  <th className="py-3 px-3 text-right">Inicial</th>
                  <th className="py-3 px-3 text-right">Ventas Efec.</th>
                  <th className="py-3 px-3 text-right">Esperado</th>
                  <th className="py-3 px-3 text-right">Contado</th>
                  <th className="py-3 px-3 text-right">Diferencia</th>
                  <th className="py-3 px-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800/50">
                {closedShifts.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-stone-500">
                      No hay historial de turnos cerrados aún.
                    </td>
                  </tr>
                ) : (
                  closedShifts.map((c) => (
                    <tr key={c.id} className="hover:bg-stone-800/30 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-white">#{c.id.slice(-6)}</td>
                      <td className="py-3 px-3 text-stone-400 font-mono">
                        {new Date(c.opened_at).toLocaleDateString("es-PE", { day: "2-digit", month: "short" })}{" "}
                        {new Date(c.opened_at).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}
                      </td>
                      <td className="py-3 px-3 text-stone-400 font-mono">
                        {c.closed_at
                          ? new Date(c.closed_at).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })
                          : "-"}
                      </td>
                      <td className="py-3 px-3 text-stone-300">{c.cashier_name}</td>
                      <td className="py-3 px-3 text-right font-mono">S/{Number(c.initial_amount || 0).toFixed(2)}</td>
                      <td className="py-3 px-3 text-right font-mono">S/{Number(c.cash_sales || 0).toFixed(2)}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-white">
                        S/{Number(c.expected_cash || 0).toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-white">
                        S/{Number(c.counted_cash || 0).toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono">
                        <span
                          className={`font-bold ${
                            Number(c.difference || 0) === 0
                              ? "text-emerald-400"
                              : Number(c.difference || 0) > 0
                              ? "text-amber-400"
                              : "text-rose-400"
                          }`}
                        >
                          {Number(c.difference || 0) >= 0 ? "+" : ""}S/{Number(c.difference || 0).toFixed(2)}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => setViewClosedShiftModal(c)}
                          className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white text-xs font-semibold flex items-center gap-1 mx-auto transition-colors cursor-pointer"
                        >
                          <Eye size={12} />
                          <span>Ver</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Vista Movil (Tarjetas táctiles sin scroll lateral) */}
          <div className="block md:hidden space-y-3">
            {closedShifts.length === 0 ? (
              <div className="py-8 text-center text-xs text-stone-500 bg-stone-950/40 rounded-xl border border-stone-800/50">
                No hay historial de turnos cerrados aún.
              </div>
            ) : (
              closedShifts.map((c) => {
                const diff = Number(c.difference || 0);
                return (
                  <div
                    key={c.id}
                    className="bg-stone-950/60 border border-stone-800/80 rounded-xl p-3.5 space-y-2.5 transition-colors hover:border-stone-700"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-white text-xs">#{c.id.slice(-6)}</span>
                        <span className="text-xs text-stone-300 font-medium">{c.cashier_name}</span>
                      </div>
                      <span
                        className={`text-xs font-bold font-mono px-2 py-0.5 rounded-full border ${
                          diff === 0
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                            : diff > 0
                            ? "bg-amber-500/10 text-amber-400 border-amber-500/20"
                            : "bg-rose-500/10 text-rose-400 border-rose-500/20"
                        }`}
                      >
                        {diff >= 0 ? "+" : ""}S/{diff.toFixed(2)}
                      </span>
                    </div>

                    <div className="text-[11px] text-stone-400 flex items-center justify-between font-mono">
                      <span>
                        Apertura: {new Date(c.opened_at).toLocaleDateString("es-PE", { day: "2-digit", month: "short" })}{" "}
                        {new Date(c.opened_at).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                      <span>
                        Cierre:{" "}
                        {c.closed_at
                          ? new Date(c.closed_at).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })
                          : "-"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 bg-stone-900/60 p-2 rounded-lg border border-stone-800/50 text-xs">
                      <div>
                        <span className="text-[10px] text-stone-500 block uppercase">Inicial / Ventas</span>
                        <span className="text-stone-300 font-mono text-[11px]">
                          S/{Number(c.initial_amount || 0).toFixed(2)} / S/{Number(c.cash_sales || 0).toFixed(2)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-stone-500 block uppercase">Esperado / Contado</span>
                        <span className="text-white font-mono font-bold text-[11px]">
                          S/{Number(c.expected_cash || 0).toFixed(2)} / S/{Number(c.counted_cash || 0).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setViewClosedShiftModal(c)}
                        className="w-full py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Eye size={13} />
                        <span>Ver Arqueo Completo</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: APERTURA DE CAJA                                                 */}
      {/* ========================================================================= */}
      {showOpenModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-2 border-b border-stone-800">
              <div className="flex items-center gap-2">
                <Unlock className="text-emerald-400" size={20} />
                <h3 className="text-base font-bold text-white">Apertura de Turno de Caja</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowOpenModal(false)}
                className="text-stone-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleOpenShift} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-stone-300 block mb-1">
                  Monto Base Inicial en Efectivo (S/)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.10"
                    required
                    value={initialAmountInput}
                    onChange={(e) => setInitialAmountInput(e.target.value)}
                    onFocus={(e) => e.target.select()}
                    onClick={(e) => {
                      if (initialAmountInput === "100.00" || initialAmountInput === "100") {
                        e.currentTarget.select();
                      }
                    }}
                    onDoubleClick={() => setInitialAmountInput("")}
                    className="w-full px-3 py-2.5 pr-9 rounded-xl bg-stone-950 border border-stone-800 text-white font-mono text-base font-bold focus:outline-none focus:border-emerald-500"
                    placeholder="0.00"
                  />
                  {initialAmountInput && (
                    <button
                      type="button"
                      onClick={() => setInitialAmountInput("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-300 p-1 transition-colors"
                      title="Borrar monto"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-stone-500 mt-1">
                  Dinero en billetes y monedas dejado para sencillo / cambio. Haz doble clic para borrar.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-stone-300">
                    Saldo Inicial en Yape (S/)
                  </label>
                  <span className="text-[10px] text-purple-400 font-bold uppercase tracking-wider bg-purple-500/10 px-2 py-0.5 rounded-full border border-purple-500/20">
                    Opcional
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    step="0.10"
                    value={initialYapeAmountInput}
                    onChange={(e) => setInitialYapeAmountInput(e.target.value)}
                    onFocus={(e) => e.target.select()}
                    onDoubleClick={() => setInitialYapeAmountInput("")}
                    className="w-full px-3 py-2.5 pr-9 rounded-xl bg-stone-950 border border-stone-800 text-white font-mono text-base font-bold focus:outline-none focus:border-purple-500"
                    placeholder="0.00 (opcional)"
                  />
                  {initialYapeAmountInput && (
                    <button
                      type="button"
                      onClick={() => setInitialYapeAmountInput("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-300 p-1 transition-colors"
                      title="Borrar monto"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-stone-500 mt-1">
                  Saldo existente en la cuenta o billetera de Yape al iniciar el turno.
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-300 block mb-1">
                  Cajero Responsable
                </label>
                <input
                  type="text"
                  required
                  value={cashierNameInput}
                  onChange={(e) => setCashierNameInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-white text-xs font-medium focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowOpenModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all disabled:opacity-50"
                >
                  {submitting ? "Iniciando..." : "Confirmar y Abrir Caja"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Los registros de Egreso e Ingreso ahora se realizan directamente en la vista completa de Egresos */}

      {/* ========================================================================= */}
      {/* MODAL 4: ARQUEO Y CIERRE DE CAJA                                          */}
      {/* ========================================================================= */}
      {showCloseModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl max-w-2xl w-full my-auto shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Header del Modal */}
            <div className="px-5 py-4 border-b border-stone-800 flex items-center justify-between bg-stone-900/90 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                  <Lock size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    Arqueo y Cierre de Turno
                  </h3>
                  <p className="text-xs text-stone-400 flex items-center gap-2">
                    <span>Cajero: <strong className="text-stone-300">{activeShift?.cashierName || user?.name || "Cajero Principal"}</strong></span>
                    <span>•</span>
                    <span>Apertura: {activeShift?.openedAt ? new Date(activeShift.openedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Hoy"}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCloseModal(false)}
                className="text-stone-400 hover:text-white p-1 rounded-lg hover:bg-stone-800 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* KPIs Rápidos del Turno */}
            <div className="px-5 py-3 bg-stone-950/60 border-b border-stone-800 grid grid-cols-3 gap-2 shrink-0">
              <div className="p-2.5 rounded-xl bg-stone-900/80 border border-stone-800">
                <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">Total Ventas</span>
                <span className="text-base font-extrabold text-white font-mono">S/{summary.totalSales.toFixed(2)}</span>
                <span className="text-[10px] text-stone-500 block">{summary.salesCount} pedidos</span>
              </div>
              <div className="p-2.5 rounded-xl bg-stone-900/80 border border-stone-800">
                <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">Efectivo Gaveta</span>
                <span className="text-base font-extrabold text-emerald-400 font-mono">S/{summary.totalInCash.toFixed(2)}</span>
                <span className="text-[10px] text-stone-500 block">Teórico esperado</span>
              </div>
              <div className="p-2.5 rounded-xl bg-stone-900/80 border border-stone-800">
                <span className="text-[10px] uppercase font-bold text-stone-400 block tracking-wider">Medios Digitales</span>
                <span className="text-base font-extrabold text-purple-400 font-mono">
                  S/{Math.max(0, summary.totalSales - (paymentMethods.find((p) => p.key === "efectivo")?.amount || 0)).toFixed(2)}
                </span>
                <span className="text-[10px] text-stone-500 block">Yape, Plin, Tarj., etc.</span>
              </div>
            </div>

            {/* Selector de Pestañas */}
            <div className="px-5 pt-3 border-b border-stone-800 flex gap-2 shrink-0 bg-stone-900">
              <button
                type="button"
                onClick={() => setCloseModalTab("arqueo")}
                className={`pb-2.5 px-3 text-xs font-bold transition-all border-b-2 flex items-center gap-1.5 ${
                  closeModalTab === "arqueo"
                    ? "border-emerald-500 text-emerald-400"
                    : "border-transparent text-stone-400 hover:text-stone-200"
                }`}
              >
                <Wallet size={14} />
                Arqueo de Efectivo
              </button>
              <button
                type="button"
                onClick={() => setCloseModalTab("metodos")}
                className={`pb-2.5 px-3 text-xs font-bold transition-all border-b-2 flex items-center gap-1.5 ${
                  closeModalTab === "metodos"
                    ? "border-purple-500 text-purple-400"
                    : "border-transparent text-stone-400 hover:text-stone-200"
                }`}
              >
                <CreditCard size={14} />
                Métodos de Pago ({paymentMethods.length})
              </button>
              <button
                type="button"
                onClick={() => setCloseModalTab("meseros")}
                className={`pb-2.5 px-3 text-xs font-bold transition-all border-b-2 flex items-center gap-1.5 ${
                  closeModalTab === "meseros"
                    ? "border-amber-500 text-amber-400"
                    : "border-transparent text-stone-400 hover:text-stone-200"
                }`}
              >
                <Users size={14} />
                Ventas por Mesero ({computedWaiters.length})
              </button>
            </div>

            {/* Contenido scrolleable del Modal */}
            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              {/* TAB 1: ARQUEO DE EFECTIVO */}
              {closeModalTab === "arqueo" && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  {/* Desglose Matemático de Efectivo */}
                  <div className="p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-2 text-xs">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400 pb-1 border-b border-stone-800/80">
                      Balance Teórico en Gaveta (Efectivo)
                    </div>
                    <div className="flex justify-between items-center py-0.5">
                      <span className="text-stone-400">Fondo Inicial de Caja:</span>
                      <span className="font-mono text-stone-200 font-semibold">S/{summary.initialAmount.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center py-0.5">
                      <span className="text-stone-400">(+) Ventas cobradas en Efectivo:</span>
                      <span className="font-mono text-emerald-400 font-semibold">
                        + S/{(paymentMethods.find((p) => p.key === "efectivo")?.amount || 0).toFixed(2)}
                      </span>
                    </div>
                    {summary.totalIngresos > 0 && (
                      <div className="flex justify-between items-center py-0.5">
                        <span className="text-stone-400">(+) Ingresos manuales en efectivo:</span>
                        <span className="font-mono text-emerald-400 font-semibold">+ S/{summary.totalIngresos.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center py-0.5">
                      <span className="text-stone-400">(-) Egresos / Gastos de caja:</span>
                      <span className="font-mono text-rose-400 font-semibold">- S/{summary.totalEgresos.toFixed(2)}</span>
                    </div>
                    {summary.totalAdelantos > 0 && (
                      <div className="flex justify-between items-center py-0.5">
                        <span className="text-stone-400">(-) Adelantos al personal:</span>
                        <span className="font-mono text-amber-400 font-semibold">- S/{summary.totalAdelantos.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="pt-2.5 mt-1 border-t border-stone-800 flex justify-between items-center font-bold text-sm">
                      <span className="text-white">Efectivo Teórico Esperado:</span>
                      <span className="font-mono text-emerald-400 text-base">S/{summary.totalInCash.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Resumen Prominente de Ventas por Métodos de Pago */}
                  <div className="p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-3 text-xs">
                    <div className="flex items-center justify-between pb-1 border-b border-stone-800/80">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                        Resumen de Ventas por Métodos de Pago
                      </span>
                      <span className="font-mono font-bold text-amber-400 text-xs">
                        Total Ventas: S/{summary.totalSales.toFixed(2)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {paymentMethods.map((m) => (
                        <div key={m.key} className="p-2.5 rounded-lg bg-stone-900 border border-stone-800/80">
                          <div className="flex items-center justify-between text-[11px] text-stone-400">
                            <span className="font-bold capitalize">{m.name || m.key}</span>
                            <span className="text-[10px] text-stone-500">{m.count || 0} pedidos</span>
                          </div>
                          <p className="text-sm font-black font-mono text-white mt-1">
                            S/{m.amount.toFixed(2)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Balance y Control de Yape */}
                  <div className="p-4 rounded-xl bg-stone-950 border border-purple-500/20 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between pb-1 border-b border-stone-800">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-purple-400">
                        Control de Yape (Saldo y Ventas)
                      </span>
                      <span className="text-[10px] text-stone-400">
                        {paymentMethods.find((p) => p.key === "yape")?.count || 0} cobros recibidos
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2 rounded-lg bg-stone-900 border border-stone-800">
                        <span className="text-[10px] text-stone-400 block">Saldo Inicial</span>
                        <span className="font-mono font-bold text-stone-200 text-xs">
                          S/{(Number(activeShift?.initial_yape_amount) || 0).toFixed(2)}
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-stone-900 border border-stone-800">
                        <span className="text-[10px] text-stone-400 block">Ventas Yape</span>
                        <span className="font-mono font-bold text-purple-400 text-xs">
                          + S/{(paymentMethods.find((p) => p.key === "yape")?.amount || 0).toFixed(2)}
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-stone-900 border border-stone-800">
                        <span className="text-[10px] text-stone-400 block">Total Esperado</span>
                        <span className="font-mono font-bold text-emerald-400 text-xs">
                          S/{((Number(activeShift?.initial_yape_amount) || 0) + (paymentMethods.find((p) => p.key === "yape")?.amount || 0)).toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <div className="pt-1">
                      <label className="text-[11px] font-semibold text-stone-300 block mb-1">
                        Saldo Real en Yape al Cierre (Opcional)
                      </label>
                      <input
                        type="number"
                        step="0.10"
                        value={countedYapeInput}
                        onChange={(e) => setCountedYapeInput(e.target.value)}
                        placeholder={`Esperado: S/${((Number(activeShift?.initial_yape_amount) || 0) + (paymentMethods.find((p) => p.key === "yape")?.amount || 0)).toFixed(2)}`}
                        className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-800 text-white font-mono text-xs focus:outline-none focus:border-purple-500"
                      />
                    </div>
                  </div>

                  {/* Input de Efectivo Real */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-semibold text-stone-300">
                        Efectivo Físico Real Contado en Gaveta (S/)
                      </label>
                      <button
                        type="button"
                        onClick={() => setCountedCashInput(summary.totalInCash.toFixed(2))}
                        className="text-[11px] text-amber-400 hover:text-amber-300 underline font-medium cursor-pointer"
                      >
                        Copiar esperado (S/{summary.totalInCash.toFixed(2)})
                      </button>
                    </div>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500 font-mono font-bold text-sm">S/</span>
                      <input
                        type="number"
                        step="0.10"
                        required
                        value={countedCashInput}
                        onChange={(e) => setCountedCashInput(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-white font-mono text-lg font-bold focus:outline-none focus:border-emerald-500 transition-colors"
                        placeholder="0.00"
                        autoFocus
                      />
                    </div>
                  </div>

                  {/* Diagnóstico de Cuadre en Tiempo Real */}
                  {countedCashInput && (
                    <div
                      className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-bold transition-all ${
                        Math.abs(parseFloat(countedCashInput) - summary.totalInCash) < 0.05
                          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                          : parseFloat(countedCashInput) > summary.totalInCash
                          ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                          : "bg-rose-500/10 border-rose-500/30 text-rose-400"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {Math.abs(parseFloat(countedCashInput) - summary.totalInCash) < 0.05 ? (
                          <CheckCircle2 size={16} />
                        ) : (
                          <AlertCircle size={16} />
                        )}
                        <span>
                          {Math.abs(parseFloat(countedCashInput) - summary.totalInCash) < 0.05
                            ? "Caja Cuadrada Exactamente"
                            : parseFloat(countedCashInput) > summary.totalInCash
                            ? "Sobrante de Efectivo:"
                            : "Faltante de Efectivo:"}
                        </span>
                      </div>
                      <span className="font-mono text-sm">
                        {parseFloat(countedCashInput) >= summary.totalInCash ? "+" : ""}S/
                        {(parseFloat(countedCashInput) - summary.totalInCash).toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: DESGLOSE POR MÉTODOS DE PAGO */}
              {closeModalTab === "metodos" && (
                <div className="space-y-3 animate-in fade-in duration-150">
                  <div className="text-xs text-stone-400 mb-2">
                    Total recaudado por vía electrónica y física durante este turno:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {paymentMethods.map((m) => {
                      const pct = summary.totalSales > 0 ? ((m.amount / summary.totalSales) * 100).toFixed(1) : "0";
                      return (
                        <div
                          key={m.key}
                          className="p-3 rounded-xl bg-stone-950 border border-stone-800/80 flex flex-col justify-between"
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-bold text-stone-200 capitalize flex items-center gap-1.5">
                              {m.key === "efectivo" ? (
                                <Wallet size={13} className="text-emerald-400" />
                              ) : (
                                <CreditCard size={13} className="text-purple-400" />
                              )}
                              {m.name || m.key}
                            </span>
                            <span className="text-xs font-mono font-bold text-white">
                              S/{m.amount.toFixed(2)}
                            </span>
                          </div>
                          <div className="space-y-1">
                            <div className="w-full bg-stone-800 rounded-full h-1.5 overflow-hidden">
                              <div
                                className={`h-1.5 rounded-full ${
                                  m.key === "efectivo" ? "bg-emerald-500" : "bg-purple-500"
                                }`}
                                style={{ width: `${Math.min(100, Math.max(0, Number(pct)))}%` }}
                              />
                            </div>
                            <div className="flex justify-between text-[10px] text-stone-500">
                              <span>{m.count || 0} cobros</span>
                              <span>{pct}% del total</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {paymentMethods.length === 0 && (
                    <div className="p-6 text-center text-xs text-stone-500 border border-dashed border-stone-800 rounded-xl">
                      No se han registrado cobros en el turno actual.
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: VENTAS POR MESERO */}
              {closeModalTab === "meseros" && (
                <div className="space-y-3 animate-in fade-in duration-150">
                  <div className="text-xs text-stone-400 mb-2">
                    Rendimiento y volumen de ventas generado por cada miembro del personal:
                  </div>
                  {computedWaiters.length > 0 ? (
                    <div className="divide-y divide-stone-800/80 border border-stone-800 rounded-xl overflow-hidden bg-stone-950">
                      {computedWaiters.map((w, idx) => {
                        const pct = summary.totalSales > 0 ? ((w.total / summary.totalSales) * 100).toFixed(1) : "0";
                        return (
                          <div key={w.name + idx} className="p-3 flex items-center justify-between hover:bg-stone-900/40">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-xs uppercase">
                                {w.name.charAt(0) || "M"}
                              </div>
                              <div>
                                <span className="text-xs font-bold text-white block">{w.name}</span>
                                <span className="text-[11px] text-stone-400">
                                  {w.count} {w.count === 1 ? "comanda" : "comandas"} atendidas
                                </span>
                              </div>
                            </div>
                            <div className="text-right">
                              <span className="font-mono text-xs font-bold text-emerald-400 block">
                                S/{w.total.toFixed(2)}
                              </span>
                              <span className="text-[10px] text-stone-500">{pct}% de ventas</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-6 text-center text-xs text-stone-500 border border-dashed border-stone-800 rounded-xl">
                      No se registraron ventas asignadas a meseros en este turno (todas atendidas directamente en caja).
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer con Formulario de Cierre y Acciones */}
            <form onSubmit={handleCloseShift} className="p-5 border-t border-stone-800 bg-stone-900/90 space-y-3 shrink-0">
              <div>
                <label className="text-xs font-semibold text-stone-300 block mb-1">
                  Observaciones de Cierre (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={closingNotesInput}
                  onChange={(e) => setClosingNotesInput(e.target.value)}
                  placeholder="Detalles sobre novedades, diferencias o balance del turno..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white text-xs focus:outline-none focus:border-rose-500 transition-colors"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCloseModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-rose-950/40"
                >
                  <Lock size={14} />
                  {submitting ? "Cerrando turno..." : "Confirmar Cierre de Turno"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: DETALLE DE VENTA SELECCIONADA                                     */}
      {/* ========================================================================= */}
      {selectedSale && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-2 border-b border-stone-800">
              <div className="flex items-center gap-2">
                <Receipt className="text-orange-400" size={20} />
                <h3 className="text-base font-bold text-white">{selectedSale.code}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSale(null)}
                className="text-stone-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between text-stone-400">
                <span>Cliente:</span>
                <span className="font-semibold text-white">{selectedSale.customer}</span>
              </div>
              <div className="flex justify-between text-stone-400">
                <span>Canal / Mesa:</span>
                <span className="font-semibold text-white">{selectedSale.table}</span>
              </div>
              <div className="flex justify-between text-stone-400">
                <span>Método de Pago:</span>
                <span className="font-bold uppercase text-amber-400">{selectedSale.payment_method}</span>
              </div>
              <div className="flex justify-between text-stone-400">
                <span>Cajero / Atendido por:</span>
                <span className="font-semibold text-white">{selectedSale.cashier}</span>
              </div>
              <div className="flex justify-between text-stone-400">
                <span>Hora:</span>
                <span className="font-mono text-white">{selectedSale.time}</span>
              </div>

              {/* Items */}
              <div className="pt-2 border-t border-stone-800">
                <span className="font-bold text-stone-300 block mb-2">Platos y Productos:</span>
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {selectedSale.items.map((it: any, i: number) => (
                    <div key={i} className="flex justify-between text-stone-300">
                      <span>
                        {it.quantity}x {it.title}
                      </span>
                      <span className="font-mono font-bold text-white">
                        S/{((Number(it.price) || 0) * (it.quantity || 1)).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-stone-800 flex justify-between items-center text-sm font-black">
                <span className="text-white">Total Pagado:</span>
                <span className="font-mono text-emerald-400 text-lg">
                  S/{selectedSale.amount.toFixed(2)}
                </span>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedSale(null)}
                className="w-full py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold transition-all"
              >
                Cerrar Detalle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: RESUMEN DETALLADO DE TURNO CERRADO                                */}
      {/* ========================================================================= */}
      {viewClosedShiftModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl max-w-lg w-full my-auto shadow-2xl flex flex-col max-h-[92vh] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-5 py-4 border-b border-stone-800 flex items-center justify-between bg-stone-900/90 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <Receipt size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    Resumen de Cierre de Caja
                  </h3>
                  <p className="text-xs text-stone-400">
                    Cajero: <strong className="text-stone-300">{viewClosedShiftModal.cashier_name || "Cajero"}</strong> • #{viewClosedShiftModal.id?.slice(-6)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewClosedShiftModal(null)}
                className="text-stone-400 hover:text-white p-1 rounded-lg hover:bg-stone-800 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* Fechas de Turno */}
              <div className="p-3 bg-stone-950 rounded-xl border border-stone-800 flex justify-between text-stone-400">
                <div>
                  <span className="block text-[10px] uppercase font-bold text-stone-500">Apertura</span>
                  <span className="font-mono text-stone-200">
                    {viewClosedShiftModal.opened_at ? new Date(viewClosedShiftModal.opened_at).toLocaleString("es-PE") : "-"}
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-[10px] uppercase font-bold text-stone-500">Cierre</span>
                  <span className="font-mono text-stone-200">
                    {viewClosedShiftModal.closed_at ? new Date(viewClosedShiftModal.closed_at).toLocaleString("es-PE") : "-"}
                  </span>
                </div>
              </div>

              {/* Arqueo Efectivo */}
              <div className="p-3.5 bg-stone-950 rounded-xl border border-stone-800 space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 block pb-1 border-b border-stone-800">
                  Arqueo de Efectivo
                </span>
                <div className="flex justify-between text-stone-400">
                  <span>Monto Inicial Efectivo:</span>
                  <span className="font-mono font-bold text-white">S/{Number(viewClosedShiftModal.initial_amount || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-stone-400">
                  <span>Ventas en Efectivo:</span>
                  <span className="font-mono font-bold text-emerald-400">+ S/{Number(viewClosedShiftModal.cash_sales || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-stone-400">
                  <span>Efectivo Teórico Esperado:</span>
                  <span className="font-mono font-bold text-white">S/{Number(viewClosedShiftModal.expected_cash || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-stone-400">
                  <span>Efectivo Real Contado:</span>
                  <span className="font-mono font-bold text-white">S/{Number(viewClosedShiftModal.counted_cash || 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-stone-800 font-bold">
                  <span className="text-stone-300">Diferencia:</span>
                  <span className={`font-mono ${Number(viewClosedShiftModal.difference || 0) === 0 ? "text-emerald-400" : Number(viewClosedShiftModal.difference || 0) > 0 ? "text-amber-400" : "text-rose-400"}`}>
                    {Number(viewClosedShiftModal.difference || 0) >= 0 ? "+" : ""}S/{Number(viewClosedShiftModal.difference || 0).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Control de Yape si existe */}
              {(viewClosedShiftModal.initial_yape_amount !== undefined || viewClosedShiftModal.expected_yape !== undefined) && (
                <div className="p-3.5 bg-stone-950 rounded-xl border border-purple-500/20 space-y-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-purple-400 block pb-1 border-b border-stone-800">
                    Control de Yape
                  </span>
                  <div className="flex justify-between text-stone-400">
                    <span>Saldo Inicial Yape:</span>
                    <span className="font-mono font-bold text-white">S/{Number(viewClosedShiftModal.initial_yape_amount || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-stone-400">
                    <span>Ventas Yape:</span>
                    <span className="font-mono font-bold text-purple-400">+ S/{Number(viewClosedShiftModal.yape_sales || (viewClosedShiftModal.payment_methods_breakdown?.yape?.amount ?? viewClosedShiftModal.payment_methods_breakdown?.yape) || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-stone-400">
                    <span>Total Esperado en Yape:</span>
                    <span className="font-mono font-bold text-emerald-400">S/{Number(viewClosedShiftModal.expected_yape || 0).toFixed(2)}</span>
                  </div>
                </div>
              )}

              {/* Desglose por Métodos de Pago */}
              <div className="p-3.5 bg-stone-950 rounded-xl border border-stone-800 space-y-2">
                <div className="flex justify-between items-center pb-1 border-b border-stone-800">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    Desglose por Métodos de Pago
                  </span>
                  <span className="font-mono font-bold text-white">
                    Total: S/{Number(viewClosedShiftModal.total_sales || 0).toFixed(2)} ({viewClosedShiftModal.sales_count || 0} ventas)
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(viewClosedShiftModal.payment_methods_breakdown || {}).map(([key, val]: [string, any]) => {
                    const amt = typeof val === "object" ? Number(val.amount || 0) : Number(val || 0);
                    const cnt = typeof val === "object" ? val.count : null;
                    return (
                      <div key={key} className="p-2 rounded-lg bg-stone-900 border border-stone-800/80">
                        <div className="flex justify-between text-[11px] text-stone-400 capitalize">
                          <span>{key}</span>
                          {cnt !== null && <span className="text-stone-500">{cnt} ord.</span>}
                        </div>
                        <span className="font-mono font-bold text-white text-xs block mt-0.5">S/{amt.toFixed(2)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Observaciones */}
              {viewClosedShiftModal.closing_notes && (
                <div className="p-3 bg-stone-950 rounded-xl border border-stone-800 text-stone-300">
                  <span className="text-[10px] uppercase font-bold text-stone-500 block mb-0.5">Observaciones de Cierre</span>
                  <p className="italic text-xs">{viewClosedShiftModal.closing_notes}</p>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-stone-800 bg-stone-900/90 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setViewClosedShiftModal(null)}
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold transition-all cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
