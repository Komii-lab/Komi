"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  UtensilsCrossed,
  ArrowRight,
  Plus,
  BadgeCheck,
  ShieldCheck,
  Zap,
  Building2,
  CheckCircle2,
  Receipt,
  Globe,
} from "lucide-react";

export default function SaasPricing() {
  const [annualBilling, setAnnualBilling] = useState(false);

  // Estados interactivos para addons del plan Básico / Emprendedor
  const [starterSunat, setStarterSunat] = useState(false);
  const [starterStore, setStarterStore] = useState(false);

  // Precios dinámicos para plan Básico
  const starterBaseMonthly = 50;
  const starterBaseAnnual = 40;
  const addonSunatPrice = 20;
  const addonStorePrice = 20;

  const currentStarterPrice = annualBilling
    ? starterBaseAnnual + (starterSunat ? 16 : 0) + (starterStore ? 16 : 0)
    : starterBaseMonthly + (starterSunat ? addonSunatPrice : 0) + (starterStore ? addonStorePrice : 0);

  const starterHref = `/register?plan=starter${
    starterSunat && starterStore
      ? "yaddons=sunat,store"
      : starterSunat
      ? "yaddons=sunat"
      : starterStore
      ? "yaddons=store"
      : ""
  }`;

  return (
    <section id="precios" className="py-24 bg-neutral-950 relative overflow-hidden">
      {/* Luces de ambientación decorativas */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-orange-500/10 blur-[130px] pointer-events-none rounded-full" />
      <div className="absolute bottom-10 right-10 w-[400px] h-[300px] bg-amber-500/5 blur-[120px] pointer-events-none rounded-full" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Encabezado Principal */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-14">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-500/10 text-orange-400 text-xs font-bold border border-orange-500/20 shadow-sm">
            <UtensilsCrossed className="w-3.5 h-3.5" />
            <span>Tarifas Claras y Sin Letras Chiquitas</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-heading font-black text-white tracking-tight leading-tight">
            Invierte en Crecimiento, <span className="bg-gradient-to-r from-orange-400 to-amber-300 bg-clip-text text-transparent">No en Comisiones</span>
          </h2>

          <p className="text-sm sm:text-base text-neutral-400 max-w-2xl mx-auto leading-relaxed">
            Planes accesibles diseñados para restaurantes peruanos. Sin contratos forzosos, con migración asistida y sin cobro de comisiones por tus pedidos.
          </p>

          {/* Selector de Facturación Mensual / Anual */}
          <div className="pt-5 flex items-center justify-center gap-3">
            <span className={`text-xs sm:text-sm transition-colors ${!annualBilling ? "text-white font-bold" : "text-neutral-400"}`}>
              Facturación Mensual
            </span>

            <button
              type="button"
              onClick={() => setAnnualBilling(!annualBilling)}
              className="w-14 h-8 bg-neutral-900 border border-neutral-700/80 rounded-full p-1 transition-colors relative cursor-pointer shrink-0 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
              aria-label="Alternar facturación anual"
            >
              <div
                className={`w-6 h-6 rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-transform shadow-md ${
                  annualBilling ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>

            <span className={`text-xs sm:text-sm flex items-center gap-2 transition-colors ${annualBilling ? "text-white font-bold" : "text-neutral-400"}`}>
              <span>Pago Anual</span>
              <span className="text-[10px] bg-gradient-to-r from-emerald-500/20 to-teal-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-extrabold border border-emerald-500/30 uppercase tracking-wide">
                Ahorra 20%
              </span>
            </span>
          </div>
        </div>

        {/* Grid de 3 Planes */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-7 items-stretch">
          
          {/* ============================================================ */}
          {/* 1. PLAN BÁSICO / EMPRENDEDOR                                 */}
          {/* ============================================================ */}
          <div className="relative rounded-3xl p-6 sm:p-8 flex flex-col justify-between bg-neutral-900/60 border border-neutral-800 hover:border-neutral-700/80 transition-all duration-300 hover:shadow-xl hover:shadow-black/40">
            <div>
              <div className="mb-4">
                <span className="inline-block px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-neutral-800 text-neutral-300 border border-neutral-700/50 mb-2">
                  Plan de Entrada
                </span>
                <h3 className="text-xl font-heading font-black text-white">Básico / Emprendedor</h3>
                <p className="text-xs text-amber-400/90 mt-1.5 font-medium leading-relaxed">
                  Ideal para cafeterías, sangucherías o locales con 1 caja y delivery propio.
                </p>
              </div>

              {/* Precio */}
              <div className="flex items-baseline gap-1 my-5">
                <span className="text-sm font-semibold text-neutral-400">S/</span>
                <span className="text-5xl font-heading font-black text-white tracking-tight">
                  {currentStarterPrice}
                </span>
                <span className="text-sm text-neutral-400 font-medium">/ mes</span>
                {annualBilling && (
                  <span className="text-[11px] text-emerald-400 font-semibold ml-1.5 line-through decoration-neutral-500 text-neutral-500">
                    S/{starterBaseMonthly + (starterSunat ? 20 : 0) + (starterStore ? 20 : 0)}
                  </span>
                )}
              </div>

              <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed mb-6">
                Todo lo fundamental para digitalizar tu salón, comanderos y control de cobros.
              </p>

              {/* Lo que incluye */}
              <div className="space-y-3 mb-6 border-t border-neutral-800/80 pt-5">
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">
                  Lo que incluye:
                </p>
                
                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-300">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>1 Local / Restaurante</span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-300">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Punto de Venta (POS) rápido y táctil</span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-300">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Control de Mesas y Salón en Vivo</span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-300">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Comandero móvil para meseros</span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-300">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Control de caja y reportes diarios</span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-300">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Soporte por WhatsApp</span>
                </div>
              </div>

              {/* Módulos Adicionales Opcionales interactivos */}
              <div className="mb-6 pt-4 border-t border-neutral-800/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                    Módulos Adicionales Opcionales:
                  </p>
                  <span className="text-[10px] text-neutral-500 font-medium">Personaliza tu plan</span>
                </div>

                {/* Addon 1: SUNAT */}
                <label
                  onClick={() => setStarterSunat(!starterSunat)}
                  className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                    starterSunat
                      ? "bg-amber-500/10 border-amber-500/40 text-white"
                      : "bg-neutral-900/80 border-neutral-800 text-neutral-400 hover:border-neutral-700"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                      starterSunat ? "bg-amber-500 border-amber-500 text-black" : "border-neutral-700 bg-neutral-800"
                    }`}>
                      {starterSunat && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <span className="font-semibold text-neutral-200">Facturación SUNAT (Boletas / Facturas)</span>
                  </div>
                  <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 whitespace-nowrap ml-2">
                    +S/ 20 / mes
                  </span>
                </label>

                {/* Addon 2: Tienda Online */}
                <label
                  onClick={() => setStarterStore(!starterStore)}
                  className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                    starterStore
                      ? "bg-amber-500/10 border-amber-500/40 text-white"
                      : "bg-neutral-900/80 border-neutral-800 text-neutral-400 hover:border-neutral-700"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                      starterStore ? "bg-amber-500 border-amber-500 text-black" : "border-neutral-700 bg-neutral-800"
                    }`}>
                      {starterStore && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <span className="font-semibold text-neutral-200">Tienda Online y Delivery WhatsApp</span>
                  </div>
                  <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 whitespace-nowrap ml-2">
                    +S/ 20 / mes
                  </span>
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-800">
              <Link
                href={starterHref}
                className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-bold text-sm bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white transition-all shadow-md active:scale-[0.98]"
              >
                <span>Elegir Plan Starter</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* ============================================================ */}
          {/* 2. PLAN PRO / TODO INCLUIDO (DESTACADO)                      */}
          {/* ============================================================ */}
          <div className="relative rounded-3xl p-6 sm:p-8 flex flex-col justify-between bg-gradient-to-b from-neutral-900 via-neutral-900/90 to-neutral-950 border-2 border-orange-500 shadow-2xl shadow-orange-500/15 lg:scale-105 z-20">
            {/* Pill superior */}
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-orange-600 to-amber-600 text-white text-[11px] font-black uppercase tracking-wider px-4 py-1 rounded-full shadow-lg flex items-center gap-1.5 whitespace-nowrap">
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>Recomendado para Crecer</span>
            </div>

            <div>
              <div className="mb-4">
                <span className="inline-block px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-orange-500/20 text-orange-400 border border-orange-500/30 mb-2">
                  Más Popular
                </span>
                <h3 className="text-xl font-heading font-black text-white flex items-center gap-2">
                  <span>Pro / Todo Incluido</span>
                </h3>
                <p className="text-xs text-orange-300 mt-1.5 font-medium leading-relaxed">
                  Para restobares y restaurantes con salón concurrido que necesitan comandas a cocina y control total de caja.
                </p>
              </div>

              {/* Precio */}
              <div className="flex items-baseline gap-1 my-5">
                <span className="text-sm font-semibold text-neutral-400">S/</span>
                <span className="text-5xl font-heading font-black text-white tracking-tight">
                  {annualBilling ? 119 : 149}
                </span>
                <span className="text-sm text-neutral-400 font-medium">/ mes</span>
                {annualBilling && (
                  <span className="text-[11px] text-emerald-400 font-semibold ml-1.5 line-through decoration-neutral-500 text-neutral-500">
                    S/149
                  </span>
                )}
              </div>

              <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed mb-6">
                El paquete integral con absolutamente <strong className="text-white">TODO INCLUIDO</strong> sin cargos ocultos.
              </p>

              {/* Lo que incluye */}
              <div className="space-y-3 mb-6 border-t border-neutral-800/80 pt-5">
                <p className="text-xs font-bold uppercase tracking-wider text-orange-400 mb-2">
                  Lo que incluye:
                </p>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-white font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                  <span>Todo lo del plan Básico +</span>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm text-neutral-200">
                  <div className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Facturación Electrónica SUNAT</span>
                  </div>
                  <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    INCLUIDA
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs sm:text-sm text-neutral-200">
                  <div className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>Tienda Online y Catálogo QR</span>
                  </div>
                  <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    INCLUIDA
                  </span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-200">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Pantalla de Cocina KDS en vivo</span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-200">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Mesas y pedidos <strong className="text-orange-400">ILIMITADOS</strong></span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-200">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Personal con DNI seguro (Meseros, Caja, Cocina)</span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-200">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Control de caja y arqueos ciegos</span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-200">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Soporte prioritario 7 días a la semana</span>
                </div>
              </div>

              {/* Distintivo de Todo Incluido */}
              <div className="mb-6 pt-3 border-t border-neutral-800/80">
                <div className="flex items-center gap-2.5 p-3 rounded-xl bg-gradient-to-r from-emerald-500/15 to-teal-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                  <BadgeCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Módulos SUNAT y Tienda Online 100% incluidos</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-800">
              <Link
                href="/register?plan=pro"
                className="w-full flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-bold text-sm bg-gradient-to-r from-orange-600 via-orange-500 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-white shadow-xl shadow-orange-600/30 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <span>Elegir Plan Pro</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* ============================================================ */}
          {/* 3. PLAN ENTERPRISE / FRANQUICIAS                             */}
          {/* ============================================================ */}
          <div className="relative rounded-3xl p-6 sm:p-8 flex flex-col justify-between bg-neutral-900/60 border border-neutral-800 hover:border-neutral-700/80 transition-all duration-300 hover:shadow-xl hover:shadow-black/40">
            <div>
              <div className="mb-4">
                <span className="inline-block px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-purple-500/15 text-purple-400 border border-purple-500/30 mb-2">
                  Corporativo
                </span>
                <h3 className="text-xl font-heading font-black text-white">Enterprise / Franquicias</h3>
                <p className="text-xs text-purple-300 mt-1.5 font-medium leading-relaxed">
                  Para restaurantes de alto volumen o con múltiples sucursales.
                </p>
              </div>

              {/* Precio */}
              <div className="flex items-baseline gap-1 my-5">
                <span className="text-sm font-semibold text-neutral-400">S/</span>
                <span className="text-5xl font-heading font-black text-white tracking-tight">
                  {annualBilling ? 239 : 299}
                </span>
                <span className="text-sm text-neutral-400 font-medium">/ mes</span>
                {annualBilling && (
                  <span className="text-[11px] text-emerald-400 font-semibold ml-1.5 line-through decoration-neutral-500 text-neutral-500">
                    S/299
                  </span>
                )}
              </div>

              <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed mb-6">
                Potencia multi-sucursal y arquitectura dedicada con <strong className="text-white">TODO INCLUIDO</strong> para franquicias.
              </p>

              {/* Lo que incluye */}
              <div className="space-y-3 mb-6 border-t border-neutral-800/80 pt-5">
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-400 mb-2">
                  Lo que incluye:
                </p>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-white font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                  <span>Todo lo del plan Pro (TODO INCLUIDO) +</span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-300">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Multi-Sucursal (Múltiples locales)</span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-300">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Meseros y cocineros <strong className="text-purple-300">ILIMITADOS</strong></span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-300">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Dominio web propio personalizado</span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-300">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>API abierta e integraciones a medida</span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-300">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Auditoría avanzada y exportación contable</span>
                </div>

                <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-300">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>Gerente de cuenta y asesor 24/7</span>
                </div>
              </div>

              {/* Distintivo de Todo Incluido */}
              <div className="mb-6 pt-3 border-t border-neutral-800/80">
                <div className="flex items-center gap-2.5 p-3 rounded-xl bg-gradient-to-r from-purple-500/15 to-neutral-800 border border-purple-500/30 text-purple-300 text-xs font-bold">
                  <BadgeCheck className="w-4 h-4 text-purple-400 shrink-0" />
                  <span>Módulos SUNAT y Tienda Online 100% incluidos</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-800">
              <Link
                href="https://wa.me/51983495868?text=Hola,%20deseo%20informaci%C3%B3n%20sobre%20el%20Plan%20Enterprise%20de%20Komi%20SaaS"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-bold text-sm bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white transition-all shadow-md active:scale-[0.98]"
              >
                <span>Contactar a Ventas</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

        </div>

        {/* Barra de Beneficios y Garantías de Confianza */}
        <div className="mt-16 pt-10 border-t border-neutral-800/80">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 text-center">
            <div className="flex flex-col items-center p-3 rounded-2xl bg-neutral-900/40 border border-neutral-800/60">
              <ShieldCheck className="w-6 h-6 text-emerald-400 mb-1.5" />
              <span className="text-xs font-bold text-white">Activación Inmediata</span>
              <span className="text-[11px] text-neutral-400 mt-0.5">Tu restaurante listo en minutos</span>
            </div>

            <div className="flex flex-col items-center p-3 rounded-2xl bg-neutral-900/40 border border-neutral-800/60">
              <Zap className="w-6 h-6 text-orange-400 mb-1.5" />
              <span className="text-xs font-bold text-white">0% Comisiones</span>
              <span className="text-[11px] text-neutral-400 mt-0.5">El 100% de tus ventas es tuyo</span>
            </div>

            <div className="flex flex-col items-center p-3 rounded-2xl bg-neutral-900/40 border border-neutral-800/60">
              <Building2 className="w-6 h-6 text-amber-400 mb-1.5" />
              <span className="text-xs font-bold text-white">Capacitación Incluida</span>
              <span className="text-[11px] text-neutral-400 mt-0.5">Para meseros, cajeros y cocina</span>
            </div>

            <div className="flex flex-col items-center p-3 rounded-2xl bg-neutral-900/40 border border-neutral-800/60">
              <CheckCircle2 className="w-6 h-6 text-orange-400 mb-1.5" />
              <span className="text-xs font-bold text-white">Cancela Cuando Quieras</span>
              <span className="text-[11px] text-neutral-400 mt-0.5">Sin contratos forzosos</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
