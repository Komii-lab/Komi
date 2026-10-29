"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useAuthStore, syncKomiNativeSession } from "@/lib/stores/auth";
import { shouldPausePolling, IDLE_TIMEOUTS } from "@/lib/hooks/usePollingGuard";
import { useOpsNotificationStore } from "@/lib/stores/ops-notifications";
import { subscribeToRestaurantOps, broadcastRestaurantEvent } from "@/lib/realtime/restaurant-realtime";
import Image from "next/image";
import {
  Clock,
  CheckCircle,
  CookingPot,
  Check,
  ChevronRight,
  Flame,
  Volume2,
  VolumeX,
  X,
  AlertTriangle,
  RotateCcw,
  Layers,
  Utensils,
  Play,
  Trash2,
  Zap,
  RefreshCw
} from "lucide-react";

export interface OrderItem {
  product_id: string;
  title: string;
  price: number;
  quantity: number;
  image?: string;
  description?: string;
  category_slug?: string;
  skip_kitchen?: boolean;
  notes?: string;
  ready?: boolean;
}

export interface WaiterOrder {
  id: string;
  waiter_id: string;
  waiter_name: string;
  table_number: string | null;
  order_type: "mesa" | "llevar" | "delivery";
  items: OrderItem[];
  subtotal: number;
  total: number;
  status: string;
  payment_method: string | null;
  payment_status?: string;
  archived?: boolean;
  created_at: string;
  updated_at: string;
  customer_name?: string;
}

function timeSince(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "Ahora";
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  return `${hr}h ${min % 60}m`;
}

function getMinutesElapsed(dateStr: string): number {
  return Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
}

