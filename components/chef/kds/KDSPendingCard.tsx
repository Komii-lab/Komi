"use client";

import { Loader2 } from "lucide-react";
import type { WaiterOrder, OrderItem } from "../KDSSection";

interface KDSPendingCardProps {
  order: WaiterOrder;
  kitchenItems: OrderItem[];
  minutesElapsed: number;
  isUpdating: boolean;
  onTakeOrder: (orderId: string) => void;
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

function formatElapsedBadge(minutes: number): string {
  if (minutes < 1) return "Hace <1 min";
  if (minutes < 60) return `Hace ${minutes} min`;
  const hr = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem > 0 ? `Hace ${hr}h ${rem}m` : `Hace ${hr}h`;
}

export default function KDSPendingCard({
  order,
  kitchenItems,
  minutesElapsed,
  isUpdating,
  onTakeOrder,
}: KDSPendingCardProps) {
  const summaryText = kitchenItems
    .map((item) => `${item.quantity}x ${item.title}`)
    .join(", ");

  const notesList = kitchenItems
    .filter((item) => Boolean(item.notes && item.notes.trim()))
    .map((item) => `${item.title}: ${item.notes}`);

  return (
    <article className="rounded-2xl border border-white/[0.09] hover:border-amber-500/40 bg-[#13161f] p-3.5 space-y-2.5 transition-all">
      <div className="flex items-start justify-between flex-wrap gap-1.5">
        <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-white leading-snug">
          {getOrderHeading(order)}
        </h3>

        <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0 whitespace-nowrap tabular-nums">
          {formatElapsedBadge(minutesElapsed)}
        </span>
      </div>

      <div className="space-y-1">
        <p className="text-xs text-stone-200 leading-relaxed">{summaryText}</p>
        {notesList.length > 0 && (
          <p className="text-[11px] text-amber-300/85 leading-snug">
            {notesList.join(" • ")}
          </p>
        )}
      </div>

      <button
        type="button"
        disabled={isUpdating}
        onClick={() => onTakeOrder(order.id)}
        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-700/90 via-amber-600/90 to-amber-700/90 hover:from-amber-600 hover:to-amber-500 active:scale-[0.985] border border-amber-500/40 text-amber-50 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
      >
        {isUpdating ? <Loader2 size={14} className="animate-spin" /> : null}
        <span>Tomar Pedido</span>
      </button>
    </article>
  );
}
