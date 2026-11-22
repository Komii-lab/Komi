"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Bike,
  ShoppingBag,
  UtensilsCrossed,
  Clock,
  Search,
  CheckCircle2,
  Phone,
  MessageCircle,
  MapPin,
  DollarSign,
  Printer,
  RefreshCw,
  Volume2,
  VolumeX,
  X,
  Eye,
  Check,
  Flame,
  PackageCheck,
  Receipt,
  User,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import { useAuthStore } from "@/lib/stores/auth";
import { subscribeToRestaurantOps, broadcastRestaurantEvent } from "@/lib/realtime/restaurant-realtime";
import { shouldPausePolling, IDLE_TIMEOUTS } from "@/lib/hooks/usePollingGuard";
import ProcessPaymentModal from "@/components/pos/ProcessPaymentModal";
import { smartPrintTicket } from "@/lib/escpos-printer";
import { getStoreTicketSettings, TicketData } from "@/lib/ticket-printer";

export interface PendingOrderItem {
  product_id?: string;
  title: string;
  price: number;
  quantity: number;
  image?: string;
  notes?: string;
  skip_kitchen?: boolean;
}

export interface PendingOrder {
  id: string;
  waiter_id?: string;
  waiter_name?: string;
  table_number?: string | null;
  order_type?: "mesa" | "llevar" | "delivery";
  items: PendingOrderItem[];
  subtotal: number;
  takeaway_charge?: number;
  total: number;
  status: string; // 'pending' | 'confirmed' | 'preparing' | 'served' | 'cancelled'
  payment_method?: string | null;
  payment_status: string; // 'pending' | 'paid'
  archived?: boolean;
  created_at: string;
  updated_at?: string;
  customer_name?: string;
  customer_phone?: string;
  notes?: string;
  refund_reason?: string;
}

// Generador de número de 6 dígitos consistente
function getOrderNumber(order: PendingOrder): string {
  const digits = order.id.replace(/\D/g, "");
  if (digits.length >= 6) return digits.slice(-6);
  let hash = 0;
  for (let i = 0; i < order.id.length; i++) {
    hash = (hash << 5) - hash + order.id.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs((hash % 900000) + 100000).toString();
}

function parseCustomerInfo(order: PendingOrder) {
  let name = (order.customer_name || "").trim() || "Cliente General";
  let phone = (order.customer_phone || "").trim();
  let address = "";
  let notes = (order.notes || "").trim();

  // Detectar información en paréntesis: "Nombre (Tel: ... | Dirección: ... | Notas: ...)"
  const match = name.match(/^(.*?)\s*\((.*?)\)$/);
  if (match) {
    name = match[1].trim() || name;
    const details = match[2];
    const parts = details.split("|").map((p) => p.trim());
    for (const part of parts) {
      if (/^Tel:\s*/i.test(part) && !phone) {
        phone = part.replace(/^Tel:\s*/i, "").trim();
      } else if (/^Direcci[oó]n:\s*/i.test(part) && !address) {
        address = part.replace(/^Direcci[oó]n:\s*/i, "").trim();
      } else if (/^Notas?:\s*/i.test(part) && !notes) {
        notes = part.replace(/^Notas?:\s*/i, "").trim();
      }
    }
  }

  return { name, phone, address, notes };
}

function formatTimeElapsed(createdAt: string): { label: string; urgency: "low" | "medium" | "high" } {
  const diffMs = Date.now() - new Date(createdAt).getTime();
  const diffMin = Math.max(0, Math.floor(diffMs / 60000));
  if (diffMin < 1) return { label: "Hace instantes", urgency: "low" };
  if (diffMin < 60) {
    const urgency = diffMin < 15 ? "low" : diffMin < 30 ? "medium" : "high";
    return { label: `Hace ${diffMin} min`, urgency };
  }
  const hours = Math.floor(diffMin / 60);
  const remainingMins = diffMin % 60;
  return { label: `Hace ${hours}h ${remainingMins}m`, urgency: "high" };
}

function playNotificationChime() {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = "sine";
    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(587.33, now); // D5
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.15); // A5

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.3, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    osc.start(now);
    osc.stop(now + 0.45);
  } catch {}
}

export interface PendingOrdersSectionProps {
  title?: string;
  subtitle?: string;
}

