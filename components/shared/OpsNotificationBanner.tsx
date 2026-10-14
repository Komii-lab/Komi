"use client";

import { useOpsNotificationStore } from "@/lib/stores/ops-notifications";
import { Bell, CheckCircle, CookingPot, Utensils, X, Volume2, VolumeX } from "lucide-react";

export function OpsNotificationBanner() {
  const { notifications, dismiss, soundEnabled, setSoundEnabled } = useOpsNotificationStore();

  if (notifications.length === 0) return null;

  return (
    <div className="fixed top-3 sm:top-4 left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-1.5rem)] max-w-md sm:max-w-lg pointer-events-none flex flex-col items-center gap-2">
      {notifications.map((n) => {
        const isReady = n.type === "order_ready" || n.type === "item_ready";

        return (
          <div
            key={n.id}
            role="alert"
            className={`pointer-events-auto w-full flex items-center justify-between gap-3 p-2.5 sm:p-3 rounded-2xl border shadow-xl backdrop-blur-xl animate-in fade-in slide-in-from-top-3 duration-200 select-none ${
              isReady
                ? "bg-stone-900/95 border-emerald-500/50 text-white shadow-emerald-500/10 ring-1 ring-emerald-500/20"
                : "bg-stone-900/95 border-amber-500/50 text-white shadow-amber-500/10 ring-1 ring-amber-500/20"
            }`}
          >
            {/* Ícono de Estado */}
            <div
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                isReady
                  ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                  : "bg-amber-500/15 border-amber-500/30 text-amber-400"
              }`}
            >
              {isReady ? (
                <CheckCircle size={20} className="stroke-[2.5]" />
              ) : (
                <CookingPot size={20} className="stroke-[2.2]" />
              )}
            </div>

            {/* Mensaje */}
            <div className="flex-1 min-w-0 pr-1">
              <div className="flex items-center gap-2">
                <span
                  className={`text-[10px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded border ${
                    isReady
                      ? "bg-emerald-500/20 border-emerald-500/30 text-emerald-300"
                      : "bg-amber-500/20 border-amber-500/30 text-amber-300"
                  }`}
                >
                  {isReady
                    ? "¡LISTO PARA ENTREGAR!"
                    : n.orderType === "delivery"
                    ? "NUEVO DELIVERY ONLINE"
                    : n.orderType === "llevar"
                    ? "NUEVO PEDIDO PARA LLEVAR"
                    : "NUEVA COMANDA EN COCINA"}
                </span>
                {n.tableNumber ? (
                  <span className="text-[11px] font-extrabold text-white">
                    Mesa {n.tableNumber}
                  </span>
                ) : n.orderType === "delivery" ? (
                  <span className="text-[11px] font-extrabold text-amber-400">
                    Delivery Web
                  </span>
                ) : n.orderType === "llevar" ? (
                  <span className="text-[11px] font-extrabold text-amber-400">
                    Para Llevar
                  </span>
                ) : null}
              </div>

              <p className="text-xs sm:text-sm font-bold text-white truncate mt-0.5">
                {n.title}
              </p>
              {n.subtitle && (
                <p className="text-[11px] text-stone-400 truncate leading-tight">
                  {n.subtitle}
                </p>
              )}
            </div>

            {/* Acciones Rápidas: Silenciar sonido y cerrar */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800/80 transition-colors cursor-pointer"
                title={soundEnabled ? "Silenciar avisos" : "Activar sonido de avisos"}
              >
                {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} className="text-stone-500" />}
              </button>

              <button
                type="button"
                onClick={() => dismiss(n.id)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800/80 transition-colors cursor-pointer"
                title="Cerrar notificación"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