export default function KDSSection() {
  const { user } = useAuthStore();
  const { notify, soundEnabled, setSoundEnabled } = useOpsNotificationStore();

  useEffect(() => {
    if (user) {
      syncKomiNativeSession(user);
    }
  }, [user]);

  const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || (user as any)?.accountId || '';
  const tenantHeaders = useMemo(() => {
    const id = tenantTarget ? String(tenantTarget).trim() : "";
    return id ? { "x-restaurant-id": id } as Record<string, string> : ({} as Record<string, string>);
  }, [tenantTarget]);
  const tenantQs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : '';

  const [orders, setOrders] = useState<WaiterOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"all" | "new" | "preparing" | "served">("all");
  const [clearing, setClearing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Registro de órdenes conocidas para disparar aviso cuando entra una NUEVA orden
  const prevOrderIdsRef = useRef<Set<string>>(new Set());
  const isFirstLoadRef = useRef(true);
  // Espejo de órdenes + marca de última sincronización para polling
  // incremental (solo trae filas creadas/actualizadas desde esa marca)
  const ordersRef = useRef<WaiterOrder[]>([]);
  const lastSyncRef = useRef<string | null>(null);

  function isKitchenItem(item: OrderItem): boolean {
    if (item.skip_kitchen === true) return false;
    const isDirectDispatch = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina|cuzque[ñn]a|cusque[ñn]a|pilsen|cristal|corona|heineken|trident|chicle|sublime|triangulo|inka corn|inka chips|lays|pringles|doritos?|chizitos?|tortees|fanta|sprite|coca|inka kola|monster|red bull|powerade|gatorade|san mateo|san luis|cielo|socosani|whisky|ron|vodka|tequila|pisco/i.test(
      String(item.title || '')
    );
    if (isDirectDispatch) return false;
    return true;
  }

  function isNoKitchenOrder(order: WaiterOrder): boolean {
    const kitchenItems = order.items.filter(isKitchenItem);
    return kitchenItems.length === 0;
  }

  const fetchOrders = useCallback(async (incremental = false) => {
    try {
      const useIncremental = incremental && lastSyncRef.current;
      const sinceParam = useIncremental
        ? `&updated_since=${encodeURIComponent(lastSyncRef.current as string)}`
        : "";
      const activeQs = tenantQs ? `${tenantQs}&active_only=true${sinceParam}` : `?active_only=true${sinceParam}`;
      const res = await fetch(`/api/waiter/orders${activeQs}`, { headers: tenantHeaders });
      const json = await res.json();
      const all = (json.data || []) as WaiterOrder[];
      const validStatuses = ["pending", "confirmed", "preparing", "served"];

      // En incremental se fusiona con lo ya conocido (upsert por id y se
      // re-aplica el filtro, así las comandas canceladas/finalizadas salen
      // solas al llegar su actualización). En carga completa se reemplaza.
      let merged: WaiterOrder[];
      if (useIncremental) {
        const map = new Map(ordersRef.current.map((o) => [o.id, o] as [string, WaiterOrder]));
        all.forEach((o) => {
          if (o.archived || o.status === "cancelled" || o.status === "completed" || !validStatuses.includes(o.status) || isNoKitchenOrder(o)) {
            map.delete(o.id);
          } else {
            map.set(o.id, o);
          }
        });
        merged = [...map.values()]
          .filter((o) => !o.archived && validStatuses.includes(o.status) && !isNoKitchenOrder(o));
      } else {
        merged = all
          .filter((o) => !o.archived && validStatuses.includes(o.status) && !isNoKitchenOrder(o));
      }

      // Detección de nuevos pedidos en tiempo real para notificar al cocinero
      if (!isFirstLoadRef.current) {
        merged.forEach((o) => {
          if (!prevOrderIdsRef.current.has(o.id) && (o.status === "pending" || o.status === "confirmed")) {
            const tableStr = o.order_type === "mesa" ? `Mesa ${o.table_number || "?"}` : "Para Llevar";
            const kItems = o.items.filter(isKitchenItem);
            notify({
              type: "new_order",
              title: `Nueva Comanda: ${tableStr}`,
              subtitle: `${kItems.length} plato(s) a preparar • ${o.waiter_name || "Mesero"}`,
              tableNumber: o.table_number,
              orderType: o.order_type,
            });
          }
        });
      }

      isFirstLoadRef.current = false;
      merged.forEach((o) => prevOrderIdsRef.current.add(o.id));
      ordersRef.current = merged;
      setOrders(merged);
      // Margen de 30s para no perder actualizaciones que lleguen durante el fetch
      lastSyncRef.current = new Date(Date.now() - 30000).toISOString();
    } catch {
      // Silencioso para no romper polling
    } finally {
      setLoading(false);
    }
  }, [tenantQs, tenantHeaders, notify]);

  // Polling ágil que se pausa automáticamente si la pantalla o pestaña está inactiva
  useEffect(() => {
    fetchOrders();

    // 1. Suscripción instantánea WebSocket por Supabase Realtime (<150ms entre dispositivos)
    const unsubscribeOps = subscribeToRestaurantOps(tenantTarget, "*", () => {
      fetchOrders(true);
    });

    // 2. Polling de respaldo secundario (cada 10s)
    const interval = setInterval(() => {
      // KDS: pantalla que se mira sin tocar → tolerancia de 30 min inactivo
      if (shouldPausePolling(IDLE_TIMEOUTS.kitchen)) return;
      fetchOrders(true);
    }, 10000);

    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        fetchOrders(true);
      }
    };

    const handleImmediateOrderArrival = () => {
      fetchOrders(true);
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "komi_new_order_created") {
        fetchOrders(true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("komi_new_order_created", handleImmediateOrderArrival);
    window.addEventListener("storage", handleStorageChange);

    return () => {
      unsubscribeOps();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("komi_new_order_created", handleImmediateOrderArrival);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [fetchOrders, tenantTarget]);

  // Actualizar estado de comanda con 1 solo toque
  async function handleQuickStatus(orderId: string, newStatus: "preparing" | "served" | "completed") {
    setUpdatingId(orderId);
    const targetOrder = orders.find((o) => o.id === orderId);

    // 1. Actualización optimista inmediata en memoria (0 ms)
    if (newStatus === "completed") {
      ordersRef.current = ordersRef.current.filter((o) => o.id !== orderId);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
    } else {
      ordersRef.current = ordersRef.current.map((o) =>
        o.id === orderId ? { ...o, status: newStatus } : o
      );
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
      );
    }

    try {
      const res = await fetch(`/api/waiter/orders/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify({
          status: newStatus,
          archived: newStatus === "completed" ? true : undefined,
        }),
      });
      if (!res.ok) throw new Error();

      // Si se marca como listo para servir, emitir aviso en el sistema
      if (newStatus === "served" && targetOrder) {
        const isTakeaway = targetOrder.order_type === "llevar" || targetOrder.order_type === "delivery";
        const custName = targetOrder.customer_name?.trim() || "";
        const tableStr = `Mesa ${targetOrder.table_number || "1"}`;
        const title = isTakeaway
          ? `🥡 ¡Pedido Listo! Para Llevar`
          : `🍽️ ¡Plato Listo! ${tableStr}`;
        const subtitle = isTakeaway
          ? `Pedido para: ${custName || "Cliente"} • Mozo: ${targetOrder.waiter_name || "Mesero"}`
          : `${tableStr}${custName ? ` (Cliente: ${custName})` : ""} • Mozo: ${targetOrder.waiter_name || "Mesero"}`;

        notify({
          type: "order_ready",
          title,
          subtitle,
          tableNumber: targetOrder.table_number,
          orderType: targetOrder.order_type,
        });
      }

      // Notificar a los teléfonos de los mozos y cajeros al instante vía WebSocket
      broadcastRestaurantEvent(tenantTarget, "order_status_updated", {
        orderId,
        status: newStatus,
        archived: newStatus === "completed" ? true : undefined,
        tableNumber: targetOrder?.table_number,
        orderType: targetOrder?.order_type,
        waiterName: targetOrder?.waiter_name,
      });

      if (newStatus !== "completed") {
        await fetchOrders(true);
      }
    } catch {
      alert("Error al actualizar la comanda");
      await fetchOrders(false);
    } finally {
      setUpdatingId(null);
    }
  }

  // Marcar/Desmarcar plato individual listo dentro de una comanda
  async function handleToggleItemReady(orderId: string, itemIndex: number) {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    // VALIDACIÓN: No se puede tachar platos si la comanda aún no ha iniciado preparación
    if (order.status === "pending" || order.status === "confirmed") {
      notify({
        type: "info",
        title: "Inicia la cocina primero",
        subtitle: "Debes presionar 'Iniciar Cocina' antes de marcar los platos.",
      });
      return;
    }

    const newItems = [...order.items];
    const targetItem = newItems[itemIndex];
    if (!targetItem) return;

    const newReadyState = !targetItem.ready;
    targetItem.ready = newReadyState;

    // Optimistic UI update
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, items: newItems } : o))
    );

    try {
      await fetch(`/api/waiter/orders/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: newItems }),
      });

      if (newReadyState) {
        const tableStr = order.order_type === "mesa" ? `Mesa ${order.table_number || "?"}` : "Para Llevar";
        notify({
          type: "item_ready",
          title: `Plato listo: ${targetItem.title} (${tableStr})`,
          subtitle: `Mesero: ${order.waiter_name || "Salón"}`,
          tableNumber: order.table_number,
          orderType: order.order_type,
        });

        // Difundir al mozo que su plato específico ya salió
        broadcastRestaurantEvent(tenantTarget, "order_item_ready", {
          orderId,
          tableNumber: order.table_number,
          orderType: order.order_type,
          itemTitle: targetItem.title,
          waiterName: order.waiter_name,
        });
      }
    } catch {
      // Revertir si falla
      await fetchOrders();
    }
  }

  const handleClearOrders = async () => {
    if (!confirm("¿Deseas limpiar y despachar todas las comandas de la pantalla de cocina?")) return;
    setClearing(true);
    try {
      const res = await fetch(`/api/chef/clear-orders${tenantQs}`, { method: "POST", headers: tenantHeaders });
      if (!res.ok) throw new Error();
      await fetchOrders();
    } catch {
      alert("Error al limpiar las comandas");
    } finally {
      setClearing(false);
    }
  };

  // Filtrado según la pestaña activa
  const filteredOrders = useMemo(() => {
    const sorted = [...orders].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

    if (activeTab === "all") return sorted;
    if (activeTab === "new") return sorted.filter((o) => o.status === "pending" || o.status === "confirmed");
    if (activeTab === "preparing") return sorted.filter((o) => o.status === "preparing");
    if (activeTab === "served") return sorted.filter((o) => o.status === "served");
    return sorted;
  }, [orders, activeTab]);

  // Contadores en vivo
  const counts = useMemo(() => {
    return {
      all: orders.length,
      new: orders.filter((o) => o.status === "pending" || o.status === "confirmed").length,
      preparing: orders.filter((o) => o.status === "preparing").length,
      served: orders.filter((o) => o.status === "served").length,
    };
  }, [orders]);

  return (
    <div className="w-full min-h-screen bg-stone-950 text-white p-3 sm:p-5 lg:p-6 select-none">
      {/* ========================================================================= */}
      {/* ========================================================================= */}
      {/* 1. BARRA SUPERIOR DE COCINA: ESTADO, AUDIO, RECARGA Y LIMPIEZA */}
      {/* ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3 sm:mb-4 pb-2.5 border-b border-stone-800/80">
        <div className="flex items-center justify-between sm:justify-start gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <CookingPot size={20} className="stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-base sm:text-lg font-black text-white tracking-tight">
                  Cocina (KDS)
                </h1>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" title="En vivo" />
              </div>
              <p className="text-[11px] text-stone-400 leading-tight">
                Comandas en tiempo real
              </p>
            </div>
          </div>

          {/* En móvil: Acciones rápidas (Timbre y Limpiar pantalla) */}
          <div className="flex items-center gap-1.5 sm:hidden">
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`p-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                soundEnabled
                  ? "bg-stone-900 border-amber-500/40 text-amber-400"
                  : "bg-stone-900 border-stone-800 text-stone-500"
              }`}
              title={soundEnabled ? "Timbre activo" : "Silenciado"}
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
            <button
              type="button"
              onClick={handleClearOrders}
              disabled={clearing || orders.length === 0}
              className="p-2 bg-stone-900 hover:bg-rose-950/40 text-stone-300 hover:text-rose-400 border border-stone-800 rounded-xl transition-colors cursor-pointer disabled:opacity-40"
              title="Limpiar pantalla"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        {/* En tablet y desktop: Botones con texto conciso */}
        <div className="hidden sm:flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-stone-900 border border-stone-800 text-[11px] text-stone-400 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Auto-sincronizado</span>
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 cursor-pointer ${
              soundEnabled
                ? "bg-stone-900 border-amber-500/40 text-amber-400"
                : "bg-stone-900 border-stone-800 text-stone-500"
            }`}
          >
            {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span>{soundEnabled ? "Timbre" : "Silencio"}</span>
          </button>

          <button
            type="button"
            onClick={handleClearOrders}
            disabled={clearing || orders.length === 0}
            className="px-3 py-1.5 bg-stone-900 hover:bg-rose-950/40 text-stone-300 hover:text-rose-400 border border-stone-800 hover:border-rose-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40"
          >
            <Trash2 size={13} />
            <span>{clearing ? "Limpiando..." : "Limpiar"}</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. PESTAÑAS RESPONSIVAS: GRID 4 COLUMNAS EN MÓVIL (TODAS 100% VISIBLES) */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-4 sm:flex sm:items-center gap-1.5 sm:gap-2 mb-4">
        {/* Pestaña: Todos */}
        <button
          type="button"
          onClick={() => setActiveTab("all")}
          className={`py-2 px-1.5 sm:px-3 sm:py-1.5 rounded-xl text-center sm:text-left transition-all cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 ${
            activeTab === "all"
              ? "bg-white text-stone-950 font-black shadow-md scale-[1.01]"
              : "bg-stone-900 border border-stone-800 text-stone-400 hover:text-white"
          }`}
        >
          <span className="text-[11px] sm:text-xs font-bold leading-tight">Todos</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black leading-none ${
            activeTab === "all" ? "bg-stone-200 text-stone-950" : "bg-stone-800 text-stone-300"
          }`}>
            {counts.all}
          </span>
        </button>

        {/* Pestaña: Nuevos */}
        <button
          type="button"
          onClick={() => setActiveTab("new")}
          className={`py-2 px-1.5 sm:px-3 sm:py-1.5 rounded-xl text-center sm:text-left transition-all cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 ${
            activeTab === "new"
              ? "bg-amber-500 text-black font-black shadow-md scale-[1.01]"
              : "bg-stone-900 border border-stone-800 text-stone-400 hover:text-amber-400"
          }`}
        >
          <span className="text-[11px] sm:text-xs font-bold leading-tight">Nuevos</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black leading-none ${
            activeTab === "new" ? "bg-black/20 text-black" : "bg-stone-800 text-amber-400"
          }`}>
            {counts.new}
          </span>
        </button>

        {/* Pestaña: En Preparación */}
        <button
          type="button"
          onClick={() => setActiveTab("preparing")}
          className={`py-2 px-1.5 sm:px-3 sm:py-1.5 rounded-xl text-center sm:text-left transition-all cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 ${
            activeTab === "preparing"
              ? "bg-orange-500 text-white font-black shadow-md scale-[1.01]"
              : "bg-stone-900 border border-stone-800 text-stone-400 hover:text-orange-400"
          }`}
        >
          <span className="text-[11px] sm:text-xs font-bold leading-tight">Cocina</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black leading-none ${
            activeTab === "preparing" ? "bg-white/20 text-white" : "bg-stone-800 text-orange-400"
          }`}>
            {counts.preparing}
          </span>
        </button>

        {/* Pestaña: Listos */}
        <button
          type="button"
          onClick={() => setActiveTab("served")}
          className={`py-2 px-1.5 sm:px-3 sm:py-1.5 rounded-xl text-center sm:text-left transition-all cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 ${
            activeTab === "served"
              ? "bg-emerald-500 text-black font-black shadow-md scale-[1.01]"
              : "bg-stone-900 border border-stone-800 text-stone-400 hover:text-emerald-400"
          }`}
        >
          <span className="text-[11px] sm:text-xs font-bold leading-tight">Listos</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black leading-none ${
            activeTab === "served" ? "bg-black/20 text-black" : "bg-stone-800 text-emerald-400"
          }`}>
            {counts.served}
          </span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* 3. GRILLA DE COMANDAS: TARJETAS VISUALES DE ALTA LEGIBILIDAD */}
      {/* ========================================================================= */}
      {loading && orders.length === 0 ? (
        <div className="py-24 text-center">
          <div className="w-10 h-10 border-3 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-stone-400">Cargando pedidos de cocina...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="py-20 text-center bg-stone-900/40 border border-stone-800/60 rounded-3xl p-8 max-w-md mx-auto space-y-3">
          <CheckCircle size={44} className="text-stone-700 mx-auto" />
          <h3 className="text-base font-bold text-white">Cocina Despejada</h3>
          <p className="text-xs text-stone-400 leading-relaxed">
            No hay comandas pendientes en esta sección. Los nuevos pedidos de los meseros aparecerán aquí automáticamente con timbre en tiempo real.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3.5 sm:gap-4 items-start">
          {filteredOrders.map((order) => {
            const kitchenItems = order.items.filter(isKitchenItem);
            const nonKitchenItems = order.items.filter((i) => !isKitchenItem(i));
            const totalKitchenQty = kitchenItems.reduce((s, i) => s + i.quantity, 0);

            const isNew = order.status === "pending" || order.status === "confirmed";
            const isPreparing = order.status === "preparing";
            const isServed = order.status === "served";

            const minutesElapsed = getMinutesElapsed(order.created_at);
            const isUrgent = minutesElapsed >= 20;
            const isWarning = minutesElapsed >= 10 && !isUrgent;

            // Tema visual de la tarjeta
            const cardBorder = isServed
              ? "border-emerald-500/60 bg-emerald-950/15 shadow-emerald-500/10"
              : isPreparing
              ? "border-orange-500/60 bg-orange-950/15 shadow-orange-500/10"
              : "border-amber-500/60 bg-stone-900/90 shadow-amber-500/10";

            return (
              <div
                key={order.id}
                className={`rounded-2xl sm:rounded-3xl border-2 p-3 sm:p-4 flex flex-col justify-between transition-all duration-200 shadow-lg ${cardBorder} relative overflow-hidden`}
              >
                {/* Indicador superior de tiempo de espera */}
                <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-stone-800/80">
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-wider block text-stone-400">
                      {order.order_type === "mesa" ? "COMENZALES EN SALÓN" : "PEDIDO RÁPIDO"}
                    </span>
                    <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight truncate">
                      {order.order_type === "mesa" ? `MESA ${order.table_number || "?"}` : "PARA LLEVAR"}
                    </h2>
                  </div>

                  {/* Reloj con indicador de urgencia */}
                  <div className="text-right shrink-0">
                    <div
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-black tabular-nums ${
                        isUrgent
                          ? "bg-rose-500/20 text-rose-400 border border-rose-500/40 animate-pulse"
                          : isWarning
                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                          : "bg-stone-800 text-stone-300 border border-stone-700"
                      }`}
                    >
                      <Clock size={12} />
                      <span>{timeSince(order.created_at)}</span>
                    </div>
                    <span className="text-[10px] text-stone-400 block mt-0.5 truncate max-w-[110px]">
                      {order.waiter_name || "Mesero"}
                    </span>
                  </div>
                </div>

                {/* Lista de platos a preparar (Clickeables individualmente solo al iniciar cocina) */}
                <div className="space-y-1.5 py-1 mb-3">
                  <div className="flex items-center justify-between text-[11px] font-bold text-stone-400 px-0.5">
                    <span>Platos ({totalKitchenQty})</span>
                    <span
                      className={`text-[10px] ${
                        isNew
                          ? "text-amber-400/90 font-medium"
                          : isServed
                          ? "text-emerald-400 font-medium"
                          : "text-stone-400"
                      }`}
                    >
                      {isNew
                        ? "Inicia cocina para tachar"
                        : isServed
                        ? "Platos preparados"
                        : "Toca el plato para tachar"}
                    </span>
                  </div>

                  <div className="space-y-1 max-h-[220px] overflow-y-auto no-scrollbar pr-0.5">
                    {kitchenItems.map((item, idx) => {
                      const isItemReady = item.ready === true;

                      return (
                        <div
                          key={`${item.product_id}_${idx}`}
                          onClick={() => {
                            if (isNew) {
                              notify({
                                type: "info",
                                title: "Inicia la cocina primero",
                                subtitle: "Toca el botón 'Iniciar Cocina' para comenzar a preparar y tachar platos.",
                              });
                              return;
                            }
                            handleToggleItemReady(order.id, idx);
                          }}
                          className={`p-2 rounded-xl border flex items-center justify-between gap-2 transition-all select-none ${
                            isNew
                              ? "bg-stone-950/40 border-stone-800/60 text-stone-300 opacity-90 cursor-not-allowed"
                              : isItemReady
                              ? "bg-emerald-500/15 border-emerald-500/40 text-stone-400 line-through cursor-pointer active:scale-[0.99]"
                              : "bg-stone-950/70 border-stone-800/80 hover:border-amber-500/40 text-white cursor-pointer active:scale-[0.99]"
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {/* Checkbox visual táctil */}
                            <div
                              className={`w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                                isItemReady
                                  ? "bg-emerald-500 border-emerald-500 text-black font-black"
                                  : isNew
                                  ? "border-stone-800 bg-stone-950 text-stone-600"
                                  : "border-stone-700 bg-stone-900"
                              }`}
                            >
                              {isItemReady && <Check size={13} strokeWidth={3} />}
                            </div>

                            <span className="text-sm font-black text-amber-400 w-6 shrink-0 font-mono">
                              {item.quantity}×
                            </span>

                            <div className="min-w-0">
                              <p className={`text-xs sm:text-sm font-bold truncate leading-tight ${isItemReady ? "text-stone-400" : "text-white"}`}>
                                {item.title}
                              </p>
                              {item.notes && (
                                <p className="text-[10px] text-amber-300 italic truncate font-medium">
                                  Nota: {item.notes}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Ítems que no van a cocina (bebidas / barra) */}
                    {nonKitchenItems.length > 0 && (
                      <div className="pt-1.5 mt-1 border-t border-stone-800/60">
                        <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                          <Zap size={11} className="text-amber-400" />
                          <span>Barra / Despacho directo ({nonKitchenItems.reduce((s, i) => s + i.quantity, 0)})</span>
                        </span>
                        <div className="space-y-0.5">
                          {nonKitchenItems.map((barItem, bIdx) => (
                            <p key={bIdx} className="text-[11px] text-stone-400 truncate flex items-center gap-1.5">
                              <span className="text-stone-400 font-bold">{barItem.quantity}×</span>
                              <span>{barItem.title}</span>
                            </p>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* ========================================================================= */}
                {/* BOTÓN PRINCIPAL DE ACCIÓN RÁPIDA (1 SOLO TOQUE DIRECTO) */}
                {/* ========================================================================= */}
                <div className="pt-2 border-t border-stone-800/80">
                    {isNew && (
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => handleQuickStatus(order.id, "preparing")}
                        className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 active:scale-[0.98] text-black font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/15 cursor-pointer transition-all disabled:opacity-50"
                      >
                        <Play size={14} className="fill-black" />
                        <span>Iniciar Cocina</span>
                      </button>
                    )}

                    {isPreparing && (
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => handleQuickStatus(order.id, "served")}
                        className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 active:scale-[0.98] text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20 cursor-pointer transition-all disabled:opacity-50"
                      >
                        <Check size={15} strokeWidth={2.5} />
                        <span>Marcar Listo</span>
                      </button>
                    )}

                    {isServed && (
                      <div className="space-y-1">
                        <div className="py-1.5 px-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-bold text-center flex items-center justify-center gap-1.5">
                          <CheckCircle size={13} />
                          <span>Listo para Servir</span>
                        </div>
                        <button
                          type="button"
                          disabled={updatingId === order.id}
                          onClick={() => handleQuickStatus(order.id, "completed")}
                          className="w-full py-1 text-[10px] font-semibold text-stone-400 hover:text-white hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
                        >
                          Archivar comanda
                        </button>
                      </div>
                    )}
                  </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
