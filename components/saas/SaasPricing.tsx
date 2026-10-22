"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Check,
  UtensilsCrossed,
  ArrowRight,
  BadgeCheck,
  ShieldCheck,
  Zap,
  Building2,
  CheckCircle2,
} from "lucide-react";
import { SaaSPlan, DEFAULT_PLANS } from "@/lib/services/superadmin.service";

export default function SaasPricing() {
  const [plans, setPlans] = useState<SaaSPlan[]>(DEFAULT_PLANS);
  const [annualBilling, setAnnualBilling] = useState(false);

  // Estados interactivos para addons del plan Básico / Emprendedor (si aplica)
  const [starterSunat, setStarterSunat] = useState(false);
  const [starterStore, setStarterStore] = useState(false);

  // Sincronizar catálogo con planes dinámicos del Super Admin en tiempo real
  useEffect(() => {
    fetch("/api/plans", { cache: "no-store" })
      .then((r) => r.json())
      .then((res) => {
        if (res?.ok && Array.isArray(res.data) && res.data.length > 0) {
          setPlans(res.data);
        }
      })
      .catch((err) => console.warn("[SaasPricing] Error obteniendo planes:", err));
  }, []);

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

        {/* Grid Dinámico de Planes */}
        <div
          className={`grid grid-cols-1 ${
            plans.length === 1
              ? "max-w-md mx-auto"
              : plans.length === 2
              ? "md:grid-cols-2 max-w-4xl mx-auto"
              : plans.length === 3
              ? "lg:grid-cols-3 max-w-7xl mx-auto"
              : "md:grid-cols-2 lg:grid-cols-4 max-w-7xl mx-auto"
          } gap-7 items-stretch`}
        >
          {plans.map((plan) => {
            const disc = plan.annualDiscount ?? 20;
            const monthlyPrice = plan.priceMonthly ?? 0;
            const annualMonthlyEquivalent = plan.priceAnnual
              ? Math.round(plan.priceAnnual / 12)
              : Math.round(monthlyPrice * (1 - disc / 100));

            const isHighlighted = !!plan.isPopular;
            const isStarter = plan.slug === "starter";
            const isEnterprise =
              plan.slug === "enterprise" ||
              monthlyPrice === 0 ||
              plan.name.toLowerCase().includes("enterprise") ||
              plan.name.toLowerCase().includes("franquicia");

            // Addons interactivos para plan Starter si no están incluidos en el plan base
            const starterAddonsMonthly = (starterSunat ? 20 : 0) + (starterStore ? 20 : 0);
            const starterAddonsAnnual = (starterSunat ? 16 : 0) + (starterStore ? 16 : 0);

            const displayPrice = isStarter
              ? annualBilling
                ? annualMonthlyEquivalent + starterAddonsAnnual
                : monthlyPrice + starterAddonsMonthly
              : annualBilling
              ? annualMonthlyEquivalent
              : monthlyPrice;

            const strikeThroughPrice = isStarter
              ? monthlyPrice + starterAddonsMonthly
              : monthlyPrice;

            let href = `/register?plan=${encodeURIComponent(plan.slug)}`;
            if (isStarter && (starterSunat || starterStore)) {
              const addons = [starterSunat ? "sunat" : "", starterStore ? "store" : ""].filter(Boolean).join(",");
              href = `/register?plan=starter&addons=${addons}`;
            } else if (isEnterprise) {
              href = `https://wa.me/51983495868?text=${encodeURIComponent(
                `Hola, deseo información sobre el Plan ${plan.name} de Komi SaaS`
              )}`;
            }

            const ctaText = isEnterprise
              ? "Contactar a Ventas"
              : `Elegir Plan ${plan.name.split("/")[0].trim()}`;

            return (
              <div
                key={plan.id}
                className={`relative rounded-3xl p-6 sm:p-8 flex flex-col justify-between transition-all duration-300 ${
                  isHighlighted
                    ? "bg-gradient-to-b from-neutral-900 via-neutral-900/95 to-neutral-950 border-2 border-orange-500 shadow-2xl shadow-orange-500/20 lg:scale-105 z-20"
                    : "bg-neutral-900/60 border border-neutral-800 hover:border-neutral-700/80 hover:shadow-xl hover:shadow-black/40"
                }`}
              >
                {/* Pill superior en el plan destacado */}
                {isHighlighted && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-orange-600 via-amber-600 to-orange-500 text-white text-[11px] font-black uppercase tracking-wider px-4 py-1 rounded-full shadow-lg flex items-center gap-1.5 whitespace-nowrap">
                    <Zap className="w-3.5 h-3.5 fill-current" />
                    <span>{plan.category || "Recomendado para Crecer"}</span>
                  </div>
                )}

                <div>
                  <div className="mb-4">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider mb-2 border ${
                        isHighlighted
                          ? "bg-orange-500/20 text-orange-400 border-orange-500/30"
                          : isEnterprise
                          ? "bg-purple-500/15 text-purple-400 border-purple-500/30"
                          : "bg-neutral-800 text-neutral-300 border-neutral-700/50"
                      }`}
                    >
                      {isHighlighted ? "Más Popular" : plan.category || (isEnterprise ? "Corporativo" : "Plan Komi")}
                    </span>
                    <h3 className="text-xl font-heading font-black text-white flex items-center gap-2">
                      <span>{plan.name}</span>
                    </h3>
                    <p
                      className={`text-xs mt-1.5 font-medium leading-relaxed ${
                        isHighlighted
                          ? "text-orange-300/90"
                          : isEnterprise
                          ? "text-purple-300/90"
                          : "text-amber-400/90"
                      }`}
                    >
                      {plan.description}
                    </p>
                  </div>

                  {/* Precio */}
                  <div className="flex items-baseline gap-1 my-5">
                    <span className="text-sm font-semibold text-neutral-400">S/</span>
                    <span className="text-5xl font-heading font-black text-white tracking-tight">
                      {displayPrice}
                    </span>
                    <span className="text-sm text-neutral-400 font-medium">/ mes</span>
                    {annualBilling && (
                      <span className="text-[11px] text-emerald-400 font-semibold ml-1.5 line-through decoration-neutral-500 text-neutral-500">
                        S/{strikeThroughPrice}
                      </span>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed mb-6">
                    {isHighlighted ? (
                      <>
                        El paquete integral con absolutamente <strong className="text-white">TODO INCLUIDO</strong> sin cargos ocultos.
                      </>
                    ) : isEnterprise ? (
                      <>
                        Potencia multi-sucursal y arquitectura dedicada con <strong className="text-white">TODO INCLUIDO</strong> para franquicias.
                      </>
                    ) : (
                      "Todo lo fundamental para digitalizar tu salón, comanderos y control de cobros."
                    )}
                  </p>

                  {/* Lista de características incluidas */}
                  <div className="space-y-3 mb-6 border-t border-neutral-800/80 pt-5">
                    <p
                      className={`text-xs font-bold uppercase tracking-wider mb-2 ${
                        isHighlighted ? "text-orange-400" : "text-neutral-400"
                      }`}
                    >
                      Lo que incluye:
                    </p>

                    {plan.features && plan.features.length > 0 ? (
                      plan.features.map((feat, fIdx) => (
                        <div key={fIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-200">
                          {isHighlighted && fIdx === 0 && feat.toLowerCase().includes("todo") ? (
                            <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                          ) : (
                            <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          )}
                          <span>{feat}</span>
                        </div>
                      ))
                    ) : (
                      <div className="flex items-start gap-2.5 text-xs sm:text-sm text-neutral-300">
                        <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>1 Local y Acceso Completo</span>
                      </div>
                    )}
                  </div>

                  {/* Addons opcionales solo para plan Starter si SUNAT no viene incluido */}
                  {isStarter && !plan.modules?.electronicBilling && (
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
                          <div
                            className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                              starterSunat ? "bg-amber-500 border-amber-500 text-black" : "border-neutral-700 bg-neutral-800"
                            }`}
                          >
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
                          <div
                            className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                              starterStore ? "bg-amber-500 border-amber-500 text-black" : "border-neutral-700 bg-neutral-800"
                            }`}
                          >
                            {starterStore && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <span className="font-semibold text-neutral-200">Tienda Online y Delivery WhatsApp</span>
                        </div>
                        <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 whitespace-nowrap ml-2">
                          +S/ 20 / mes
                        </span>
                      </label>
                    </div>
                  )}

                  {/* Distintivo de Todo Incluido si tiene SUNAT o Delivery incluidos */}
                  {(plan.modules?.electronicBilling || plan.slug === "pro" || isEnterprise) && (
                    <div className="mb-6 pt-3 border-t border-neutral-800/80">
                      <div
                        className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-bold ${
                          isHighlighted
                            ? "bg-gradient-to-r from-emerald-500/15 to-teal-500/10 border-emerald-500/30 text-emerald-300"
                            : isEnterprise
                            ? "bg-gradient-to-r from-purple-500/15 to-neutral-800 border-purple-500/30 text-purple-300"
                            : "bg-neutral-900/80 border-neutral-800 text-neutral-300"
                        }`}
                      >
                        <BadgeCheck
                          className={`w-4 h-4 shrink-0 ${
                            isEnterprise ? "text-purple-400" : "text-emerald-400"
                          }`}
                        />
                        <span>Módulos SUNAT y Tienda Online 100% incluidos</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Botón CTA del Plan */}
                <div className="pt-4 border-t border-neutral-800">
                  <Link
                    href={href}
                    {...(isEnterprise ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className={`w-full flex items-center justify-center gap-2 rounded-xl font-bold text-sm transition-all shadow-md active:scale-[0.98] ${
                      isHighlighted
                        ? "px-6 py-4 bg-gradient-to-r from-orange-600 via-orange-500 to-amber-500 hover:from-orange-500 hover:to-amber-400 text-white shadow-xl shadow-orange-600/30 hover:scale-[1.02]"
                        : "px-6 py-3.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 hover:text-white"
                    }`}
                  >
                    <span>{ctaText}</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            );
          })}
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
