"use client";
import Link from "next/link";
import { XCircle, CheckCircle2, ShieldCheck, ArrowRight, Zap } from "lucide-react";

export default function SaasComparison() {
  const comparisons = [
    {
      pain: "Comandas en papel mojadas o perdidas en hora punta.",
      solution: "Comandas digitales en pantalla en 2 segundos directas a cocina.",
    },
    {
      pain: "Mozos memorizando platos, tragos o equivocando términos.",
      solution: "Toma ágil con notas exactas ('sin cebolla', 'bien cocido') desde su celular.",
    },
    {
      pain: "Descuadres de caja a medianoche y fugas silenciosas de dinero.",
      solution: "Arqueo ciego, registro de pagos Yape/Plin y control total en vivo.",
    },
    {
      pain: "Pagar el 25% a 30% de comisiones a aplicaciones de delivery.",
      solution: "Carta QR y pedidos web directos con 0% de comisiones a tu cuenta.",
    },
  ];

  return (
    <section className="py-20 bg-neutral-900/40 border-t border-neutral-900 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Encabezado */}
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/10 border border-orange-500/20 text-orange-400 text-xs font-semibold">
            <Zap className="w-3.5 h-3.5" />
            <span>Comparativa Operativa Real</span>
          </div>

          <h2 className="text-3xl sm:text-4xl font-heading font-black text-white tracking-tight">
            Antes vs. Con Komi: El Cambio en tu Servicio
          </h2>

          <p className="text-sm sm:text-base text-neutral-400">
            Descubre cómo se transforma la rutina diaria de tu salón y cocina desde el primer día.
          </p>
        </div>

        {/* Tabla / Grid de Comparativa */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6 max-w-5xl mx-auto">
          {/* Tarjeta del Antes */}
          <div className="bg-neutral-950/80 border border-red-500/20 rounded-2xl p-6 sm:p-7 space-y-5 shadow-xl">
            <div className="flex items-center gap-2.5 pb-3 border-b border-neutral-800">
              <span className="w-7 h-7 rounded-lg bg-red-500/15 text-red-400 flex items-center justify-center shrink-0">
                <XCircle className="w-4 h-4 stroke-[2.5]" />
              </span>
              <div>
                <h3 className="text-base font-bold text-white leading-tight">Operación Tradicional</h3>
                <p className="text-xs text-neutral-400">El caos diario del papel y la improvisación</p>
              </div>
            </div>

            <ul className="space-y-4 text-sm text-neutral-300">
              {comparisons.map((item, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <XCircle className="w-4 h-4 text-red-400/80 shrink-0 mt-0.5" />
                  <span className="leading-snug text-neutral-400">{item.pain}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Tarjeta Con Komi */}
          <div className="bg-neutral-950/80 border border-emerald-500/30 rounded-2xl p-6 sm:p-7 space-y-5 shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-40 h-40 bg-emerald-500/10 blur-3xl pointer-events-none rounded-full" />

            <div className="flex items-center gap-2.5 pb-3 border-b border-neutral-800">
              <span className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
              </span>
              <div>
                <h3 className="text-base font-bold text-white leading-tight">Con Komi OS</h3>
                <p className="text-xs text-emerald-400 font-medium">Control, velocidad y 0% de comisiones</p>
              </div>
            </div>

            <ul className="space-y-4 text-sm text-neutral-200">
              {comparisons.map((item, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span className="leading-snug font-medium text-white">{item.solution}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Badge de Transparencia y Garantía */}
        <div className="mt-10 max-w-2xl mx-auto">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-neutral-900/90 border border-neutral-800 shadow-xl text-center sm:text-left">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-orange-500/15 border border-orange-500/30 text-orange-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="text-left">
                <p className="text-xs sm:text-sm font-bold text-white">
                  Activación Inmediata y Soporte Asistido
                </p>
                <p className="text-xs text-neutral-400">
                  Configúralo en 15 minutos en tu propio celular y empieza a vender hoy mismo.
                </p>
              </div>
            </div>

            <Link
              href="/register"
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-semibold text-xs transition-all whitespace-nowrap flex items-center gap-1.5 shrink-0"
            >
              <span>Comenzar Ahora</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

      </div>
    </section>
  );
}
