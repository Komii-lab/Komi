"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useAuthStore } from "@/lib/stores/auth";
import {
  FileText,
  TrendingUp,
  Utensils,
  ArrowDownRight,
  Users,
  Scale,
  PieChart,
  BarChart3,
  Search,
  Calendar,
  Download,
  Printer,
  RefreshCw,
  DollarSign,
  ShoppingBag,
  CreditCard,
  ChevronDown,
  CheckCircle2,
  AlertCircle,
  Eye,
  X,
  ExternalLink,
  Layers,
  ArrowUpRight,
  Clock,
  Sparkles,
} from "lucide-react";

type ReportTab = "cierres" | "ventas" | "inventario" | "movimientos" | "personal" | "pnl" | "analisis";

interface OrderItem {
  product_id?: string;
  title: string;
  price: number;
  quantity: number;
  category?: string;
}

interface Order {
  id: string;
  waiter_id?: string;
  waiter_name?: string;
  table_number?: string | null;
  order_type?: "mesa" | "llevar" | "delivery";
  items: OrderItem[];
  subtotal: number;
  takeaway_charge?: number;
  total: number;
  status: string;
  payment_method?: string | null;
  payment_status: string;
  created_at: string;
  customer_name?: string;
}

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

interface ClosedShift {
  id: string;
  status: "closed";
  opened_at: string;
  closed_at: string;
  initial_amount: number;
  cashier_name: string;
  expected_cash: number;
  counted_cash: number;
  difference: number;
  cash_sales: number;
  total_sales: number;
  total_egresos: number;
  total_ingresos: number;
  closing_notes?: string;
}

