"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useAuthStore, syncKomiNativeSession } from "@/lib/stores/auth";
import { shouldPausePolling, IDLE_TIMEOUTS } from "@/lib/hooks/usePollingGuard";
import { useOpsNotificationStore } from "@/lib/stores/ops-notifications";
import { komiConfirm } from "@/lib/stores/dialog";
import {
  subscribeToRestaurantOps,
  broadcastRestaurantEvent,
} from "@/lib/realtime/restaurant-realtime";
import {
  CheckCircle,
  Volume2,
  VolumeX,
  RefreshCw,
  ArrowLeft,
  Clock,
} from "lucide-react";
import KDSPreparingCard, { type IndexedOrderItem } from "./kds/KDSPreparingCard";
import KDSPendingCard from "./kds/KDSPendingCard";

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

function isKitchenItem(item: OrderItem): boolean {
  if (item.skip_kitchen === true) return false;
  const isDirectDispatch =
    /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina|cuzque[ñn]a|cusque[ñn]a|pilsen|cristal|corona|heineken|trident|chicle|sublime|triangulo|inka corn|inka chips|lays|pringles|doritos?|chizitos?|tortees|fanta|sprite|coca|inka kola|monster|red bull|powerade|gatorade|san mateo|san luis|cielo|socosani|whisky|ron|vodka|tequila|pisco/i.test(
      String(item.title || "")
    );
  if (isDirectDispatch) return false;
  return true;
}

function isNoKitchenOrder(order: WaiterOrder): boolean {
  return order.items.filter(isKitchenItem).length === 0;
}

function getMinutesElapsed(dateStr: string, nowMs: number | null): number {
  if (!nowMs) return 0;
  return Math.max(0, Math.floor((nowMs - new Date(dateStr).getTime()) / 60000));
}

