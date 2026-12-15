"use client";

import { Check, CheckCircle, Loader2, Zap } from "lucide-react";
import type { WaiterOrder, OrderItem } from "../KDSSection";

export interface IndexedOrderItem {
  item: OrderItem;
  originalIndex: number;
}

interface KDSPreparingCardProps {
  order: WaiterOrder;
  kitchenItems: IndexedOrderItem[];
  nonKitchenItems: OrderItem[];
  minutesElapsed: number;
  isUpdating: boolean;
  onToggleItem: (orderId: string, originalIndex: number) => void;
  onMarkReady: (orderId: string) => void;
  onArchive?: (orderId: string) => void;
}

function getShortCode(id: string): string {
  const clean = String(id || "").replace(/[^a-zA-Z0-9]/g, "");
  return (clean.slice(-4) || "0000").toUpperCase();
}

function getOrderHeading(order: WaiterOrder): string {
  if (order.order_type === "mesa") {
    return `MESA ${order.table_number || "?"}`;
  }
  if (order.order_type === "delivery") {
    return `DELIVERY #${getShortCode(order.id)}`;
  }
  return `PARA LLEVAR #${getShortCode(order.id)}`;
}

function formatShortName(name?: string): string {
  const clean = (name || "").trim();
  if (!clean) return "Mesero";
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
}