export default function CentroDeReportesPage() {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<ReportTab>("cierres");
  const [loading, setLoading] = useState(true);

  // Tenant targeting
  const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || '';
  const tenantHeaders: Record<string, string> = {};
  if (tenantTarget) tenantHeaders['x-restaurant-id'] = tenantTarget;
  const tenantQs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : '';

  // Datos base
  const [orders, setOrders] = useState<Order[]>([]);
  const [closedShifts, setClosedShifts] = useState<ClosedShift[]>([]);
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [productsMeta, setProductsMeta] = useState<Map<string, { category: string }>>(new Map());

  // Fechas por defecto (Últimos 7 días)
  const [startDate, setStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split("T")[0];
  });
  const [endDate, setEndDate] = useState<string>(() => {
    return new Date().toISOString().split("T")[0];
  });

  // Filtros secundarios
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("all");
  const [selectedChannel, setSelectedChannel] = useState("all");
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("all");
  const [movementTypeFilter, setMovementTypeFilter] = useState("all");

  // Estado de generación en tabs bajo demanda
  const [generatedVentas, setGeneratedVentas] = useState(true);
  const [generatedPnL, setGeneratedPnL] = useState(true);
  const [generatedAnalisis, setGeneratedAnalisis] = useState(true);

  // Modal de Detalle de Cierre Z
  const [selectedShift, setSelectedShift] = useState<ClosedShift | null>(null);

  // Cargar datos
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ordersRes, cashShiftRes, productsRes] = await Promise.all([
        fetch(`/api/admin/orders${tenantQs}`, { headers: tenantHeaders }).then((r) => r.json()).catch(() => ({ data: [] })),
        fetch(`/api/admin/cash-shift${tenantQs}`, { headers: tenantHeaders }).then((r) => r.json()).catch(() => ({})),
        fetch(`/api/products${tenantQs}`, { headers: tenantHeaders }).then((r) => r.json()).catch(() => []),
      ]);

      const rawOrders: Order[] = ordersRes?.data || [];
      setOrders(rawOrders);

      // Turnos cerrados
      if (Array.isArray(cashShiftRes?.closedShifts)) {
        setClosedShifts(cashShiftRes.closedShifts);
      }

      // Movimientos
      const allMovs = cashShiftRes?.allMovements || cashShiftRes?.egresosList || [];
      if (Array.isArray(allMovs)) {
        setMovements(allMovs);
      }

      // Metadata de productos para categorías
      const pMap = new Map<string, { category: string }>();
      if (Array.isArray(productsRes)) {
        productsRes.forEach((p: any) => {
          const cat = p.category?.name || p.category_name || "General";
          if (p.id) pMap.set(String(p.id).toLowerCase(), { category: cat });
          if (p.title) pMap.set(p.title.trim().toLowerCase(), { category: cat });
        });
      }
      setProductsMeta(pMap);
    } catch (err) {
      console.error("Error al cargar reportes:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Rango de fechas como objetos Date
  const dateRange = useMemo(() => {
    let start = new Date();
    let end = new Date();

    if (startDate) {
      const [y, m, d] = startDate.split("-").map(Number);
      start = new Date(y, m - 1, d, 0, 0, 0, 0);
    } else {
      start = new Date(0);
    }

    if (endDate) {
      const [y, m, d] = endDate.split("-").map(Number);
      end = new Date(y, m - 1, d, 23, 59, 59, 999);
    } else {
      end = new Date();
      end.setHours(23, 59, 59, 999);
    }

    return { start, end };
  }, [startDate, endDate]);

  // Atajos rápidos de fechas
  const setQuickRange = (type: "hoy" | "ayer" | "semana" | "mes" | "mes_anterior" | "ano") => {
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];

    if (type === "hoy") {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (type === "ayer") {
      const y = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const yStr = y.toISOString().split("T")[0];
      setStartDate(yStr);
      setEndDate(yStr);
    } else if (type === "semana") {
      const s = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      setStartDate(s.toISOString().split("T")[0]);
      setEndDate(todayStr);
    } else if (type === "mes") {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(startOfMonth.toISOString().split("T")[0]);
      setEndDate(todayStr);
    } else if (type === "mes_anterior") {
      const startPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const endPrev = new Date(now.getFullYear(), now.getMonth(), 0);
      setStartDate(startPrev.toISOString().split("T")[0]);
      setEndDate(endPrev.toISOString().split("T")[0]);
    } else if (type === "ano") {
      const startYear = new Date(now.getFullYear(), 0, 1);
      setStartDate(startYear.toISOString().split("T")[0]);
      setEndDate(todayStr);
    }
  };

  // --- FILTRADO DE CIERRES Z ---
  const filteredClosedShifts = useMemo(() => {
    return closedShifts.filter((s) => {
      const cDate = new Date(s.closed_at || s.opened_at);
      if (cDate < dateRange.start || cDate > dateRange.end) return false;

      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchId = s.id?.toLowerCase().includes(q);
        const matchCashier = s.cashier_name?.toLowerCase().includes(q);
        const matchNotes = s.closing_notes?.toLowerCase().includes(q);
        if (!matchId && !matchCashier && !matchNotes) return false;
      }
      return true;
    });
  }, [closedShifts, dateRange, searchTerm]);

  // KPIs de Cierres Z (Exactamente los 4 bloques del screenshot 1)
  const cierresKpis = useMemo(() => {
    let expectedCash = 0;
    let netDifference = 0;
    let deficitCount = 0;

    filteredClosedShifts.forEach((s) => {
      expectedCash += Number(s.expected_cash) || 0;
      const diff = Number(s.difference) || 0;
      netDifference += diff;
      if (diff < -0.1) deficitCount += 1;
    });

    return {
      sessionsCount: filteredClosedShifts.length,
      expectedCash,
      netDifference,
      deficitCount,
    };
  }, [filteredClosedShifts]);

  // --- FILTRADO DE ÓRDENES / VENTAS ---
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const oDate = new Date(o.created_at);
      if (oDate < dateRange.start || oDate > dateRange.end) return false;
      if (o.status === "cancelled") return false;
      if (o.payment_status !== "paid") return false;

      if (selectedChannel !== "all") {
        const ch = o.order_type || "mesa";
        if (ch !== selectedChannel) return false;
      }

      if (selectedPaymentMethod !== "all") {
        const pm = (o.payment_method || "").toLowerCase().trim();
        if (selectedPaymentMethod === "efectivo" && !pm.includes("efectivo") && pm !== "cash") return false;
        if (selectedPaymentMethod === "yape" && !pm.includes("yape")) return false;
        if (selectedPaymentMethod === "plin" && !pm.includes("plin")) return false;
        if (selectedPaymentMethod === "tarjeta" && !pm.includes("tarjeta") && !pm.includes("pos") && !pm.includes("card")) return false;
        if (selectedPaymentMethod === "transferencia" && !pm.includes("transf")) return false;
      }

      return true;
    });
  }, [orders, dateRange, selectedChannel, selectedPaymentMethod]);

  // KPIs de Ventas
  const ventasKpis = useMemo(() => {
    let totalSales = 0;
    let cashSales = 0;
    let digitalSales = 0;
    let totalItems = 0;

    filteredOrders.forEach((o) => {
      const val = Number(o.total) || 0;
      totalSales += val;

      const pm = (o.payment_method || "").toLowerCase();
      if (pm.includes("efectivo") || pm === "cash") {
        cashSales += val;
      } else {
        digitalSales += val;
      }

      if (Array.isArray(o.items)) {
        o.items.forEach((it) => {
          totalItems += Number(it.quantity) || 1;
        });
      }
    });

    const ordersCount = filteredOrders.length;
    const avgTicket = ordersCount > 0 ? totalSales / ordersCount : 0;

    return {
      totalSales,
      ordersCount,
      avgTicket,
      cashSales,
      digitalSales,
      totalItems,
      cashPercent: totalSales > 0 ? (cashSales / totalSales) * 100 : 0,
      digitalPercent: totalSales > 0 ? (digitalSales / totalSales) * 100 : 0,
    };
  }, [filteredOrders]);

  // Ventas agrupadas por fecha
  const ventasByDay = useMemo(() => {
    const map = new Map<
      string,
      {
        dateKey: string;
        dateLabel: string;
        ordersCount: number;
        total: number;
        cash: number;
        digital: number;
      }
    >();

    filteredOrders.forEach((o) => {
      const d = new Date(o.created_at);
      const dateKey = d.toISOString().split("T")[0];
      const dateLabel = d.toLocaleDateString("es-PE", {
        weekday: "short",
        day: "numeric",
        month: "short",
      });

      const current = map.get(dateKey) || {
        dateKey,
        dateLabel,
        ordersCount: 0,
        total: 0,
        cash: 0,
        digital: 0,
      };

      const val = Number(o.total) || 0;
      current.ordersCount += 1;
      current.total += val;

      const pm = (o.payment_method || "").toLowerCase();
      if (pm.includes("efectivo") || pm === "cash") current.cash += val;
      else current.digital += val;

      map.set(dateKey, current);
    });

    return Array.from(map.values()).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [filteredOrders]);

  // Ranking de Platos (Inventario / Carta)
  const dishesRanking = useMemo(() => {
    const map = new Map<
      string,
      {
        title: string;
        category: string;
        quantity: number;
        revenue: number;
      }
    >();

    filteredOrders.forEach((o) => {
      if (!Array.isArray(o.items)) return;
      o.items.forEach((it) => {
        const title = (it.title || "Producto").trim();
        const key = title.toLowerCase();
        const qty = Number(it.quantity) || 1;
        const price = Number(it.price) || 0;
        const rev = price * qty;

        const catMeta = productsMeta.get(key) || (it.product_id ? productsMeta.get(String(it.product_id).toLowerCase()) : null);
        const category = it.category || catMeta?.category || "Carta";

        const current = map.get(key) || {
          title,
          category,
          quantity: 0,
          revenue: 0,
        };

        current.quantity += qty;
        current.revenue += rev;
        map.set(key, current);
      });
    });

    return Array.from(map.values())
      .map((p) => ({
        ...p,
        avgPrice: p.quantity > 0 ? p.revenue / p.quantity : 0,
        share: ventasKpis.totalSales > 0 ? (p.revenue / ventasKpis.totalSales) * 100 : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [filteredOrders, productsMeta, ventasKpis.totalSales]);

  // Movimientos y Egresos filtrados
  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      const mDate = new Date(m.created_at);
      if (mDate < dateRange.start || mDate > dateRange.end) return false;

      if (movementTypeFilter !== "all" && m.type !== movementTypeFilter) return false;

      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchReason = m.reason?.toLowerCase().includes(q);
        const matchResp = m.responsible?.toLowerCase().includes(q);
        const matchCat = m.category?.toLowerCase().includes(q);
        if (!matchReason && !matchResp && !matchCat) return false;
      }

      return true;
    });
  }, [movements, dateRange, movementTypeFilter, searchTerm]);

  // Métricas de Movimientos
  const movementsSummary = useMemo(() => {
    let totalEgresos = 0;
    let totalIngresos = 0;
    let totalAdelantos = 0;

    filteredMovements.forEach((m) => {
      const amt = Number(m.amount) || 0;
      if (m.type === "egreso") totalEgresos += amt;
      else if (m.type === "ingreso") totalIngresos += amt;
      else if (m.type === "adelanto") totalAdelantos += amt;
    });

    return {
      totalEgresos,
      totalIngresos,
      totalAdelantos,
      netOutflow: totalEgresos + totalAdelantos - totalIngresos,
    };
  }, [filteredMovements]);

  // Personal y Mozos
  const waitersBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        waiter: string;
        count: number;
        revenue: number;
      }
    >();

    filteredOrders.forEach((o) => {
      const w = o.waiter_name?.trim() || "Caja Principal";
      const val = Number(o.total) || 0;

      const current = map.get(w) || { waiter: w, count: 0, revenue: 0 };
      current.count += 1;
      current.revenue += val;
      map.set(w, current);
    });

    return Array.from(map.values())
      .map((w) => ({
        ...w,
        share: ventasKpis.totalSales > 0 ? (w.revenue / ventasKpis.totalSales) * 100 : 0,
        avgTicket: w.count > 0 ? w.revenue / w.count : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [filteredOrders, ventasKpis.totalSales]);

  // P&L / Estado de Resultados
  const pnlData = useMemo(() => {
    const revenue = ventasKpis.totalSales;
    const expenses = movementsSummary.totalEgresos;
    const salaryAdvances = movementsSummary.totalAdelantos;
    const otherIncomes = movementsSummary.totalIngresos;

    const netProfit = revenue + otherIncomes - expenses - salaryAdvances;
    const margin = revenue > 0 ? (netProfit / revenue) * 100 : 0;

    return {
      revenue,
      expenses,
      salaryAdvances,
      otherIncomes,
      netProfit,
      margin,
    };
  }, [ventasKpis.totalSales, movementsSummary]);

  // Exportar a CSV según tab
  const exportTabCSV = (filename: string, rows: string[]) => {
    const csvContent = "\uFEFF" + rows.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${filename}_${startDate}_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportCierresCSV = () => {
    const rows = [
      "ID Sesión;Fecha Cierre;Cajero;Efectivo Inicial (S/);Efectivo Esperado (S/);Efectivo Contado (S/);Diferencia (S/);Ventas Totales (S/);Egresos (S/);Notas",
      ...filteredClosedShifts.map((s) => {
        return `"${s.id}";"${s.closed_at}";"${s.cashier_name}";${s.initial_amount};${s.expected_cash};${s.counted_cash};${s.difference};${s.total_sales};${s.total_egresos};"${s.closing_notes || ""}"`;
      }),
    ];
    exportTabCSV("reporte_cierres_z", rows);
  };

  const handleExportVentasCSV = () => {
    const rows = [
      "Fecha;Comandas;Efectivo (S/);Digital (S/);Ticket Promedio (S/);Total (S/)",
      ...ventasByDay.map((d) => {
        const avg = d.ordersCount > 0 ? (d.total / d.ordersCount).toFixed(2) : "0.00";
        return `"${d.dateLabel}";${d.ordersCount};${d.cash.toFixed(2)};${d.digital.toFixed(2)};${avg};${d.total.toFixed(2)}`;
      }),
    ];
    exportTabCSV("reporte_ventas", rows);
  };

  const handleExportEgresosCSV = () => {
    const rows = [
      "Fecha;Tipo;Concepto / Motivo;Categoría;Responsable;Comprobante;Monto (S/)",
      ...filteredMovements.map((m) => {
        return `"${m.created_at}";"${m.type}";"${m.reason}";"${m.category}";"${m.responsible}";"${m.receipt_type || ""} ${m.receipt_number || ""}";${m.amount}`;
      }),
    ];
    exportTabCSV("reporte_egresos_movimientos", rows);
  };

  const handleExportPnLCSV = () => {
    const rows = [
      "Concepto;Monto (S/);% sobre Ventas",
      `"Ventas Totales";${pnlData.revenue.toFixed(2)};100.0%`,
      `"Otros Ingresos";${pnlData.otherIncomes.toFixed(2)};${((pnlData.otherIncomes / (pnlData.revenue || 1)) * 100).toFixed(1)}%`,
      `"Egresos y Compras de Caja";-${pnlData.expenses.toFixed(2)};-${((pnlData.expenses / (pnlData.revenue || 1)) * 100).toFixed(1)}%`,
      `"Adelantos de Personal";-${pnlData.salaryAdvances.toFixed(2)};-${((pnlData.salaryAdvances / (pnlData.revenue || 1)) * 100).toFixed(1)}%`,
      `"UTILIDAD OPERATIVA NETA";${pnlData.netProfit.toFixed(2)};${pnlData.margin.toFixed(1)}%`,
    ];
    exportTabCSV("reporte_pnl_utilidad", rows);
  };

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 pb-20 print:p-0 print:space-y-4">
      {/* Título Principal */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">
            Centro de Reportes
          </h1>
          <p className="text-xs md:text-sm text-stone-400 mt-1">
            Análisis y reportes detallados de tu negocio
          </p>
        </div>

        {/* Botón de recarga rápida */}
        <div className="flex items-center gap-2 print:hidden">
          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0F172A] hover:bg-stone-800 text-stone-300 text-xs font-semibold border border-[#1E293B] transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-400" : ""}`} />
            <span>Actualizar</span>
          </button>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-900/30 transition-all"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir</span>
          </button>
        </div>
      </div>

      {/* Barra de Pestañas Superior (Cápsula igual a la referencia) */}
      <div className="bg-[#0D1527]/80 border border-[#1E293B] p-1.5 rounded-2xl flex items-center gap-1.5 overflow-x-auto scrollbar-none print:hidden">
        {[
          { id: "cierres", label: "Cierres Z", icon: FileText },
          { id: "ventas", label: "Ventas", icon: TrendingUp },
          { id: "inventario", label: "Platos & Carta", icon: Utensils },
          { id: "movimientos", label: "Movimientos", icon: ArrowDownRight },
          { id: "personal", label: "Personal & Mozos", icon: Users },
          { id: "pnl", label: "P&L", icon: Scale },
          { id: "analisis", label: "Análisis", icon: PieChart },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as ReportTab)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                isActive
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/30 font-extrabold"
                  : "text-stone-400 hover:text-white hover:bg-stone-800/60 font-semibold"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Atajos de Fecha rápidos para todas las vistas */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs print:hidden">
        <span className="text-stone-500 font-bold uppercase text-[10px] tracking-wider shrink-0 flex items-center gap-1">
          <Calendar className="w-3 h-3 text-blue-400" />
          Rango:
        </span>
        {[
          { id: "hoy", label: "Hoy" },
          { id: "ayer", label: "Ayer" },
          { id: "semana", label: "7 días" },
          { id: "mes", label: "Este Mes" },
          { id: "mes_anterior", label: "Mes Ant." },
          { id: "ano", label: "Año" },
        ].map((q) => (
          <button
            key={q.id}
            onClick={() => setQuickRange(q.id as any)}
            className="px-2.5 py-1 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-400 hover:text-white border border-stone-800/80 text-[11px] font-medium transition-colors"
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* ========================================================= */}
      {/* TAB 1: CIERRES Z (REPORTES DE CIERRE DE CAJA Z)           */}
      {/* ========================================================= */}
      {activeTab === "cierres" && (
        <div className="space-y-6">
          {/* 4 KPI Cards (Screenshot 1) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
            {/* Sesiones en Página */}
            <div className="bg-[#0D1527]/70 border border-[#1E293B] rounded-2xl p-4 md:p-5">
              <div className="text-2xl md:text-3xl font-black text-white">
                {cierresKpis.sessionsCount}
              </div>
              <div className="text-xs text-stone-400 mt-1 font-medium">
                Sesiones en Período
              </div>
            </div>

            {/* Efectivo Esperado (Pág.) */}
            <div className="bg-[#0D1527]/70 border border-[#1E293B] rounded-2xl p-4 md:p-5">
              <div className="text-2xl md:text-3xl font-black text-emerald-400">
                S/{cierresKpis.expectedCash.toFixed(2)}
              </div>
              <div className="text-xs text-stone-400 mt-1 font-medium">
                Efectivo Esperado (Pág.)
              </div>
            </div>

            {/* Diferencia Neta (Pág.) */}
            <div className="bg-[#0D1527]/70 border border-[#1E293B] rounded-2xl p-4 md:p-5">
              <div
                className={`text-2xl md:text-3xl font-black ${
                  cierresKpis.netDifference >= 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {cierresKpis.netDifference >= 0 ? "+" : ""}S/{cierresKpis.netDifference.toFixed(2)}
              </div>
              <div className="text-xs text-stone-400 mt-1 font-medium">
                Diferencia Neta (Pág.)
              </div>
            </div>

            {/* Cajas con Faltantes (Pág.) */}
            <div className="bg-[#0D1527]/70 border border-[#1E293B] rounded-2xl p-4 md:p-5">
              <div
                className={`text-2xl md:text-3xl font-black ${
                  cierresKpis.deficitCount > 0 ? "text-amber-400" : "text-white"
                }`}
              >
                {cierresKpis.deficitCount}
              </div>
              <div className="text-xs text-stone-400 mt-1 font-medium">
                Cajas con Faltantes (Pág.)
              </div>
            </div>
          </div>

          {/* Bloque Principal Cierres Z */}
          <div className="bg-[#0D1527]/60 border border-[#1E293B] rounded-2xl p-5 md:p-6 space-y-5">
            {/* Header del Bloque */}
            <div>
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-400" />
                <h2 className="text-base font-bold text-white">
                  Reportes de Cierre de Caja (Z)
                </h2>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Historial de reportes Z generados para el cierre de caja
              </p>
            </div>

            {/* Filtros: Buscar, Desde, Hasta, Sucursal */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Buscar
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="ID sesión, cajero, o nota..."
                    className="w-full bg-[#080E1A] border border-[#1E293B] text-stone-200 text-xs pl-8 pr-3 py-2 rounded-xl focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Desde
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-[#080E1A] border border-[#1E293B] text-stone-200 text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Hasta
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-[#080E1A] border border-[#1E293B] text-stone-200 text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Sucursal
                </label>
                <select
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                  className="w-full bg-[#080E1A] border border-[#1E293B] text-stone-200 text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-blue-500"
                >
                  <option value="all">Todas las Sucursales</option>
                  <option value="main">Local Principal (Pisco)</option>
                </select>
              </div>
            </div>

            {/* Botones de Exportar Egresos del rango */}
            <div className="flex items-center gap-2 pt-1">
              <span className="text-xs text-stone-400 font-medium">Exportar reportes Z:</span>
              <button
                onClick={handleExportCierresCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-[#1E293B] transition-colors"
              >
                <Download className="w-3 h-3 text-emerald-400" />
                <span>CSV</span>
              </button>
              <button
                onClick={handleExportCierresCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-[#1E293B] transition-colors"
              >
                <Download className="w-3 h-3 text-sky-400" />
                <span>Excel</span>
              </button>
            </div>

            {/* Contenido / Estado Vacío o Tabla */}
            {filteredClosedShifts.length === 0 ? (
              <div className="border border-dashed border-[#1E293B] rounded-2xl p-12 text-center flex flex-col items-center justify-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-stone-800/40 text-stone-400 flex items-center justify-center">
                  <FileText className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-white">
                  No hay reportes Z disponibles
                </h3>
                <p className="text-xs text-stone-400 max-w-sm">
                  Los reportes Z aparecerán aquí cuando generes cierres de caja desde el módulo de finanzas o dashboard.
                </p>
                <Link
                  href="/admin/caja"
                  className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-md shadow-blue-600/25"
                >
                  Ir al Control de Caja
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-stone-300">
                  <thead className="bg-[#080E1A] uppercase text-[10px] tracking-wider text-stone-400 font-bold border-b border-[#1E293B]">
                    <tr>
                      <th className="py-3 px-4">Sesión / ID</th>
                      <th className="py-3 px-4">Fecha Cierre</th>
                      <th className="py-3 px-4">Cajero</th>
                      <th className="py-3 px-4 text-right">Esp. Efectivo</th>
                      <th className="py-3 px-4 text-right">Contado</th>
                      <th className="py-3 px-4 text-right">Diferencia</th>
                      <th className="py-3 px-4 text-right">Venta Total</th>
                      <th className="py-3 px-4 text-center">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]/70">
                    {filteredClosedShifts.map((s) => {
                      const diff = Number(s.difference) || 0;
                      const hasDeficit = diff < -0.1;
                      const hasSurplus = diff > 0.1;
                      return (
                        <tr key={s.id} className="hover:bg-stone-800/30 transition-colors">
                          <td className="py-3 px-4 font-bold text-white whitespace-nowrap">
                            #{s.id.slice(-6).toUpperCase()}
                          </td>
                          <td className="py-3 px-4 text-stone-300 whitespace-nowrap">
                            {new Date(s.closed_at).toLocaleString("es-PE", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="py-3 px-4 font-medium text-stone-200">
                            {s.cashier_name}
                          </td>
                          <td className="py-3 px-4 text-right text-stone-300">
                            S/ {Number(s.expected_cash || 0).toFixed(2)}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold text-white">
                            S/ {Number(s.counted_cash || 0).toFixed(2)}
                          </td>
                          <td className="py-3 px-4 text-right font-bold">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[11px] ${
                                hasDeficit
                                  ? "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                                  : hasSurplus
                                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                  : "bg-stone-800 text-stone-400"
                              }`}
                            >
                              {diff >= 0 ? "+" : ""}S/ {diff.toFixed(2)}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-black text-amber-400">
                            S/ {Number(s.total_sales || 0).toFixed(2)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              onClick={() => setSelectedShift(s)}
                              className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold transition-colors flex items-center gap-1 mx-auto"
                            >
                              <Eye className="w-3 h-3 text-blue-400" />
                              <span>Ver Z</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: VENTAS (REPORTES DE VENTAS)                        */}
      {/* ========================================================= */}
      {activeTab === "ventas" && (
        <div className="space-y-6">
          <div className="bg-[#0D1527]/60 border border-[#1E293B] rounded-2xl p-5 md:p-6 space-y-5">
            {/* Header del Bloque */}
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-blue-400" />
                <h2 className="text-base font-bold text-white">Reportes de Ventas</h2>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Análisis detallado de las ventas por período
              </p>
            </div>

            {/* Filtros: Fecha Inicio, Fecha Fin, Canal, Botón Generar Reporte */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Fecha Inicio
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-[#080E1A] border border-[#1E293B] text-stone-200 text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Fecha Fin
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-[#080E1A] border border-[#1E293B] text-stone-200 text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Canal
                </label>
                <select
                  value={selectedChannel}
                  onChange={(e) => setSelectedChannel(e.target.value)}
                  className="w-full bg-[#080E1A] border border-[#1E293B] text-stone-200 text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-blue-500"
                >
                  <option value="all">Todos los canales</option>
                  <option value="mesa">Salón (Mesas)</option>
                  <option value="llevar">Para Llevar</option>
                  <option value="delivery">Delivery</option>
                </select>
              </div>

              <div>
                <button
                  onClick={() => setGeneratedVentas(true)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/30 transition-all"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Generar Reporte</span>
                </button>
              </div>
            </div>

            {/* Dashboard / Resultados generados */}
            {generatedVentas && (
              <div className="space-y-6 pt-4 border-t border-[#1E293B]">
                {/* 4 Métricas de Ventas */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-4 rounded-xl bg-[#080E1A] border border-[#1E293B]">
                    <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                      Ventas Totales
                    </div>
                    <div className="text-xl md:text-2xl font-black text-amber-400 mt-1">
                      S/ {ventasKpis.totalSales.toFixed(2)}
                    </div>
                    <div className="text-[10px] text-stone-500 mt-0.5">
                      {ventasKpis.ordersCount} comandas
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#080E1A] border border-[#1E293B]">
                    <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                      Ticket Promedio
                    </div>
                    <div className="text-xl md:text-2xl font-black text-white mt-1">
                      S/ {ventasKpis.avgTicket.toFixed(2)}
                    </div>
                    <div className="text-[10px] text-stone-500 mt-0.5">
                      Por comanda cerrada
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#080E1A] border border-[#1E293B]">
                    <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                      Efectivo
                    </div>
                    <div className="text-xl md:text-2xl font-black text-emerald-400 mt-1">
                      S/ {ventasKpis.cashSales.toFixed(2)}
                    </div>
                    <div className="text-[10px] text-stone-500 mt-0.5">
                      {ventasKpis.cashPercent.toFixed(0)}% del total
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#080E1A] border border-[#1E293B]">
                    <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                      Digital (Yape/Plin/POS)
                    </div>
                    <div className="text-xl md:text-2xl font-black text-sky-400 mt-1">
                      S/ {ventasKpis.digitalSales.toFixed(2)}
                    </div>
                    <div className="text-[10px] text-stone-500 mt-0.5">
                      {ventasKpis.digitalPercent.toFixed(0)}% del total
                    </div>
                  </div>
                </div>

                {/* Acciones de exportación */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-stone-300">
                    Desglose Diario de Ventas ({ventasByDay.length} días con actividad)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleExportVentasCSV}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-[#1E293B]"
                    >
                      <Download className="w-3 h-3 text-emerald-400" />
                      <span>Exportar CSV</span>
                    </button>
                  </div>
                </div>

                {/* Tabla de desglose diario */}
                {ventasByDay.length === 0 ? (
                  <div className="text-center py-10 text-stone-500 text-xs">
                    No hay ventas registradas en el período seleccionado.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-stone-300">
                      <thead className="bg-[#080E1A] uppercase text-[10px] tracking-wider text-stone-400 font-bold border-b border-[#1E293B]">
                        <tr>
                          <th className="py-2.5 px-4">Fecha</th>
                          <th className="py-2.5 px-4 text-center">Comandas</th>
                          <th className="py-2.5 px-4 text-right">Efectivo</th>
                          <th className="py-2.5 px-4 text-right">Digital</th>
                          <th className="py-2.5 px-4 text-right">Ticket Prom.</th>
                          <th className="py-2.5 px-4 text-right font-black text-white">Total Día</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E293B]/70">
                        {ventasByDay.map((d) => (
                          <tr key={d.dateKey} className="hover:bg-stone-800/30">
                            <td className="py-2.5 px-4 font-bold text-white capitalize">
                              {d.dateLabel}
                            </td>
                            <td className="py-2.5 px-4 text-center">
                              <span className="px-2 py-0.5 rounded-md bg-stone-800 text-stone-300 font-semibold text-[11px]">
                                {d.ordersCount}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right text-emerald-400">
                              S/ {d.cash.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-4 text-right text-sky-400">
                              S/ {d.digital.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-4 text-right text-stone-400">
                              S/ {(d.ordersCount > 0 ? d.total / d.ordersCount : 0).toFixed(2)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-black text-amber-400 text-sm">
                              S/ {d.total.toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: PLATOS & CARTA (INVENTARIO / PRODUCTOS)            */}
      {/* ========================================================= */}
      {activeTab === "inventario" && (
        <div className="space-y-6">
          <div className="bg-[#0D1527]/60 border border-[#1E293B] rounded-2xl p-5 md:p-6 space-y-5">
            <div>
              <div className="flex items-center gap-2">
                <Utensils className="w-4 h-4 text-blue-400" />
                <h2 className="text-base font-bold text-white">Platos & Carta (Demanda e Ingresos)</h2>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Ranking de platos con mayor volumen de venta y contribución al negocio
              </p>
            </div>

            {dishesRanking.length === 0 ? (
              <div className="text-center py-12 text-stone-500 text-xs">
                No hay consumo de platos registrado en este período.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-stone-300">
                  <thead className="bg-[#080E1A] uppercase text-[10px] tracking-wider text-stone-400 font-bold border-b border-[#1E293B]">
                    <tr>
                      <th className="py-3 px-4 w-12 text-center">#</th>
                      <th className="py-3 px-4">Plato / Bebida</th>
                      <th className="py-3 px-4">Categoría</th>
                      <th className="py-3 px-4 text-center">Unidades</th>
                      <th className="py-3 px-4 text-right">Precio Prom.</th>
                      <th className="py-3 px-4 text-right font-black text-white">Recaudación</th>
                      <th className="py-3 px-4 w-32">% Ventas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]/70">
                    {dishesRanking.map((p, idx) => (
                      <tr key={p.title} className="hover:bg-stone-800/30">
                        <td className="py-3 px-4 text-center font-bold text-stone-500">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-bold text-white whitespace-nowrap">
                          {p.title}
                        </td>
                        <td className="py-3 px-4 text-stone-400">
                          <span className="px-2 py-0.5 rounded bg-stone-800/80 text-[10px] border border-stone-700/60">
                            {p.category}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-black text-blue-400">
                          {p.quantity}
                        </td>
                        <td className="py-3 px-4 text-right text-stone-400">
                          S/ {p.avgPrice.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right font-black text-amber-400">
                          S/ {p.revenue.toFixed(2)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 bg-stone-800 h-1.5 rounded-full overflow-hidden">
                              <div
                                className="bg-amber-500 h-full rounded-full"
                                style={{ width: `${Math.min(100, p.share)}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-semibold text-stone-400 w-8 text-right">
                              {p.share.toFixed(0)}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 4: MOVIMIENTOS & EGRESOS                              */}
      {/* ========================================================= */}
      {activeTab === "movimientos" && (
        <div className="space-y-6">
          {/* Top KPIs de Movimientos */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-[#0D1527]/70 border border-[#1E293B]">
              <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Total Egresos
              </div>
              <div className="text-xl md:text-2xl font-black text-rose-400 mt-1">
                S/ {movementsSummary.totalEgresos.toFixed(2)}
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">Compras & Gastos</div>
            </div>

            <div className="p-4 rounded-xl bg-[#0D1527]/70 border border-[#1E293B]">
              <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Total Adelantos
              </div>
              <div className="text-xl md:text-2xl font-black text-amber-400 mt-1">
                S/ {movementsSummary.totalAdelantos.toFixed(2)}
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">Personal de salón/cocina</div>
            </div>

            <div className="p-4 rounded-xl bg-[#0D1527]/70 border border-[#1E293B]">
              <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Ingresos Manuales
              </div>
              <div className="text-xl md:text-2xl font-black text-emerald-400 mt-1">
                S/ {movementsSummary.totalIngresos.toFixed(2)}
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">Inyecciones a caja</div>
            </div>

            <div className="p-4 rounded-xl bg-[#0D1527]/70 border border-[#1E293B]">
              <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Salida Neta
              </div>
              <div className="text-xl md:text-2xl font-black text-white mt-1">
                S/ {movementsSummary.netOutflow.toFixed(2)}
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">Egresos - Ingresos</div>
            </div>
          </div>

          <div className="bg-[#0D1527]/60 border border-[#1E293B] rounded-2xl p-5 md:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <ArrowDownRight className="w-4 h-4 text-blue-400" />
                  <h2 className="text-base font-bold text-white">Historial de Movimientos de Caja</h2>
                </div>
                <p className="text-xs text-stone-400 mt-0.5">
                  Salidas registradas durante los turnos de atención
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleExportEgresosCSV}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-[#1E293B]"
                >
                  <Download className="w-3 h-3 text-emerald-400" />
                  <span>Exportar CSV</span>
                </button>
              </div>
            </div>

            {filteredMovements.length === 0 ? (
              <div className="text-center py-12 text-stone-500 text-xs">
                No hay movimientos registrados para el rango seleccionado.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-stone-300">
                  <thead className="bg-[#080E1A] uppercase text-[10px] tracking-wider text-stone-400 font-bold border-b border-[#1E293B]">
                    <tr>
                      <th className="py-2.5 px-4">Fecha & Hora</th>
                      <th className="py-2.5 px-4">Tipo</th>
                      <th className="py-2.5 px-4">Concepto / Motivo</th>
                      <th className="py-2.5 px-4">Categoría</th>
                      <th className="py-2.5 px-4">Responsable</th>
                      <th className="py-2.5 px-4 text-right font-black text-white">Monto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]/70">
                    {filteredMovements.map((m) => (
                      <tr key={m.id} className="hover:bg-stone-800/30">
                        <td className="py-2.5 px-4 text-stone-400 whitespace-nowrap">
                          {new Date(m.created_at).toLocaleString("es-PE", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              m.type === "egreso"
                                ? "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                                : m.type === "adelanto"
                                ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                                : "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                            }`}
                          >
                            {m.type}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-white">{m.reason}</td>
                        <td className="py-2.5 px-4 text-stone-400">{m.category || "General"}</td>
                        <td className="py-2.5 px-4 text-stone-300">{m.responsible}</td>
                        <td className="py-2.5 px-4 text-right font-black text-white">
                          S/ {Number(m.amount).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 5: PERSONAL & MOZOS                                   */}
      {/* ========================================================= */}
      {activeTab === "personal" && (
        <div className="space-y-6">
          <div className="bg-[#0D1527]/60 border border-[#1E293B] rounded-2xl p-5 md:p-6 space-y-5">
            <div>
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-400" />
                <h2 className="text-base font-bold text-white">Productividad de Personal & Mozos</h2>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Volumen de atención y ventas generadas por cada colaborador
              </p>
            </div>

            {waitersBreakdown.length === 0 ? (
              <div className="text-center py-12 text-stone-500 text-xs">
                No hay datos de atención para este período.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-stone-300">
                  <thead className="bg-[#080E1A] uppercase text-[10px] tracking-wider text-stone-400 font-bold border-b border-[#1E293B]">
                    <tr>
                      <th className="py-3 px-4">Colaborador</th>
                      <th className="py-3 px-4 text-center">Comandas Atendidas</th>
                      <th className="py-3 px-4 text-right">Ticket Promedio</th>
                      <th className="py-3 px-4 text-right font-black text-white">Total Vendido</th>
                      <th className="py-3 px-4 w-32">% Ventas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]/70">
                    {waitersBreakdown.map((w) => (
                      <tr key={w.waiter} className="hover:bg-stone-800/30">
                        <td className="py-3 px-4 font-bold text-white flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-stone-800 text-stone-300 flex items-center justify-center font-bold text-[11px] shrink-0 border border-stone-700">
                            {w.waiter.slice(0, 2).toUpperCase()}
                          </div>
                          <span>{w.waiter}</span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="px-2 py-0.5 rounded-full bg-stone-800 text-stone-300 font-semibold text-[11px]">
                            {w.count}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right text-stone-400 font-medium">
                          S/ {w.avgTicket.toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right font-black text-amber-400 text-sm">
                          S/ {w.revenue.toFixed(2)}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 bg-stone-800 h-1.5 rounded-full overflow-hidden">
                              <div
                                className="bg-blue-500 h-full rounded-full"
                                style={{ width: `${Math.min(100, w.share)}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-semibold text-stone-400 w-8 text-right">
                              {w.share.toFixed(0)}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 6: P&L (UTILIDAD NETA) (Screenshot 3)                 */}
      {/* ========================================================= */}
      {activeTab === "pnl" && (
        <div className="space-y-6">
          <div className="bg-[#0D1527]/60 border border-[#1E293B] rounded-2xl p-5 md:p-6 space-y-5">
            {/* Header */}
            <div>
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-blue-400" />
                <h2 className="text-base font-bold text-white">Utilidad neta (P&L)</h2>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Ventas Devengadas: el valor de los pedidos y platos entregados en este rango, cobrados o no.
              </p>
            </div>

            {/* Banner Informativo Exacto (Screenshot 3) */}
            <div className="p-4 rounded-xl bg-[#080E1A] border border-[#1E293B] text-xs text-stone-300 space-y-1.5">
              <div className="font-bold text-white flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-blue-400 shrink-0" />
                <span>Por qué no cuadra con Ventas Totales ni con Total en Caja</span>
              </div>
              <p className="text-stone-400 text-[11px] leading-relaxed">
                Son números con propósitos distintos: <strong>Total en Caja</strong> es el efectivo físico en el cajón en este momento. <strong>Ventas Totales</strong> es el dinero facturado por todos los métodos de cobro en el período. <strong>P&L</strong> deduce directamente los egresos operativos y compras de insumos para calcular la rentabilidad real de la operación.
              </p>
            </div>

            {/* Filtros de P&L */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Fecha inicio
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-[#080E1A] border border-[#1E293B] text-stone-200 text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Fecha fin
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-[#080E1A] border border-[#1E293B] text-stone-200 text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <button
                  onClick={() => setGeneratedPnL(true)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/30 transition-all"
                >
                  <span>Calcular P&L</span>
                </button>
              </div>
            </div>

            {/* Botones de Exportar P&L (Screenshot 3) */}
            <div className="flex items-center gap-2 flex-wrap pt-1">
              <button
                onClick={handleExportPnLCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-[#1E293B]"
              >
                <Download className="w-3 h-3 text-emerald-400" />
                <span>P&L CSV</span>
              </button>
              <button
                onClick={handleExportPnLCSV}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-[#1E293B]"
              >
                <Download className="w-3 h-3 text-sky-400" />
                <span>P&L Excel</span>
              </button>
            </div>

            {/* Estado de Resultados Card */}
            {generatedPnL && (
              <div className="border border-[#1E293B] rounded-2xl bg-[#080E1A] p-5 space-y-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  Resumen de Rentabilidad Operativa
                </h3>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between py-2 border-b border-[#1E293B]">
                    <span className="text-stone-300 font-medium">(+) Ventas de Comandas y Salón</span>
                    <span className="font-bold text-emerald-400 text-sm">
                      +S/ {pnlData.revenue.toFixed(2)}
                    </span>
                  </div>

                  {pnlData.otherIncomes > 0 && (
                    <div className="flex items-center justify-between py-2 border-b border-[#1E293B]">
                      <span className="text-stone-300 font-medium">(+) Otros Ingresos en Caja</span>
                      <span className="font-bold text-emerald-400 text-sm">
                        +S/ {pnlData.otherIncomes.toFixed(2)}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between py-2 border-b border-[#1E293B]">
                    <span className="text-stone-300 font-medium">(-) Egresos y Compras Operativas</span>
                    <span className="font-bold text-rose-400 text-sm">
                      -S/ {pnlData.expenses.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2 border-b border-[#1E293B]">
                    <span className="text-stone-300 font-medium">(-) Adelantos de Sueldo a Personal</span>
                    <span className="font-bold text-amber-400 text-sm">
                      -S/ {pnlData.salaryAdvances.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-3 border-t-2 border-[#1E293B] text-sm">
                    <div>
                      <span className="font-black text-white uppercase tracking-wider block">
                        (=) Utilidad Neta Estimada
                      </span>
                      <span className="text-[11px] text-stone-400">
                        Margen Operativo: {pnlData.margin.toFixed(1)}%
                      </span>
                    </div>
                    <span
                      className={`text-xl font-black ${
                        pnlData.netProfit >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      S/ {pnlData.netProfit.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 7: ANÁLISIS AVANZADO (Screenshot 4)                   */}
      {/* ========================================================= */}
      {activeTab === "analisis" && (
        <div className="space-y-6">
          <div className="bg-[#0D1527]/60 border border-[#1E293B] rounded-2xl p-5 md:p-6 space-y-5">
            <div>
              <div className="flex items-center gap-2">
                <PieChart className="w-4 h-4 text-blue-400" />
                <h2 className="text-base font-bold text-white">Análisis Avanzado</h2>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Dashboard ejecutivo con métricas clave del negocio
              </p>
            </div>

            {/* Filtros: Fecha Inicio, Fecha Fin, Generar Análisis (Screenshot 4) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Fecha Inicio
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-[#080E1A] border border-[#1E293B] text-stone-200 text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Fecha Fin
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-[#080E1A] border border-[#1E293B] text-stone-200 text-xs px-3 py-2 rounded-xl focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <button
                  onClick={() => setGeneratedAnalisis(true)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/30 transition-all"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Generar Análisis</span>
                </button>
              </div>
            </div>

            {/* Contenido / Dashboard Ejecutivo */}
            {generatedAnalisis ? (
              <div className="space-y-6 pt-4 border-t border-[#1E293B]">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Mix de Métodos de Pago */}
                  <div className="p-5 rounded-xl bg-[#080E1A] border border-[#1E293B] space-y-3">
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                      Mix de Métodos de Pago
                    </h3>
                    <div className="space-y-2 text-xs">
                      <div>
                        <div className="flex justify-between text-stone-400 mb-1">
                          <span>Efectivo</span>
                          <span className="font-bold text-white">
                            S/ {ventasKpis.cashSales.toFixed(2)} ({ventasKpis.cashPercent.toFixed(0)}%)
                          </span>
                        </div>
                        <div className="w-full bg-stone-800 h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-emerald-500 h-full rounded-full"
                            style={{ width: `${ventasKpis.cashPercent}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-stone-400 mb-1">
                          <span>Digital (Yape, Plin, Tarjeta)</span>
                          <span className="font-bold text-white">
                            S/ {ventasKpis.digitalSales.toFixed(2)} ({ventasKpis.digitalPercent.toFixed(0)}%)
                          </span>
                        </div>
                        <div className="w-full bg-stone-800 h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-sky-500 h-full rounded-full"
                            style={{ width: `${ventasKpis.digitalPercent}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Comparativo de Canales */}
                  <div className="p-5 rounded-xl bg-[#080E1A] border border-[#1E293B] space-y-3">
                    <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                      Canales de Atención
                    </h3>
                    <div className="space-y-2 text-xs">
                      {["mesa", "llevar", "delivery"].map((channelKey) => {
                        const label =
                          channelKey === "mesa"
                            ? "Salón (Mesas)"
                            : channelKey === "llevar"
                            ? "Para Llevar"
                            : "Delivery";

                        const channelOrders = filteredOrders.filter(
                          (o) => (o.order_type || "mesa") === channelKey
                        );
                        const channelTotal = channelOrders.reduce(
                          (acc, cur) => acc + (Number(cur.total) || 0),
                          0
                        );
                        const pct =
                          ventasKpis.totalSales > 0
                            ? (channelTotal / ventasKpis.totalSales) * 100
                            : 0;

                        return (
                          <div key={channelKey}>
                            <div className="flex justify-between text-stone-400 mb-1">
                              <span>{label}</span>
                              <span className="font-bold text-white">
                                S/ {channelTotal.toFixed(2)} ({pct.toFixed(0)}%)
                              </span>
                            </div>
                            <div className="w-full bg-stone-800 h-2 rounded-full overflow-hidden">
                              <div
                                className="bg-blue-500 h-full rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="border border-dashed border-[#1E293B] rounded-2xl p-12 text-center flex flex-col items-center justify-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-stone-800/40 text-stone-400 flex items-center justify-center">
                  <PieChart className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-white">Dashboard Ejecutivo</h3>
                <p className="text-xs text-stone-400 max-w-sm">
                  Selecciona un rango de fechas y genera métricas e indicadores clave de rendimiento.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Detalle de Cierre Z */}
      {selectedShift && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="relative w-full max-w-md bg-[#0D1527] border border-[#1E293B] rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-400" />
                <h3 className="text-sm font-bold text-white">
                  Reporte Z: #{selectedShift.id.slice(-6).toUpperCase()}
                </h3>
              </div>
              <button
                onClick={() => setSelectedShift(null)}
                className="text-stone-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-[#1E293B]">
                <span className="text-stone-400">Cajero Responsable</span>
                <span className="text-white font-bold">{selectedShift.cashier_name}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#1E293B]">
                <span className="text-stone-400">Apertura</span>
                <span className="text-stone-300">
                  {new Date(selectedShift.opened_at).toLocaleString("es-PE")}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#1E293B]">
                <span className="text-stone-400">Cierre</span>
                <span className="text-stone-300">
                  {new Date(selectedShift.closed_at).toLocaleString("es-PE")}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#1E293B]">
                <span className="text-stone-400">Efectivo Inicial</span>
                <span className="text-white">
                  S/ {Number(selectedShift.initial_amount || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#1E293B]">
                <span className="text-stone-400">Ventas en Efectivo</span>
                <span className="text-emerald-400 font-bold">
                  +S/ {Number(selectedShift.cash_sales || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#1E293B]">
                <span className="text-stone-400">Total Egresos / Gastos</span>
                <span className="text-rose-400 font-bold">
                  -S/ {Number(selectedShift.total_egresos || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#1E293B]">
                <span className="text-stone-400">Efectivo Esperado</span>
                <span className="text-white font-bold">
                  S/ {Number(selectedShift.expected_cash || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#1E293B]">
                <span className="text-stone-400">Efectivo Contado</span>
                <span className="text-white font-bold">
                  S/ {Number(selectedShift.counted_cash || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-t border-[#1E293B] text-sm">
                <span className="font-bold text-stone-200">Diferencia</span>
                <span
                  className={`font-black ${
                    Number(selectedShift.difference) >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {Number(selectedShift.difference) >= 0 ? "+" : ""}S/{" "}
                  {Number(selectedShift.difference || 0).toFixed(2)}
                </span>
              </div>
              {selectedShift.closing_notes && (
                <div className="p-2.5 rounded-lg bg-stone-900 border border-stone-800 text-[11px] text-stone-400">
                  <span className="font-semibold text-white block">Notas:</span>
                  {selectedShift.closing_notes}
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                onClick={() => window.print()}
                className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir Comprobante Z</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
