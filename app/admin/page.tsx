"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import { useAuthStore } from "@/lib/stores/auth";
import { shouldPausePolling, IDLE_TIMEOUTS } from "@/lib/hooks/usePollingGuard";
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Percent,
  ShoppingCart,
  ShoppingBag,
  Building2,
  Calendar,
  ChevronDown,
  Award,
  Crown,
  Users,
  Clock,
  ShieldCheck,
  Tag,
  Heart,
  AlertCircle,
  ArrowUpRight,
  ArrowDownRight,
  Zap,
  RefreshCw,
  PieChart,
  Store,
  Check,
  X,
  Utensils,
  Receipt,
  Minus,
  Layers,
} from "lucide-react";

interface OrderItem {
  product_id?: string;
  title: string;
  price: number;
  quantity: number;
  notes?: string;
}

interface ActiveOrder {
  id: string;
  total: number;
  subtotal: number;
  items: OrderItem[];
  payment_method?: string;
  payment_status?: string;
  status: string;
  created_at: string;
  customer_name?: string;
  table_number?: string | null;
  order_type?: string;
  archived?: boolean;
  notes?: string;
}

export default function AdminDashboard() {
  const { user } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<ActiveOrder[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [cashShiftData, setCashShiftData] = useState<any>(null);
  const [tablesData, setTablesData] = useState<any>(null);

  // FILTRO DE TIEMPO (HOY POR DEFECTO, CON SOPORTE PERSONALIZADO)
  const [timePeriod, setTimePeriod] = useState<"hoy" | "semana" | "mes" | "ano" | "personalizado">("hoy");
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  });
  const [showCustomDateModal, setShowCustomDateModal] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState("all");

  // El banner de bienvenida solo debe aparecer 5 segundos máximo
  const [showWelcomeBanner, setShowWelcomeBanner] = useState(true);
  const [bannerFading, setBannerFading] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setBannerFading(true), 4300);
    const hideTimer = setTimeout(() => setShowWelcomeBanner(false), 5000);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  // Obtener tenant activo con soporte para localStorage y Zustand
  const getTenantTarget = useCallback(() => {
    if (typeof window !== "undefined") {
      const lsSlug = localStorage.getItem("active_store_slug");
      if (lsSlug) return lsSlug;
    }
    return user?.storeSlug || (user as any)?.restaurantId || "";
  }, [user]);

  // Cargar configuración estática (categorías, productos, mesas) solo al inicio o cambio de sucursal
  const fetchInitialConfig = useCallback(async () => {
    try {
      const tenantTarget = getTenantTarget();
      const headers: Record<string, string> = {};
      if (tenantTarget) headers['x-restaurant-id'] = tenantTarget;
      const qs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : '';

      const [catRes, prodRes, tablesRes] = await Promise.all([
        fetch(`/api/admin/categories${qs}`, { headers }).then((r) => r.json()).catch(() => ({ data: [] })),
        fetch(`/api/products${qs}`, { headers }).then((r) => r.json()).catch(() => ({ data: [] })),
        fetch(`/api/admin/tables${qs}`, { headers }).then((r) => r.json()).catch(() => ({ data: null })),
      ]);

      setCategories(catRes.data || []);
      setProducts(prodRes.data || []);
      if (tablesRes?.data) setTablesData(tablesRes.data);
    } catch (e) {
      console.error("Error fetching static config data:", e);
    }
  }, [getTenantTarget]);

  // Cargar datos dinámicos (órdenes y arqueo de caja)
  const fetchDynamicData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const tenantTarget = getTenantTarget();
      const headers: Record<string, string> = {};
      if (tenantTarget) headers['x-restaurant-id'] = tenantTarget;
      const qs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : '';

      const ordersQs = qs ? `${qs}&limit=80` : '?limit=80';
      const [ordersRes, cashRes] = await Promise.all([
        fetch(`/api/admin/orders${ordersQs}`, { headers }).then((r) => r.json()).catch(() => ({ data: [] })),
        fetch(`/api/admin/cash-shift${qs}`, { headers }).then((r) => r.json()).catch(() => ({})),
      ]);

      setOrders(ordersRes.data || []);
      if (cashRes?.data || cashRes?.summary) {
        setCashShiftData(cashRes.data || cashRes);
      }
    } catch (e) {
      console.error("Error fetching dashboard dynamic data:", e);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [getTenantTarget]);

  // Refresco manual completo para el botón de actualizar
  const fetchData = useCallback(async (silent = false) => {
    await Promise.all([fetchInitialConfig(), fetchDynamicData(silent)]);
  }, [fetchInitialConfig, fetchDynamicData]);

  const activeTenantSlug = getTenantTarget();

  useEffect(() => {
    fetchInitialConfig();
    fetchDynamicData();

    // Polling inteligente cada 35 segundos: pausado si la pestaña está oculta
    // o si nadie usa la cuenta hace más de 10 min (ahorro de lecturas y egress)
    const interval = setInterval(() => {
      if (shouldPausePolling(IDLE_TIMEOUTS.staff)) return;
      fetchDynamicData(true);
    }, 35000);

    // Refresco inmediato al volver a la pestaña activa
    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        fetchDynamicData(true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [activeTenantSlug, fetchInitialConfig, fetchDynamicData]);

  // Obtener nombre del negocio para sucursales
  const restaurantDisplayName = useMemo(() => {
    const raw = user?.restaurantName || (user as any)?.name || activeTenantSlug || "";
    if (!raw || raw.toLowerCase() === "quebravazo") return "QUEBRAVAZO!";
    return raw.toUpperCase();
  }, [user, activeTenantSlug]);

  // Lista dinámica de sucursales según el restaurante activo
  const availableBranches = useMemo(() => {
    if (activeTenantSlug === "quebravazo") {
      return [
        { id: "all", label: "Todas las Sucursales" },
        { id: "principal", label: "QUEBRAVAZO! PRINCIPAL" },
        { id: "terraza", label: "QUEBRAVAZO! TERRAZA" },
      ];
    }

    const list: { id: string; label: string }[] = [
      { id: "all", label: "Todas las Sucursales" },
    ];

    const zones = new Set<string>();
    if (tablesData?.tables && Array.isArray(tablesData.tables)) {
      tablesData.tables.forEach((t: any) => {
        if (t.zone && typeof t.zone === "string" && t.zone.trim()) {
          zones.add(t.zone.trim());
        }
      });
    }

    if (zones.size > 1) {
      zones.forEach((z) => {
        list.push({
          id: z.toLowerCase(),
          label: `${restaurantDisplayName} - ${z.toUpperCase()}`,
        });
      });
    } else {
      const mainBranchName = user?.branch || `${restaurantDisplayName} - PRINCIPAL`;
      list.push({
        id: "principal",
        label: mainBranchName,
      });
    }

    return list;
  }, [activeTenantSlug, tablesData, user?.branch, restaurantDisplayName]);

  // Filtrado reactivo de comandas según el período y sucursal seleccionada
  const { filteredOrders, previousPeriodOrders, comparisonLabel } = useMemo(() => {
    const now = new Date();

    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);
    const yesterdayEnd = new Date(todayEnd);
    yesterdayEnd.setDate(yesterdayEnd.getDate() - 1);

    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - 6);
    const prevWeekStart = new Date(weekStart);
    prevWeekStart.setDate(prevWeekStart.getDate() - 7);
    const prevWeekEnd = new Date(weekStart);
    prevWeekEnd.setMilliseconds(-1);

    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
    const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

    const yearStart = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
    const prevYearStart = new Date(now.getFullYear() - 1, 0, 1, 0, 0, 0, 0);
    const prevYearEnd = new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59, 999);

    let currentStart = todayStart;
    let currentEnd = todayEnd;
    let prevStart = yesterdayStart;
    let prevEnd = yesterdayEnd;
    let compLabel = "vs ayer";

    if (timePeriod === "semana") {
      currentStart = weekStart;
      currentEnd = todayEnd;
      prevStart = prevWeekStart;
      prevEnd = prevWeekEnd;
      compLabel = "vs sem anterior";
    } else if (timePeriod === "mes") {
      currentStart = monthStart;
      currentEnd = todayEnd;
      prevStart = prevMonthStart;
      prevEnd = prevMonthEnd;
      compLabel = "vs mes anterior";
    } else if (timePeriod === "ano") {
      currentStart = yearStart;
      currentEnd = todayEnd;
      prevStart = prevYearStart;
      prevEnd = prevYearEnd;
      compLabel = "vs año anterior";
    } else if (timePeriod === "personalizado") {
      const [sy, sm, sd] = (customStartDate || "").split("-").map(Number);
      const [ey, em, ed] = (customEndDate || "").split("-").map(Number);
      currentStart = new Date(sy || now.getFullYear(), (sm || 1) - 1, sd || 1, 0, 0, 0, 0);
      currentEnd = new Date(ey || now.getFullYear(), (em || 1) - 1, ed || 1, 23, 59, 59, 999);
      const diffMs = Math.max(86400000, currentEnd.getTime() - currentStart.getTime());
      prevEnd = new Date(currentStart.getTime() - 1);
      prevStart = new Date(prevEnd.getTime() - diffMs);
      compLabel = "vs período anterior";
    }

    const current = orders.filter((o) => {
      if (!o.created_at) return false;
      const d = new Date(o.created_at);
      if (isNaN(d.getTime())) return false;
      const inDate = d >= currentStart && d <= currentEnd;
      if (!inDate) return false;

      // Filtro de sucursal dinámico por tenant
      if (selectedBranch && selectedBranch !== "all") {
        if (activeTenantSlug === "quebravazo") {
          const text = `${o.table_number || ""} ${o.order_type || ""} ${o.notes || ""}`.toLowerCase();
          if (selectedBranch === "terraza") {
            return text.includes("terraza");
          } else if (selectedBranch === "principal") {
            return !text.includes("terraza");
          }
        } else {
          // Si el usuario seleccionó una zona específica de mesas
          if (tablesData?.tables && Array.isArray(tablesData.tables)) {
            const tableObj = tablesData.tables.find(
              (t: any) => String(t.number) === String(o.table_number) || String(t.label) === String(o.table_number)
            );
            if (tableObj && tableObj.zone) {
              if (tableObj.zone.toLowerCase() !== selectedBranch.toLowerCase()) {
                return false;
              }
            }
          }
        }
      }
      return true;
    });

    const previous = orders.filter((o) => {
      if (!o.created_at) return false;
      const d = new Date(o.created_at);
      if (isNaN(d.getTime())) return false;
      return d >= prevStart && d <= prevEnd;
    });

    return {
      filteredOrders: current,
      previousPeriodOrders: previous,
      comparisonLabel: compLabel,
    };
  }, [orders, timePeriod, selectedBranch, customStartDate, customEndDate]);

  // Compute 100% REAL metrics without fake fallbacks
  const computedMetrics = useMemo(() => {
    // 1. Total ventas del período seleccionado (0 si no hay pedidos)
    const totalSales = filteredOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const orderCount = filteredOrders.length;
    const avgTicket = orderCount > 0 ? totalSales / orderCount : 0;

    // 2. Comparativa de ventas con el período anterior
    const previousSales = previousPeriodOrders.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    let percentChange = 0;
    let percentDirection: "up" | "down" | "neutral" = "neutral";

    if (previousSales === 0 && totalSales > 0) {
      percentChange = 100;
      percentDirection = "up";
    } else if (previousSales > 0 && totalSales === 0) {
      percentChange = -100;
      percentDirection = "down";
    } else if (previousSales > 0 && totalSales > 0) {
      percentChange = Math.round(((totalSales - previousSales) / previousSales) * 100);
      percentDirection = percentChange > 0 ? "up" : percentChange < 0 ? "down" : "neutral";
    }

    // 3. Margen bruto (estimado para gastronomía 65% sobre ventas netas)
    const marginPercent = totalSales > 0 ? 65.0 : 0.0;
    const marginAmount = totalSales * (marginPercent / 100);

    // 4. Por Cobrar / Pedidos pendientes de pago
    const pendingOrdersList = orders.filter(
      (o) => o.payment_status !== "paid" && o.status !== "cancelled" && !o.archived
    );
    const pendingDepositsTotal = pendingOrdersList.reduce((sum, o) => sum + (Number(o.total) || 0), 0);
    const pendingDepositsCount = pendingOrdersList.length;

    // 5. Estado Caja: conectado al turno activo de caja
    const activeShift = cashShiftData?.activeShift;
    const isShiftOpen = activeShift && activeShift.status === "open";
    const cashierName = activeShift?.cashier_name || "Caja Principal";

    const activeTablesSet = new Set(
      orders
        .filter((o) => {
          const isSalonOrder = o.order_type !== "llevar" && o.order_type !== "delivery";
          return Boolean(
            o.table_number &&
            isSalonOrder &&
            o.payment_status !== "paid" &&
            o.status !== "cancelled" &&
            o.status !== "completed" &&
            !o.archived
          );
        })
        .map((o) => String(o.table_number))
    );
    const activeTablesCount = activeTablesSet.size;

    // 6. Hora Pico real del período
    const hourTotals: Record<number, number> = {};
    filteredOrders.forEach((o) => {
      if (!o.created_at) return;
      const h = new Date(o.created_at).getHours();
      hourTotals[h] = (hourTotals[h] || 0) + (Number(o.total) || 0);
    });

    let peakH = -1;
    let peakMax = 0;
    Object.entries(hourTotals).forEach(([h, tot]) => {
      if (tot > peakMax) {
        peakMax = tot;
        peakH = Number(h);
      }
    });

    const peakHour = peakH >= 0 ? `${String(peakH).padStart(2, "0")}:00` : "--:--";
    const peakHourSales = peakMax;

    // 7. Métodos de pago reales del período
    let cashCount = 0;
    let yapeCount = 0;
    let cardCount = 0;
    let plinCount = 0;
    let otherCount = 0;

    filteredOrders.forEach((o) => {
      const method = (o.payment_method || "").toLowerCase();
      const val = Number(o.total) || 0;
      if (method.includes("efectivo") || method.includes("cash")) cashCount += val;
      else if (method.includes("yape")) yapeCount += val;
      else if (method.includes("tarjeta") || method.includes("card") || method.includes("pos")) cardCount += val;
      else if (method.includes("plin")) plinCount += val;
      else otherCount += val;
    });

    const totalPaymentVolume = cashCount + yapeCount + cardCount + plinCount + otherCount || 1;
    const cashPercent = totalSales > 0 ? Math.round((cashCount / totalPaymentVolume) * 100) : 0;
    const yapePercent = totalSales > 0 ? Math.round((yapeCount / totalPaymentVolume) * 100) : 0;
    const plinPercent = totalSales > 0 ? Math.round((plinCount / totalPaymentVolume) * 100) : 0;
    const cardPercent = totalSales > 0 ? Math.round((cardCount / totalPaymentVolume) * 100) : 0;

    // 8. Productos Estrella reales del período
    const productFrequency: Record<
      string,
      { title: string; count: number; revenue: number; category: string }
    > = {};

    filteredOrders.forEach((o) => {
      (o.items || []).forEach((item) => {
        const key = item.title?.trim() || "Platillo";
        if (!productFrequency[key]) {
          const matchedProd = products.find(
            (p) => p.title?.toLowerCase().trim() === key.toLowerCase().trim()
          );
          productFrequency[key] = {
            title: key,
            count: 0,
            revenue: 0,
            category: matchedProd?.category || "Carta",
          };
        }
        productFrequency[key].count += item.quantity || 1;
        productFrequency[key].revenue += (Number(item.price) || 0) * (item.quantity || 1);
      });
    });

    const topProductsList = Object.values(productFrequency)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // 9. Mejores Clientes reales del período
    const customerMap: Record<string, { name: string; visits: number; totalSpent: number }> = {};
    filteredOrders.forEach((o) => {
      const name = o.customer_name?.trim() || (o.table_number ? `Mesa ${o.table_number}` : "Cliente Mostrador");
      if (!customerMap[name]) {
        customerMap[name] = { name, visits: 0, totalSpent: 0 };
      }
      customerMap[name].visits += 1;
      customerMap[name].totalSpent += Number(o.total) || 0;
    });

    const topCustomersList = Object.values(customerMap)
      .sort((a, b) => b.totalSpent - a.totalSpent)
      .slice(0, 3);

    // 10. Fidelización y CLV real
    const totalCustomersEver = new Set(orders.map((o) => o.customer_name?.trim() || o.table_number || o.id)).size;
    const repeatCustomers = Object.values(customerMap).filter((c) => c.visits > 1).length;
    const retentionRate = customerMap && Object.keys(customerMap).length > 0
      ? ((repeatCustomers / Object.keys(customerMap).length) * 100).toFixed(1)
      : "0.0";
    const clvAverage = totalCustomersEver > 0
      ? (orders.reduce((s, o) => s + (Number(o.total) || 0), 0) / totalCustomersEver).toFixed(2)
      : "0.00";

    // 11. Tendencia de Ventas (Spline Gráfico)
    let trendLabels = ["06:00", "12:00", "18:00", "23:00"];
    let trendValues = [0, 0, 0, 0];

    if (timePeriod === "hoy") {
      trendLabels = ["Mañana (6-12)", "Almuerzo (12-16)", "Tarde (16-20)", "Noche (20-24)"];
      const bins = [0, 0, 0, 0];
      filteredOrders.forEach((o) => {
        const h = new Date(o.created_at).getHours();
        const t = Number(o.total) || 0;
        if (h < 12) bins[0] += t;
        else if (h < 16) bins[1] += t;
        else if (h < 20) bins[2] += t;
        else bins[3] += t;
      });
      trendValues = bins;
    } else if (timePeriod === "semana") {
      trendLabels = ["Días 1-2", "Días 3-4", "Días 5-6", "Hoy"];
      const bins = [0, 0, 0, 0];
      const nowMs = Date.now();
      filteredOrders.forEach((o) => {
        const diffDays = Math.max(0, Math.floor((nowMs - new Date(o.created_at).getTime()) / (1000 * 3600 * 24)));
        const t = Number(o.total) || 0;
        if (diffDays <= 1) bins[3] += t;
        else if (diffDays <= 3) bins[2] += t;
        else if (diffDays <= 5) bins[1] += t;
        else bins[0] += t;
      });
      trendValues = bins;
    } else if (timePeriod === "ano") {
      trendLabels = ["Trim 1", "Trim 2", "Trim 3", "Trim 4"];
      const bins = [0, 0, 0, 0];
      filteredOrders.forEach((o) => {
        const m = new Date(o.created_at).getMonth();
        const t = Number(o.total) || 0;
        bins[Math.floor(m / 3)] += t;
      });
      trendValues = bins;
    } else if (timePeriod === "personalizado") {
      trendLabels = ["P1", "P2", "P3", "P4"];
      const bins = [0, 0, 0, 0];
      const sMs = new Date(customStartDate || Date.now()).getTime();
      const eMs = new Date(customEndDate || Date.now()).getTime();
      const span = Math.max(86400000, eMs - sMs);
      filteredOrders.forEach((o) => {
        const oMs = new Date(o.created_at).getTime();
        const ratio = Math.min(0.999, Math.max(0, (oMs - sMs) / span));
        const idx = Math.min(3, Math.floor(ratio * 4));
        bins[idx] += Number(o.total) || 0;
      });
      trendValues = bins;
    } else {
      trendLabels = ["Sem 1", "Sem 2", "Sem 3", "Sem 4"];
      const bins = [0, 0, 0, 0];
      filteredOrders.forEach((o) => {
        const day = new Date(o.created_at).getDate();
        const t = Number(o.total) || 0;
        if (day <= 7) bins[0] += t;
        else if (day <= 14) bins[1] += t;
        else if (day <= 21) bins[2] += t;
        else bins[3] += t;
      });
      trendValues = bins;
    }

    const maxTrendVal = Math.max(...trendValues, 50);
    const xCoords = [60, 260, 460, 650];
    const yCoords = trendValues.map((val) => Math.round(210 - (val / maxTrendVal) * 165));

    const pathLine = `M ${xCoords[0]} ${yCoords[0]} C ${xCoords[0] + 70} ${yCoords[0]}, ${xCoords[1] - 70} ${yCoords[1]}, ${xCoords[1]} ${yCoords[1]} C ${xCoords[1] + 70} ${yCoords[1]}, ${xCoords[2] - 70} ${yCoords[2]}, ${xCoords[2]} ${yCoords[2]} C ${xCoords[2] + 70} ${yCoords[2]}, ${xCoords[3] - 70} ${yCoords[3]}, ${xCoords[3]} ${yCoords[3]}`;
    const pathArea = `${pathLine} L ${xCoords[3]} 215 L ${xCoords[0]} 215 Z`;

    // 12. Ventas reales de los últimos 7 días calendario
    const nowObj = new Date();
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const targetDate = new Date();
      targetDate.setDate(nowObj.getDate() - (6 - i));
      const dayStr = i === 6 ? "Hoy" : targetDate.toLocaleDateString("es-PE", { day: "2-digit", month: "short" });
      const dayTotal = orders
        .filter((o) => {
          if (!o.created_at) return false;
          const od = new Date(o.created_at);
          return od.toDateString() === targetDate.toDateString();
        })
        .reduce((sum, o) => sum + (Number(o.total) || 0), 0);
      return { day: dayStr, value: dayTotal };
    });

    const maxDayVal = Math.max(...last7Days.map((d) => d.value), 20);
    const dailySalesList = last7Days.map((d) => ({
      ...d,
      heightPercent: Math.max(8, Math.min(95, Math.round((d.value / maxDayVal) * 100))),
    }));

    // 13. Métricas reales de inventario
    const totalActiveProducts = products.length;
    const totalStockUnits = products.reduce((acc, p) => acc + (Number(p.stock) || 0), 0);
    const inventoryEstimatedValue = products.reduce(
      (acc, p) => acc + (Number(p.stock) || 0) * (Number(p.price) || 0),
      0
    );
    const lowStockCount = products.filter((p) => Number(p.stock || 0) <= 5).length;

    // 14. Ventas por categoría reales del período
    const catRevenueMap: Record<string, number> = {};
    filteredOrders.forEach((o) => {
      (o.items || []).forEach((it) => {
        const foundProd = products.find(
          (p) => p.title?.toLowerCase().trim() === (it.title || "").toLowerCase().trim()
        );
        const catName = foundProd?.category || "Otros";
        catRevenueMap[catName] = (catRevenueMap[catName] || 0) + (Number(it.price) || 0) * (it.quantity || 1);
      });
    });

    const catEntries = Object.entries(catRevenueMap).sort((a, b) => b[1] - a[1]);
    const totalCatRevenue = catEntries.reduce((s, [, v]) => s + v, 0) || 1;
    const catColors = ["#eab308", "#10b981", "#f97316", "#3b82f6", "#a855f7"];
    const catList =
      catEntries.length > 0
        ? catEntries.slice(0, 4).map(([name, rev], idx) => ({
            name,
            rev,
            percent: Math.max(1, Math.round((rev / totalCatRevenue) * 100)),
            color: catColors[idx % catColors.length],
          }))
        : categories.slice(0, 4).map((c, idx) => ({
            name: c.name || "Categoría",
            rev: 0,
            percent: 0,
            color: catColors[idx % catColors.length],
          }));

    let currentOffset = 0;
    const catArcs = catList.map((c) => {
      const dash = Math.round((c.percent / 100) * 239);
      const offset = currentOffset;
      currentOffset += dash;
      return { ...c, dash, offset };
    });

    // 15. Canales de atención reales
    let salonTotal = 0;
    let salonCount = 0;
    let takeawayTotal = 0;
    let takeawayCount = 0;
    let deliveryTotal = 0;
    let deliveryCount = 0;

    filteredOrders.forEach((o) => {
      const tot = Number(o.total) || 0;
      const t = `${o.order_type || ""} ${o.table_number ? "salon" : ""}`.toLowerCase();
      if (t.includes("llevar") || t.includes("takeaway") || t.includes("para_llevar")) {
        takeawayTotal += tot;
        takeawayCount += 1;
      } else if (t.includes("delivery")) {
        deliveryTotal += tot;
        deliveryCount += 1;
      } else {
        salonTotal += tot;
        salonCount += 1;
      }
    });

    const channelStats = {
      salon: { total: salonTotal, count: salonCount, avg: salonCount > 0 ? salonTotal / salonCount : 0 },
      takeaway: { total: takeawayTotal, count: takeawayCount, avg: takeawayCount > 0 ? takeawayTotal / takeawayCount : 0 },
      delivery: { total: deliveryTotal, count: deliveryCount, avg: deliveryCount > 0 ? deliveryTotal / deliveryCount : 0 },
    };

    return {
      totalSales,
      orderCount,
      avgTicket,
      percentChange,
      percentDirection,
      marginPercent,
      marginAmount,
      pendingDepositsTotal,
      pendingDepositsCount,
      isShiftOpen,
      cashierName,
      activeTablesCount,
      peakHour,
      peakHourSales,
      cashCount,
      yapeCount,
      cardCount,
      plinCount,
      cashPercent,
      yapePercent,
      plinPercent,
      cardPercent,
      topProductsList,
      topCustomersList,
      retentionRate,
      clvAverage,
      trendLabels,
      trendValues,
      maxTrendVal,
      xCoords,
      yCoords,
      pathLine,
      pathArea,
      dailySalesList,
      totalActiveProducts,
      totalStockUnits,
      inventoryEstimatedValue,
      catList,
      catArcs,
      lowStockCount,
      channelStats,
    };
  }, [orders, filteredOrders, previousPeriodOrders, cashShiftData, products, categories, timePeriod]);

  const maxProductRevenue = Math.max(...computedMetrics.topProductsList.map((p) => p.revenue), 1);

  // Configuración de mesas del local
  const allTables = useMemo(() => {
    if (tablesData?.tables && Array.isArray(tablesData.tables) && tablesData.tables.length > 0) {
      return tablesData.tables.filter((t: any) => t.is_active !== false);
    }
    const total = Number(tablesData?.total_tables) || 12;
    return Array.from({ length: total }, (_, i) => ({
      id: `table_${i + 1}`,
      number: String(i + 1),
      label: `Mesa ${i + 1}`,
      capacity: 4,
      zone: "Salón Principal",
      is_active: true,
    }));
  }, [tablesData]);

  // Mapa de mesas con pedidos activos en tiempo real
  const occupiedTablesMap = useMemo(() => {
    const map = new Map<string, ActiveOrder>();
    orders.forEach((o) => {
      const isSalonOrder = o.order_type !== "llevar" && o.order_type !== "delivery";
      const isUnpaid = o.payment_status !== "paid";
      const isActive = o.status !== "completed" && o.status !== "cancelled" && !o.archived;
      if (o.table_number && isSalonOrder && isUnpaid && isActive) {
        if (!map.has(String(o.table_number))) {
          map.set(String(o.table_number), o);
        }
      }
    });
    return map;
  }, [orders]);

  const occupiedCount = allTables.filter((t: any) => occupiedTablesMap.has(String(t.number))).length;
  const freeCount = Math.max(0, allTables.length - occupiedCount);
  const occupancyPercent = allTables.length > 0 ? Math.round((occupiedCount / allTables.length) * 100) : 0;

  // Cálculo inteligente de comensales / personas aprox. que visitaron el local
  const visitorMetrics = useMemo(() => {
    const salonOrders = filteredOrders.filter((o) => {
      if (o.status === "cancelled") return false;
      return Boolean(o.table_number || o.order_type === "mesa" || o.order_type === "salon" || !o.order_type);
    });

    let totalEstimatedPersons = 0;
    let totalDishesCount = 0;
    let totalDrinksCount = 0;
    const tablesServedSet = new Set<string>();

    salonOrders.forEach((order) => {
      if (order.table_number) {
        tablesServedSet.add(String(order.table_number));
      }

      let explicitPersons = 0;
      if ((order as any).covers && Number((order as any).covers) > 0) {
        explicitPersons = Number((order as any).covers);
      } else if ((order as any).diners && Number((order as any).diners) > 0) {
        explicitPersons = Number((order as any).diners);
      } else if (order.notes) {
        const match = order.notes.match(/(\d+)\s*(personas|comensales|pax|pers)/i);
        if (match && Number(match[1]) > 0 && Number(match[1]) <= 20) {
          explicitPersons = Number(match[1]);
        }
      }

      if (explicitPersons > 0) {
        totalEstimatedPersons += explicitPersons;
      } else {
        let foodItems = 0;
        let drinkItems = 0;

        order.items?.forEach((item) => {
          const titleLower = (item.title || "").toLowerCase();
          const isDrink =
            titleLower.includes("gaseosa") ||
            titleLower.includes("bebida") ||
            titleLower.includes("cerveza") ||
            titleLower.includes("chicha") ||
            titleLower.includes("limonada") ||
            titleLower.includes("agua") ||
            titleLower.includes("jugo") ||
            titleLower.includes("trago") ||
            titleLower.includes("coctel") ||
            titleLower.includes("chilcano") ||
            titleLower.includes("pisco");

          if (isDrink) {
            drinkItems += item.quantity || 1;
          } else {
            foodItems += item.quantity || 1;
          }
        });

        totalDishesCount += foodItems;
        totalDrinksCount += drinkItems;

        let estimatedOrderPersons = 1;
        if (foodItems > 0) {
          // Un comensal típicamente pide 1 plato principal
          estimatedOrderPersons = Math.max(1, foodItems);
        } else if (drinkItems > 0) {
          estimatedOrderPersons = Math.max(1, Math.ceil(drinkItems / 1.5));
        } else {
          estimatedOrderPersons = 1;
        }

        totalEstimatedPersons += estimatedOrderPersons;
      }
    });

    const uniqueTables = tablesServedSet.size || salonOrders.length;
    const avgPersonsPerTable =
      uniqueTables > 0 ? (totalEstimatedPersons / uniqueTables).toFixed(1) : "0";

    return {
      totalEstimatedPersons,
      uniqueTables,
      totalComandas: salonOrders.length,
      totalDishesCount,
      totalDrinksCount,
      avgPersonsPerTable,
    };
  }, [filteredOrders]);

  return (
    <div className="space-y-6 w-full pb-16 font-sans">
      {/* ========================================================================= */}
      {/* 1. HERO BANNER: BIENVENIDA AL DASHBOARD (DESAPARECE EN 5 SEGUNDOS MÁXIMO) */}
      {/* ========================================================================= */}
      {showWelcomeBanner && (
        <div
          className={`relative rounded-3xl bg-gradient-to-r from-orange-600 via-amber-600 to-orange-700 p-6 sm:p-8 text-white shadow-xl shadow-orange-950/20 overflow-hidden transition-all duration-700 ease-in-out ${
            bannerFading
              ? "opacity-0 -translate-y-4 max-h-0 py-0 mb-0 pointer-events-none scale-95"
              : "opacity-100 max-h-96 scale-100"
          }`}
        >
          <button
            type="button"
            onClick={() => setShowWelcomeBanner(false)}
            className="absolute right-4 top-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition cursor-pointer z-20"
            title="Cerrar bienvenida"
          >
            <X size={16} />
          </button>

          <div className="absolute -right-16 -top-16 w-80 h-80 bg-white/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute right-1/3 -bottom-20 w-64 h-64 bg-amber-500/20 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-xs font-bold text-white/90">
              <Zap size={13} className="text-amber-200 fill-amber-200" />
              <span>Dashboard en Vivo</span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white drop-shadow-sm">
              ¡Bienvenido, {user?.name || "Administrador"}!
            </h1>
            <p className="text-xs sm:text-sm text-orange-100/90 font-medium max-w-2xl">
              Panel en tiempo real con las ventas del día, estado de caja, inventario y pedidos.
            </p>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. BARRA DE RESUMEN GENERAL + FILTROS DE SUCURSAL Y PERÍODO */}
      {/* ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
            Resumen General
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[10px] font-black uppercase tracking-wider">
            {user?.role === "owner" ? "DUEÑO" : user?.role === "superadmin" ? "SUPERADMIN" : "ADMIN"}
          </span>
          <span className="text-xs font-medium text-stone-400">
            {timePeriod === "hoy"
              ? "• Mostrando hoy"
              : timePeriod === "semana"
              ? "• Esta semana"
              : timePeriod === "mes"
              ? "• Este mes"
              : timePeriod === "ano"
              ? "• Este año"
              : `• ${customStartDate.slice(5)} al ${customEndDate.slice(5)}`}
          </span>
        </div>

        {/* Controles de Filtros: 1 sola fila en móvil y desktop */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {/* Sucursal */}
          <div className="relative flex-1 min-w-0 sm:flex-none">
            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="w-full appearance-none bg-stone-900 border border-stone-800 text-stone-200 text-xs font-semibold rounded-2xl pl-7.5 sm:pl-8 pr-7 sm:pr-8 py-2 focus:outline-none focus:border-amber-500/50 shadow-sm cursor-pointer truncate"
            >
              {availableBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
            <Building2 size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none" />
            <ChevronDown size={14} className="absolute right-2 sm:right-2.5 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none" />
          </div>

          {/* Rango de Tiempo con Personalizado */}
          <div className="relative shrink-0 sm:shrink-none">
            <select
              value={timePeriod}
              onChange={(e) => {
                const val = e.target.value;
                if (val === "personalizado") {
                  setShowCustomDateModal(true);
                } else {
                  setTimePeriod(val as any);
                }
              }}
              onClick={() => {
                if (timePeriod === "personalizado") {
                  setShowCustomDateModal(true);
                }
              }}
              className="appearance-none bg-stone-900 border border-stone-800 text-amber-400 font-bold text-xs rounded-2xl pl-7.5 sm:pl-8 pr-7 sm:pr-8 py-2 focus:outline-none focus:border-amber-500/50 shadow-sm cursor-pointer"
            >
              <option value="hoy">Hoy</option>
              <option value="semana">Esta semana</option>
              <option value="mes">Este mes</option>
              <option value="ano">Este año</option>
              <option value="personalizado">
                {timePeriod === "personalizado" ? "Personalizado ▾" : "Personalizado..."}
              </option>
            </select>
            <Calendar size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-amber-400 pointer-events-none" />
            <ChevronDown size={14} className="absolute right-2 sm:right-2.5 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none" />
          </div>

          {/* Botón Refrescar */}
          <button
            onClick={() => fetchData()}
            disabled={loading}
            className="p-2 rounded-2xl bg-stone-900 hover:bg-stone-800 border border-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer shadow-sm shrink-0"
            title="Actualizar datos"
          >
            <RefreshCw size={14} className={loading ? "animate-spin text-amber-400" : ""} />
          </button>
        </div>
      </div>

      {/* Modal de Rango de Fechas Personalizado */}
      {showCustomDateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="bg-stone-900 border border-stone-800 rounded-3xl p-5 sm:p-6 w-full max-w-sm shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-800/80 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <Calendar size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Rango de Fechas</h3>
                  <p className="text-[10px] text-stone-400">Selecciona el período a consultar</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomDateModal(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Inputs Desde - Hasta */}
            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Desde
                </label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-amber-500 transition-all cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
                  Hasta
                </label>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full bg-stone-950 border border-stone-800 text-stone-200 text-xs px-3.5 py-2.5 rounded-xl focus:outline-none focus:border-amber-500 transition-all cursor-pointer"
                />
              </div>
            </div>

            {/* Acciones */}
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setTimePeriod("hoy");
                  setShowCustomDateModal(false);
                }}
                className="flex-1 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-750 text-stone-300 text-xs font-semibold border border-stone-700/60 transition-all cursor-pointer text-center"
              >
                Restablecer
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimePeriod("personalizado");
                  setShowCustomDateModal(false);
                }}
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-black transition-all shadow-md shadow-amber-500/20 cursor-pointer text-center"
              >
                Aplicar Rango
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. ROW DE 6 TARJETAS KPI (VENTAS, MARGEN, TICKET PROM, POR COBRAR, CAJA, HORA PICO) */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5 sm:gap-4">
        {/* KPI 1: VENTAS */}
        <div className="bg-stone-900/90 border border-stone-800/90 rounded-3xl p-4 sm:p-5 flex flex-col justify-between shadow-sm hover:border-stone-700 transition-all">
          <div className="flex items-start justify-between">
            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
              Ventas
            </span>
            <div className="w-8 h-8 rounded-full bg-orange-500/10 text-orange-400 flex items-center justify-center font-bold text-xs border border-orange-500/20">
              S/
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight">
              S/{computedMetrics.totalSales.toFixed(2)}
            </div>
            <div className="mt-1.5 flex items-center gap-1 text-[11px] font-bold">
              {computedMetrics.percentDirection === "up" ? (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center gap-0.5">
                  <ArrowUpRight size={11} />
                  <span>+{computedMetrics.percentChange}%</span>
                </span>
              ) : computedMetrics.percentDirection === "down" ? (
                <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center gap-0.5">
                  <ArrowDownRight size={11} />
                  <span>{computedMetrics.percentChange}%</span>
                </span>
              ) : (
                <span className="px-1.5 py-0.5 rounded bg-stone-800 text-stone-400 flex items-center gap-0.5">
                  <Minus size={11} />
                  <span>0%</span>
                </span>
              )}
              <span className="text-[10px] text-stone-500 ml-1">{comparisonLabel}</span>
            </div>
          </div>
        </div>

        {/* KPI 2: MARGEN ESTIMADO */}
        <div className="bg-stone-900/90 border border-stone-800/90 rounded-3xl p-4 sm:p-5 flex flex-col justify-between shadow-sm hover:border-stone-700 transition-all">
          <div className="flex items-start justify-between">
            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
              Margen Bruto
            </span>
            <div className="w-8 h-8 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center font-bold text-xs border border-emerald-500/20">
              %
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight">
              {computedMetrics.marginPercent.toFixed(1)}%
            </div>
            <div className="mt-1.5 text-[11px] text-stone-400 font-mono">
              S/{computedMetrics.marginAmount.toFixed(2)} est.
            </div>
          </div>
        </div>

        {/* KPI 3: TICKET PROM. */}
        <div className="bg-stone-900/90 border border-stone-800/90 rounded-3xl p-4 sm:p-5 flex flex-col justify-between shadow-sm hover:border-stone-700 transition-all">
          <div className="flex items-start justify-between">
            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
              Ticket Prom.
            </span>
            <div className="w-8 h-8 rounded-full bg-purple-500/10 text-purple-400 flex items-center justify-center font-bold text-xs border border-purple-500/20">
              <ShoppingCart size={14} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight">
              S/{computedMetrics.avgTicket.toFixed(2)}
            </div>
            <div className="mt-1.5 text-[11px] text-stone-400">
              {computedMetrics.orderCount} {computedMetrics.orderCount === 1 ? "venta" : "ventas"}
            </div>
          </div>
        </div>

        {/* KPI 4: POR COBRAR / PENDIENTES */}
        <Link
          href="/admin/orders"
          className="bg-stone-900/90 border border-stone-800/90 rounded-3xl p-4 sm:p-5 flex flex-col justify-between shadow-sm hover:border-amber-500/40 transition-all group"
        >
          <div className="flex items-start justify-between">
            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider group-hover:text-amber-400 transition-colors">
              Por Cobrar
            </span>
            <div className="w-8 h-8 rounded-full bg-violet-500/10 text-violet-400 flex items-center justify-center font-bold text-xs border border-violet-500/20">
              <Receipt size={14} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl sm:text-2xl font-black text-white font-mono tracking-tight">
              S/{computedMetrics.pendingDepositsTotal.toFixed(2)}
            </div>
            <div className="mt-1.5 text-[11px] text-amber-400 font-semibold">
              {computedMetrics.pendingDepositsCount}{" "}
              {computedMetrics.pendingDepositsCount === 1 ? "pendiente" : "pendientes"}
            </div>
          </div>
        </Link>

        {/* KPI 5: ESTADO CAJA */}
        <Link
          href="/admin/caja"
          className="bg-stone-900/90 border border-stone-800/90 rounded-3xl p-4 sm:p-5 flex flex-col justify-between shadow-sm hover:border-emerald-500/40 transition-all group"
        >
          <div className="flex items-start justify-between">
            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider group-hover:text-emerald-400 transition-colors">
              Estado Caja
            </span>
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs border ${
                computedMetrics.isShiftOpen
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                  : "bg-stone-800 text-stone-500 border-stone-700"
              }`}
            >
              <Users size={14} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-base sm:text-lg font-black text-white tracking-tight flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  computedMetrics.isShiftOpen ? "bg-emerald-400 animate-pulse" : "bg-stone-600"
                }`}
              />
              <span>{computedMetrics.isShiftOpen ? "Caja Abierta" : "Caja Cerrada"}</span>
            </div>
            <div className="mt-1.5 text-[11px] text-stone-400 truncate">
              {computedMetrics.isShiftOpen
                ? `${computedMetrics.activeTablesCount} mesas activas`
                : "Sin turno activo"}
            </div>
          </div>
        </Link>

        {/* KPI 6: HORA PICO */}
        <div className="bg-stone-900/90 border border-stone-800/90 rounded-3xl p-4 sm:p-5 flex flex-col justify-between shadow-sm hover:border-stone-700 transition-all">
          <div className="flex items-start justify-between">
            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
              Hora Pico
            </span>
            <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center font-bold text-xs border border-amber-500/20">
              <Clock size={14} />
            </div>
          </div>
          <div className="mt-3">
            <div className="text-xl sm:text-2xl font-black text-white tracking-tight font-mono">
              {computedMetrics.peakHour}
            </div>
            <div className="mt-1.5 text-[11px] text-stone-400 font-mono">
              {computedMetrics.peakHourSales > 0 ? `S/${computedMetrics.peakHourSales.toFixed(2)}` : "Sin ventas aún"}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3.5. SALÓN EN VIVO & AFORO / COMENSALES ESTIMADOS (ESPECÍFICO PARA EL DUEÑO) */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* PANEL 1: ESTADO DE MESAS EN VIVO */}
        <div className="lg:col-span-7 bg-stone-900/90 border border-stone-800/90 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-stone-800/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-orange-500/10 text-orange-400 flex items-center justify-center shrink-0">
                  <Utensils size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white tracking-tight flex items-center gap-2">
                    <span>Estado de Mesas en Salón</span>
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                  </h3>
                  <p className="text-xs text-stone-400 mt-0.5">Ocupación del salón en tiempo real</p>
                </div>
              </div>

              <Link
                href="/admin/mesas"
                className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Ver Salón</span>
                <ArrowUpRight size={13} />
              </Link>
            </div>

            {/* Métricas de Ocupación */}
            <div className="grid grid-cols-3 gap-3 my-4">
              <div className="p-3 rounded-2xl bg-stone-950/80 border border-stone-800/80">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                  Mesas Libres
                </span>
                <div className="text-2xl font-black text-emerald-400 font-mono mt-0.5 flex items-baseline gap-1">
                  <span>{freeCount}</span>
                  <span className="text-[11px] font-semibold text-emerald-500/80">libres</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-stone-950/80 border border-stone-800/80">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                  Mesas Ocupadas
                </span>
                <div className="text-2xl font-black text-amber-400 font-mono mt-0.5 flex items-baseline gap-1">
                  <span>{occupiedCount}</span>
                  <span className="text-[11px] font-semibold text-amber-500/80">en servicio</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-stone-950/80 border border-stone-800/80">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                  % Ocupación
                </span>
                <div className="text-2xl font-black text-white font-mono mt-0.5 flex items-baseline gap-1">
                  <span>{occupancyPercent}%</span>
                  <span className="text-[11px] font-semibold text-stone-400">del aforo</span>
                </div>
              </div>
            </div>

            {/* Barra de Progreso de Aforo */}
            <div className="space-y-1.5 mb-4">
              <div className="flex justify-between text-[11px] font-semibold">
                <span className="text-stone-400">Capacidad: {allTables.length} mesas registradas</span>
                <span className={occupiedCount > 0 ? "text-amber-400 font-bold" : "text-stone-400"}>
                  {occupiedCount} de {allTables.length} mesas activas
                </span>
              </div>
              <div className="w-full bg-stone-800 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-emerald-500 via-amber-500 to-orange-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, Math.max(8, occupancyPercent))}%` }}
                />
              </div>
            </div>

            {/* Grid Visual de Mesas */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                Distribución rápida de mesas
              </span>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                {allTables.map((table: any) => {
                  const activeOrder = occupiedTablesMap.get(String(table.number));
                  const isOccupied = !!activeOrder;
                  return (
                    <div
                      key={table.id || table.number}
                      className={`p-2 rounded-xl border text-center transition-all ${
                        isOccupied
                          ? "bg-amber-500/10 border-amber-500/40 text-amber-300 shadow-sm shadow-amber-500/10"
                          : "bg-stone-950/60 border-stone-800 text-stone-400 hover:border-stone-700"
                      }`}
                      title={
                        isOccupied
                          ? `Mesa ${table.number} - Ocupada: S/${Number(activeOrder?.total || 0).toFixed(2)} (${activeOrder?.items?.length || 0} ítems)`
                          : `Mesa ${table.number} - Libre`
                      }
                    >
                      <div className="flex items-center justify-between gap-1 mb-0.5">
                        <span className="text-xs font-bold text-white">M-{table.number}</span>
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isOccupied ? "bg-amber-400 animate-pulse" : "bg-emerald-400"
                          }`}
                        />
                      </div>
                      <span className="text-[10px] block truncate font-medium">
                        {isOccupied ? `S/${Number(activeOrder?.total || 0).toFixed(0)}` : "Libre"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* PANEL 2: PERSONAS / COMENSALES ESTIMADOS */}
        <div className="lg:col-span-5 bg-stone-900/90 border border-stone-800/90 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-stone-800/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0">
                  <Users size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white tracking-tight">
                    Visitantes Estimados ({timePeriod === "hoy" ? "Hoy" : "Período"})
                  </h3>
                  <p className="text-xs text-stone-400 mt-0.5">Aforo y comensales calculados</p>
                </div>
              </div>

              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold uppercase">
                Estimación en Salón
              </span>
            </div>

            {/* Gran Indicador de Personas Aprox */}
            <div className="my-4 p-4 rounded-2xl bg-gradient-to-br from-stone-950 via-stone-950 to-stone-900 border border-stone-800/90 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                  Personas Aprox. que Visitaron el Local
                </span>
                <div className="text-4xl sm:text-5xl font-black text-amber-400 font-mono tracking-tight mt-1 flex items-baseline gap-2">
                  <span>~{visitorMetrics.totalEstimatedPersons}</span>
                  <span className="text-sm font-semibold text-stone-300">comensales</span>
                </div>
              </div>

              <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                <Users size={28} />
              </div>
            </div>

            {/* Desglose Métrico de Cálculo */}
            <div className="grid grid-cols-3 gap-2.5 text-center mb-4">
              <div className="p-2.5 rounded-xl bg-stone-950/60 border border-stone-800/80">
                <span className="text-[10px] font-semibold text-stone-400 block">Comandas Salón</span>
                <span className="text-sm font-black text-white font-mono mt-0.5 block">
                  {visitorMetrics.totalComandas}
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-stone-950/60 border border-stone-800/80">
                <span className="text-[10px] font-semibold text-stone-400 block">Prom. por Mesa</span>
                <span className="text-sm font-black text-amber-400 font-mono mt-0.5 block">
                  ~{visitorMetrics.avgPersonsPerTable} pers.
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-stone-950/60 border border-stone-800/80">
                <span className="text-[10px] font-semibold text-stone-400 block">Platos Servidos</span>
                <span className="text-sm font-black text-emerald-400 font-mono mt-0.5 block">
                  {visitorMetrics.totalDishesCount} platos
                </span>
              </div>
            </div>

            {/* Explicación Transparente del Cálculo */}
            <div className="p-3 rounded-2xl bg-stone-950/40 border border-stone-800/60 text-[11px] text-stone-400 flex items-start gap-2">
              <AlertCircle size={14} className="text-amber-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Calculado a partir de lo que pidieron por mesa ({visitorMetrics.totalDishesCount} platos principales y {visitorMetrics.totalDrinksCount} bebidas) estimando comensales según platos fuertes y rotación de salón.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. ROW DE TENDENCIA DE VENTAS (SPLINE ÁREA CHART) + MÉTODOS DE PAGO */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* GRÁFICO: Tendencia de Ventas (2 Columnas) */}
        <div className="lg:col-span-2 bg-stone-900/90 border border-stone-800/90 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-orange-500/10 text-orange-400 flex items-center justify-center">
                  <TrendingUp size={15} />
                </div>
                <h3 className="text-sm font-bold text-white tracking-tight">Tendencia de Ventas</h3>
              </div>
              <p className="text-xs text-stone-400 mt-1">
                {timePeriod === "hoy"
                  ? "Ventas del día de hoy en tiempo real por tramos horarios"
                  : timePeriod === "semana"
                  ? "Resumen de ventas de los últimos 7 días"
                  : timePeriod === "ano"
                  ? "Evolución de ventas del año en curso"
                  : "Evolución de ventas del mes en curso"}
              </p>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-stone-400 block font-semibold uppercase">Total Período</span>
              <span className="text-base font-mono font-black text-amber-400">
                S/{computedMetrics.totalSales.toFixed(2)}
              </span>
            </div>
          </div>

          {/* Gráfico SVG Spline con Gradiente Dinámico */}
          <div className="mt-6 relative w-full h-56 sm:h-64">
            <svg viewBox="0 0 700 240" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="salesGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.4" />
                  <stop offset="60%" stopColor="#6366f1" stopOpacity="0.1" />
                  <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Grid Lines Horizontales */}
              <line x1="40" y1="20" x2="680" y2="20" stroke="#262626" strokeDasharray="3 3" />
              <text x="5" y="24" fill="#737373" fontSize="10" fontFamily="monospace">
                S/{Math.round(computedMetrics.maxTrendVal)}
              </text>

              <line x1="40" y1="75" x2="680" y2="75" stroke="#262626" strokeDasharray="3 3" />
              <text x="5" y="79" fill="#737373" fontSize="10" fontFamily="monospace">
                S/{Math.round(computedMetrics.maxTrendVal * 0.75)}
              </text>

              <line x1="40" y1="130" x2="680" y2="130" stroke="#262626" strokeDasharray="3 3" />
              <text x="5" y="134" fill="#737373" fontSize="10" fontFamily="monospace">
                S/{Math.round(computedMetrics.maxTrendVal * 0.5)}
              </text>

              <line x1="40" y1="185" x2="680" y2="185" stroke="#262626" strokeDasharray="3 3" />
              <text x="5" y="189" fill="#737373" fontSize="10" fontFamily="monospace">
                S/{Math.round(computedMetrics.maxTrendVal * 0.25)}
              </text>

              <line x1="40" y1="215" x2="680" y2="215" stroke="#404040" />
              <text x="15" y="219" fill="#737373" fontSize="10" fontFamily="monospace">S/0</text>

              {/* Area path */}
              <path d={computedMetrics.pathArea} fill="url(#salesGrad)" />

              {/* Stroke line */}
              <path
                d={computedMetrics.pathLine}
                fill="none"
                stroke="#6366f1"
                strokeWidth="3.5"
                strokeLinecap="round"
              />

              {/* Puntos de datos dinámicos */}
              {computedMetrics.xCoords.map((x, idx) => (
                <circle
                  key={idx}
                  cx={x}
                  cy={computedMetrics.yCoords[idx]}
                  r={5}
                  fill={computedMetrics.trendValues[idx] > 0 ? "#3b82f6" : "#44403c"}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
              ))}

              {/* Ejes con etiquetas dinámicas */}
              {computedMetrics.trendLabels.map((label, idx) => (
                <text
                  key={idx}
                  x={computedMetrics.xCoords[idx]}
                  y="235"
                  fill="#737373"
                  fontSize="11"
                  textAnchor="middle"
                >
                  {label}
                </text>
              ))}
            </svg>
          </div>
        </div>

        {/* LADO DERECHO: Métodos de Pago Reales */}
        <div className="bg-stone-900/90 border border-stone-800/90 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center">
                <PieChart size={13} />
              </div>
              <h3 className="text-sm font-bold text-white tracking-tight">Métodos de Pago</h3>
            </div>
            <p className="text-xs text-stone-400 mt-0.5">Distribución real de cobros del período</p>
          </div>

          {/* Gráfico Donut o Estado Vacío */}
          {computedMetrics.totalSales > 0 ? (
            <div className="my-2 flex items-center justify-center">
              <div className="relative w-36 h-36">
                <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
                  {/* Efectivo */}
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#10b981"
                    strokeWidth="15"
                    strokeDasharray={`${Math.round((computedMetrics.cashPercent / 100) * 239)} 239`}
                    strokeDashoffset="0"
                  />
                  {/* Yape */}
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="#8b5cf6"
                    strokeWidth="15"
                    strokeDasharray={`${Math.round((computedMetrics.yapePercent / 100) * 239)} 239`}
                    strokeDashoffset={`-${Math.round((computedMetrics.cashPercent / 100) * 239)}`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-base font-black text-white font-mono leading-none">
                    {computedMetrics.orderCount}
                  </span>
                  <span className="text-[9px] text-stone-400 uppercase font-semibold mt-0.5">
                    Cobros
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-stone-500 text-xs space-y-1">
              <Receipt size={24} className="mx-auto text-stone-600 mb-2" />
              <p className="font-semibold text-stone-400">Sin cobros registrados en este período</p>
              <p className="text-[11px]">Los métodos aparecerán cuando se completen pagos.</p>
            </div>
          )}

          {/* Leyenda con montos reales */}
          <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-stone-800">
            <div className="p-2 rounded-xl bg-stone-950/60 border border-stone-800/80">
              <div className="flex items-center gap-1.5 text-stone-400 text-[11px]">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>Efectivo</span>
              </div>
              <div className="text-sm font-black text-white font-mono mt-1">
                S/{computedMetrics.cashCount.toFixed(2)}
              </div>
              <span className="text-[10px] text-stone-500">{computedMetrics.cashPercent}% del total</span>
            </div>

            <div className="p-2 rounded-xl bg-stone-950/60 border border-stone-800/80">
              <div className="flex items-center gap-1.5 text-stone-400 text-[11px]">
                <span className="w-2 h-2 rounded-full bg-purple-400" />
                <span>Yape / Plin</span>
              </div>
              <div className="text-sm font-black text-white font-mono mt-1">
                S/{(computedMetrics.yapeCount + computedMetrics.plinCount).toFixed(2)}
              </div>
              <span className="text-[10px] text-stone-500">
                {computedMetrics.yapePercent + computedMetrics.plinPercent}% del total
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 5. ROW DE HIGHLIGHTS: SALUD DE INVENTARIO & FIDELIZACIÓN DE CLIENTES */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Salud de Inventario */}
        <div className="bg-stone-900/90 border border-stone-800/90 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers size={16} className="text-amber-400" />
              <h3 className="text-sm font-bold text-white tracking-tight">Salud de Inventario</h3>
            </div>
            <Link
              href="/admin/menu?tab=products"
              className="text-[11px] text-amber-400 hover:underline font-semibold"
            >
              Ver Carta
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <div className="text-[10px] text-stone-400 font-semibold uppercase">Stock en Carta</div>
              <div className="text-lg font-black text-white font-mono mt-0.5">
                {computedMetrics.totalStockUnits} unid.
              </div>
              <span className="text-[10px] font-bold text-emerald-400">Total físico</span>
            </div>
            <div>
              <div className="text-[10px] text-stone-400 font-semibold uppercase">Platos / Bebidas</div>
              <div className="text-lg font-black text-white font-mono mt-0.5">
                {computedMetrics.totalActiveProducts}
              </div>
              <span className="text-[10px] font-bold text-amber-400">{categories.length} categorías</span>
            </div>
            <div>
              <div className="text-[10px] text-stone-400 font-semibold uppercase">Valor Inventario</div>
              <div className="text-sm sm:text-base font-black text-white font-mono mt-0.5 truncate">
                S/{computedMetrics.inventoryEstimatedValue.toFixed(2)}
              </div>
              <span className="text-[10px] text-stone-500">Estimado en carta</span>
            </div>
          </div>
        </div>

        {/* Fidelización de Clientes */}
        <div className="bg-stone-900/90 border border-stone-800/90 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Heart size={16} className="text-rose-400" />
            <h3 className="text-sm font-bold text-white tracking-tight">Fidelización de Clientes</h3>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <div className="text-[10px] text-stone-400 font-semibold uppercase">Tasa de Retorno</div>
              <div className="text-lg font-black text-white font-mono mt-0.5">
                {computedMetrics.retentionRate}%
              </div>
              <span className="text-[10px] text-stone-500">Clientes recurrentes</span>
            </div>
            <div>
              <div className="text-[10px] text-stone-400 font-semibold uppercase">Gasto Promedio</div>
              <div className="text-lg font-black text-white font-mono mt-0.5">
                S/{computedMetrics.clvAverage}
              </div>
              <span className="text-[10px] text-stone-500">Histórico por cliente</span>
            </div>
            <div>
              <div className="text-[10px] text-stone-400 font-semibold uppercase">Total Clientes</div>
              <div className="text-lg font-black text-white font-mono mt-0.5">
                {computedMetrics.topCustomersList.length}
              </div>
              <span className="text-[10px] text-stone-500">En este período</span>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 6. ROW: PRODUCTOS ESTRELLA (RANKING CON BARRAS) + MEJORES CLIENTES */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Productos Estrella Reales */}
        <div className="bg-stone-900/90 border border-stone-800/90 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">Productos Estrella</h3>
              <p className="text-xs text-stone-400 mt-0.5">Los más vendidos en el período seleccionado</p>
            </div>
            <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <Award size={18} />
            </div>
          </div>

          {computedMetrics.topProductsList.length > 0 ? (
            <div className="space-y-3 pt-1">
              {computedMetrics.topProductsList.map((prod, idx) => {
                const rank = idx + 1;
                const percent = Math.min(100, Math.round((prod.revenue / maxProductRevenue) * 100));

                return (
                  <div key={idx} className="space-y-1.5 group">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-5 h-5 rounded-full flex items-center justify-center font-black text-[10px] shrink-0 ${
                            rank === 1
                              ? "bg-amber-500 text-black shadow-sm"
                              : rank === 2
                              ? "bg-stone-400 text-black"
                              : rank === 3
                              ? "bg-amber-700 text-white"
                              : "bg-stone-800 text-stone-400"
                          }`}
                        >
                          {rank}
                        </div>
                        <div className="w-6 h-6 rounded-lg bg-stone-950 border border-stone-800 flex items-center justify-center text-stone-500 shrink-0">
                          <ShoppingBag size={12} />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-white truncate text-xs group-hover:text-amber-400 transition-colors">
                            {prod.title}
                          </h4>
                          <span className="text-[10px] text-stone-500 block uppercase font-medium">
                            {prod.category}
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="font-mono font-bold text-white text-xs block">
                          {prod.count} <span className="text-[10px] text-stone-400 font-normal">unid.</span>
                        </span>
                        <span className="font-mono text-[10px] text-stone-400">
                          S/{prod.revenue.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-1.5 bg-stone-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          rank === 1 ? "bg-amber-500" : rank === 2 ? "bg-orange-500" : "bg-stone-600"
                        }`}
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center border border-dashed border-stone-800 rounded-2xl space-y-3">
              <ShoppingBag className="w-8 h-8 text-stone-600 mx-auto" />
              <div>
                <p className="text-xs font-bold text-white">No hay productos vendidos en este período</p>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  Los platillos más vendidos aparecerán aquí automáticamente tras cobrar pedidos.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-1">
                <Link
                  href="/admin/mesas"
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition-all"
                >
                  Tomar Pedido
                </Link>
                <Link
                  href="/admin/pos"
                  className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold transition-all border border-stone-700"
                >
                  Punto de Venta (POS)
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Mejores Clientes Reales */}
        <div className="bg-stone-900/90 border border-stone-800/90 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">Mejores Clientes</h3>
              <p className="text-xs text-stone-400 mt-0.5">Clientes con mayor volumen en este período</p>
            </div>
            <div className="w-8 h-8 rounded-full bg-purple-500/10 text-purple-400 flex items-center justify-center">
              <Crown size={18} />
            </div>
          </div>

          {computedMetrics.topCustomersList.length > 0 ? (
            <div className="space-y-3 pt-1">
              {computedMetrics.topCustomersList.map((cust, idx) => {
                const initials = cust.name
                  .split(" ")
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase() || "CL";

                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3 rounded-2xl bg-stone-950/60 border border-stone-800/80 hover:border-stone-700 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-stone-800 text-stone-300 font-extrabold text-xs flex items-center justify-center shrink-0 border border-stone-700/60">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-bold text-white text-xs truncate">{cust.name}</h4>
                        <span className="text-[10px] text-stone-500">
                          {cust.visits} pedido{cust.visits > 1 ? "s" : ""}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-mono font-black text-amber-400 text-xs block">
                        S/{cust.totalSpent.toFixed(2)}
                      </span>
                      <span className="text-[10px] text-stone-400">
                        Ticket: S/{(cust.totalSpent / Math.max(1, cust.visits)).toFixed(2)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center border border-dashed border-stone-800 rounded-2xl space-y-2">
              <Users className="w-8 h-8 text-stone-600 mx-auto" />
              <p className="text-xs font-bold text-white">Sin clientes registrados en este período</p>
              <p className="text-[11px] text-stone-400">
                Al registrar pedidos con nombre de cliente o mesa se listarán aquí.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 7. ROW: VENTAS POR DÍA (BARRAS REALES) + VENTAS POR CATEGORÍA */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Ventas por Día (Últimos 7 días con datos reales) */}
        <div className="bg-stone-900/90 border border-stone-800/90 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">Ventas por Día</h3>
              <p className="text-xs text-stone-400 mt-0.5">Histórico real de los últimos 7 días calendario</p>
            </div>
            <div className="w-8 h-8 rounded-full bg-orange-500/10 text-orange-400 flex items-center justify-center">
              <Clock size={16} />
            </div>
          </div>

          <div className="mt-6 h-52 flex items-end justify-around gap-2 px-2">
            {computedMetrics.dailySalesList.map((col, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                <span className="text-[9px] font-mono text-amber-400 font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                  S/{col.value.toFixed(0)}
                </span>
                <div className="w-full max-w-[36px] bg-stone-800/60 rounded-xl overflow-hidden flex flex-col justify-end h-full">
                  <div
                    className={`w-full rounded-xl transition-all ${
                      col.value > 0
                        ? "bg-gradient-to-t from-orange-600 to-amber-400 group-hover:from-orange-500 group-hover:to-amber-300"
                        : "bg-stone-800"
                    }`}
                    style={{ height: `${col.heightPercent}%` }}
                  />
                </div>
                <span className="text-[10px] text-stone-400 font-mono mt-1 whitespace-nowrap">
                  {col.day}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Ventas por Categoría */}
        <div className="bg-stone-900/90 border border-stone-800/90 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">Ventas por Categoría</h3>
              <p className="text-xs text-stone-400 mt-0.5">Distribución real de ingresos</p>
            </div>
            <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <PieChart size={16} />
            </div>
          </div>

          {computedMetrics.totalSales > 0 ? (
            <div className="my-4 flex items-center justify-center">
              <div className="relative w-40 h-40">
                <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-90">
                  {computedMetrics.catArcs.map((cat, idx) => (
                    <circle
                      key={idx}
                      cx="50"
                      cy="50"
                      r="38"
                      fill="transparent"
                      stroke={cat.color}
                      strokeWidth="14"
                      strokeDasharray={`${cat.dash} 239`}
                      strokeDashoffset={-cat.offset}
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-xl font-black text-white font-mono leading-none">
                    {computedMetrics.catList.length}
                  </span>
                  <span className="text-[8px] font-bold text-stone-400 uppercase tracking-widest mt-0.5">
                    Categorías
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-stone-500 text-xs space-y-1">
              <Utensils size={24} className="mx-auto text-stone-600 mb-2" />
              <p className="font-semibold text-stone-400">Sin ventas categorizadas hoy</p>
              <p className="text-[11px]">Se actualizará automáticamente cuando comiences a vender.</p>
            </div>
          )}

          {/* Categorías Breakdown */}
          <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-stone-800">
            {computedMetrics.catList.map((cat, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 truncate pr-1">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                  <span className="text-stone-400 text-[11px] uppercase truncate">{cat.name}</span>
                </div>
                <span className="font-mono font-bold text-white text-[11px] shrink-0">
                  {cat.percent > 0 ? `${cat.percent}%` : `S/${cat.rev.toFixed(0)}`}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 8. ROW: COMPARATIVO DE CANALES + ALERTAS Y RECOMENDACIONES */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Comparativo de Canales Reales */}
        <div className="lg:col-span-2 bg-stone-900/90 border border-stone-800/90 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight">Canales de Venta</h3>
              <p className="text-xs text-stone-400 mt-0.5">Rendimiento por canal en el período seleccionado</p>
            </div>
            <div className="w-8 h-8 rounded-full bg-stone-800 text-stone-400 flex items-center justify-center">
              <Store size={16} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            {/* Salón Principal */}
            <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800/80 space-y-2">
              <div className="font-black text-xs text-stone-300 uppercase tracking-wide">
                Salón Principal
              </div>
              <div className="text-xl font-black text-white font-mono">
                S/{computedMetrics.channelStats.salon.total.toFixed(2)}
              </div>
              <div className="text-[10px] text-stone-400 space-y-0.5 pt-2 border-t border-stone-800">
                <div className="flex justify-between">
                  <span>Comandas:</span>
                  <span className="font-bold text-white">{computedMetrics.channelStats.salon.count}</span>
                </div>
                <div className="flex justify-between">
                  <span>Ticket Prom:</span>
                  <span className="font-bold text-white">S/{computedMetrics.channelStats.salon.avg.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Para Llevar */}
            <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800/80 space-y-2">
              <div className="font-black text-xs text-stone-300 uppercase tracking-wide">
                Para Llevar
              </div>
              <div className="text-xl font-black text-white font-mono">
                S/{computedMetrics.channelStats.takeaway.total.toFixed(2)}
              </div>
              <div className="text-[10px] text-stone-400 space-y-0.5 pt-2 border-t border-stone-800">
                <div className="flex justify-between">
                  <span>Comandas:</span>
                  <span className="font-bold text-white">{computedMetrics.channelStats.takeaway.count}</span>
                </div>
                <div className="flex justify-between">
                  <span>Ticket Prom:</span>
                  <span className="font-bold text-white">S/{computedMetrics.channelStats.takeaway.avg.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Delivery */}
            <div className="p-4 rounded-2xl bg-stone-950/70 border border-stone-800/80 space-y-2">
              <div className="font-black text-xs text-stone-300 uppercase tracking-wide">
                Delivery / Web
              </div>
              <div className="text-xl font-black text-white font-mono">
                S/{computedMetrics.channelStats.delivery.total.toFixed(2)}
              </div>
              <div className="text-[10px] text-stone-400 space-y-0.5 pt-2 border-t border-stone-800">
                <div className="flex justify-between">
                  <span>Comandas:</span>
                  <span className="font-bold text-white">{computedMetrics.channelStats.delivery.count}</span>
                </div>
                <div className="flex justify-between">
                  <span>Ticket Prom:</span>
                  <span className="font-bold text-white">S/{computedMetrics.channelStats.delivery.avg.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Alertas y Recomendaciones Reales */}
        <div className="space-y-4">
          <div className="bg-stone-900/90 border border-stone-800/90 rounded-3xl p-5 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <AlertCircle size={16} className="text-amber-400" />
              <h3 className="text-sm font-bold text-white tracking-tight">Alertas de Inventario</h3>
            </div>

            <div className="p-3 bg-stone-950/70 border border-stone-800/80 rounded-2xl space-y-2">
              <div className="text-xs font-bold text-white">Stock Crítico</div>
              <p className="text-[11px] text-stone-400">
                {computedMetrics.lowStockCount > 0
                  ? `${computedMetrics.lowStockCount} producto${
                      computedMetrics.lowStockCount > 1 ? "s" : ""
                    } con stock bajo (≤ 5 unidades)`
                  : "Todos los productos tienen niveles de stock saludables."}
              </p>
              <Link
                href="/admin/menu?tab=products"
                className="w-full py-2 bg-stone-900 hover:bg-stone-800 border border-stone-700/80 text-stone-200 text-xs font-bold rounded-xl flex items-center justify-center transition-colors cursor-pointer"
              >
                Revisar Inventario en Carta
              </Link>
            </div>
          </div>

          <div className="bg-stone-900/90 border border-stone-800/90 rounded-3xl p-5 shadow-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">Sincronización</span>
              <Check size={14} className="text-emerald-400" />
            </div>
            <p className="text-[11px] text-stone-400">Estado del Sistema</p>

            <div className="py-3 text-center">
              <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto mb-1.5 border border-emerald-500/20">
                <Check size={18} strokeWidth={2.5} />
              </div>
              <div className="text-xs font-bold text-emerald-400">Base de Datos Conectada</div>
              <p className="text-[10px] text-stone-500 mt-0.5">
                {orders.length} pedidos históricos en total
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