export default function KDSPreparingCard({
  order,
  kitchenItems,
  nonKitchenItems,
  minutesElapsed,
  isUpdating,
  onToggleItem,
  onMarkReady,
  onArchive,
}: KDSPreparingCardProps) {
  const isServed = order.status === "served";
  const isDelayed = !isServed && minutesElapsed >= 20;
  const isUrgent = !isServed && minutesElapsed >= 12 && !isDelayed;

  const checkedCount = kitchenItems.filter((k) => k.item.ready === true).length;
  const totalCount = kitchenItems.length;

  const cardBorder = isServed
    ? "border-emerald-500/45 bg-gradient-to-b from-emerald-950/30 to-[#11141d]"
    : isDelayed
    ? "border-rose-500/45 bg-[#13161f]"
    : isUrgent
    ? "border-rose-500/35 bg-[#13161f]"
    : "border-white/[0.09] hover:border-sky-500/35 bg-[#13161f]";

  const displayMinutes = Math.max(1, minutesElapsed);

  return (
    <article
      className={`rounded-2xl border p-3.5 sm:p-4 flex flex-col justify-between gap-3 transition-all shadow-lg ${cardBorder}`}
    >
      {/* Cabecera: Identificador + Tomado por + Badge de urgencia */}
      <div className="space-y-2.5">
        <div className="flex items-start justify-between flex-wrap gap-1.5">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-white leading-snug">
              {getOrderHeading(order)}
            </h3>
            <p className="text-[11px] text-stone-400 mt-0.5 leading-snug">
              Tomado por {formatShortName(order.waiter_name)}
              {order.customer_name ? ` • ${order.customer_name}` : ""}
            </p>
          </div>

          {isServed ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shrink-0 whitespace-nowrap">
              Listo para servir
            </span>
          ) : isDelayed ? (
            <span className="inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-rose-950/90 text-rose-300 border border-rose-500/45 shrink-0 whitespace-nowrap tabular-nums">
              <span className="sm:hidden">{displayMinutes}m • Demorado</span>
              <span className="hidden sm:inline">{displayMinutes} min • Demorado</span>
            </span>
          ) : isUrgent ? (
            <span className="inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold bg-rose-500 text-white shadow-sm shadow-rose-500/25 shrink-0 whitespace-nowrap tabular-nums">
              <span className="sm:hidden">{displayMinutes}m • Urgente</span>
              <span className="hidden sm:inline">{displayMinutes} min • Urgente</span>
            </span>
          ) : (
            <span className="inline-flex items-center px-2 sm:px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/35 shrink-0 whitespace-nowrap tabular-nums">
              <span className="sm:hidden">{displayMinutes}m • Cocina</span>
              <span className="hidden sm:inline">{displayMinutes} min • En preparación</span>
            </span>
          )}
        </div>

        {/* Chip de estado en cocina + progreso de platos */}
        <div className="flex items-center justify-between gap-2">
          {isServed ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Despachado
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
              En Cocina
            </span>
          )}

          {totalCount > 0 && (
            <span className="text-[11px] font-semibold text-stone-400 tabular-nums">
              {checkedCount}/{totalCount} listos
            </span>
          )}
        </div>

        {/* Checklist interactivo de platos */}
        <div className="space-y-1.5 pt-1 border-t border-white/[0.06] max-h-[240px] overflow-y-auto no-scrollbar pr-0.5">
          {kitchenItems.map(({ item, originalIndex }) => {
            const isItemReady = item.ready === true;
            const subline =
              item.notes && isItemReady
                ? `${item.notes} — Tachado`
                : item.notes
                ? item.notes
                : isItemReady
                ? "Tachado"
                : null;

            return (
              <button
                key={`${item.product_id || item.title}_${originalIndex}`}
                type="button"
                disabled={isServed}
                onClick={() => onToggleItem(order.id, originalIndex)}
                className={`w-full text-left px-2 py-1.5 rounded-xl flex items-start gap-2.5 transition-colors select-none ${
                  isServed
                    ? "cursor-default opacity-90"
                    : "hover:bg-white/[0.04] active:scale-[0.99] cursor-pointer"
                }`}
              >
                <span
                  className={`mt-0.5 w-4 h-4 sm:w-[18px] sm:h-[18px] rounded-[5px] border flex items-center justify-center shrink-0 transition-colors ${
                    isItemReady
                      ? "bg-emerald-500 border-emerald-400 text-stone-950"
                      : "bg-[#0b0d14] border-white/25 text-transparent"
                  }`}
                >
                  <Check size={12} strokeWidth={3} />
                </span>

                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs sm:text-sm font-semibold leading-snug ${
                      isItemReady
                        ? "text-stone-400 line-through"
                        : "text-stone-100"
                    }`}
                  >
                    {item.quantity}x {item.title}
                  </p>
                  {subline && (
                    <p
                      className={`text-[11px] leading-tight mt-0.5 ${
                        isItemReady ? "text-stone-500" : "text-amber-300/85"
                      }`}
                    >
                      {subline}
                    </p>
                  )}
                </div>
              </button>
            );
          })}

          {nonKitchenItems.length > 0 && (
            <div className="pt-1.5 mt-1 border-t border-white/[0.06] flex items-start gap-1.5 text-[11px] text-stone-400">
              <Zap size={12} className="text-amber-400 shrink-0 mt-0.5" />
              <span className="leading-snug">
                Barra:{" "}
                {nonKitchenItems
                  .map((b) => `${b.quantity}x ${b.title}`)
                  .join(", ")}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Botón principal de acción */}
      {isServed ? (
        <div className="space-y-1.5 pt-1">
          <div className="py-2 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
            <CheckCircle size={14} />
            <span>Listo para Servir</span>
          </div>
          {onArchive && (
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onArchive(order.id)}
              className="w-full py-1.5 rounded-lg text-[11px] font-semibold text-stone-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer disabled:opacity-50"
            >
              Archivar comanda
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={isUpdating}
          onClick={() => onMarkReady(order.id)}
          className="w-full py-2.5 px-4 rounded-xl bg-emerald-700/85 hover:bg-emerald-600 active:scale-[0.985] border border-emerald-500/40 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 shadow-md shadow-emerald-950/50"
        >
          {isUpdating ? (
            <Loader2 size={15} className="animate-spin" />
          ) : null}
          <span>Listo para Despachar</span>
        </button>
      )}
    </article>
  );
}