export default function PendingOrdersSection({
  title = "Pedidos Pendientes & Despacho",
  subtitle = "Supervisa y gestiona pedidos de delivery, para llevar y cuentas activas de salón.",
}: PendingOrdersSectionProps) {
  const { user } = useAuthStore();

  // Multi-tenant resolver
  const rawTenant = user?.storeSlug || user?.restaurantId || user?.accountId;
  const slugAliases: Record<string, string> = {
    acc_el_bajonero: "el-bajonero",
    acc_arrecife_marino: "el-arrecife",
    acc_rincon_criollo: "el-rincon-criollo",
    acc_que_bravazo: "quebravazo",
  };
  const tenantTarget = rawTenant ? slugAliases[rawTenant] || rawTenant.replace(/^acc_/, "").replace(/_/g, "-") : "";
  const tenantHeaders = useMemo<Record<string, string>>(() => {
    const headers: Record<string, string> = {};
    if (tenantTarget) {
      headers["x-restaurant-id"] = tenantTarget;
    }
    return headers;
  }, [tenantTarget]);

  // Estados
  const [orders, setOrders] = useState<PendingOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"all" | "delivery" | "llevar" | "mesa">("all");
  const [paymentFilter, setPaymentFilter] = useState<"all" | "unpaid" | "paid">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "preparing" | "ready">("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Modales
  const [payingOrder, setPayingOrder] = useState<PendingOrder | null>(null);
  const [viewingOrder, setViewingOrder] = useState<PendingOrder | null>(null);
  const [cancelingOrder, setCancelingOrder] = useState<PendingOrder | null>(null);
  const [cancelReason, setCancelReason] = useState("Cliente solicitó cancelación");
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Registro de IDs previos para detectar nuevos pedidos y activar chime
  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const initialLoadRef = useRef(true);

  // Fetch de pedidos pendientes
  const fetchPendingOrders = useCallback(async () => {
    try {
      const sep = tenantTarget ? `slug=${encodeURIComponent(tenantTarget)}` : "";
      const queryStr = sep ? `?${sep}` : "";
      const res = await fetch(`/api/admin/pending-orders${queryStr}`, { headers: tenantHeaders });
      const json = await res.json();

      if (json.success && Array.isArray(json.data)) {
        const list: PendingOrder[] = json.data;

        // Comprobar si hay pedidos nuevos para sonar alerta
        if (!initialLoadRef.current && soundEnabled) {
          const hasNew = list.some((o) => !knownOrderIdsRef.current.has(o.id));
          if (hasNew) {
            playNotificationChime();
          }
        }
        initialLoadRef.current = false;
        knownOrderIdsRef.current = new Set(list.map((o) => o.id));

        setOrders(list);
      }
    } catch (err) {
      console.warn("Error fetching pending orders", err);
    } finally {
      setLoading(false);
    }
  }, [tenantTarget, tenantHeaders, soundEnabled]);

  useEffect(() => {
    fetchPendingOrders();

    // Sincronización instantánea con WebSockets
    const unsubscribe = subscribeToRestaurantOps(tenantTarget, "*", () => {
      fetchPendingOrders();
    });

    // Eventos locales del navegador
    const handleLocalUpdate = () => fetchPendingOrders();
    window.addEventListener("komi_new_order_created", handleLocalUpdate);
    window.addEventListener("komi_order_updated", handleLocalUpdate);

    // Polling de respaldo cada 15s (pausado si la pestaña está oculta o inactiva)
    const interval = setInterval(() => {
      if (shouldPausePolling(IDLE_TIMEOUTS.staff)) return;
      fetchPendingOrders();
    }, 15000);

    return () => {
      unsubscribe();
      window.removeEventListener("komi_new_order_created", handleLocalUpdate);
      window.removeEventListener("komi_order_updated", handleLocalUpdate);
      clearInterval(interval);
    };
  }, [tenantTarget, fetchPendingOrders]);

  // Contadores por modalidad
  const counts = useMemo(() => {
    let delivery = 0;
    let llevar = 0;
    let mesa = 0;
    let unpaid = 0;

    for (const o of orders) {
      const type = o.order_type || (o.table_number ? "mesa" : "llevar");
      if (type === "delivery") delivery++;
      else if (type === "llevar") llevar++;
      else mesa++;

      if (o.payment_status !== "paid") unpaid++;
    }

    return { total: orders.length, delivery, llevar, mesa, unpaid };
  }, [orders]);

  // Filtrado de pedidos
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const type = o.order_type || (o.table_number ? "mesa" : "llevar");

      // Pestaña principal
      if (activeTab === "delivery" && type !== "delivery") return false;
      if (activeTab === "llevar" && type !== "llevar") return false;
      if (activeTab === "mesa" && type !== "mesa") return false;

      // Filtro de pago
      if (paymentFilter === "unpaid" && o.payment_status === "paid") return false;
      if (paymentFilter === "paid" && o.payment_status !== "paid") return false;

      // Filtro operativo
      if (statusFilter === "pending" && o.status !== "pending" && o.status !== "confirmed") return false;
      if (statusFilter === "preparing" && o.status !== "preparing") return false;
      if (statusFilter === "ready" && o.status !== "served") return false;

      // Búsqueda de texto
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase().trim();
        const num = getOrderNumber(o).toLowerCase();
        const cust = (o.customer_name || "").toLowerCase();
        const phone = (o.customer_phone || "").toLowerCase();
        const table = (o.table_number || "").toLowerCase();
        const itemsStr = o.items.map((i) => i.title.toLowerCase()).join(" ");

        const matches =
          num.includes(query) ||
          cust.includes(query) ||
          phone.includes(query) ||
          table.includes(query) ||
          itemsStr.includes(query);

        if (!matches) return false;
      }

      return true;
    });
  }, [orders, activeTab, paymentFilter, statusFilter, searchTerm]);

  // Cambio de estado operativo en un clic
  const handleUpdateStatus = async (orderId: string, newStatus: string, markDelivered = false) => {
    setActionLoadingId(orderId);
    try {
      const payload: { status: string; archived?: boolean } = {
        status: newStatus,
      };
      if (markDelivered) {
        payload.archived = true;
      }

      const res = await fetch(`/api/waiter/orders/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        broadcastRestaurantEvent(tenantTarget, "order_status_updated", {
          orderId,
          status: newStatus,
          archived: markDelivered,
        });
        fetchPendingOrders();
      } else {
        alert("No se pudo actualizar el estado del pedido.");
      }
    } catch {
      alert("Error al conectar con el servidor.");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Anulación de pedido
  const handleConfirmCancel = async () => {
    if (!cancelingOrder) return;
    setActionLoadingId(cancelingOrder.id);
    try {
      const res = await fetch(`/api/waiter/orders/${cancelingOrder.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify({
          status: "cancelled",
          archived: true,
          refund_reason: cancelReason,
        }),
      });

      if (res.ok) {
        broadcastRestaurantEvent(tenantTarget, "order_cancelled", {
          orderId: cancelingOrder.id,
          status: "cancelled",
        });
        setCancelingOrder(null);
        fetchPendingOrders();
      } else {
        alert("No se pudo anular el pedido.");
      }
    } catch {
      alert("Error al anular pedido.");
    } finally {
      setActionLoadingId(null);
    }
  };

  // Impresión de ticket térmico
  const handlePrintTicket = async (order: PendingOrder) => {
    try {
      const storeSettings = getStoreTicketSettings();
      const customerInfo = parseCustomerInfo(order);
      const ticketData: TicketData = {
        orderId: getOrderNumber(order),
        restaurantName: storeSettings.nombreComercial || user?.restaurantName || "Restaurante",
        tableNumber: order.table_number || (order.order_type === "delivery" ? "Delivery" : "Para Llevar"),
        orderType: order.order_type || "llevar",
        customerName: customerInfo.name,
        customerPhone: customerInfo.phone,
        items: order.items.map((it) => ({
          title: it.title,
          price: it.price,
          quantity: it.quantity,
        })),
        subtotal: order.subtotal,
        total: order.total,
        paymentMethod: order.payment_method || (order.payment_status === "paid" ? "Pagado" : "Pendiente"),
        createdAt: order.created_at,
        notes: [customerInfo.address ? `Dirección: ${customerInfo.address}` : "", customerInfo.notes]
          .filter(Boolean)
          .join(" | "),
      };

      await smartPrintTicket(ticketData);
    } catch (e) {
      console.warn("Error al imprimir ticket", e);
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto space-y-5 px-3 sm:px-6 py-4 sm:py-6">
      {/* ============================================================== */}
      {/* 1. CABECERA & CONTROLES SUPERIORES */}
      {/* ============================================================== */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-stone-900 border border-stone-800 rounded-2xl p-4 sm:p-5 shadow-sm">
        <div className="min-w-0 w-full lg:w-auto">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Clock size={20} />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-black text-white flex flex-wrap items-center gap-2">
                <span>{title}</span>
                {counts.total > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs font-black">
                    {counts.total} activo{counts.total === 1 ? "" : "s"}
                  </span>
                )}
              </h1>
              <p className="text-xs text-stone-400">{subtitle}</p>
            </div>
          </div>
        </div>

        {/* Acciones de cabecera: Sonido, Refrescar y estado en vivo */}
        <div className="grid grid-cols-3 sm:flex sm:items-center gap-2 w-full lg:w-auto shrink-0">
          {/* Indicador En Vivo */}
          <span className="inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] sm:text-xs text-emerald-400 font-bold whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>En vivo</span>
          </span>

          {/* Toggle de Alerta Sonora */}
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            title={soundEnabled ? "Silenciar alertas sonoras" : "Activar sonido de nuevos pedidos"}
            className={`p-2 sm:px-3 sm:py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              soundEnabled
                ? "bg-stone-800 border-stone-700 text-stone-200 hover:text-white"
                : "bg-stone-900 border-stone-800 text-stone-500 hover:text-stone-300"
            }`}
          >
            {soundEnabled ? <Volume2 size={16} className="text-amber-400" /> : <VolumeX size={16} />}
            <span className="hidden sm:inline">{soundEnabled ? "Alerta On" : "Silenciado"}</span>
          </button>

          {/* Botón Refrescar */}
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              fetchPendingOrders();
            }}
            disabled={loading}
            title="Actualizar listado de pedidos"
            className="p-2 sm:px-3 sm:py-1.5 rounded-xl border border-stone-700 bg-stone-800 hover:bg-stone-750 text-stone-200 hover:text-white text-[11px] sm:text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin text-amber-400" : ""} />
            <span className="hidden sm:inline">Actualizar</span>
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. PESTAÑAS PRINCIPALES POR MODALIDAD (Cuadrícula en móvil / Fila en tablet y desktop) */}
      {/* ============================================================== */}
      <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 pb-1 border-b border-stone-800/80">
        {/* Tab Todos */}
        <button
          type="button"
          onClick={() => setActiveTab("all")}
          className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2.5 rounded-xl text-[11px] sm:text-sm font-bold transition-all cursor-pointer w-full sm:w-auto min-w-0 ${
            activeTab === "all"
              ? "bg-amber-500 text-black shadow-md font-black"
              : "bg-stone-900/80 text-stone-400 hover:text-white border border-stone-800 hover:border-stone-700"
          }`}
        >
          <Sparkles size={15} className={`shrink-0 ${activeTab === "all" ? "fill-black" : ""}`} />
          <span className="truncate sm:hidden">Todos</span>
          <span className="hidden sm:inline">Todos los Pedidos</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
              activeTab === "all" ? "bg-black/20 text-black" : "bg-stone-800 text-stone-300"
            }`}
          >
            {counts.total}
          </span>
        </button>

        {/* Tab Delivery */}
        <button
          type="button"
          onClick={() => setActiveTab("delivery")}
          className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2.5 rounded-xl text-[11px] sm:text-sm font-bold transition-all cursor-pointer w-full sm:w-auto min-w-0 ${
            activeTab === "delivery"
              ? "bg-emerald-500 text-black shadow-md font-black"
              : "bg-stone-900/80 text-stone-400 hover:text-white border border-stone-800 hover:border-stone-700"
          }`}
        >
          <Bike size={15} className="shrink-0" />
          <span className="truncate">Delivery</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
              activeTab === "delivery" ? "bg-black/20 text-black" : "bg-emerald-500/20 text-emerald-400"
            }`}
          >
            {counts.delivery}
          </span>
        </button>

        {/* Tab Para Llevar / Recojo */}
        <button
          type="button"
          onClick={() => setActiveTab("llevar")}
          className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2.5 rounded-xl text-[11px] sm:text-sm font-bold transition-all cursor-pointer w-full sm:w-auto min-w-0 ${
            activeTab === "llevar"
              ? "bg-sky-500 text-black shadow-md font-black"
              : "bg-stone-900/80 text-stone-400 hover:text-white border border-stone-800 hover:border-stone-700"
          }`}
        >
          <ShoppingBag size={15} className="shrink-0" />
          <span className="truncate sm:hidden">Para Llevar</span>
          <span className="hidden sm:inline">Para Llevar / Recojo</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
              activeTab === "llevar" ? "bg-black/20 text-black" : "bg-sky-500/20 text-sky-400"
            }`}
          >
            {counts.llevar}
          </span>
        </button>

        {/* Tab Salón / Mesas */}
        <button
          type="button"
          onClick={() => setActiveTab("mesa")}
          className={`flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2.5 rounded-xl text-[11px] sm:text-sm font-bold transition-all cursor-pointer w-full sm:w-auto min-w-0 ${
            activeTab === "mesa"
              ? "bg-orange-500 text-black shadow-md font-black"
              : "bg-stone-900/80 text-stone-400 hover:text-white border border-stone-800 hover:border-stone-700"
          }`}
        >
          <UtensilsCrossed size={15} className="shrink-0" />
          <span className="truncate">Salón / Mesas</span>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-black ${
              activeTab === "mesa" ? "bg-black/20 text-black" : "bg-orange-500/20 text-orange-400"
            }`}
          >
            {counts.mesa}
          </span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* 3. FILTROS RÁPIDOS & BARRA DE BÚSQUEDA */}
      {/* ============================================================== */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-stone-900/60 p-3 rounded-2xl border border-stone-800/80">
        {/* Buscador de pedidos */}
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por cliente, celular, # comanda o plato..."
            className="w-full bg-stone-950 border border-stone-800 rounded-xl pl-10 pr-9 py-2 text-xs sm:text-sm text-white placeholder-stone-500 focus:outline-none focus:border-amber-500/70"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Filtros de Cobro y Operación */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
          {/* Filtro por estado de pago */}
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value as "all" | "unpaid" | "paid")}
            className="w-full sm:w-auto min-w-0 bg-stone-950 border border-stone-800 text-stone-300 text-[11px] sm:text-xs rounded-xl px-2.5 sm:px-3 py-2 font-medium focus:outline-none focus:border-amber-500/70 cursor-pointer"
          >
            <option value="all">Cobro: Todos ({counts.total})</option>
            <option value="unpaid">Por Cobrar ({counts.unpaid})</option>
            <option value="paid">Ya Pagado ({counts.total - counts.unpaid})</option>
          </select>

          {/* Filtro por estado operativo */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | "pending" | "preparing" | "ready")}
            className="w-full sm:w-auto min-w-0 bg-stone-950 border border-stone-800 text-stone-300 text-[11px] sm:text-xs rounded-xl px-2.5 sm:px-3 py-2 font-medium focus:outline-none focus:border-amber-500/70 cursor-pointer"
          >
            <option value="all">Estado: Todos</option>
            <option value="pending">Nuevos / Pendientes</option>
            <option value="preparing">En Preparación</option>
            <option value="ready">Listos / Servidos</option>
          </select>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 4. LISTADO DE PEDIDOS (Rejilla Responsiva Móvil / Tablet / PC) */}
      {/* ============================================================== */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-stone-400 gap-3">
          <div className="w-9 h-9 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm">Consultando pedidos pendientes...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 bg-stone-900/30 border border-stone-800/80 rounded-3xl text-center space-y-3">
          <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20 shadow-inner">
            <Check size={32} strokeWidth={2.5} />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-white">¡No hay pedidos pendientes en esta sección!</h3>
            <p className="text-xs text-stone-400 max-w-md mx-auto">
              {searchTerm || paymentFilter !== "all" || statusFilter !== "all"
                ? "No se encontraron coincidencias para los filtros seleccionados. Intenta restablecer los filtros."
                : "Todos los pedidos de delivery, para llevar y comandas de salón se encuentran despachados y al día."}
            </p>
          </div>
          {(searchTerm || paymentFilter !== "all" || statusFilter !== "all") && (
            <button
              onClick={() => {
                setSearchTerm("");
                setPaymentFilter("all");
                setStatusFilter("all");
              }}
              className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-white text-xs font-semibold rounded-xl transition"
            >
              Restablecer filtros
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {filteredOrders.map((order) => {
            const customerInfo = parseCustomerInfo(order);
            const timeInfo = formatTimeElapsed(order.created_at);
            const orderNum = getOrderNumber(order);
            const isDelivery = order.order_type === "delivery";
            const isLlevar = order.order_type === "llevar";
            const isPaid = order.payment_status === "paid";
            const isLoadingAction = actionLoadingId === order.id;

            return (
              <div
                key={order.id}
                className="min-w-0 bg-stone-900 border border-stone-800/90 hover:border-stone-700 rounded-2xl p-3.5 sm:p-5 flex flex-col justify-between gap-4 shadow-sm transition-all hover:shadow-md"
              >
                {/* Cabecera de la Tarjeta: Modalidad + ID + Tiempo transcurrido */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      {/* Badge Modalidad */}
                      {isDelivery ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-xs font-extrabold">
                          <Bike size={13} />
                          <span>Delivery</span>
                        </span>
                      ) : isLlevar ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-400 border border-sky-500/30 text-xs font-extrabold">
                          <ShoppingBag size={13} />
                          <span>Para Llevar</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-500/15 text-orange-400 border border-orange-500/30 text-xs font-extrabold">
                          <UtensilsCrossed size={13} />
                          <span>Mesa {order.table_number || "Salón"}</span>
                        </span>
                      )}

                      <span className="text-xs font-bold text-stone-300">#{orderNum}</span>
                    </div>

                    {/* Tiempo transcurrido */}
                    <div
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 shrink-0 ${
                        timeInfo.urgency === "high"
                          ? "bg-rose-500/20 text-rose-300 border border-rose-500/30 animate-pulse"
                          : timeInfo.urgency === "medium"
                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                          : "bg-stone-800 text-stone-400"
                      }`}
                    >
                      <Clock size={11} />
                      <span>{timeInfo.label}</span>
                    </div>
                  </div>

                  {/* Datos del Cliente y Contacto Rápido */}
                  <div className="bg-stone-950/70 p-3 rounded-xl border border-stone-800/80 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <User size={14} className="text-stone-400 shrink-0" />
                        <span className="text-xs font-bold text-white truncate">{customerInfo.name}</span>
                      </div>

                      {/* Botones de Teléfono / WhatsApp si existe */}
                      {customerInfo.phone && (
                        <div className="flex items-center gap-1 shrink-0">
                          <a
                            href={`tel:${customerInfo.phone}`}
                            title="Llamar al cliente"
                            className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition"
                          >
                            <Phone size={13} />
                          </a>
                          <a
                            href={`https://wa.me/51${customerInfo.phone.replace(/\D/g, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Abrir WhatsApp"
                            className="p-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 border border-emerald-500/30 transition"
                          >
                            <MessageCircle size={13} />
                          </a>
                        </div>
                      )}
                    </div>

                    {/* Dirección de entrega (si es delivery) */}
                    {customerInfo.address && (
                      <div className="flex items-start gap-1.5 text-[11px] text-stone-300 pt-1 border-t border-stone-800/60">
                        <MapPin size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{customerInfo.address}</span>
                      </div>
                    )}

                    {/* Notas especiales del cliente */}
                    {customerInfo.notes && (
                      <div className="text-[11px] text-amber-400/90 italic bg-amber-500/5 px-2 py-1 rounded-md border border-amber-500/20">
                        Nota: {customerInfo.notes}
                      </div>
                    )}
                  </div>

                  {/* Resumen de Ítems / Platos */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider flex items-center justify-between">
                      <span>Platos & Bebidas ({order.items.reduce((acc, i) => acc + (i.quantity || 1), 0)})</span>
                      {order.takeaway_charge && order.takeaway_charge > 0 ? (
                        <span className="text-amber-400 font-semibold normal-case">
                          +S/ {Number(order.takeaway_charge).toFixed(2)} tápers
                        </span>
                      ) : null}
                    </div>

                    <div className="space-y-1 max-h-36 overflow-y-auto pr-1 no-scrollbar text-xs">
                      {order.items.map((it, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-2 py-0.5 text-stone-200">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-extrabold text-amber-400 text-[11px] w-5 shrink-0">
                              {it.quantity}x
                            </span>
                            <span className="truncate">{it.title}</span>
                          </div>
                          <span className="text-stone-400 font-mono text-[11px] shrink-0">
                            S/ {(Number(it.price) * (it.quantity || 1)).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Pie de Tarjeta: Estado de Pago, Total y Botones de Acción */}
                <div className="space-y-3 pt-3 border-t border-stone-800">
                  {/* Fila Total y Estado de Pago */}
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      {isPaid ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] sm:text-[11px] font-bold max-w-full">
                          <CheckCircle2 size={12} />
                          <span className="truncate">Pagado ({order.payment_method || "Online"})</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-400 border border-rose-500/30 text-[11px] font-extrabold animate-pulse">
                          <AlertTriangle size={12} />
                          <span>Por Cobrar</span>
                        </span>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[9px] sm:text-[10px] text-stone-400 uppercase font-semibold block">Total a pagar</span>
                      <span className="text-base sm:text-lg font-black text-white font-mono whitespace-nowrap">
                        S/ {Number(order.total).toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Fila de Botones Operativos */}
                  <div className="grid grid-cols-2 gap-2">
                    {/* Botón Cobrar (si está pendiente de pago) */}
                    {!isPaid ? (
                      <button
                        type="button"
                        onClick={() => setPayingOrder(order)}
                        className="col-span-2 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[11px] sm:text-xs rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap transition-all shadow-md active:scale-98 cursor-pointer"
                      >
                        <DollarSign size={16} />
                        <span>Cobrar S/ {Number(order.total).toFixed(2)}</span>
                      </button>
                    ) : null}

                    {/* Botón de Estado / Avance de cocina y despacho */}
                    {order.status === "pending" || order.status === "confirmed" ? (
                      <button
                        type="button"
                        disabled={isLoadingAction}
                        onClick={() => handleUpdateStatus(order.id, "preparing")}
                        className={`py-2 px-3 bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-[11px] sm:text-xs rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                          !isPaid ? "col-span-1" : "col-span-2"
                        }`}
                      >
                        <Flame size={14} className="fill-black" />
                        <span>Preparar</span>
                      </button>
                    ) : order.status === "preparing" ? (
                      <button
                        type="button"
                        disabled={isLoadingAction}
                        onClick={() => handleUpdateStatus(order.id, "served")}
                        className={`py-2 px-3 bg-sky-500 hover:bg-sky-400 text-black font-extrabold text-[11px] sm:text-xs rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                          !isPaid ? "col-span-1" : "col-span-2"
                        }`}
                      >
                        <PackageCheck size={14} />
                        <span>Marcar Listo</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isLoadingAction}
                        onClick={() => handleUpdateStatus(order.id, "served", true)}
                        className={`py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[11px] sm:text-xs rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                          !isPaid ? "col-span-1" : "col-span-2"
                        }`}
                      >
                        <Check size={14} strokeWidth={2.5} />
                        <span className="sm:hidden">Finalizar</span>
                        <span className="hidden sm:inline">Entregar & Finalizar</span>
                      </button>
                    )}

                    {/* Botón Imprimir Ticket */}
                    <button
                      type="button"
                      onClick={() => handlePrintTicket(order)}
                      title="Imprimir comanda de entrega"
                      className="py-2 px-3 bg-stone-800 hover:bg-stone-750 text-stone-200 hover:text-white font-bold text-[11px] sm:text-xs rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap border border-stone-700/80 transition cursor-pointer"
                    >
                      <Printer size={14} />
                      <span>Ticket</span>
                    </button>

                    {/* Botón Ver Detalle */}
                    <button
                      type="button"
                      onClick={() => setViewingOrder(order)}
                      title="Ver detalle completo"
                      className="py-2 px-3 bg-stone-800 hover:bg-stone-750 text-stone-300 hover:text-white font-bold text-[11px] sm:text-xs rounded-xl flex items-center justify-center gap-1.5 whitespace-nowrap border border-stone-700/80 transition cursor-pointer"
                    >
                      <Eye size={14} />
                      <span>Detalle</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 1: PROCESO DE PAGO INTEGRADO (ProcessPaymentModal) */}
      {/* ============================================================== */}
      {payingOrder && (
        <ProcessPaymentModal
          isOpen={!!payingOrder}
          onClose={() => setPayingOrder(null)}
          total={payingOrder.total}
          subtotal={payingOrder.subtotal}
          orderTitle={
            payingOrder.order_type === "delivery"
              ? "Delivery"
              : payingOrder.order_type === "llevar"
              ? "Para Llevar"
              : `Mesa ${payingOrder.table_number || "Salón"}`
          }
          customerName={parseCustomerInfo(payingOrder).name}
          items={payingOrder.items.map((it) => ({
            name: it.title,
            price: it.price,
            quantity: it.quantity,
          }))}
          onConfirm={async (data) => {
            try {
              const res = await fetch(`/api/waiter/orders/${payingOrder.id}/payment`, {
                method: "PUT",
                headers: { "Content-Type": "application/json", ...tenantHeaders },
                body: JSON.stringify({
                  payment_method: data.paymentMethod.toLowerCase(),
                }),
              });

              if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.error || "Error al procesar el cobro");
              }

              broadcastRestaurantEvent(tenantTarget, "order_paid", {
                orderId: payingOrder.id,
                paymentMethod: data.paymentMethod,
              });

              setPayingOrder(null);
              fetchPendingOrders();
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : "Error al registrar el cobro";
              alert(msg);
            }
          }}
        />
      )}

      {/* ============================================================== */}
      {/* MODAL 2: DETALLES COMPLETOS DEL PEDIDO */}
      {/* ============================================================== */}
      {viewingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl sm:rounded-3xl w-full max-w-lg p-4 sm:p-5 shadow-2xl space-y-4 max-h-[92dvh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                  <Receipt size={17} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white truncate">Comanda #{getOrderNumber(viewingOrder)}</h3>
                  <p className="text-[11px] text-stone-400">
                    {new Date(viewingOrder.created_at).toLocaleString("es-PE")}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingOrder(null)}
                className="p-1.5 text-stone-400 hover:text-white rounded-lg hover:bg-stone-800"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
              {/* Información del Cliente */}
              <div className="bg-stone-950 p-3 rounded-xl border border-stone-800/80 space-y-1.5">
                <div className="font-bold text-white text-sm">{parseCustomerInfo(viewingOrder).name}</div>
                {parseCustomerInfo(viewingOrder).phone && (
                  <div className="text-stone-300 flex items-center gap-1.5">
                    <Phone size={13} className="text-amber-400" />
                    <span>{parseCustomerInfo(viewingOrder).phone}</span>
                  </div>
                )}
                {parseCustomerInfo(viewingOrder).address && (
                  <div className="text-stone-300 flex items-start gap-1.5">
                    <MapPin size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                    <span>{parseCustomerInfo(viewingOrder).address}</span>
                  </div>
                )}
                {parseCustomerInfo(viewingOrder).notes && (
                  <div className="text-amber-400 italic bg-amber-500/10 p-2 rounded-lg border border-amber-500/20">
                    Notas: {parseCustomerInfo(viewingOrder).notes}
                  </div>
                )}
              </div>

              {/* Detalle de Platos */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">Ítems del Pedido</div>
                <div className="bg-stone-950 rounded-xl border border-stone-800/80 divide-y divide-stone-800/60 overflow-hidden">
                  {viewingOrder.items.map((it, idx) => (
                    <div key={idx} className="p-2.5 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-white">
                          {it.quantity}x {it.title}
                        </div>
                        {it.notes && <div className="text-[11px] text-stone-400 italic">↳ {it.notes}</div>}
                      </div>
                      <div className="font-mono text-stone-300">
                        S/ {(Number(it.price) * (it.quantity || 1)).toFixed(2)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totales */}
              <div className="bg-stone-950 p-3 rounded-xl border border-stone-800/80 space-y-1 text-right">
                <div className="flex justify-between text-stone-400">
                  <span>Subtotal:</span>
                  <span className="font-mono">S/ {Number(viewingOrder.subtotal).toFixed(2)}</span>
                </div>
                {viewingOrder.takeaway_charge ? (
                  <div className="flex justify-between text-stone-400">
                    <span>Táperes / Envases:</span>
                    <span className="font-mono">S/ {Number(viewingOrder.takeaway_charge).toFixed(2)}</span>
                  </div>
                ) : null}
                <div className="flex justify-between text-white font-extrabold text-sm pt-1 border-t border-stone-800">
                  <span>Total:</span>
                  <span className="font-mono text-amber-400">S/ {Number(viewingOrder.total).toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Acciones del Modal de Detalle */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-800 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setCancelingOrder(viewingOrder);
                  setViewingOrder(null);
                }}
                className="px-3 py-2 text-rose-400 hover:bg-rose-500/10 rounded-xl font-bold transition text-[11px] sm:text-xs"
              >
                Anular Pedido
              </button>
              <button
                type="button"
                onClick={() => handlePrintTicket(viewingOrder)}
                className="px-3 sm:px-4 py-2 bg-stone-800 hover:bg-stone-700 text-white font-bold rounded-xl text-[11px] sm:text-xs flex items-center gap-1.5 transition"
              >
                <Printer size={14} />
                <span>Imprimir Ticket</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: ANULACIÓN DE PEDIDO */}
      {/* ============================================================== */}
      {cancelingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl sm:rounded-3xl w-full max-w-md p-4 sm:p-5 shadow-2xl space-y-4 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">¿Anular este pedido?</h3>
                <p className="text-xs text-stone-400">
                  Comanda #{getOrderNumber(cancelingOrder)} - S/ {Number(cancelingOrder.total).toFixed(2)}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-300">Motivo de anulación:</label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Escribe el motivo..."
                className="w-full bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800">
              <button
                type="button"
                onClick={() => setCancelingOrder(null)}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 font-bold rounded-xl text-xs transition"
              >
                Regresar
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-xs transition"
              >
                Confirmar Anulación
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
