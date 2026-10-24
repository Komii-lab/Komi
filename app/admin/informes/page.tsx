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
  Package,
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

const formatLocalDate = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export default function CentroDeReportesPage() {
  const { user, isHydrated } = useAuthStore();
  const [activeTab, setActiveTab] = useState<ReportTab>("cierres");
  const [loading, setLoading] = useState(true);
  const [activeShift, setActiveShift] = useState<any>(null);

  // Atajo rápido activo
  const [activeQuickRange, setActiveQuickRange] = useState<string>("semana");

  // Obtener tenant activo con soporte para localStorage y Zustand
  const getTenantTarget = useCallback(() => {
    if (typeof window !== "undefined") {
      const lsSlug = localStorage.getItem("active_store_slug");
      if (lsSlug) return lsSlug;
    }
    return user?.storeSlug || (user as any)?.restaurantId || "";
  }, [user]);

  // Datos base
  const [orders, setOrders] = useState<Order[]>([]);
  const [closedShifts, setClosedShifts] = useState<ClosedShift[]>([]);
  const [movements, setMovements] = useState<CashMovement[]>([]);
  const [productsMeta, setProductsMeta] = useState<Map<string, { category: string }>>(new Map());

  // Fechas por defecto (Últimos 7 días)
  const [startDate, setStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return formatLocalDate(d);
  });
  const [endDate, setEndDate] = useState<string>(() => {
    return formatLocalDate(new Date());
  });

  // Filtros secundarios
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("all");
  const [selectedChannel, setSelectedChannel] = useState("all");
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("all");
  const [movementTypeFilter, setMovementTypeFilter] = useState("all");

  const restaurantDisplayName = useMemo(() => {
    const raw = user?.restaurantName || (user as any)?.name || getTenantTarget() || "";
    if (!raw || raw.toLowerCase() === "quebravazo") return "¡Qué Bravazo!";
    return raw;
  }, [user, getTenantTarget]);

  const branchOptions = useMemo(() => {
    const target = getTenantTarget();
    if (target === "quebravazo") {
      return [
        { id: "all", label: "Todas las Sucursales" },
        { id: "principal", label: "QUEBRAVAZO! PRINCIPAL" },
        { id: "terraza", label: "QUEBRAVAZO! TERRAZA" },
      ];
    }
    return [
      { id: "all", label: "Todas las Sucursales" },
      { id: "main", label: user?.branch || `${restaurantDisplayName} - Local Principal` },
    ];
  }, [getTenantTarget, user?.branch, restaurantDisplayName]);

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
      const target = getTenantTarget();
      const headers: Record<string, string> = {};
      if (target) headers["x-restaurant-id"] = target;
      const qs = target ? `?slug=${encodeURIComponent(target)}` : "";

      const [ordersRes, cashShiftRes, productsRes] = await Promise.all([
        fetch(`/api/admin/orders${qs}`, { headers }).then((r) => r.json()).catch(() => ({ data: [] })),
        fetch(`/api/admin/cash-shift${qs}`, { headers }).then((r) => r.json()).catch(() => ({})),
        fetch(`/api/products${qs}`, { headers }).then((r) => r.json()).catch(() => []),
      ]);

      const rawOrders: Order[] = ordersRes?.data || [];
      setOrders(rawOrders);

      // Turno activo
      if (cashShiftRes?.activeShift) {
        setActiveShift(cashShiftRes.activeShift);
      } else {
        setActiveShift(null);
      }

      // Turnos cerrados
      if (Array.isArray(cashShiftRes?.closedShifts)) {
        const seenIds = new Set<string>();
        const unique = cashShiftRes.closedShifts.filter((s: any) => {
          if (!s?.id || seenIds.has(s.id)) return false;
          seenIds.add(s.id);
          return true;
        });
        setClosedShifts(unique);
      } else {
        setClosedShifts([]);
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
  }, [getTenantTarget]);

  useEffect(() => {
    loadData();
  }, [loadData, isHydrated, user]);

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

  // Atajos rápidos de fechas (utilizando fechas locales sin desfasaje horario UTC)
  const setQuickRange = (type: "hoy" | "ayer" | "semana" | "mes" | "mes_anterior" | "ano") => {
    setActiveQuickRange(type);
    const now = new Date();
    const todayStr = formatLocalDate(now);

    if (type === "hoy") {
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (type === "ayer") {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      const yStr = formatLocalDate(y);
      setStartDate(yStr);
      setEndDate(yStr);
    } else if (type === "semana") {
      const s = new Date();
      s.setDate(s.getDate() - 7);
      setStartDate(formatLocalDate(s));
      setEndDate(todayStr);
    } else if (type === "mes") {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(formatLocalDate(startOfMonth));
      setEndDate(todayStr);
    } else if (type === "mes_anterior") {
      const startPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const endPrev = new Date(now.getFullYear(), now.getMonth(), 0);
      setStartDate(formatLocalDate(startPrev));
      setEndDate(formatLocalDate(endPrev));
    } else if (type === "ano") {
      const startYear = new Date(now.getFullYear(), 0, 1);
      setStartDate(formatLocalDate(startYear));
      setEndDate(todayStr);
    }
  };

  // --- FILTRADO DE CIERRES Z ---
  const filteredClosedShifts = useMemo(() => {
    return closedShifts.filter((s) => {
      const rawDate = s.closed_at || s.opened_at;
      if (!rawDate) return false;
      const cDate = new Date(rawDate);
      if (isNaN(cDate.getTime())) return false;

      // Comparación local por fecha YYYY-MM-DD para evitar errores de zona horaria
      const shiftDate = formatLocalDate(cDate);
      if (startDate && shiftDate < startDate) return false;
      if (endDate && shiftDate > endDate) return false;

      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchId = s.id?.toLowerCase().includes(q);
        const matchCashier = s.cashier_name?.toLowerCase().includes(q);
        const matchNotes = s.closing_notes?.toLowerCase().includes(q);
        if (!matchId && !matchCashier && !matchNotes) return false;
      }
      return true;
    });
  }, [closedShifts, startDate, endDate, searchTerm]);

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

  // Exportar a formato compatible nativo Excel (.xls/.csv BOM)
  const exportTabExcel = (filename: string, rows: string[]) => {
    const csvContent = "\uFEFF" + rows.join("\r\n");
    const blob = new Blob([csvContent], { type: "application/vnd.ms-excel;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${filename}_${startDate}_${endDate}.xls`);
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

  const handleExportCierresExcel = () => {
    const rows = [
      "ID Sesión;Fecha Cierre;Cajero;Efectivo Inicial (S/);Efectivo Esperado (S/);Efectivo Contado (S/);Diferencia (S/);Ventas Totales (S/);Egresos (S/);Notas",
      ...filteredClosedShifts.map((s) => {
        return `"${s.id}";"${s.closed_at}";"${s.cashier_name}";${s.initial_amount};${s.expected_cash};${s.counted_cash};${s.difference};${s.total_sales};${s.total_egresos};"${s.closing_notes || ""}"`;
      }),
    ];
    exportTabExcel("reporte_cierres_z", rows);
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

  const handleExportVentasExcel = () => {
    const rows = [
      "Fecha;Comandas;Efectivo (S/);Digital (S/);Ticket Promedio (S/);Total (S/)",
      ...ventasByDay.map((d) => {
        const avg = d.ordersCount > 0 ? (d.total / d.ordersCount).toFixed(2) : "0.00";
        return `"${d.dateLabel}";${d.ordersCount};${d.cash.toFixed(2)};${d.digital.toFixed(2)};${avg};${d.total.toFixed(2)}`;
      }),
    ];
    exportTabExcel("reporte_ventas", rows);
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

  const handleExportEgresosExcel = () => {
    const rows = [
      "Fecha;Tipo;Concepto / Motivo;Categoría;Responsable;Comprobante;Monto (S/)",
      ...filteredMovements.map((m) => {
        return `"${m.created_at}";"${m.type}";"${m.reason}";"${m.category}";"${m.responsible}";"${m.receipt_type || ""} ${m.receipt_number || ""}";${m.amount}`;
      }),
    ];
    exportTabExcel("reporte_egresos_movimientos", rows);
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

  const handleExportPnLExcel = () => {
    const rows = [
      "Concepto;Monto (S/);% sobre Ventas",
      `"Ventas Totales";${pnlData.revenue.toFixed(2)};100.0%`,
      `"Otros Ingresos";${pnlData.otherIncomes.toFixed(2)};${((pnlData.otherIncomes / (pnlData.revenue || 1)) * 100).toFixed(1)}%`,
      `"Egresos y Compras de Caja";-${pnlData.expenses.toFixed(2)};-${((pnlData.expenses / (pnlData.revenue || 1)) * 100).toFixed(1)}%`,
      `"Adelantos de Personal";-${pnlData.salaryAdvances.toFixed(2)};-${((pnlData.salaryAdvances / (pnlData.revenue || 1)) * 100).toFixed(1)}%`,
      `"UTILIDAD OPERATIVA NETA";${pnlData.netProfit.toFixed(2)};${pnlData.margin.toFixed(1)}%`,
    ];
    exportTabExcel("reporte_pnl_utilidad", rows);
  };

  const handleExportInventarioCSV = () => {
    const rows = [
      "Ranking;Plato / Bebida;Categoría;Unidades Vendidas;Precio Promedio (S/);Recaudación (S/);% sobre Ventas",
      ...dishesRanking.map((p, idx) => {
        return `${idx + 1};"${p.title}";"${p.category}";${p.quantity};${p.avgPrice.toFixed(2)};${p.revenue.toFixed(2)};${p.share.toFixed(1)}%`;
      }),
    ];
    exportTabCSV("reporte_inventario_platos", rows);
  };

  const handleExportInventarioExcel = () => {
    const rows = [
      "Ranking;Plato / Bebida;Categoría;Unidades Vendidas;Precio Promedio (S/);Recaudación (S/);% sobre Ventas",
      ...dishesRanking.map((p, idx) => {
        return `${idx + 1};"${p.title}";"${p.category}";${p.quantity};${p.avgPrice.toFixed(2)};${p.revenue.toFixed(2)};${p.share.toFixed(1)}%`;
      }),
    ];
    exportTabExcel("reporte_inventario_platos", rows);
  };

  const handleExportPersonalCSV = () => {
    const rows = [
      "Colaborador;Comandas Atendidas;Ticket Promedio (S/);Total Vendido (S/);% sobre Ventas",
      ...waitersBreakdown.map((w) => {
        return `"${w.waiter}";${w.count};${w.avgTicket.toFixed(2)};${w.revenue.toFixed(2)};${w.share.toFixed(1)}%`;
      }),
    ];
    exportTabCSV("reporte_personal_mozos", rows);
  };

  const handleExportPersonalExcel = () => {
    const rows = [
      "Colaborador;Comandas Atendidas;Ticket Promedio (S/);Total Vendido (S/);% sobre Ventas",
      ...waitersBreakdown.map((w) => {
        return `"${w.waiter}";${w.count};${w.avgTicket.toFixed(2)};${w.revenue.toFixed(2)};${w.share.toFixed(1)}%`;
      }),
    ];
    exportTabExcel("reporte_personal_mozos", rows);
  };

  return (
    <div className="w-full space-y-5 sm:space-y-6 pb-20 print:p-0 print:space-y-4">
      {/* Título Principal y Acciones */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-tight">
            Centro de Reportes
          </h1>
          <p className="text-xs sm:text-sm text-stone-400 mt-0.5">
            Análisis y reportes detallados de tu negocio
          </p>
        </div>

        {/* Botón de recarga rápida y exportación/impresión */}
        <div className="flex items-center gap-2 print:hidden shrink-0">
          <button
            onClick={loadData}
            disabled={loading}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-300 text-xs font-semibold border border-stone-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-orange-400" : ""}`} />
            <span>Actualizar</span>
          </button>
          <button
            onClick={() => window.print()}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-lg shadow-orange-950/30 transition-all cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimir</span>
          </button>
        </div>
      </div>

      {/* Barra de Pestañas Centrada (Solo activa expandida en móvil, iconos para las demás) */}
      <div className="w-full flex justify-center items-center print:hidden pt-1 pb-2">
        <div className="inline-flex items-center gap-1 sm:gap-1.5 p-1.5 rounded-full bg-stone-900/90 border border-stone-800 shadow-md max-w-full overflow-x-auto no-scrollbar">
          {[
            { id: "cierres", label: "Cierres Z", icon: FileText },
            { id: "ventas", label: "Ventas", icon: TrendingUp },
            { id: "inventario", label: "Inventario", icon: Package },
            { id: "movimientos", label: "Movimientos", icon: ArrowDownRight },
            { id: "personal", label: "Clientes", icon: Users },
            { id: "pnl", label: "P&L", icon: Scale },
            { id: "analisis", label: "Análisis", icon: PieChart },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as ReportTab)}
                title={tab.label}
                aria-label={tab.label}
                className={`flex items-center rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer select-none shrink-0 ${
                  isActive
                    ? "gap-2 px-3.5 sm:px-4 py-2 bg-orange-500 text-white shadow-md shadow-orange-500/30 font-bold scale-[1.02]"
                    : "w-8.5 h-8.5 sm:w-auto sm:px-3.5 sm:py-2 justify-center text-stone-400 hover:text-white hover:bg-stone-800/60"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className={isActive ? "inline" : "hidden sm:inline"}>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================= */}
      {/* TAB 1: CIERRES Z (REPORTES DE CIERRE DE CAJA Z)           */}
      {/* ========================================================= */}
      {activeTab === "cierres" && (
        <div className="space-y-6">
          {/* 4 KPI Cards (Screenshot de referencia) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
            {/* Sesiones en Página */}
            <div className="bg-stone-900/90/70 border border-stone-800 rounded-2xl p-4 md:p-5">
              <div className="text-2xl md:text-3xl font-black text-white">
                {cierresKpis.sessionsCount}
              </div>
              <div className="text-xs text-stone-400 mt-1 font-medium">
                Sesiones en Página
              </div>
            </div>

            {/* Efectivo Esperado (Pág.) */}
            <div className="bg-stone-900/90/70 border border-stone-800 rounded-2xl p-4 md:p-5">
              <div className="text-2xl md:text-3xl font-black text-emerald-400">
                S/{cierresKpis.expectedCash.toFixed(2)}
              </div>
              <div className="text-xs text-stone-400 mt-1 font-medium">
                Efectivo Esperado (Pág.)
              </div>
            </div>

            {/* Diferencia Neta (Pág.) */}
            <div className="bg-stone-900/90/70 border border-stone-800 rounded-2xl p-4 md:p-5">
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
            <div className="bg-stone-900/90/70 border border-stone-800 rounded-2xl p-4 md:p-5">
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
          <div className="bg-stone-900/90/60 border border-stone-800 rounded-2xl p-5 md:p-6 space-y-5">
            {/* Header del Bloque */}
            <div>
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-orange-400" />
                <h2 className="text-base font-bold text-white">
                  Reportes de Cierre de Caja (Z)
                </h2>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Historial de reportes Z generados para el cierre de caja
              </p>
            </div>

            {/* Filtros: Buscar, Desde, Hasta, Sucursal (Exacto a la referencia visual) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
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
                    placeholder="ID sesión, cajero, sucursal o id reporte"
                    className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs pl-8 pr-3 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Desde
                </label>
                <div className="relative">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setActiveQuickRange("");
                    }}
                    className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Hasta
                </label>
                <div className="relative">
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setActiveQuickRange("");
                    }}
                    className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Sucursal
                </label>
                <select
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                >
                  {branchOptions.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Fila de Exportación y Atajos de Rango (Exacto a la referencia visual) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-stone-400 font-medium">Exportar egresos del rango:</span>
                <button
                  type="button"
                  onClick={handleExportEgresosCSV}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-stone-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3 text-emerald-400" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportEgresosExcel}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-stone-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3 text-amber-400" />
                  <span>Excel</span>
                </button>

                <div className="h-4 w-px bg-stone-800 mx-1 hidden sm:block" />

                <span className="text-xs text-stone-400 font-medium hidden sm:inline">Reportes Z:</span>
                <button
                  type="button"
                  onClick={handleExportCierresCSV}
                  className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-stone-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3 text-orange-400" />
                  <span>Z (CSV)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCierresExcel}
                  className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-stone-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3 text-orange-400" />
                  <span>Z (Excel)</span>
                </button>
              </div>

              {/* Atajos Rápidos de Rango */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[10px] uppercase font-bold text-stone-500 shrink-0">Rápido:</span>
                {[
                  { id: "hoy", label: "Hoy" },
                  { id: "ayer", label: "Ayer" },
                  { id: "semana", label: "7 días" },
                  { id: "mes", label: "Este Mes" },
                  { id: "mes_anterior", label: "Mes Ant." },
                  { id: "ano", label: "Año" },
                ].map((q) => {
                  const isSelected = activeQuickRange === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setQuickRange(q.id as any)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 cursor-pointer ${
                        isSelected
                          ? "bg-orange-500 text-white font-bold border border-orange-500 shadow-sm shadow-orange-500/30 scale-[1.02]"
                          : "bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-800"
                      }`}
                    >
                      {q.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Contenido / Estado Vacío o Tabla (Exacto a la referencia visual) */}
            {filteredClosedShifts.length === 0 ? (
              <div className="space-y-4">
                {/* Banner de Turno Activo si la caja está actualmente abierta */}
                {activeShift && (
                  <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                        <Clock className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                          <h4 className="text-xs sm:text-sm font-bold text-amber-300">
                            Turno de Caja Actual en Curso (Caja Abierta)
                          </h4>
                        </div>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          Iniciado por <strong className="text-stone-300">{activeShift.cashier_name || "Cajero"}</strong> el {new Date(activeShift.opened_at).toLocaleDateString("es-PE", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}. Los reportes Z se generan automáticamente al realizar el Cierre de Caja.
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/admin/caja"
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black shrink-0 transition-all shadow-md shadow-amber-500/20 cursor-pointer"
                    >
                      Ir a Cierre de Caja
                    </Link>
                  </div>
                )}

                <div className="border border-dashed border-stone-800 rounded-2xl p-8 sm:p-14 text-center flex flex-col items-center justify-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-stone-800/40 text-stone-400 flex items-center justify-center mb-1">
                    <FileText className="w-7 h-7" />
                  </div>
                  <h3 className="text-base font-bold text-white">
                    No hay reportes Z disponibles
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-400 max-w-md">
                    {closedShifts.length > 0
                      ? `Hay ${closedShifts.length} reporte(s) Z en el histórico pero ninguno coincide con el rango seleccionado (${startDate} al ${endDate}). Puedes ampliar el rango seleccionando "Este Mes" o "Año".`
                      : "Los reportes Z se registrarán aquí automáticamente cada vez que realices un Cierre de Caja desde Finanzas > Caja o el Dashboard."}
                  </p>
                  <div className="flex items-center gap-2 pt-2">
                    {closedShifts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setQuickRange("ano")}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-750 text-stone-200 text-xs font-semibold border border-stone-700/60 transition-colors cursor-pointer"
                      >
                        Ver Todo el Año
                      </button>
                    )}
                    <Link
                      href="/admin/caja"
                      className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black transition-all shadow-lg shadow-amber-500/20 cursor-pointer"
                    >
                      Ir a Finanzas / Caja
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Vista Desktop (Tabla) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs text-stone-300">
                    <thead className="bg-stone-950 uppercase text-[10px] tracking-wider text-stone-400 font-bold border-b border-stone-800">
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
                    <tbody className="divide-y divide-stone-800/70">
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
                                <Eye className="w-3 h-3 text-orange-400" />
                                <span>Ver Z</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Vista Movil (Tarjetas táctiles sin scroll lateral) */}
                <div className="block md:hidden space-y-3">
                  {filteredClosedShifts.map((s) => {
                    const diff = Number(s.difference) || 0;
                    const hasDeficit = diff < -0.1;
                    const hasSurplus = diff > 0.1;
                    return (
                      <div
                        key={s.id}
                        className="bg-stone-950/70 border border-stone-800/80 rounded-xl p-3.5 space-y-2.5 transition-colors hover:border-stone-700"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-white text-xs">
                              #{s.id.slice(-6).toUpperCase()}
                            </span>
                            <span className="text-xs text-stone-300 font-medium">{s.cashier_name}</span>
                          </div>
                          <span className="font-mono font-extrabold text-amber-400 text-sm">
                            S/ {Number(s.total_sales || 0).toFixed(2)}
                          </span>
                        </div>

                        <div className="text-[11px] text-stone-400 font-mono">
                          {new Date(s.closed_at).toLocaleString("es-PE", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>

                        <div className="grid grid-cols-2 gap-2 bg-stone-900/60 p-2 rounded-lg border border-stone-800/50 text-xs">
                          <div>
                            <span className="text-[10px] text-stone-500 block uppercase">Esp. Efectivo</span>
                            <span className="text-stone-300 font-mono text-[11px]">
                              S/ {Number(s.expected_cash || 0).toFixed(2)}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] text-stone-500 block uppercase">Contado / Dif.</span>
                            <div className="flex items-center justify-end gap-1 font-mono text-[11px]">
                              <span className="text-white font-bold">
                                S/ {Number(s.counted_cash || 0).toFixed(2)}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                                  hasDeficit
                                    ? "bg-rose-500/15 text-rose-400"
                                    : hasSurplus
                                    ? "bg-emerald-500/15 text-emerald-400"
                                    : "bg-stone-800 text-stone-400"
                                }`}
                              >
                                {diff >= 0 ? "+" : ""}S/ {diff.toFixed(2)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="pt-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => setSelectedShift(s)}
                            className="w-full py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-orange-400" />
                            <span>Ver Arqueo Z</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: VENTAS (REPORTES DE VENTAS)                        */}
      {/* ========================================================= */}
      {activeTab === "ventas" && (
        <div className="space-y-6">
          <div className="bg-stone-900/90/60 border border-stone-800 rounded-2xl p-5 md:p-6 space-y-5">
            {/* Header del Bloque */}
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-orange-400" />
                <h2 className="text-base font-bold text-white">Reportes de Ventas</h2>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Análisis detallado de las ventas por período
              </p>
            </div>

            {/* Filtros: Canal, Desde, Hasta, Botón Generar Reporte */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Canal
                </label>
                <select
                  value={selectedChannel}
                  onChange={(e) => setSelectedChannel(e.target.value)}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                >
                  <option value="all">Todos los canales</option>
                  <option value="mesa">Salón (Mesas)</option>
                  <option value="llevar">Para Llevar</option>
                  <option value="delivery">Delivery</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Desde
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setActiveQuickRange("");
                  }}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Hasta
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setActiveQuickRange("");
                  }}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                />
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setGeneratedVentas(true)}
                  className="w-full h-[41px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-lg shadow-orange-500/30 transition-all cursor-pointer"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Generar Reporte</span>
                </button>
              </div>
            </div>

            {/* Fila de Exportación y Atajos de Rango */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-stone-800/60">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-stone-400 font-medium">Exportar ventas del rango:</span>
                <button
                  type="button"
                  onClick={handleExportVentasCSV}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-stone-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3 text-emerald-400" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportVentasExcel}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-stone-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3 text-amber-400" />
                  <span>Excel</span>
                </button>
              </div>

              {/* Atajos Rápidos de Rango */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[10px] uppercase font-bold text-stone-500 shrink-0">Rápido:</span>
                {[
                  { id: "hoy", label: "Hoy" },
                  { id: "ayer", label: "Ayer" },
                  { id: "semana", label: "7 días" },
                  { id: "mes", label: "Este Mes" },
                  { id: "mes_anterior", label: "Mes Ant." },
                  { id: "ano", label: "Año" },
                ].map((q) => {
                  const isSelected = activeQuickRange === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setQuickRange(q.id as any)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 cursor-pointer ${
                        isSelected
                          ? "bg-orange-500 text-white font-bold border border-orange-500 shadow-sm shadow-orange-500/30 scale-[1.02]"
                          : "bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-800"
                      }`}
                    >
                      {q.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dashboard / Resultados generados */}
            {generatedVentas && (
              <div className="space-y-6 pt-4 border-t border-stone-800">
                {/* 4 Métricas de Ventas */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-4 rounded-xl bg-stone-950 border border-stone-800">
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

                  <div className="p-4 rounded-xl bg-stone-950 border border-stone-800">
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

                  <div className="p-4 rounded-xl bg-stone-950 border border-stone-800">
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

                  <div className="p-4 rounded-xl bg-stone-950 border border-stone-800">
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
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-stone-800"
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
                  <>
                    {/* Vista Desktop (Tabla) */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-xs text-stone-300">
                        <thead className="bg-stone-950 uppercase text-[10px] tracking-wider text-stone-400 font-bold border-b border-stone-800">
                          <tr>
                            <th className="py-2.5 px-4">Fecha</th>
                            <th className="py-2.5 px-4 text-center">Comandas</th>
                            <th className="py-2.5 px-4 text-right">Efectivo</th>
                            <th className="py-2.5 px-4 text-right">Digital</th>
                            <th className="py-2.5 px-4 text-right">Ticket Prom.</th>
                            <th className="py-2.5 px-4 text-right font-black text-white">Total Día</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-800/70">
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

                    {/* Vista Movil (Tarjetas táctiles sin scroll lateral) */}
                    <div className="block md:hidden space-y-2.5">
                      {ventasByDay.map((d) => (
                        <div
                          key={d.dateKey}
                          className="bg-stone-950/70 border border-stone-800/80 rounded-xl p-3.5 space-y-2.5 transition-colors hover:border-stone-700"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-white text-xs capitalize">{d.dateLabel}</span>
                            <span className="font-mono font-extrabold text-amber-400 text-sm">
                              S/ {d.total.toFixed(2)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-xs text-stone-400">
                            <span className="px-2 py-0.5 rounded bg-stone-900 border border-stone-800 text-stone-300 text-[11px] font-semibold">
                              {d.ordersCount} comandas
                            </span>
                            <span className="text-[11px] font-mono">
                              Ticket prom: S/ {(d.ordersCount > 0 ? d.total / d.ordersCount : 0).toFixed(2)}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 bg-stone-900/60 p-2 rounded-lg border border-stone-800/50 text-xs font-mono">
                            <div>
                              <span className="text-[10px] text-stone-500 block uppercase">Efectivo</span>
                              <span className="text-emerald-400 font-bold text-xs">S/ {d.cash.toFixed(2)}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-[10px] text-stone-500 block uppercase">Digital</span>
                              <span className="text-sky-400 font-bold text-xs">S/ {d.digital.toFixed(2)}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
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
          <div className="bg-stone-900/90/60 border border-stone-800 rounded-2xl p-5 md:p-6 space-y-5">
            <div>
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-orange-400" />
                <h2 className="text-base font-bold text-white">Inventario & Platos de la Carta</h2>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Ranking de platos con mayor volumen de venta y contribución al negocio
              </p>
            </div>

            {/* Filtros: Buscar, Desde, Hasta */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Buscar Plato / Bebida
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Filtrar por nombre o categoría..."
                    className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs pl-8 pr-3 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all"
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
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setActiveQuickRange("");
                  }}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Hasta
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setActiveQuickRange("");
                  }}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                />
              </div>
            </div>

            {/* Fila de Exportación y Atajos de Rango */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-stone-800/60">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-stone-400 font-medium">Exportar platos del rango:</span>
                <button
                  type="button"
                  onClick={handleExportInventarioCSV}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-stone-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3 text-emerald-400" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportInventarioExcel}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-stone-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3 text-amber-400" />
                  <span>Excel</span>
                </button>
              </div>

              {/* Atajos Rápidos de Rango */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[10px] uppercase font-bold text-stone-500 shrink-0">Rápido:</span>
                {[
                  { id: "hoy", label: "Hoy" },
                  { id: "ayer", label: "Ayer" },
                  { id: "semana", label: "7 días" },
                  { id: "mes", label: "Este Mes" },
                  { id: "mes_anterior", label: "Mes Ant." },
                  { id: "ano", label: "Año" },
                ].map((q) => {
                  const isSelected = activeQuickRange === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setQuickRange(q.id as any)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 cursor-pointer ${
                        isSelected
                          ? "bg-orange-500 text-white font-bold border border-orange-500 shadow-sm shadow-orange-500/30 scale-[1.02]"
                          : "bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-800"
                      }`}
                    >
                      {q.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {dishesRanking.length === 0 ? (
              <div className="text-center py-12 text-stone-500 text-xs">
                No hay consumo de platos registrado en este período.
              </div>
            ) : (
              <>
                {/* Vista Desktop (Tabla) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs text-stone-300">
                    <thead className="bg-stone-950 uppercase text-[10px] tracking-wider text-stone-400 font-bold border-b border-stone-800">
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
                    <tbody className="divide-y divide-stone-800/70">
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
                          <td className="py-3 px-4 text-center font-black text-orange-400">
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

                {/* Vista Movil (Tarjetas táctiles sin scroll lateral) */}
                <div className="block md:hidden space-y-2.5">
                  {dishesRanking.map((p, idx) => (
                    <div
                      key={p.title}
                      className="bg-stone-950/70 border border-stone-800/80 rounded-xl p-3.5 space-y-2.5 transition-colors hover:border-stone-700"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-5 h-5 rounded-md bg-stone-900 border border-stone-800 text-stone-400 text-[10px] font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="font-bold text-white text-xs truncate">{p.title}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-stone-800/80 text-[10px] text-stone-300 border border-stone-700/60 shrink-0">
                          {p.category}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 bg-stone-900/60 p-2 rounded-lg border border-stone-800/50 text-xs">
                        <div>
                          <span className="text-[10px] text-stone-500 block uppercase">Unidades</span>
                          <span className="font-black text-orange-400 text-xs">{p.quantity} und</span>
                        </div>
                        <div className="text-center">
                          <span className="text-[10px] text-stone-500 block uppercase">Precio Prom.</span>
                          <span className="text-stone-300 font-mono text-[11px]">S/ {p.avgPrice.toFixed(2)}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-stone-500 block uppercase">Recaudado</span>
                          <span className="font-black text-amber-400 font-mono text-xs">S/ {p.revenue.toFixed(2)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1 border-t border-stone-800/60">
                        <span className="text-[10px] text-stone-500 uppercase font-semibold">Participación:</span>
                        <div className="flex-1 bg-stone-850 bg-stone-900 h-1.5 rounded-full overflow-hidden border border-stone-800">
                          <div
                            className="bg-amber-500 h-full rounded-full"
                            style={{ width: `${Math.min(100, p.share)}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-bold text-stone-400">{p.share.toFixed(0)}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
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
            <div className="p-4 rounded-xl bg-stone-900/90/70 border border-stone-800">
              <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Total Egresos
              </div>
              <div className="text-xl md:text-2xl font-black text-rose-400 mt-1">
                S/ {movementsSummary.totalEgresos.toFixed(2)}
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">Compras & Gastos</div>
            </div>

            <div className="p-4 rounded-xl bg-stone-900/90/70 border border-stone-800">
              <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Total Adelantos
              </div>
              <div className="text-xl md:text-2xl font-black text-amber-400 mt-1">
                S/ {movementsSummary.totalAdelantos.toFixed(2)}
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">Personal de salón/cocina</div>
            </div>

            <div className="p-4 rounded-xl bg-stone-900/90/70 border border-stone-800">
              <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Ingresos Manuales
              </div>
              <div className="text-xl md:text-2xl font-black text-emerald-400 mt-1">
                S/ {movementsSummary.totalIngresos.toFixed(2)}
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">Inyecciones a caja</div>
            </div>

            <div className="p-4 rounded-xl bg-stone-900/90/70 border border-stone-800">
              <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                Salida Neta
              </div>
              <div className="text-xl md:text-2xl font-black text-white mt-1">
                S/ {movementsSummary.netOutflow.toFixed(2)}
              </div>
              <div className="text-[10px] text-stone-500 mt-0.5">Egresos - Ingresos</div>
            </div>
          </div>

          <div className="bg-stone-900/90/60 border border-stone-800 rounded-2xl p-5 md:p-6 space-y-5">
            <div>
              <div className="flex items-center gap-2">
                <ArrowDownRight className="w-4 h-4 text-orange-400" />
                <h2 className="text-base font-bold text-white">Historial de Movimientos de Caja</h2>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Salidas y entradas registradas durante los turnos de atención
              </p>
            </div>

            {/* Filtros: Buscar, Desde, Hasta, Tipo de Movimiento */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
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
                    placeholder="Motivo, categoría o responsable..."
                    className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs pl-8 pr-3 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all"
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
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setActiveQuickRange("");
                  }}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Hasta
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setActiveQuickRange("");
                  }}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Tipo de Movimiento
                </label>
                <select
                  value={movementTypeFilter}
                  onChange={(e) => setMovementTypeFilter(e.target.value)}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                >
                  <option value="all">Todos los movimientos</option>
                  <option value="egreso">Egresos / Gastos</option>
                  <option value="ingreso">Ingresos a Caja</option>
                  <option value="adelanto">Adelantos de Sueldo</option>
                </select>
              </div>
            </div>

            {/* Fila de Exportación y Atajos de Rango */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-stone-800/60">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-stone-400 font-medium">Exportar egresos del rango:</span>
                <button
                  type="button"
                  onClick={handleExportEgresosCSV}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-stone-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3 text-emerald-400" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportEgresosExcel}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-stone-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3 text-amber-400" />
                  <span>Excel</span>
                </button>
              </div>

              {/* Atajos Rápidos de Rango */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[10px] uppercase font-bold text-stone-500 shrink-0">Rápido:</span>
                {[
                  { id: "hoy", label: "Hoy" },
                  { id: "ayer", label: "Ayer" },
                  { id: "semana", label: "7 días" },
                  { id: "mes", label: "Este Mes" },
                  { id: "mes_anterior", label: "Mes Ant." },
                  { id: "ano", label: "Año" },
                ].map((q) => {
                  const isSelected = activeQuickRange === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setQuickRange(q.id as any)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 cursor-pointer ${
                        isSelected
                          ? "bg-orange-500 text-white font-bold border border-orange-500 shadow-sm shadow-orange-500/30 scale-[1.02]"
                          : "bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-800"
                      }`}
                    >
                      {q.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredMovements.length === 0 ? (
              <div className="text-center py-12 text-stone-500 text-xs">
                No hay movimientos registrados para el rango seleccionado.
              </div>
            ) : (
              <>
                {/* Vista Desktop (Tabla) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs text-stone-300">
                    <thead className="bg-stone-950 uppercase text-[10px] tracking-wider text-stone-400 font-bold border-b border-stone-800">
                      <tr>
                        <th className="py-2.5 px-4">Fecha & Hora</th>
                        <th className="py-2.5 px-4">Tipo</th>
                        <th className="py-2.5 px-4">Concepto / Motivo</th>
                        <th className="py-2.5 px-4">Categoría</th>
                        <th className="py-2.5 px-4">Responsable</th>
                        <th className="py-2.5 px-4 text-right font-black text-white">Monto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-800/70">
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

                {/* Vista Movil (Tarjetas táctiles sin scroll lateral) */}
                <div className="block md:hidden space-y-2.5">
                  {filteredMovements.map((m) => (
                    <div
                      key={m.id}
                      className="bg-stone-950/70 border border-stone-800/80 rounded-xl p-3.5 space-y-2.5 transition-colors hover:border-stone-700"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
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
                          <span className="font-bold text-white text-xs">{m.reason}</span>
                        </div>
                        <span className="font-mono font-extrabold text-white text-sm shrink-0">
                          S/ {Number(m.amount).toFixed(2)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs text-stone-400 pt-1 border-t border-stone-800/60">
                        <span className="text-[11px] font-mono">
                          {new Date(m.created_at).toLocaleString("es-PE", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] bg-stone-900 border border-stone-800 px-2 py-0.5 rounded text-stone-400">
                            {m.category || "General"}
                          </span>
                          <span className="text-stone-300 text-[11px] font-medium">{m.responsible}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 5: PERSONAL & MOZOS                                   */}
      {/* ========================================================= */}
      {activeTab === "personal" && (
        <div className="space-y-6">
          <div className="bg-stone-900/90/60 border border-stone-800 rounded-2xl p-5 md:p-6 space-y-5">
            <div>
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-orange-400" />
                <h2 className="text-base font-bold text-white">Productividad de Personal & Mozos</h2>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Volumen de atención y ventas generadas por cada colaborador
              </p>
            </div>

            {/* Filtros: Buscar, Desde, Hasta */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Buscar Colaborador
                </label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Filtrar por nombre de mozo..."
                    className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs pl-8 pr-3 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all"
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
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setActiveQuickRange("");
                  }}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Hasta
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setActiveQuickRange("");
                  }}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                />
              </div>
            </div>

            {/* Fila de Exportación y Atajos de Rango */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-stone-800/60">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-stone-400 font-medium">Exportar personal del rango:</span>
                <button
                  type="button"
                  onClick={handleExportPersonalCSV}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-stone-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3 text-emerald-400" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPersonalExcel}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-stone-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3 text-amber-400" />
                  <span>Excel</span>
                </button>
              </div>

              {/* Atajos Rápidos de Rango */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[10px] uppercase font-bold text-stone-500 shrink-0">Rápido:</span>
                {[
                  { id: "hoy", label: "Hoy" },
                  { id: "ayer", label: "Ayer" },
                  { id: "semana", label: "7 días" },
                  { id: "mes", label: "Este Mes" },
                  { id: "mes_anterior", label: "Mes Ant." },
                  { id: "ano", label: "Año" },
                ].map((q) => {
                  const isSelected = activeQuickRange === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setQuickRange(q.id as any)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 cursor-pointer ${
                        isSelected
                          ? "bg-orange-500 text-white font-bold border border-orange-500 shadow-sm shadow-orange-500/30 scale-[1.02]"
                          : "bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-800"
                      }`}
                    >
                      {q.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {waitersBreakdown.length === 0 ? (
              <div className="text-center py-12 text-stone-500 text-xs">
                No hay datos de atención para este período.
              </div>
            ) : (
              <>
                {/* Vista Desktop (Tabla) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs text-stone-300">
                    <thead className="bg-stone-950 uppercase text-[10px] tracking-wider text-stone-400 font-bold border-b border-stone-800">
                      <tr>
                        <th className="py-3 px-4">Colaborador</th>
                        <th className="py-3 px-4 text-center">Comandas Atendidas</th>
                        <th className="py-3 px-4 text-right">Ticket Promedio</th>
                        <th className="py-3 px-4 text-right font-black text-white">Total Vendido</th>
                        <th className="py-3 px-4 w-32">% Ventas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-800/70">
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
                                  className="bg-orange-500 h-full rounded-full"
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

                {/* Vista Movil (Tarjetas táctiles sin scroll lateral) */}
                <div className="block md:hidden space-y-2.5">
                  {waitersBreakdown.map((w) => (
                    <div
                      key={w.waiter}
                      className="bg-stone-950/70 border border-stone-800/80 rounded-xl p-3.5 space-y-2.5 transition-colors hover:border-stone-700"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-7 h-7 rounded-full bg-stone-800 text-stone-300 flex items-center justify-center font-bold text-[11px] shrink-0 border border-stone-700">
                            {w.waiter.slice(0, 2).toUpperCase()}
                          </div>
                          <span className="font-bold text-white text-xs truncate">{w.waiter}</span>
                        </div>
                        <span className="font-mono font-extrabold text-amber-400 text-sm shrink-0">
                          S/ {w.revenue.toFixed(2)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 bg-stone-900/60 p-2 rounded-lg border border-stone-800/50 text-xs">
                        <div>
                          <span className="text-[10px] text-stone-500 block uppercase">Comandas Atendidas</span>
                          <span className="font-bold text-stone-200 text-xs">{w.count}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-stone-500 block uppercase">Ticket Promedio</span>
                          <span className="font-mono font-semibold text-stone-300 text-[11px]">
                            S/ {w.avgTicket.toFixed(2)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1 border-t border-stone-800/60">
                        <span className="text-[10px] text-stone-500 uppercase font-semibold">Participación:</span>
                        <div className="flex-1 bg-stone-850 bg-stone-900 h-1.5 rounded-full overflow-hidden border border-stone-800">
                          <div
                            className="bg-orange-500 h-full rounded-full"
                            style={{ width: `${Math.min(100, w.share)}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-bold text-stone-400">{w.share.toFixed(0)}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 6: P&L (UTILIDAD NETA) (Screenshot 3)                 */}
      {/* ========================================================= */}
      {activeTab === "pnl" && (
        <div className="space-y-6">
          <div className="bg-stone-900/90/60 border border-stone-800 rounded-2xl p-5 md:p-6 space-y-5">
            {/* Header */}
            <div>
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-orange-400" />
                <h2 className="text-base font-bold text-white">Utilidad neta (P&L)</h2>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Ventas Devengadas: el valor de los pedidos y platos entregados en este rango, cobrados o no.
              </p>
            </div>

            {/* Banner Informativo Exacto (Screenshot 3) */}
            <div className="p-4 rounded-xl bg-stone-950 border border-stone-800 text-xs text-stone-300 space-y-1.5">
              <div className="font-bold text-white flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-orange-400 shrink-0" />
                <span>Por qué no cuadra con Ventas Totales ni con Total en Caja</span>
              </div>
              <p className="text-stone-400 text-[11px] leading-relaxed">
                Son números con propósitos distintos: <strong>Total en Caja</strong> es el efectivo físico en el cajón en este momento. <strong>Ventas Totales</strong> es el dinero facturado por todos los métodos de cobro en el período. <strong>P&L</strong> deduce directamente los egresos operativos y compras de insumos para calcular la rentabilidad real de la operación.
              </p>
            </div>

            {/* Filtros de P&L */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Desde
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setActiveQuickRange("");
                  }}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Hasta
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setActiveQuickRange("");
                  }}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                />
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setGeneratedPnL(true)}
                  className="w-full h-[41px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-lg shadow-orange-500/30 transition-all cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>Calcular P&L</span>
                </button>
              </div>
            </div>

            {/* Fila de Exportación y Atajos de Rango */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-stone-800/60">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-stone-400 font-medium">Exportar P&L del rango:</span>
                <button
                  type="button"
                  onClick={handleExportPnLCSV}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-stone-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3 text-emerald-400" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPnLExcel}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-200 text-xs font-semibold border border-stone-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3 text-amber-400" />
                  <span>Excel</span>
                </button>
              </div>

              {/* Atajos Rápidos de Rango */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[10px] uppercase font-bold text-stone-500 shrink-0">Rápido:</span>
                {[
                  { id: "hoy", label: "Hoy" },
                  { id: "ayer", label: "Ayer" },
                  { id: "semana", label: "7 días" },
                  { id: "mes", label: "Este Mes" },
                  { id: "mes_anterior", label: "Mes Ant." },
                  { id: "ano", label: "Año" },
                ].map((q) => {
                  const isSelected = activeQuickRange === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setQuickRange(q.id as any)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 cursor-pointer ${
                        isSelected
                          ? "bg-orange-500 text-white font-bold border border-orange-500 shadow-sm shadow-orange-500/30 scale-[1.02]"
                          : "bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-800"
                      }`}
                    >
                      {q.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Estado de Resultados Card */}
            {generatedPnL && (
              <div className="border border-stone-800 rounded-2xl bg-stone-950 p-5 space-y-4">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  Resumen de Rentabilidad Operativa
                </h3>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between py-2 border-b border-stone-800">
                    <span className="text-stone-300 font-medium">(+) Ventas de Comandas y Salón</span>
                    <span className="font-bold text-emerald-400 text-sm">
                      +S/ {pnlData.revenue.toFixed(2)}
                    </span>
                  </div>

                  {pnlData.otherIncomes > 0 && (
                    <div className="flex items-center justify-between py-2 border-b border-stone-800">
                      <span className="text-stone-300 font-medium">(+) Otros Ingresos en Caja</span>
                      <span className="font-bold text-emerald-400 text-sm">
                        +S/ {pnlData.otherIncomes.toFixed(2)}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between py-2 border-b border-stone-800">
                    <span className="text-stone-300 font-medium">(-) Egresos y Compras Operativas</span>
                    <span className="font-bold text-rose-400 text-sm">
                      -S/ {pnlData.expenses.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2 border-b border-stone-800">
                    <span className="text-stone-300 font-medium">(-) Adelantos de Sueldo a Personal</span>
                    <span className="font-bold text-amber-400 text-sm">
                      -S/ {pnlData.salaryAdvances.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-3 border-t-2 border-stone-800 text-sm">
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
          <div className="bg-stone-900/90/60 border border-stone-800 rounded-2xl p-5 md:p-6 space-y-5">
            <div>
              <div className="flex items-center gap-2">
                <PieChart className="w-4 h-4 text-orange-400" />
                <h2 className="text-base font-bold text-white">Análisis Avanzado</h2>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Dashboard ejecutivo con métricas clave del negocio
              </p>
            </div>

            {/* Filtros: Desde, Hasta, Generar Análisis */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Desde
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setActiveQuickRange("");
                  }}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Hasta
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setActiveQuickRange("");
                  }}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all cursor-pointer"
                />
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setGeneratedAnalisis(true)}
                  className="w-full h-[41px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-lg shadow-orange-500/30 transition-all cursor-pointer"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Generar Análisis</span>
                </button>
              </div>
            </div>

            {/* Fila de Atajos de Rango */}
            <div className="flex items-center justify-end gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-stone-800/60">
              <span className="text-[10px] uppercase font-bold text-stone-500 shrink-0">Rápido:</span>
              {[
                { id: "hoy", label: "Hoy" },
                { id: "ayer", label: "Ayer" },
                { id: "semana", label: "7 días" },
                { id: "mes", label: "Este Mes" },
                { id: "mes_anterior", label: "Mes Ant." },
                { id: "ano", label: "Año" },
              ].map((q) => {
                const isSelected = activeQuickRange === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setQuickRange(q.id as any)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all shrink-0 cursor-pointer ${
                      isSelected
                        ? "bg-orange-500 text-white font-bold border border-orange-500 shadow-sm shadow-orange-500/30 scale-[1.02]"
                        : "bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-800"
                    }`}
                  >
                    {q.label}
                  </button>
                );
              })}
            </div>

            {/* Contenido / Dashboard Ejecutivo */}
            {generatedAnalisis ? (
              <div className="space-y-6 pt-4 border-t border-stone-800">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Mix de Métodos de Pago */}
                  <div className="p-5 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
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
                  <div className="p-5 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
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
                                className="bg-orange-500 h-full rounded-full"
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
              <div className="border border-dashed border-stone-800 rounded-2xl p-12 text-center flex flex-col items-center justify-center space-y-3">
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
          <div className="relative w-full max-w-md bg-stone-900/90 border border-stone-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-orange-400" />
                <h3 className="text-sm font-bold text-white">
                  Reporte Z: #{selectedShift.id.slice(-6).toUpperCase()}
                </h3>
              </div>
              <button
                onClick={() => setSelectedShift(null)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-stone-800">
                <span className="text-stone-400">Cajero Responsable</span>
                <span className="text-white font-bold">{selectedShift.cashier_name}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-stone-800">
                <span className="text-stone-400">Apertura</span>
                <span className="text-stone-300">
                  {new Date(selectedShift.opened_at).toLocaleString("es-PE")}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-stone-800">
                <span className="text-stone-400">Cierre</span>
                <span className="text-stone-300">
                  {new Date(selectedShift.closed_at).toLocaleString("es-PE")}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-stone-800">
                <span className="text-stone-400">Efectivo Inicial</span>
                <span className="text-white">
                  S/ {Number(selectedShift.initial_amount || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-stone-800">
                <span className="text-stone-400">Ventas en Efectivo</span>
                <span className="text-emerald-400 font-bold">
                  +S/ {Number(selectedShift.cash_sales || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-stone-800">
                <span className="text-stone-400">Total Egresos / Gastos</span>
                <span className="text-rose-400 font-bold">
                  -S/ {Number(selectedShift.total_egresos || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-stone-800">
                <span className="text-stone-400">Efectivo Esperado</span>
                <span className="text-white font-bold">
                  S/ {Number(selectedShift.expected_cash || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-stone-800">
                <span className="text-stone-400">Efectivo Contado</span>
                <span className="text-white font-bold">
                  S/ {Number(selectedShift.counted_cash || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-t border-stone-800 text-sm">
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
                className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs cursor-pointer shadow-lg shadow-orange-500/20"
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
