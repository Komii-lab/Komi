"use client";

import { useEffect, useState, useMemo } from "react";
import { useSearchParams } from "next/navigation";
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
  Users
} from "lucide-react";
import { useAuthStore } from "@/lib/stores/auth";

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
    if (urlTab === "egresos" || urlTab === "ventas" || urlTab === "cierres" || urlTab === "dashboard") {
      setActiveTab(urlTab as any);
    }
  }, [urlTab]);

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

  // Modales
  const [showOpenModal, setShowOpenModal] = useState(false);
  const [showEgresoModal, setShowEgresoModal] = useState(false);
  const [showIngresoModal, setShowIngresoModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [selectedSale, setSelectedSale] = useState<RecentSale | null>(null);

  // Form states
  const [initialAmountInput, setInitialAmountInput] = useState("100.00");
  const [cashierNameInput, setCashierNameInput] = useState(user?.name || "Cajero Principal");
  const [movementAmountInput, setMovementAmountInput] = useState("");
  const [movementReasonInput, setMovementReasonInput] = useState("");
  const [movementCategoryInput, setMovementCategoryInput] = useState("Insumos");
  const [countedCashInput, setCountedCashInput] = useState("");
  const [closingNotesInput, setClosingNotesInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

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

  useEffect(() => {
    fetchCashData();
    const interval = setInterval(fetchCashData, 20000);

    const handleSettingsUpdate = () => {
      fetchCashData();
    };
    window.addEventListener("komi_payment_methods_updated", handleSettingsUpdate);

    return () => {
      clearInterval(interval);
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
          cashier_name: cashierNameInput,
          cashier_id: user?.uid || "",
        }),
      });
      if (res.ok) {
        setShowOpenModal(false);
        await fetchCashData();
      }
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
        setShowEgresoModal(false);
        setShowIngresoModal(false);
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
          notes: closingNotesInput,
        }),
      });
      if (res.ok) {
        setShowCloseModal(false);
        setCountedCashInput("");
        setClosingNotesInput("");
        await fetchCashData();
      }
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
    <div className="space-y-6 w-full pb-16 text-stone-200">
      {/* ========================================================================= */}
      {/* 1. TOP HEADER (SIN PESTAÑAS DUPLICADAS; CONTROLADO POR EL MENÚ LATERAL)   */}
      {/* ========================================================================= */}
      {activeTab === "egresos" ? (
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-2">
          {/* Título y Selector de Caja */}
          <div>
            <h2 className="text-2xl font-bold text-white tracking-tight">Egresos</h2>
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
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
          {/* Título y Descripción de la Sección Activa */}
          <div>
            <h2 className="text-lg sm:text-xl font-black text-white tracking-tight flex items-center gap-2">
              {activeTab === "cierres" && <span>Informes y Cierres de Turno</span>}
              {activeTab === "ventas" && <span>Historial de Ventas del Turno</span>}
              {activeTab === "dashboard" && <span>Control de Caja y Finanzas</span>}
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              {activeTab === "cierres" && "Auditoría de turnos cerrados, arqueos y diferencias"}
              {activeTab === "ventas" && "Listado en vivo de todas las transacciones cobradas"}
              {activeTab === "dashboard" && "Monitoreo en tiempo real de efectivo en gaveta, ventas y métodos de pago"}
            </p>
          </div>

          {/* Acciones Rápidas de Caja */}
          <div className="flex items-center gap-2">
            {/* Indicador de Estado en Vivo */}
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
              className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 hover:bg-stone-800 text-stone-400 hover:text-white transition-colors"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            </button>

            {!isOpen ? (
              <button
                type="button"
                onClick={() => setShowOpenModal(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-emerald-900/30 transition-all cursor-pointer"
              >
                <Unlock size={15} />
                <span>Abrir Caja</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setShowIngresoModal(true)}
                  className="flex items-center gap-1.5 px-3 py-2 bg-stone-900 hover:bg-stone-800 border border-stone-700/80 text-emerald-400 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  <Plus size={14} />
                  <span>Ingreso</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowEgresoModal(true)}
                  className="flex items-center gap-1.5 px-3 py-2 bg-stone-900 hover:bg-stone-800 border border-stone-700/80 text-rose-400 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  <Minus size={14} />
                  <span>Egreso</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCountedCashInput(summary.totalInCash.toFixed(2));
                    setShowCloseModal(true);
                  }}
                  className="flex items-center gap-2 px-3.5 py-2 bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white rounded-xl text-xs font-bold shadow-md shadow-rose-900/30 transition-all cursor-pointer"
                >
                  <Lock size={14} />
                  <span>Cerrar Caja</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. GRID PRINCIPAL DE 8 KPI CARDS (SOLO EN TAB DASHBOARD)                  */}
      {/* ========================================================================= */}
      {activeTab === "dashboard" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* CARD 1: TOTAL EN CAJA */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-emerald-500/40 transition-all">
            <div className="flex items-start justify-between">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Total en Caja
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20">
                <Wallet size={16} />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl sm:text-3xl font-black text-emerald-400 font-mono tracking-tight">
                S/{summary.totalInCash.toFixed(2)}
              </div>
              <div className="mt-1 text-xs text-stone-400 font-mono">
                Inicial: S/{summary.initialAmount.toFixed(2)}
              </div>
            </div>
          </div>

          {/* CARD 2: VENTAS TOTALES */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-blue-500/40 transition-all">
            <div className="flex items-start justify-between">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Ventas Totales
              </span>
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center border border-blue-500/20">
                <ShoppingBag size={16} />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
                S/{summary.totalSales.toFixed(2)}
              </div>
              <div className="mt-1 flex items-center gap-1 text-xs text-emerald-400 font-semibold">
                <ArrowUpRight size={13} />
                <span>+15.2% vs ayer</span>
              </div>
            </div>
          </div>

          {/* CARD 3: VENTAS DE HOY */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-teal-500/40 transition-all">
            <div className="flex items-start justify-between">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Ventas de Hoy
              </span>
              <div className="w-8 h-8 rounded-lg bg-teal-500/10 text-teal-400 flex items-center justify-center border border-teal-500/20">
                <CheckCircle2 size={16} />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl sm:text-3xl font-black text-teal-400 font-mono tracking-tight">
                {summary.salesCount}
              </div>
              <div className="mt-1 text-xs text-stone-400">
                0 devoluciones
              </div>
            </div>
          </div>

          {/* CARD 4: TICKET PROMEDIO */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-blue-500/40 transition-all">
            <div className="flex items-start justify-between">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Ticket Promedio
              </span>
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center border border-blue-500/20">
                <Receipt size={16} />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
                S/{summary.avgTicket.toFixed(2)}
              </div>
              <div className="mt-1 text-xs text-stone-400">
                {summary.salesCount} transacciones
              </div>
            </div>
          </div>

          {/* CARD 5: TIEMPO ACTIVO */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-blue-500/40 transition-all">
            <div className="flex items-start justify-between">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Tiempo Activo
              </span>
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center border border-blue-500/20">
                <Clock size={16} />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
                {summary.hoursActive}h {summary.minsActive}m
              </div>
              <div className="mt-1 text-xs text-stone-400">
                Desde {summary.startTimeFormatted}
              </div>
            </div>
          </div>

          {/* CARD 6: RESERVAS HOY */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-blue-500/40 transition-all">
            <div className="flex items-start justify-between">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Reservas Hoy
              </span>
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center border border-blue-500/20">
                <Calendar size={16} />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
                {summary.reservasCount}
              </div>
              <div className="mt-1 text-xs text-rose-400">
                -12.1% vs ayer
              </div>
            </div>
          </div>

          {/* CARD 7: DEPÓSITOS RESERVAS */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-blue-500/40 transition-all">
            <div className="flex items-start justify-between">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Depósitos Reservas
              </span>
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center border border-blue-500/20">
                <Calendar size={16} />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl sm:text-3xl font-black text-white font-mono tracking-tight">
                S/{summary.depositosReservas.toFixed(2)}
              </div>
              <div className="mt-1 text-xs text-stone-400">
                0 reservas con anticipo
              </div>
            </div>
          </div>

          {/* CARD 8: DEPÓSITOS PEDIDOS */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-sm relative overflow-hidden group hover:border-orange-500/40 transition-all">
            <div className="flex items-start justify-between">
              <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                Depósitos Pedidos
              </span>
              <div className="w-8 h-8 rounded-lg bg-orange-500/10 text-orange-400 flex items-center justify-center border border-orange-500/20">
                <DollarSign size={16} />
              </div>
            </div>
            <div className="mt-3">
              <div className="text-2xl sm:text-3xl font-black text-orange-400 font-mono tracking-tight">
                S/{summary.depositosPedidos.toFixed(2)}
              </div>
              <div className="mt-1 text-xs text-stone-400">
                0 pedidos con anticipo
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. VISTA SEGÚN TAB SELECCIONADA: DASHBOARD                                */}
      {/* ========================================================================= */}
      {activeTab === "dashboard" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* COLUMNA IZQUIERDA: MÉTODOS DE PAGO */}
          <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-6 shadow-sm space-y-6">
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
          <div className="space-y-6">
            {/* BLOQUE: EGRESOS Y ADELANTOS */}
            <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-6 shadow-sm space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center">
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

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowEgresoModal(true)}
                  className="flex-1 py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all text-center cursor-pointer shadow-md shadow-blue-900/30"
                >
                  Registrar Egreso
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("egresos")}
                  className="py-2.5 px-4 bg-stone-900 hover:bg-stone-800 border border-stone-700/80 text-stone-300 rounded-xl text-xs font-bold transition-all text-center cursor-pointer"
                >
                  Ir a Egresos
                </button>
              </div>
            </div>

            {/* BLOQUE: ÚLTIMAS VENTAS */}
            <div className="bg-[#121721] border border-stone-800/80 rounded-2xl p-6 shadow-sm space-y-4">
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
                        <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center shrink-0 border border-blue-500/20">
                          <Receipt size={14} />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-white text-xs truncate group-hover:text-blue-400 transition-colors">
                            {sale.code}
                          </div>
                          <div className="text-[10px] text-stone-400 truncate">
                            🕒 {sale.time} • {sale.cashier} • {sale.table}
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
      )}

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
                className="w-full pl-9 pr-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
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
                      <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[10px] font-bold uppercase">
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
                      ? "bg-[#131b2e] border-blue-500 shadow-md shadow-blue-900/20"
                      : "bg-[#0b0e14]/60 border-stone-800/80 hover:border-stone-700 text-stone-400"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        inlineType === "egreso" ? "bg-blue-600 text-white" : "bg-stone-800 text-stone-400"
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
                      ? "bg-[#131b2e] border-blue-500 shadow-md shadow-blue-900/20"
                      : "bg-[#0b0e14]/60 border-stone-800/80 hover:border-stone-700 text-stone-400"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        inlineType === "adelanto" ? "bg-blue-600 text-white" : "bg-stone-800 text-stone-400"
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
                      ? "bg-[#131b2e] border-blue-500 shadow-md shadow-blue-900/20"
                      : "bg-[#0b0e14]/60 border-stone-800/80 hover:border-stone-700 text-stone-400"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        inlineType === "ingreso" ? "bg-blue-600 text-white" : "bg-stone-800 text-stone-400"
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
                    className="w-full px-3.5 py-2.5 bg-[#0b0e14] border border-stone-800 rounded-xl text-sm font-mono font-bold text-white placeholder-stone-600 focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>

                {/* CATEGORÍA */}
                <div>
                  <label className="block text-[11px] font-semibold text-stone-300 mb-1.5">Categoría</label>
                  <select
                    value={inlineCategory}
                    onChange={(e) => setInlineCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#0b0e14] border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-blue-500 transition-colors"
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
                      className="w-full px-3 py-2.5 bg-[#0b0e14] border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-blue-500 transition-colors"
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
                      className="w-full px-3 py-2.5 bg-[#0b0e14] border border-stone-800 rounded-xl text-xs text-white placeholder-stone-600 focus:outline-none focus:border-blue-500 transition-colors"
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
                    className="w-full px-3.5 py-2.5 bg-[#0b0e14] border border-stone-800 rounded-xl text-xs text-white placeholder-stone-600 focus:outline-none focus:border-blue-500 transition-colors"
                  />
                </div>

                {/* BOTÓN REGISTRAR */}
                <button
                  type="submit"
                  disabled={submittingInline}
                  className="w-full mt-2 py-3 px-4 bg-blue-600 hover:bg-blue-500 active:scale-[0.99] text-white font-bold text-xs rounded-xl transition-all shadow-lg shadow-blue-900/30 disabled:opacity-50 cursor-pointer"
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
                      ? "bg-blue-600 text-white shadow-sm"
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

          <div className="overflow-x-auto">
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
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800/50">
                {closedShifts.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-stone-500">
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
                    </tr>
                  ))
                )}
              </tbody>
            </table>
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
                <input
                  type="number"
                  step="0.10"
                  required
                  value={initialAmountInput}
                  onChange={(e) => setInitialAmountInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-white font-mono text-base font-bold focus:outline-none focus:border-emerald-500"
                  placeholder="0.00"
                />
                <p className="text-[11px] text-stone-500 mt-1">
                  Dinero en billetes y monedas dejado para sencillo / cambio.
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

      {/* ========================================================================= */}
      {/* MODAL 2: REGISTRAR EGRESO DE CAJA CHICA                                   */}
      {/* ========================================================================= */}
      {showEgresoModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-2 border-b border-stone-800">
              <div className="flex items-center gap-2">
                <Minus className="text-rose-400" size={20} />
                <h3 className="text-base font-bold text-white">Registrar Egreso / Adelanto</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEgresoModal(false)}
                className="text-stone-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-stone-300 block mb-1">
                  Monto que sale de caja (S/)
                </label>
                <input
                  type="number"
                  step="0.50"
                  required
                  value={movementAmountInput}
                  onChange={(e) => setMovementAmountInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-rose-400 font-mono text-base font-bold focus:outline-none focus:border-rose-500"
                  placeholder="0.00"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-300 block mb-1">Categoría</label>
                <select
                  value={movementCategoryInput}
                  onChange={(e) => setMovementCategoryInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-white text-xs font-medium focus:outline-none focus:border-rose-500"
                >
                  <option value="Insumos">Insumos de Cocina / Bar</option>
                  <option value="Servicios">Gas / Limpieza / Servicios</option>
                  <option value="Personal">Adelanto a Personal</option>
                  <option value="Retiro">Retiro a Gerencia / Caja Fuerte</option>
                  <option value="Otros">Otros</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-300 block mb-1">
                  Motivo / Concepto
                </label>
                <input
                  type="text"
                  required
                  value={movementReasonInput}
                  onChange={(e) => setMovementReasonInput(e.target.value)}
                  placeholder="Ej. Compra de limones y hielo urgente"
                  className="w-full px-3 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-white text-xs font-medium focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowEgresoModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => handleAddMovement("egreso")}
                  disabled={submitting || !movementAmountInput}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all disabled:opacity-50"
                >
                  {submitting ? "Guardando..." : "Guardar Egreso"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: REGISTRAR INGRESO EXTRA                                          */}
      {/* ========================================================================= */}
      {showIngresoModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-2 border-b border-stone-800">
              <div className="flex items-center gap-2">
                <Plus className="text-emerald-400" size={20} />
                <h3 className="text-base font-bold text-white">Registrar Ingreso de Efectivo</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIngresoModal(false)}
                className="text-stone-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-stone-300 block mb-1">
                  Monto que ingresa (S/)
                </label>
                <input
                  type="number"
                  step="0.50"
                  required
                  value={movementAmountInput}
                  onChange={(e) => setMovementAmountInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-emerald-400 font-mono text-base font-bold focus:outline-none focus:border-emerald-500"
                  placeholder="0.00"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-300 block mb-1">
                  Motivo / Concepto
                </label>
                <input
                  type="text"
                  required
                  value={movementReasonInput}
                  onChange={(e) => setMovementReasonInput(e.target.value)}
                  placeholder="Ej. Aporte de monedas para sencillo"
                  className="w-full px-3 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-white text-xs font-medium focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowIngresoModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => handleAddMovement("ingreso")}
                  disabled={submitting || !movementAmountInput}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all disabled:opacity-50"
                >
                  {submitting ? "Guardando..." : "Guardar Ingreso"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: ARQUEO Y CIERRE DE CAJA                                          */}
      {/* ========================================================================= */}
      {showCloseModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-2 border-b border-stone-800">
              <div className="flex items-center gap-2">
                <Lock className="text-rose-400" size={20} />
                <h3 className="text-base font-bold text-white">Arqueo y Cierre de Turno</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCloseModal(false)}
                className="text-stone-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {/* Resumen del Balance de Arqueo */}
            <div className="p-4 rounded-xl bg-stone-950/80 border border-stone-800 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-stone-400">Fondo Inicial:</span>
                <span className="font-mono text-white">S/{summary.initialAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">(+) Ventas Efectivo:</span>
                <span className="font-mono text-emerald-400">
                  + S/{(paymentMethods.find((p) => p.key === "efectivo")?.amount || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">(+) Ingresos manuales:</span>
                <span className="font-mono text-emerald-400">+ S/{summary.totalIngresos.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">(-) Egresos / Gastos:</span>
                <span className="font-mono text-rose-400">- S/{summary.totalEgresos.toFixed(2)}</span>
              </div>
              {summary.totalAdelantos > 0 && (
                <div className="flex justify-between">
                  <span className="text-stone-400">(-) Adelantos al personal:</span>
                  <span className="font-mono text-amber-400">- S/{summary.totalAdelantos.toFixed(2)}</span>
                </div>
              )}
              <div className="pt-2 border-t border-stone-800 flex justify-between font-bold text-sm">
                <span className="text-white">Efectivo Esperado en Gaveta:</span>
                <span className="font-mono text-emerald-400">S/{summary.totalInCash.toFixed(2)}</span>
              </div>
            </div>

            <form onSubmit={handleCloseShift} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-stone-300 block mb-1">
                  Efectivo Real Físico Contado (S/)
                </label>
                <input
                  type="number"
                  step="0.10"
                  required
                  value={countedCashInput}
                  onChange={(e) => setCountedCashInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-stone-950 border border-stone-800 text-white font-mono text-lg font-bold focus:outline-none focus:border-blue-500"
                  placeholder="0.00"
                />
              </div>

              {/* Cálculo de Diferencia */}
              {countedCashInput && (
                <div
                  className={`p-3 rounded-xl border flex items-center justify-between text-xs font-bold ${
                    Math.abs(parseFloat(countedCashInput) - summary.totalInCash) < 0.05
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                      : parseFloat(countedCashInput) > summary.totalInCash
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                      : "bg-rose-500/10 border-rose-500/30 text-rose-400"
                  }`}
                >
                  <span>
                    {Math.abs(parseFloat(countedCashInput) - summary.totalInCash) < 0.05
                      ? "¡Cuadre Perfecto!"
                      : parseFloat(countedCashInput) > summary.totalInCash
                      ? "Sobrante de Caja:"
                      : "Faltante de Caja:"}
                  </span>
                  <span className="font-mono text-sm">
                    {parseFloat(countedCashInput) >= summary.totalInCash ? "+" : ""}S/
                    {(parseFloat(countedCashInput) - summary.totalInCash).toFixed(2)}
                  </span>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-stone-300 block mb-1">
                  Observaciones de Cierre (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={closingNotesInput}
                  onChange={(e) => setClosingNotesInput(e.target.value)}
                  placeholder="Comentarios adicionales sobre el turno..."
                  className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCloseModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-bold transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all disabled:opacity-50"
                >
                  {submitting ? "Cerrando..." : "Confirmar Cierre de Turno"}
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
                <Receipt className="text-blue-400" size={20} />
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
                <span className="font-bold uppercase text-blue-400">{selectedSale.payment_method}</span>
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
    </div>
  );
}
