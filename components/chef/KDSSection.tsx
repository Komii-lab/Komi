"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuthStore } from "@/lib/stores/auth";
import Image from "next/image";
import { X, Clock, CheckCircle, CookingPot, ChevronRight, DollarSign, QrCode } from "lucide-react";

export interface OrderItem {
  product_id: string;
  title: string;
  price: number;
  quantity: number;
  image?: string;
  description?: string;
  category_slug?: string;
  skip_kitchen?: boolean;
}

export interface WaiterOrder {
  id: string;
  waiter_id: string;
  waiter_name: string;
  table_number: string | null;
  order_type: "mesa" | "llevar";
  items: OrderItem[];
  subtotal: number;
  total: number;
  status: string;
  payment_method: string | null;
  created_at: string;
  updated_at: string;
  customer_name?: string;
}

const STATUS_LABELS: Record<string, string> = {
  pending: "Nuevos",
  confirmed: "Nuevos",
  preparing: "En preparación",
  served: "Listo para servir",
};

const TABS = [
  { key: "new", label: "Nuevos", statuses: ["pending", "confirmed"] },
  { key: "preparing", label: "En preparación", statuses: ["preparing"] },
  { key: "served", label: "Listo para servir", statuses: ["served"] },
];

function timeSince(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "Ahora";
  if (min < 60) return `${min} min`;
  const hr = Math.floor(min / 60);
  return `${hr}h ${min % 60}m`;
}

