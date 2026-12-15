"use client";

import { ShoppingBag, Bike, Clock } from "lucide-react";
import type { ActiveOrder } from "../TableOrderSection";

interface TablesSidebarPanelProps {
  occupiedCount: number;
  freeCount: number;
  occupancyPct: number;
  activeTakeaways: ActiveOrder[];
  onStartTakeaway: () => void;
  onStartDelivery: () => void;
  onSelectTakeaway: (order: ActiveOrder) => void;
}

function getSafeTotal(ord: ActiveOrder): number {
  if (ord.total && Number(ord.total) > 0) return Number(ord.total);
  const sum = (ord.items || []).reduce(
    (acc, it) => acc + (Number(it.price) || 0) * (Number(it.quantity) || 1),
    0
  );
  return sum + (Number(ord.takeaway_charge) || 0);
}

function getShortCode(id: string): string {
  const clean = String(id || "").replace(/[^a-zA-Z0-9]/g, "");
  return (clean.slice(-4) || "0000").toUpperCase();
}

function getShortElapsed(dateStr: string): string {
  const diff = Math.max(0, Date.now() - new Date(dateStr).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return "1m";
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  return `${hr}h`;
}

export default function TablesSidebarPanel({
  occupiedCount,
  freeCount,
  occupancyPct,
  activeTakeaways,
  onStartTakeaway,
  onStartDelivery,
  onSelectTakeaway,
}: TablesSidebarPanelProps) {
  const clampedPct = Math.max(0, Math.min(100, occupancyPct));
  const radius = 8;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clampedPct / 100) * circumference;

  return (
    <aside className="hidden lg:flex flex-col w-80 xl:w-[340px] border-l border-white/[0.08] bg-[#10121a] p-5 gap-5 h-full overflow-y-auto shrink-0 select-none">
      {/* Cabecera */}
      <div>
        <h2 className="text-base font-extrabold text-white tracking-tight">Tomar Pedido</h2>
        <p className="text-xs text-stone-400 mt-0.5 leading-relaxed">
          Selecciona una mesa o genera un pedido para llevar
        </p>
      </div>

      {/* Atención Rápida */}
      <div className="space-y-2.5">
        <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
          ATENCIÓN RÁPIDA
        </span>

        <button
          type="button"
          onClick={onStartTakeaway}
          className="w-full py-3.5 px-4 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-300 text-stone-950 font-extrabold text-sm rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all active:scale-[0.98] cursor-pointer"
        >
          <ShoppingBag size={17} className="stroke-[2.5]" />
          <span>Para Llevar</span>
        </button>

        <button
          type="button"
          onClick={onStartDelivery}
          className="w-full py-3 px-4 bg-[#161923] hover:bg-[#1d2130] border border-white/10 hover:border-sky-500/40 text-stone-200 font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
        >
          <Bike size={16} className="text-stone-300" />
          <span>Delivery / Reparto</span>
        </button>
      </div>

      {/* Estado del Restaurante (3 KPIs) */}
      <div className="space-y-2.5">
        <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
          ESTADO DEL RESTAURANTE
        </span>

        <div className="grid grid-cols-3 gap-2">
          <div className="p-2.5 rounded-xl bg-amber-500/[0.1] border border-amber-500/30">
            <span className="text-[9px] font-bold text-amber-400 uppercase block tracking-wide">
              OCUPADAS
            </span>
            <span className="text-sm font-black text-amber-300 tabular-nums block mt-1">
              {occupiedCount} {occupiedCount === 1 ? "Mesa" : "Mesas"}
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-emerald-500/[0.1] border border-emerald-500/30">
            <span className="text-[9px] font-bold text-emerald-400 uppercase block tracking-wide">
              LIBRES
            </span>
            <span className="text-sm font-black text-emerald-300 tabular-nums block mt-1">
              {freeCount} {freeCount === 1 ? "Mesa" : "Mesas"}
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-[#161923] border border-white/[0.08]">
            <span className="text-[9px] font-bold text-stone-400 uppercase block tracking-wide">
              OCUPACIÓN
            </span>
            <div className="flex items-center gap-1.5 mt-1">
              <svg className="w-4 h-4 -rotate-90 shrink-0" viewBox="0 0 20 20">
                <circle
                  cx="10"
                  cy="10"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="2.5"
                />
                <circle
                  cx="10"
                  cy="10"
                  r={radius}
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <span className="text-sm font-black text-white tabular-nums">{clampedPct}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Pedidos Para Llevar Activos */}
      <div className="flex-1 flex flex-col min-h-0 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
            PEDIDOS PARA LLEVAR ACTIVOS ({activeTakeaways.length})
          </span>
        </div>

        {activeTakeaways.length === 0 ? (
          <div className="p-5 rounded-xl bg-[#161923]/70 border border-white/[0.06] text-center space-y-1">
            <ShoppingBag size={20} className="mx-auto text-stone-600 mb-1" />
            <p className="text-xs font-semibold text-stone-400">Sin pedidos activos</p>
            <p className="text-[10px] text-stone-600">
              Crea uno desde Atención Rápida
            </p>
          </div>
        ) : (
          <div className="space-y-2 overflow-y-auto pr-0.5 flex-1">
            {activeTakeaways.map((ord) => {
              const isServed = ord.status === "served";
              const isCompleted = ord.status === "completed";
              const isReady = isServed || isCompleted;
              const isPreparing = ord.status === "preparing";
              const isDelivery = ord.order_type === "delivery";
              const safeTotal = getSafeTotal(ord);
              const shortCode = getShortCode(ord.id);
              const statusLabel = isReady
                ? "Listo para entregar"
                : isPreparing
                ? "Preparando"
                : "En espera";

              return (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => onSelectTakeaway(ord)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer group ${
                    isReady
                      ? "bg-emerald-950/35 border-emerald-500/60 hover:border-emerald-400"
                      : isDelivery
                      ? "bg-[#161923] border-sky-500/35 hover:border-sky-400"
                      : "bg-[#161923] border-white/[0.08] hover:border-amber-500/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-white tabular-nums truncate">
                      #{shortCode} <span className="text-stone-500">•</span> S/ {safeTotal.toFixed(2)}
                    </span>

                    {isReady ? (
                      <span className="text-[10px] font-black text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 rounded-md shrink-0">
                        ¡LISTO!
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400 shrink-0 tabular-nums">
                        <Clock size={11} />
                        {getShortElapsed(ord.created_at)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-1">
                    <span className="text-[11px] text-stone-400 truncate">
                      {isDelivery ? "Delivery" : "Para Llevar"} • {statusLabel}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.2 rounded border shrink-0 ${
                        ord.payment_status === "paid"
                          ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                          : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                      }`}
                    >
                      {ord.payment_status === "paid" ? "PAGADO" : "POR COBRAR"}
                    </span>
                  </div>

                  {ord.customer_name && (
                    <p className="text-[10px] text-stone-300 font-medium truncate mt-1">
                      {ord.customer_name}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
