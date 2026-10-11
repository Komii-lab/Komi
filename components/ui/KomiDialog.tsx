"use client";

import React, { useEffect } from "react";
import { useDialogStore } from "@/lib/stores/dialog";
import {
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  Info,
  X,
  Trash2,
} from "lucide-react";

export const KomiDialog: React.FC = () => {
  const { isOpen, options, handleConfirm, handleCancel } = useDialogStore();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleCancel();
      } else if (e.key === "Enter" && !e.shiftKey) {
        // If not in a textarea
        const activeTag = document.activeElement?.tagName.toLowerCase();
        if (activeTag !== "textarea") {
          e.preventDefault();
          handleConfirm();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handleConfirm, handleCancel]);

  if (!isOpen || !options) return null;

  const type = options.type || "warning";
  const isDanger = type === "danger";
  const isSuccess = type === "success";
  const isInfo = type === "info";
  const isWarning = type === "warning";

  // Color schemes
  const glowClass = isDanger
    ? "from-red-500/20 via-red-950/10 to-transparent"
    : isSuccess
    ? "from-emerald-500/20 via-emerald-950/10 to-transparent"
    : isInfo
    ? "from-sky-500/20 via-sky-950/10 to-transparent"
    : "from-amber-500/20 via-amber-950/10 to-transparent";

  const badgeClass = isDanger
    ? "bg-red-500/10 text-red-400 border-red-500/30"
    : isSuccess
    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
    : isInfo
    ? "bg-sky-500/10 text-sky-400 border-sky-500/30"
    : "bg-amber-500/10 text-amber-400 border-amber-500/30";

  const iconContainerClass = isDanger
    ? "bg-red-500/15 border-red-500/30 text-red-400 shadow-red-500/10"
    : isSuccess
    ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400 shadow-emerald-500/10"
    : isInfo
    ? "bg-sky-500/15 border-sky-500/30 text-sky-400 shadow-sky-500/10"
    : "bg-amber-500/15 border-amber-500/30 text-amber-400 shadow-amber-500/10";

  const confirmBtnClass = isDanger
    ? "bg-gradient-to-r from-red-600 via-red-500 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white shadow-red-500/25 border-red-400/30"
    : isSuccess
    ? "bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-stone-950 shadow-emerald-500/25 border-emerald-400/30"
    : isInfo
    ? "bg-gradient-to-r from-sky-500 to-blue-500 hover:from-sky-400 hover:to-blue-400 text-stone-950 shadow-sky-500/25 border-sky-400/30"
    : "bg-gradient-to-r from-amber-500 via-orange-500 to-amber-400 hover:from-amber-400 hover:to-orange-400 text-stone-950 shadow-amber-500/25 border-amber-400/30";

  const defaultBadgeText = options.badge
    ? options.badge
    : isDanger
    ? "ATENCIÓN / ACCIÓN CRÍTICA"
    : isSuccess
    ? "OPERACIÓN EXITOSA"
    : isInfo
    ? "INFORMACIÓN DEL SISTEMA"
    : "CONFIRMACIÓN REQUERIDA";

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-150 select-none"
      onClick={handleCancel}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md bg-stone-900/95 border border-stone-800 rounded-3xl p-6 sm:p-7 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] relative overflow-hidden text-center animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ambient Gradient Glow Top */}
        <div
          className={`absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-48 bg-gradient-to-b ${glowClass} rounded-full blur-2xl pointer-events-none`}
        />

        {/* Botón Cerrar (X) */}
        <button
          type="button"
          onClick={handleCancel}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-800/80 hover:bg-stone-700 text-stone-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer border border-stone-700/60"
        >
          <X size={15} />
        </button>

        {/* Icono Principal con Doble Anillo */}
        <div className="relative mb-4 flex justify-center">
          <div
            className={`w-16 h-16 rounded-2xl flex items-center justify-center border shadow-xl relative z-10 ${iconContainerClass}`}
          >
            {isDanger ? (
              <Trash2 size={28} className="animate-pulse" />
            ) : isSuccess ? (
              <CheckCircle2 size={30} />
            ) : isInfo ? (
              <Info size={30} />
            ) : (
              <AlertTriangle size={30} />
            )}
          </div>
        </div>

        {/* Badge superior */}
        <div className="mb-2">
          <span
            className={`text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full border inline-block ${badgeClass}`}
          >
            {defaultBadgeText}
          </span>
        </div>

        {/* Título */}
        <h3 className="text-lg sm:text-xl font-black text-white tracking-tight leading-snug">
          {options.title}
        </h3>

        {/* Mensaje descriptivo */}
        <p className="text-xs sm:text-sm text-stone-300 mt-2.5 leading-relaxed font-normal">
          {options.message}
        </p>

        {/* Acciones */}
        <div
          className={`mt-6 pt-2 flex gap-3 ${
            options.isConfirm ? "grid grid-cols-2" : "flex flex-col"
          }`}
        >
          {options.isConfirm && (
            <button
              type="button"
              onClick={handleCancel}
              className="w-full py-3 px-4 rounded-xl bg-stone-800/90 hover:bg-stone-700 text-stone-300 hover:text-white font-bold text-xs uppercase tracking-wider border border-stone-700 transition-all active:scale-95 cursor-pointer"
            >
              {options.cancelText || "Cancelar"}
            </button>
          )}

          <button
            type="button"
            onClick={handleConfirm}
            className={`w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider border shadow-lg transition-all active:scale-95 cursor-pointer ${confirmBtnClass}`}
          >
            {options.confirmText || (options.isConfirm ? "Confirmar" : "Entendido")}
          </button>
        </div>
      </div>
    </div>
  );
};