export default function KDSSection() {
  const { user } = useAuthStore();
  const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || (user as any)?.accountId || '';
  const tenantHeaders = useMemo(() => {
    const id = tenantTarget ? String(tenantTarget).trim() : "";
    return id ? { "x-restaurant-id": id } as Record<string, string> : ({} as Record<string, string>);
  }, [tenantTarget]);
  const tenantQs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : '';

  const [orders, setOrders] = useState<WaiterOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<WaiterOrder | null>(null);
  const [selectedItem, setSelectedItem] = useState<OrderItem | null>(null);
  const [activeTab, setActiveTab] = useState("new");

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/waiter/orders${tenantQs}`, { headers: tenantHeaders });
      const json = await res.json();
      const all = (json.data || []) as WaiterOrder[];
      const validStatuses = TABS.flatMap((t) => t.statuses);
      setOrders(all.filter((o) => validStatuses.includes(o.status)));
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [tenantQs, tenantHeaders]);

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(fetchOrders, 15000);
    return () => clearInterval(interval);
  }, [fetchOrders]);

  const [clearing, setClearing] = useState(false);

  const handleClearOrders = async () => {
    if (!confirm("¿Deseas limpiar y despachar todas las comandas activas de la pantalla de cocina?")) return;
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

  async function handleStatus(orderId: string, status: string) {
    try {
      const res = await fetch(`/api/waiter/orders/${orderId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error();
      setSelectedOrder(null);
      setSelectedItem(null);
      fetchOrders();
    } catch {
      alert("Error al actualizar");
    }
  }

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

  const sections = TABS.map((t) => ({
    key: t.key,
    label: t.label,
    items: orders
      .filter((o) => t.statuses.includes(o.status))
      .filter((o) => !isNoKitchenOrder(o))
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()),
  }));

  const activeSection = sections.find((s) => s.key === activeTab) || sections[0];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-5">
      {/* Cabecera KDS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <CookingPot className="text-orange-400 w-6 h-6" />
            <span>Comandas de Cocina (KDS)</span>
          </h1>
          <p className="text-xs sm:text-sm text-stone-400 mt-0.5">
            Gestión en tiempo real de comandas de salón y para llevar.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchOrders}
            disabled={loading}
            className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-800 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Clock size={14} className={loading ? "animate-spin" : ""} />
            <span>Actualizar</span>
          </button>

          <button
            type="button"
            onClick={handleClearOrders}
            disabled={clearing || orders.length === 0}
            className="px-3.5 py-2 bg-stone-900 hover:bg-rose-950/40 text-stone-300 hover:text-rose-400 border border-stone-800 hover:border-rose-500/30 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <span>{clearing ? "Limpiando..." : "🧹 Limpiar pantalla KDS"}</span>
          </button>
        </div>
      </div>

      {/* Section tabs */}
      <div className="flex gap-2 mb-5 -mx-4 px-4 overflow-x-auto no-scrollbar">
        {sections.map((s) => (
          <button
            key={s.key}
            onClick={() => { setActiveTab(s.key); setSelectedItem(null); }}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all duration-200 flex-shrink-0 cursor-pointer ${
              activeTab === s.key
                ? "bg-gradient-to-r from-amber-500 to-amber-400 text-black shadow-lg shadow-amber-500/25 scale-[1.02]"
                : "bg-stone-800/80 text-stone-400 hover:text-stone-200 hover:bg-stone-700/80 border border-stone-700/50"
            }`}
          >
            {s.label}
            {s.items.length > 0 && (
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === s.key ? "bg-black/20 text-black" : "bg-stone-700 text-stone-400"
              }`}>
                {s.items.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Orders */}
      {loading ? (
        <div className="text-center py-20">
          <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      ) : activeSection.items.length === 0 ? (
        <div className="text-center py-20">
          <CheckCircle size={40} className="text-stone-700 mx-auto mb-3" />
          <p className="text-stone-500 text-sm">No hay pedidos {activeSection.label.toLowerCase()}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {activeSection.items.map((order) => {
            const kitchenItems = order.items.filter(isKitchenItem);
            const nonKitchenItems = order.items.filter((i) => !isKitchenItem(i));
            const totalQty = kitchenItems.reduce((s, i) => s + i.quantity, 0);
            const statusColor =
              order.status === "pending" || order.status === "confirmed" ? "border-l-orange-500" :
              order.status === "preparing" ? "border-l-amber-500" :
              "border-l-green-500";
            const time = timeSince(order.created_at);
            const isUrgent = time.includes("h") && parseInt(time) > 1;
            return (
              <button
                key={order.id}
                onClick={() => { setSelectedOrder(order); setSelectedItem(null); }}
                className={`group relative bg-stone-900/80 border border-stone-800/80 rounded-xl p-3 md:p-4 text-left active:scale-[0.98] hover:border-amber-500/30 hover:shadow-lg hover:shadow-amber-500/5 transition-all duration-200 text-white overflow-hidden cursor-pointer ${statusColor} border-l-2`}
              >
                {/* Status top indicator */}
                <div className="absolute top-0 right-0 w-16 h-16 overflow-hidden">
                  <div className={`absolute -top-3 -right-3 w-8 h-8 rotate-45 ${
                    order.status === "pending" || order.status === "confirmed" ? "bg-orange-500/15" :
                    order.status === "preparing" ? "bg-amber-500/10" : "bg-green-500/10"
                  }`} />
                </div>

                <div className="flex items-start justify-between mb-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm md:text-base font-bold truncate tracking-tight">
                      {order.order_type === "mesa" ? `Mesa ${order.table_number || "?"}` : "Para llevar"}
                    </p>
                    <p className="text-[10px] md:text-[11px] text-stone-500 mt-0.5 truncate flex items-center gap-1">
                      {order.waiter_name}
                      {order.customer_name ? <><span className="text-stone-700">·</span> <span className="text-stone-400">{order.customer_name}</span></> : null}
                    </p>
                  </div>
                  <div className={`flex items-center gap-1 text-[10px] md:text-[11px] flex-shrink-0 ml-2 ${isUrgent ? "text-rose-400 font-semibold" : "text-stone-500"}`}>
                    <Clock size={10} className={isUrgent ? "text-rose-400" : ""} />
                    {time}
                  </div>
                </div>

                <div className="space-y-0.5 mb-2 md:mb-3">
                  {kitchenItems.slice(0, 4).map((item, i) => (
                    <div key={i} className="flex items-center gap-2 text-[11px] md:text-xs">
                      <span className="text-amber-400 font-bold w-5 flex-shrink-0 text-right tabular-nums">{item.quantity}×</span>
                      <span className="text-stone-300 truncate">{item.title}</span>
                    </div>
                  ))}
                  {kitchenItems.length > 4 && (
                    <p className="text-[10px] md:text-[11px] text-stone-500 pl-7">+{kitchenItems.length - 4} más</p>
                  )}
                  {nonKitchenItems.length > 0 && (
                    <div className="pt-1 mt-1 border-t border-stone-800/50 flex items-center gap-1 text-[10px] text-stone-500">
                      <span>⚡</span>
                      <span className="truncate">+{nonKitchenItems.reduce((s, i) => s + i.quantity, 0)} ítem(s) de barra</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-stone-800/60">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] md:text-xs text-stone-300 font-semibold">
                      {totalQty} {totalQty === 1 ? "plato" : "platos"}
                    </span>
                  </div>
                  <span className="text-[11px] md:text-xs font-bold text-amber-400 uppercase tracking-wide">
                    {order.order_type === "mesa" ? `Mesa ${order.table_number || "?"}` : "Llevar"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Detail modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => { setSelectedOrder(null); setSelectedItem(null); }} />
          <div className="relative bg-stone-900 border border-stone-800 rounded-t-2xl sm:rounded-2xl w-full sm:max-w-md max-h-[85vh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-stone-800 flex-shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold">
                    {selectedOrder.order_type === "mesa" ? `Mesa ${selectedOrder.table_number || "?"}` : "Para llevar"}
                  </h3>
                  <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                    selectedOrder.status === "pending" || selectedOrder.status === "confirmed" ? "text-orange-400 bg-orange-500/10" :
                    selectedOrder.status === "preparing" ? "text-amber-400 bg-amber-500/10" :
                    "text-green-400 bg-green-500/10"
                  }`}>
                    {STATUS_LABELS[selectedOrder.status] || selectedOrder.status}
                  </span>
                </div>
                <p className="text-[11px] text-stone-500 mt-0.5 flex items-center gap-2 flex-wrap">
                  <span>
                    {selectedOrder.waiter_name}
                    {selectedOrder.customer_name ? ` · ${selectedOrder.customer_name}` : ""}
                    {' — '}{new Date(selectedOrder.created_at).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                  {selectedOrder.payment_method && (
                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-medium capitalize ${
                      selectedOrder.payment_method === "yape" ? "bg-purple-500/10 text-purple-400" : "bg-emerald-500/10 text-emerald-400"
                    }`}>
                      {selectedOrder.payment_method === "yape" ? <QrCode size={9} /> : <DollarSign size={9} />}
                      {selectedOrder.payment_method}
                    </span>
                  )}
                </p>
              </div>
              <button onClick={() => { setSelectedOrder(null); setSelectedItem(null); }} className="p-1 text-stone-400 hover:text-white cursor-pointer">
                <X size={20} />
              </button>
            </div>

            {/* Items */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {(() => {
                const modalKitchenItems = selectedOrder.items.filter(isKitchenItem);
                const modalBarItems = selectedOrder.items.filter((i) => !isKitchenItem(i));
                return (
                  <>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-orange-400 uppercase tracking-wider mb-2">
                      <CookingPot size={13} />
                      <span>Platos a preparar en cocina ({modalKitchenItems.length})</span>
                    </div>

                    {modalKitchenItems.map((item, i) => (
                      <div
                        key={i}
                        onClick={() => setSelectedItem(selectedItem?.product_id === item.product_id ? null : item)}
                        className={`flex items-center gap-3 bg-stone-800/50 rounded-xl p-3 cursor-pointer transition-all hover:bg-stone-800 ${
                          selectedItem?.product_id === item.product_id ? "ring-2 ring-amber-500/50 bg-stone-800" : ""
                        }`}
                      >
                        {item.image && (
                          <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-stone-800 flex-shrink-0">
                            <Image src={item.image} alt="" fill sizes="40px" className="object-cover" unoptimized />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-white">{item.quantity}× {item.title}</p>
                        </div>
                        <ChevronRight size={14} className="text-stone-600 flex-shrink-0" />
                      </div>
                    ))}

                    {modalBarItems.length > 0 && (
                      <div className="pt-3 mt-3 border-t border-stone-800/80">
                        <p className="text-[10px] font-bold text-stone-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                          <span>⚡</span>
                          <span>Despacho en Barra / Sin pasar por cocina ({modalBarItems.length})</span>
                        </p>
                        <div className="space-y-1">
                          {modalBarItems.map((item, i) => (
                            <div key={i} className="flex items-center justify-between text-xs text-stone-400 bg-stone-950/40 border border-stone-800/60 px-3 py-2 rounded-xl">
                              <span className="font-medium">{item.quantity}× {item.title}</span>
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-stone-800 text-stone-400 font-mono">Barra / Almacén</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            {/* Product description detail */}
            {selectedItem && (
              <div className="border-t border-stone-800/50 bg-stone-900 px-4 py-3 flex-shrink-0">
                <p className="text-[10px] text-stone-500 uppercase tracking-wider mb-1">Descripción</p>
                <p className="text-xs text-stone-300">{selectedItem.description || "Sin descripción"}</p>
              </div>
            )}

            {/* Resumen de Comanda */}
            <div className="border-t border-stone-800 p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] flex-shrink-0">
              <div className="flex justify-between text-xs sm:text-sm font-bold mb-3">
                <span className="text-stone-400">Total a preparar en cocina</span>
                <span className="text-amber-400 font-extrabold">
                  {selectedOrder.items.filter(isKitchenItem).reduce((s, i) => s + i.quantity, 0)} {selectedOrder.items.filter(isKitchenItem).reduce((s, i) => s + i.quantity, 0) === 1 ? 'platillo' : 'platillos'}
                </span>
              </div>
              {/* Actions */}
              {(selectedOrder.status === "pending" || selectedOrder.status === "confirmed") && (
                <button onClick={() => handleStatus(selectedOrder.id, "preparing")} className="w-full py-3 bg-amber-500 text-black rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer hover:bg-amber-400 transition-colors">
                  <CookingPot size={16} />
                  Empezar preparación
                </button>
              )}
              {selectedOrder.status === "preparing" && (
                <button onClick={() => handleStatus(selectedOrder.id, "served")} className="w-full py-3 bg-green-600 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer hover:bg-green-500 transition-colors">
                  <CheckCircle size={16} />
                  Marcar listo
                </button>
              )}
              {selectedOrder.status === "served" && (
                <p className="text-center text-green-400 text-sm flex items-center justify-center gap-1 font-semibold">
                  <CheckCircle size={16} /> Listo para servir
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