export default function KDSSection() {
  const { user } = useAuthStore();
  const { notify, soundEnabled, setSoundEnabled } = useOpsNotificationStore();

  useEffect(() => {
    if (user) {
      syncKomiNativeSession(user);
    }
  }, [user]);

  const userExtras = user as { restaurantId?: string; accountId?: string } | null;
  const tenantTarget =
    user?.storeSlug || userExtras?.restaurantId || userExtras?.accountId || "";
  const tenantHeaders = useMemo(() => {
    const id = tenantTarget ? String(tenantTarget).trim() : "";
    return id
      ? ({ "x-restaurant-id": id } as Record<string, string>)
      : ({} as Record<string, string>);
  }, [tenantTarget]);
  const tenantQs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : "";

  const [orders, setOrders] = useState<WaiterOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [leftView, setLeftView] = useState<"preparing" | "served">("preparing");
  const [mobilePane, setMobilePane] = useState<"preparing" | "pending" | "served">(
    "preparing"
  );
  const [nowTick, setNowTick] = useState<number | null>(null);

  useEffect(() => {
    const initTimer = setTimeout(() => setNowTick(Date.now()), 0);
    const interval = setInterval(() => setNowTick(Date.now()), 30000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, []);

  // Registro de órdenes conocidas para disparar aviso cuando entra una NUEVA orden
  const prevOrderIdsRef = useRef<Set<string>>(new Set());
  const isFirstLoadRef = useRef(true);
  const ordersRef = useRef<WaiterOrder[]>([]);
  const lastSyncRef = useRef<string | null>(null);

  const fetchOrders = useCallback(
    async (incremental = false) => {
      try {
        const useIncremental = incremental && lastSyncRef.current;
        const sinceParam = useIncremental
          ? `&updated_since=${encodeURIComponent(lastSyncRef.current as string)}`
          : "";
        const activeQs = tenantQs
          ? `${tenantQs}&active_only=true${sinceParam}`
          : `?active_only=true${sinceParam}`;
        const res = await fetch(`/api/waiter/orders${activeQs}`, {
          headers: tenantHeaders,
        });
        const json = await res.json();
        const all = (json.data || []) as WaiterOrder[];
        const validStatuses = ["pending", "confirmed", "preparing", "served"];

        let merged: WaiterOrder[];
        if (useIncremental) {
          const map = new Map(
            ordersRef.current.map((o) => [o.id, o] as [string, WaiterOrder])
          );
          all.forEach((o) => {
            if (
              o.archived ||
              o.status === "cancelled" ||
              o.status === "completed" ||
              !validStatuses.includes(o.status) ||
              isNoKitchenOrder(o)
            ) {
              map.delete(o.id);
            } else {
              map.set(o.id, o);
            }
          });
          merged = [...map.values()].filter(
            (o) =>
              !o.archived &&
              validStatuses.includes(o.status) &&
              !isNoKitchenOrder(o)
          );
        } else {
          merged = all.filter(
            (o) =>
              !o.archived &&
              validStatuses.includes(o.status) &&
              !isNoKitchenOrder(o)
          );
        }

        // Detección de nuevos pedidos en tiempo real para notificar al cocinero
        if (!isFirstLoadRef.current) {
          merged.forEach((o) => {
            if (
              !prevOrderIdsRef.current.has(o.id) &&
              (o.status === "pending" || o.status === "confirmed")
            ) {
              const tableStr =
                o.order_type === "mesa"
                  ? `Mesa ${o.table_number || "?"}`
                  : o.order_type === "delivery"
                  ? "Delivery"
                  : "Para Llevar";
              const kItems = o.items.filter(isKitchenItem);
              notify({
                type: "new_order",
                title: `Nueva Comanda: ${tableStr}`,
                subtitle: `${kItems.length} plato(s) a preparar • ${
                  o.waiter_name || "Mesero"
                }`,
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
        lastSyncRef.current = new Date(Date.now() - 30000).toISOString();
      } catch {
        // Silencioso para no romper polling
      } finally {
        setLoading(false);
      }
    },
    [tenantQs, tenantHeaders, notify]
  );

  useEffect(() => {
    fetchOrders();

    // 1. Suscripción instantánea WebSocket por Supabase Realtime (<150ms entre dispositivos)
    const unsubscribeOps = subscribeToRestaurantOps(tenantTarget, "*", () => {
      fetchOrders(true);
    });

    // 2. Polling de respaldo secundario (cada 10s)
    const interval = setInterval(() => {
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
      window.removeEventListener(
        "komi_new_order_created",
        handleImmediateOrderArrival
      );
      window.removeEventListener("storage", handleStorageChange);
    };
  }, [fetchOrders, tenantTarget]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchOrders(false);
    } finally {
      setRefreshing(false);
    }
  };

  // Actualizar estado de comanda con 1 solo toque
  async function handleQuickStatus(
    orderId: string,
    newStatus: "preparing" | "served" | "completed"
  ) {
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

      if (newStatus === "served" && targetOrder) {
        const isTakeaway =
          targetOrder.order_type === "llevar" ||
          targetOrder.order_type === "delivery";
        const custName = targetOrder.customer_name?.trim() || "";
        const tableStr = `Mesa ${targetOrder.table_number || "1"}`;
        const title = isTakeaway
          ? `¡Pedido Listo! Para Llevar`
          : `¡Plato Listo! ${tableStr}`;
        const subtitle = isTakeaway
          ? `Pedido para: ${custName || "Cliente"} • Mozo: ${
              targetOrder.waiter_name || "Mesero"
            }`
          : `${tableStr}${custName ? ` (Cliente: ${custName})` : ""} • Mozo: ${
              targetOrder.waiter_name || "Mesero"
            }`;

        notify({
          type: "order_ready",
          title,
          subtitle,
          tableNumber: targetOrder.table_number,
          orderType: targetOrder.order_type,
        });
      }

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
      notify({
        type: "info",
        title: "Error de sincronización",
        subtitle: "No se pudo actualizar la comanda. Reintentando...",
      });
      await fetchOrders(false);
    } finally {
      setUpdatingId(null);
    }
  }

  // Marcar/Desmarcar plato individual usando su índice real en order.items
  async function handleToggleItemReady(
    orderId: string,
    originalItemIndex: number
  ) {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    if (order.status === "pending" || order.status === "confirmed") {
      notify({
        type: "info",
        title: "Toma el pedido primero",
        subtitle:
          "Presiona 'Tomar Pedido' en la cola antes de tachar los platos.",
      });
      return;
    }

    const targetItem = order.items[originalItemIndex];
    if (!targetItem) return;

    const newReadyState = !targetItem.ready;
    const newItems = order.items.map((it, idx) =>
      idx === originalItemIndex ? { ...it, ready: newReadyState } : it
    );

    ordersRef.current = ordersRef.current.map((o) =>
      o.id === orderId ? { ...o, items: newItems } : o
    );
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, items: newItems } : o))
    );

    try {
      const res = await fetch(`/api/waiter/orders/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify({ items: newItems }),
      });
      if (!res.ok) throw new Error();

      if (newReadyState) {
        const tableStr =
          order.order_type === "mesa"
            ? `Mesa ${order.table_number || "?"}`
            : order.order_type === "delivery"
            ? "Delivery"
            : "Para Llevar";
        notify({
          type: "item_ready",
          title: `Plato listo: ${targetItem.title} (${tableStr})`,
          subtitle: `Mesero: ${order.waiter_name || "Salón"}`,
          tableNumber: order.table_number,
          orderType: order.order_type,
        });

        broadcastRestaurantEvent(tenantTarget, "order_item_ready", {
          orderId,
          tableNumber: order.table_number,
          orderType: order.order_type,
          itemTitle: targetItem.title,
          waiterName: order.waiter_name,
        });
      }
    } catch {
      await fetchOrders(false);
    }
  }

  const handleClearOrders = async () => {
    const confirmed = await komiConfirm({
      title: "Despachar todas las comandas",
      message:
        "¿Deseas despachar y limpiar todas las comandas activas de la pantalla de cocina?",
      badge: "DESPACHO MASIVO KDS",
      type: "warning",
      confirmText: "Sí, Despachar Todo",
      cancelText: "Cancelar",
    });
    if (!confirmed) return;

    setClearing(true);
    try {
      const res = await fetch(`/api/chef/clear-orders${tenantQs}`, {
        method: "POST",
        headers: tenantHeaders,
      });
      if (!res.ok) throw new Error();

      ordersRef.current = [];
      setOrders([]);
      broadcastRestaurantEvent(tenantTarget, "order_status_updated", {
        cleared: true,
      });
      await fetchOrders(false);
    } catch {
      notify({
        type: "info",
        title: "No se pudo limpiar",
        subtitle: "Ocurrió un error al despachar las comandas.",
      });
    } finally {
      setClearing(false);
    }
  };

  // Separar comandas en orden cronológico estricto (más antiguos primero)
  const { pendingOrders, preparingOrders, servedOrders, avgPrepMinutes } =
    useMemo(() => {
      const sorted = [...orders].sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );

      const pending = sorted.filter(
        (o) => o.status === "pending" || o.status === "confirmed"
      );
      const preparing = sorted.filter((o) => o.status === "preparing");
      const served = sorted.filter((o) => o.status === "served");

      const totalMins = preparing.reduce(
        (acc, o) => acc + getMinutesElapsed(o.created_at, nowTick),
        0
      );
      const avg =
        preparing.length > 0 ? Math.round(totalMins / preparing.length) : 0;

      return {
        pendingOrders: pending,
        preparingOrders: preparing,
        servedOrders: served,
        avgPrepMinutes: avg,
      };
    }, [orders, nowTick]);

  const { shiftLabel, liveTimeStr } = useMemo(() => {
    if (!nowTick) {
      return { shiftLabel: "Turno: Día", liveTimeStr: "--:--" };
    }
    const d = new Date(nowTick);
    const hr = d.getHours();
    const sLabel =
      hr < 12 ? "Turno: Mañana" : hr < 18 ? "Turno: Almuerzo" : "Turno: Cena";
    const tStr = `${String(hr).padStart(2, "0")}:${String(
      d.getMinutes()
    ).padStart(2, "0")}`;
    return { shiftLabel: sLabel, liveTimeStr: tStr };
  }, [nowTick]);

  const showServedInLeft = leftView === "served";
  const leftOrders = showServedInLeft ? servedOrders : preparingOrders;

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 bg-[#0b0d14] text-white overflow-hidden select-none">
      {/* ========================================================================= */}
      {/* 1. BARRA SUPERIOR KDS                                                     */}
      {/* ========================================================================= */}
      <div className="px-3 sm:px-5 py-2.5 border-b border-white/[0.07] bg-[#0e1017]/95 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-stone-400 truncate">
            Panel de Trabajo
          </span>
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={refreshing}
            title="Actualizar comandas"
            className="p-1.5 rounded-lg bg-[#13161f] hover:bg-[#1a1f2d] border border-white/[0.08] text-stone-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RefreshCw
              size={13}
              className={refreshing ? "animate-spin text-sky-400" : ""}
            />
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3.5 text-[11px] sm:text-xs shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1.5 text-stone-300 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Auto-sincronizado</span>
          </span>

          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg border transition-colors cursor-pointer font-semibold whitespace-nowrap ${
              soundEnabled
                ? "bg-[#13161f] border-amber-500/35 text-amber-300 hover:border-amber-400"
                : "bg-[#13161f] border-white/[0.08] text-stone-400 hover:text-white"
            }`}
            title={soundEnabled ? "Silenciar alerta sonora" : "Activar alerta sonora"}
          >
            {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
            <span className="hidden sm:inline">Alerta Sonora</span>
          </button>

          <button
            type="button"
            onClick={handleClearOrders}
            disabled={clearing || orders.length === 0}
            className="px-2 sm:px-2.5 py-1 rounded-lg bg-[#13161f] hover:bg-rose-950/50 border border-white/[0.08] hover:border-rose-500/40 text-stone-200 hover:text-rose-300 font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-40"
          >
            {clearing ? "Despachando..." : "Despachar Todo"}
          </button>

          <span className="hidden lg:inline text-stone-400 font-medium pl-1 border-l border-white/[0.08]">
            {shiftLabel}
          </span>

          <span className="hidden sm:inline font-mono font-bold text-stone-200 tabular-nums">
            {liveTimeStr}
          </span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. CONMUTADOR MÓVIL / TABLET PORTRAIT (< lg)                              */}
      {/* ========================================================================= */}
      <div className="lg:hidden px-3 py-2 border-b border-white/[0.07] bg-[#0e1017]/80 grid grid-cols-3 gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            setMobilePane("preparing");
            setLeftView("preparing");
          }}
          className={`py-1.5 px-1.5 sm:px-2 rounded-xl text-[11px] font-bold border whitespace-nowrap transition-all cursor-pointer ${
            mobilePane === "preparing"
              ? "bg-sky-500/20 text-sky-300 border-sky-500/45"
              : "bg-[#13161f] text-stone-400 border-white/[0.07]"
          }`}
        >
          <span className="sm:hidden">Cocina ({preparingOrders.length})</span>
          <span className="hidden sm:inline">En Preparación ({preparingOrders.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setMobilePane("pending")}
          className={`py-1.5 px-1.5 sm:px-2 rounded-xl text-[11px] font-bold border whitespace-nowrap transition-all cursor-pointer ${
            mobilePane === "pending"
              ? "bg-amber-500/20 text-amber-300 border-amber-500/45"
              : "bg-[#13161f] text-stone-400 border-white/[0.07]"
          }`}
        >
          En Cola ({pendingOrders.length})
        </button>

        <button
          type="button"
          onClick={() => {
            setMobilePane("served");
            setLeftView("served");
          }}
          className={`py-1.5 px-1.5 sm:px-2 rounded-xl text-[11px] font-bold border whitespace-nowrap transition-all cursor-pointer ${
            mobilePane === "served"
              ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/45"
              : "bg-[#13161f] text-stone-400 border-white/[0.07]"
          }`}
        >
          <span className="sm:hidden">Listos ({servedOrders.length})</span>
          <span className="hidden sm:inline">Despachados ({servedOrders.length})</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* 3. ÁREA PRINCIPAL EN 2 COLUMNAS (EN PREPARACIÓN + EN COLA)                */}
      {/* ========================================================================= */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* COLUMNA IZQUIERDA: EN PREPARACIÓN / TOMADOS */}
        <section
          className={`flex-1 flex-col min-w-0 h-full overflow-hidden ${
            mobilePane === "pending" ? "hidden lg:flex" : "flex"
          }`}
        >
          {/* Cabecera Izquierda */}
          <div className="px-4 sm:px-5 pt-4 pb-3 space-y-2 shrink-0">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-white">
                {showServedInLeft
                  ? `DESPACHADOS / LISTOS (${servedOrders.length})`
                  : `EN PREPARACIÓN / TOMADOS (${preparingOrders.length})`}
              </h2>

              {showServedInLeft && (
                <button
                  type="button"
                  onClick={() => {
                    setLeftView("preparing");
                    setMobilePane("preparing");
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#13161f] hover:bg-[#1a1f2d] border border-white/10 text-xs font-semibold text-stone-200 cursor-pointer"
                >
                  <ArrowLeft size={13} />
                  <span>Volver a En Preparación</span>
                </button>
              )}
            </div>

            {!showServedInLeft && (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#13161f] border border-white/[0.08] text-[11px] text-stone-300 font-medium">
                <Clock size={12} className="text-sky-400" />
                <span>
                  Preparando:{" "}
                  <strong className="text-white tabular-nums">
                    {preparingOrders.length}
                  </strong>{" "}
                  • Tiempo promedio:{" "}
                  <strong className="text-white tabular-nums">
                    {avgPrepMinutes} min
                  </strong>
                </span>
              </div>
            )}
          </div>

          {/* Grilla Scrolleable de Comandas Activas */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-5 pb-5">
            {loading && orders.length === 0 ? (
              <div className="py-24 text-center">
                <div className="w-9 h-9 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-sm text-stone-400">
                  Cargando pedidos de cocina...
                </p>
              </div>
            ) : leftOrders.length === 0 ? (
              <div className="py-16 text-center rounded-2xl bg-[#13161f]/60 border border-white/[0.06] max-w-md mx-auto mt-4 px-6 space-y-2.5">
                <CheckCircle size={38} className="text-stone-600 mx-auto" />
                <h3 className="text-sm font-bold text-white">
                  {showServedInLeft
                    ? "Sin comandas despachadas activas"
                    : pendingOrders.length > 0
                    ? "Sin comandas en preparación"
                    : "Cocina Despejada"}
                </h3>
                <p className="text-xs text-stone-400 leading-relaxed">
                  {showServedInLeft
                    ? "Cuando marques una comanda como 'Listo para Despachar', aparecerá aquí para seguimiento."
                    : pendingOrders.length > 0
                    ? `Tienes ${pendingOrders.length} pedido(s) en la cola derecha. Presiona 'Tomar Pedido' para iniciar su preparación.`
                    : "No hay comandas pendientes. Los nuevos pedidos aparecerán automáticamente en tiempo real."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
                {leftOrders.map((order) => {
                  const indexedKitchenItems: IndexedOrderItem[] = [];
                  const nonKitchenItems: OrderItem[] = [];

                  order.items.forEach((item, originalIndex) => {
                    if (isKitchenItem(item)) {
                      indexedKitchenItems.push({ item, originalIndex });
                    } else {
                      nonKitchenItems.push(item);
                    }
                  });

                  return (
                    <KDSPreparingCard
                      key={order.id}
                      order={order}
                      kitchenItems={indexedKitchenItems}
                      nonKitchenItems={nonKitchenItems}
                      minutesElapsed={getMinutesElapsed(
                        order.created_at,
                        nowTick
                      )}
                      isUpdating={updatingId === order.id}
                      onToggleItem={handleToggleItemReady}
                      onMarkReady={(id) => handleQuickStatus(id, "served")}
                      onArchive={(id) => handleQuickStatus(id, "completed")}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* COLUMNA DERECHA: PEDIDOS PENDIENTES (EN COLA) */}
        <aside
          className={`w-full lg:w-[340px] xl:w-[390px] lg:border-l border-white/[0.08] bg-[#0e1017]/80 flex-col shrink-0 h-full overflow-hidden ${
            mobilePane === "pending" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div className="px-4 sm:px-5 pt-4 pb-3 border-b border-white/[0.06] shrink-0">
            <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-white">
              PEDIDOS PENDIENTES (En Cola)
            </h2>
            <p className="text-[11px] text-stone-400 mt-0.5">
              Ordenados por tiempo de llegada • Más antiguos primero
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3">
            {pendingOrders.length === 0 ? (
              <div className="py-14 text-center rounded-2xl bg-[#13161f]/60 border border-white/[0.06] px-5 space-y-1.5">
                <CheckCircle size={28} className="mx-auto text-stone-600 mb-1" />
                <p className="text-xs font-bold text-stone-300">Cola despejada</p>
                <p className="text-[11px] text-stone-500">
                  Los nuevos pedidos entrantes aparecerán aquí en orden de llegada.
                </p>
              </div>
            ) : (
              pendingOrders.map((order) => (
                <KDSPendingCard
                  key={order.id}
                  order={order}
                  kitchenItems={order.items.filter(isKitchenItem)}
                  minutesElapsed={getMinutesElapsed(order.created_at, nowTick)}
                  isUpdating={updatingId === order.id}
                  onTakeOrder={(id) => handleQuickStatus(id, "preparing")}
                />
              ))
            )}
          </div>
        </aside>
      </div>

      {/* ========================================================================= */}
      {/* 4. BARRA INFERIOR DE RESUMEN OPERATIVO                                   */}
      {/* ========================================================================= */}
      {/* Móvil: Grid de 3 columnas sin recortes */}
      <footer className="md:hidden px-3 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] border-t border-white/[0.07] bg-[#0e1017] grid grid-cols-3 gap-1 text-[11px] text-center shrink-0">
        <button
          type="button"
          onClick={() => setMobilePane("pending")}
          className={`tabular-nums py-0.5 cursor-pointer transition-colors ${
            mobilePane === "pending"
              ? "text-amber-300 font-bold"
              : "text-stone-400 hover:text-stone-200"
          }`}
        >
          <strong className="text-stone-100">{pendingOrders.length}</strong> Pendientes
        </button>

        <button
          type="button"
          onClick={() => {
            setLeftView("preparing");
            setMobilePane("preparing");
          }}
          className={`tabular-nums py-0.5 border-x border-white/[0.07] cursor-pointer transition-colors ${
            mobilePane === "preparing"
              ? "text-sky-300 font-bold"
              : "text-stone-400 hover:text-stone-200"
          }`}
        >
          <strong className="text-stone-100">{preparingOrders.length}</strong> En cocina
        </button>

        <button
          type="button"
          onClick={() => {
            setLeftView("served");
            setMobilePane("served");
          }}
          className={`tabular-nums py-0.5 cursor-pointer transition-colors ${
            mobilePane === "served"
              ? "text-emerald-300 font-bold"
              : "text-stone-400 hover:text-emerald-300"
          }`}
        >
          <strong className={mobilePane === "served" ? "text-emerald-300" : "text-stone-100"}>
            {servedOrders.length}
          </strong>{" "}
          Listos
        </button>
      </footer>

      {/* Desktop: Barra descriptiva completa */}
      <footer className="hidden md:flex px-5 py-2 border-t border-white/[0.07] bg-[#0e1017] items-center gap-3 text-[11px] text-stone-400 shrink-0 whitespace-nowrap">
        <span className="tabular-nums">
          <strong className="text-stone-200">{pendingOrders.length}</strong>{" "}
          {pendingOrders.length === 1
            ? "Pendiente por tomar"
            : "Pendientes por tomar"}
        </span>

        <span className="text-white/15">|</span>

        <button
          type="button"
          onClick={() => {
            setLeftView("preparing");
            setMobilePane("preparing");
          }}
          className={`tabular-nums transition-colors cursor-pointer ${
            !showServedInLeft ? "text-stone-200 font-semibold" : "hover:text-white"
          }`}
        >
          <strong className="text-stone-100">{preparingOrders.length}</strong> En
          preparación en cocina
        </button>

        <span className="text-white/15">|</span>

        <button
          type="button"
          onClick={() => {
            const next = showServedInLeft ? "preparing" : "served";
            setLeftView(next);
            setMobilePane(next);
          }}
          className={`tabular-nums transition-colors cursor-pointer ${
            showServedInLeft
              ? "text-emerald-300 font-bold underline"
              : "hover:text-emerald-300"
          }`}
        >
          <strong className={showServedInLeft ? "text-emerald-300" : "text-stone-200"}>
            {servedOrders.length}
          </strong>{" "}
          {servedOrders.length === 1 ? "Despachado" : "Despachados"}
        </button>

        <span className="text-white/15">|</span>

        <span className="text-stone-500">Orden cronológico estricto</span>
      </footer>
    </div>
  );
}
