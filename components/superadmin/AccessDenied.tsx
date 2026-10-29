"use client";

import { ShieldAlert, LogIn, ArrowLeft, Lock } from "lucide-react";
import Link from "next/link";
import { useAuthStore } from "@/lib/stores/auth";

export default function AccessDenied() {
  const { user, logout } = useAuthStore();

  return (
    <div className="min-h-screen bg-stone-950 text-white flex flex-col items-center justify-center p-4 relative overflow-hidden select-none">
      {/* Background ambient glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />

      <div className="relative z-10 max-w-md w-full bg-stone-900/90 border border-stone-800 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl text-center space-y-6">
        {/* Shield Icon */}
        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 shadow-lg shadow-rose-500/20">
          <ShieldAlert size={34} />
        </div>

        {/* Title & Description */}
        <div className="space-y-2">
          <span className="text-[10px] uppercase font-bold tracking-widest px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/30">
            Error 403 • Restringido
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            Acceso Denegado al Panel de Control
          </h1>
          <p className="text-xs sm:text-sm text-stone-400 leading-relaxed">
            Esta zona requiere credenciales criptográficas de <span className="text-white font-semibold">Super Administrador</span>. Tu cuenta actual ({user?.email || "No autenticado"}) no cuenta con esta autorización.
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-3 pt-2">
          {user ? (
            <>
              <button
                onClick={() => logout()}
                className="w-full py-3 px-4 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <LogIn size={16} />
                <span>Cerrar Sesión e Ingresar con Otra Cuenta</span>
              </button>

              <Link
                href="/login"
                className="w-full py-2.5 px-4 rounded-xl bg-stone-800/80 hover:bg-stone-800 text-stone-300 hover:text-white font-medium text-xs flex items-center justify-center gap-2 border border-stone-700/60 transition-colors"
              >
                <LogIn size={14} />
                <span>Ir a Iniciar Sesión</span>
              </Link>
            </>
          ) : (
            <Link
              href="/login"
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-stone-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
            >
              <LogIn size={16} />
              <span>Iniciar Sesión como Super Administrador</span>
            </Link>
          )}

          <Link
            href="/admin"
            className="w-full py-2.5 px-4 rounded-xl bg-stone-800/80 hover:bg-stone-800 text-stone-300 hover:text-white font-medium text-xs flex items-center justify-center gap-2 border border-stone-700/60 transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Regresar al Panel Admin Regular</span>
          </Link>
        </div>

        {/* Security Notice */}
        <div className="border-t border-stone-800/80 pt-4 flex items-center justify-center gap-2 text-[11px] text-stone-500">
          <Lock size={12} />
          <span>Auditoría de seguridad y cifrado activo Komi SaaS</span>
        </div>
      </div>
    </div>
  );
}
