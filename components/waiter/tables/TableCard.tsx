"use client";

import { Plus, Eye, CalendarClock } from "lucide-react";
import { RestaurantTable } from "@/types";
import type { ActiveOrder } from "../TableOrderSection";

interface TableCardProps {
  table: RestaurantTable;
  activeOrder?: ActiveOrder;
  searchMatchHint?: string | null;
  onSelectFreeTable: (table: RestaurantTable) => void;
  onViewOrder: (tableNumber: string, order: ActiveOrder) => void;
  onAddItems: (tableNumber: string, order: ActiveOrder) => void;
  onOpenReservation: (table: RestaurantTable) => void;
}

function formatWaiterShort(name?: string): string {
  const clean = (name || "").trim();
  if (!clean) return "Mesero";
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
}

function getInitials(name?: string): string {
  const clean = (name || "").trim();
  if (!clean) return "M";
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatElapsedLabel(dateStr: string): string {
  const diff = Math.max(0, Date.now() - new Date(dateStr).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return "Ahora";
  if (min < 60) return `Hace ${min} min`;
  const hr = Math.floor(min / 60);
  const rem = min % 60;
  return rem > 0 ? `Hace ${hr}h ${rem}m` : `Hace ${hr}h`;
}

function getSafeOrderTotal(order: ActiveOrder): number {
  if (order.total && Number(order.total) > 0) return Number(order.total);
  const itemsSum = (order.items || []).reduce(
    (sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 1),
    0
  );
  const taper = Number(order.takeaway_charge) || 0;
  return itemsSum > 0 ? itemsSum + taper : Number(order.total) || 0;
}

export default function TableCard({
  table,
  activeOrder,
  searchMatchHint,
  onSelectFreeTable,
  onViewOrder,
  onAddItems,
  onOpenReservation,
}: TableCardProps) {
  const tableNum = table.number;
  const capacity = table.capacity || 4;
  const hasCustomLabel = Boolean(
    table.label && table.label.trim().toLowerCase() !== `mesa ${tableNum}`.toLowerCase()
  );

  // 1. ESTADO OCUPADA / ¡LISTO!
  if (activeOrder) {
    const isServed = activeOrder.status === "served";
    const isCompleted = activeOrder.status === "completed";
    const totalUnits = (activeOrder.items || []).reduce(
      (sum, item) => sum + (Number(item.quantity) || 1),
      0
    );
    const safeTotal = getSafeOrderTotal(activeOrder);

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onViewOrder(tableNum, activeOrder)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onViewOrder(tableNum, activeOrder);
          }
        }}
        className={`relative rounded-2xl border p-3 sm:p-3.5 transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[144px] sm:min-h-[152px] group shadow-sm active:scale-[0.985] text-left ${
          isServed
            ? "bg-gradient-to-b from-emerald-500/[0.18] via-emerald-950/35 to-[#0f1714] border-emerald-500/60 ring-1 ring-emerald-500/25 hover:border-emerald-400"
            : "bg-gradient-to-b from-amber-500/[0.15] via-amber-950/25 to-[#13161f] border-amber-500/45 hover:border-amber-400"
        }`}
      >
        <div>
          {/* Fila superior: MESA X + Badge de estado */}
          <div className="flex items-start justify-between gap-1.5">
            <div className="min-w-0">
              <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-white truncate">
                MESA {tableNum}
              </h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[11px] font-medium text-stone-400">{capacity}p</span>
                {hasCustomLabel && (
                  <span className="text-[10px] text-stone-400/90 truncate max-w-[90px]">
                    • {table.label}
                  </span>
                )}
              </div>
            </div>

            {isServed ? (
              <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-stone-950 border border-emerald-400 shrink-0 shadow-sm shadow-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-stone-950 animate-pulse" />
                ¡LISTO!
              </span>
            ) : isCompleted ? (
              <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                Por Cobrar
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/35 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                Ocupada
              </span>
            )}
          </div>

          {/* Cliente asignado (si existe) */}
          {activeOrder.customer_name && (
            <p className="text-[11px] font-semibold text-amber-200/90 truncate mt-1.5">
              {activeOrder.customer_name}
            </p>
          )}

          {/* Coincidencia de búsqueda (ej. plato buscado) */}
          {searchMatchHint && (
            <p className="mt-1.5 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-[10px] font-bold text-amber-200 truncate">
              {searchMatchHint}
            </p>
          )}

          {/* Fila 1 Métricas: Total + Platos */}
          <p className="mt-2 text-[11px] sm:text-xs font-bold text-white tabular-nums truncate">
            <span className="text-stone-400 font-medium hidden sm:inline">Total: </span>
            <span>S/ {safeTotal.toFixed(2)}</span>
            <span className="text-stone-500 mx-1">•</span>
            <span className="text-stone-200 font-semibold">
              {totalUnits} {totalUnits === 1 ? "Plato" : "Platos"}
            </span>
          </p>

          {/* Fila 2 Métricas: Mesero + Tiempo transcurrido */}
          <div className="mt-1.5 flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="w-4 h-4 rounded-full bg-stone-800 border border-white/10 text-[9px] font-bold text-amber-300 flex items-center justify-center shrink-0">
                {getInitials(activeOrder.waiter_name)}
              </span>
              <span className="text-[11px] text-stone-300 font-medium truncate">
                {formatWaiterShort(activeOrder.waiter_name)}
              </span>
            </div>

            <span className="text-[10px] text-stone-400 whitespace-nowrap shrink-0">
              {formatElapsedLabel(activeOrder.created_at)}
            </span>
          </div>
        </div>

        {/* Footer de acciones rápidas a ancho completo */}
        <div className="border-t border-white/[0.08] pt-2 mt-2.5 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewOrder(tableNum, activeOrder);
            }}
            className="w-full inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-semibold text-stone-200 whitespace-nowrap transition-colors cursor-pointer"
            title="Ver comanda y cobrar"
          >
            <Eye size={11} className="shrink-0" />
            <span>Ver</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddItems(tableNum, activeOrder);
            }}
            className="w-full inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-[11px] font-bold text-amber-300 whitespace-nowrap transition-colors cursor-pointer"
            title="Añadir más platos a esta mesa"
          >
            <Plus size={11} className="shrink-0" />
            <span>Añadir</span>
          </button>
        </div>
      </div>
    );
  }

  // 2. ESTADO RESERVADA
  if (table.reservation && table.reservation.time) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onOpenReservation(table)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpenReservation(table);
          }
        }}
        className="relative rounded-2xl border p-3 sm:p-3.5 transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[144px] sm:min-h-[152px] group shadow-sm active:scale-[0.985] text-left bg-gradient-to-b from-purple-500/[0.18] via-purple-950/35 to-[#13161f] border-purple-500/45 hover:border-purple-400"
      >
        <div className="flex items-start justify-between gap-1.5">
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-white truncate">
              MESA {tableNum}
            </h3>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[11px] font-medium text-stone-400">{capacity}p</span>
              {hasCustomLabel && (
                <span className="text-[10px] text-stone-400/90 truncate max-w-[90px]">
                  • {table.label}
                </span>
              )}
            </div>
          </div>

          <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/35 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
            Reservada
          </span>
        </div>

        <div className="mt-3 space-y-1">
          <p className="text-xs sm:text-sm font-bold text-white tabular-nums">
            {table.reservation.time} • {table.reservation.guests || capacity}p
          </p>
          {table.reservation.customer_name && (
            <p className="text-[11px] text-purple-200/80 truncate">
              {table.reservation.customer_name}
            </p>
          )}
        </div>

        <div className="pt-2 mt-2 border-t border-purple-400/15 flex items-center justify-between text-[10px] text-purple-300/80">
          <span>Toca para gestionar</span>
          <CalendarClock size={12} />
        </div>
      </div>
    );
  }

  // 3. ESTADO LIBRE
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelectFreeTable(table)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelectFreeTable(table);
        }
      }}
      className="relative rounded-2xl border p-3 sm:p-3.5 transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[144px] sm:min-h-[152px] group shadow-sm active:scale-[0.985] text-left bg-[#13161f]/95 border-white/[0.08] hover:border-emerald-500/40 hover:bg-[#171b26]"
    >
      <div>
        <div className="flex items-start justify-between gap-1.5">
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-white group-hover:text-amber-400 transition-colors truncate">
              MESA {tableNum}
            </h3>
          </div>

          <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Libre
          </span>
        </div>

        {/* Línea de capacidad + botón discreto de reserva */}
        <div className="flex items-center justify-between gap-1.5 mt-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-medium text-stone-400">{capacity}p</span>
            {hasCustomLabel && (
              <span className="text-[10px] text-stone-500 truncate max-w-[90px]">
                • {table.label}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenReservation(table);
            }}
            title="Reservar esta mesa"
            aria-label={`Reservar Mesa ${tableNum}`}
            className="p-1.5 rounded-lg bg-white/[0.03] hover:bg-purple-500/20 border border-white/[0.08] hover:border-purple-500/40 text-stone-400 hover:text-purple-300 transition-colors cursor-pointer shrink-0"
          >
            <CalendarClock size={13} />
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelectFreeTable(table);
        }}
        className="mt-3 w-full py-2 px-2 rounded-xl bg-white/[0.04] group-hover:bg-white/[0.08] border border-white/[0.08] text-[11px] sm:text-xs font-semibold text-stone-200 flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
      >
        <Plus size={13} className="text-stone-300 shrink-0" />
        <span>Abrir Comanda</span>
      </button>
    </div>
  );
}
