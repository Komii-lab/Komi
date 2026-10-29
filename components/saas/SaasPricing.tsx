'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Check,
  ArrowRight,
  BadgeCheck,
  ShieldCheck,
  Zap,
  Building2,
  CheckCircle2,
} from 'lucide-react';
import { SaaSPlan, DEFAULT_PLANS } from '@/lib/services/superadmin.service';
import { pushEvent } from '@/lib/analytics';

export default function SaasPricing() {
  const [plans, setPlans] = useState<SaaSPlan[]>(DEFAULT_PLANS);
  const [annualBilling, setAnnualBilling] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Addons interactivos gestionados dinámicamente por cada plan (id -> { sunat, store })
  const [selectedAddons, setSelectedAddons] = useState<Record<string, { sunat?: boolean; store?: boolean }>>({});

  const toggleAddon = (planId: string, addon: 'sunat' | 'store') => {
    setSelectedAddons((prev) => {
      const current = prev[planId] || {};
      const nextActive = !current[addon];
      pushEvent('toggle_addon', {
        plan_id: planId,
        addon,
        active: nextActive,
      });
      return {
        ...prev,
        [planId]: {
          ...current,
          [addon]: nextActive,
        },
      };
    });
  };

  const isAddonSelected = (planId: string, addon: 'sunat' | 'store') => {
    return !!selectedAddons[planId]?.[addon];
  };

  // Sincronizar catálogo con planes reales del backend
  useEffect(() => {
    fetch('/api/plans', { cache: 'no-store' })
      .then((r) => r.json())
      .then((res) => {
        if (res?.ok && Array.isArray(res.data) && res.data.length > 0) {
          setPlans(res.data);
        }
      })
      .catch((err) => console.warn('[SaasPricing] Error obteniendo planes:', err));
  }, []);

  return (
    <section id="precios" className="py-24 bg-neutral-950 relative overflow-hidden">
      {/* Anchor compatible con enlaces #planes */}
      <span id="planes" className="sr-only" />

      {/* Halos de luz radial difusa naranja/ámbar para atmósfera y profundidad */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[850px] sm:w-[1000px] h-[550px] bg-gradient-to-b from-orange-600/15 via-amber-500/10 to-transparent blur-[140px] pointer-events-none -z-10" />
      <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 w-[700px] h-[400px] bg-gradient-to-t from-orange-600/10 to-transparent blur-[140px] pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Cabecera de la sección */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <span className="text-xs uppercase tracking-widest text-orange-400 font-semibold px-3.5 py-1.5 rounded-full bg-orange-950/40 border border-orange-500/20 inline-block shadow-sm">
            Precios Transparentes • Sin Comisiones
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight">
            Invierte en Crecimiento,{' '}
            <span className="bg-gradient-to-r from-orange-400 to-amber-400 bg-clip-text text-transparent">
              No en Comisiones
            </span>
          </h2>
          <p className="mt-4 text-base sm:text-lg text-neutral-400 leading-relaxed max-w-2xl mx-auto">
            Planes escalables diseñados para restaurantes, restobares y cadenas en Perú. Sin contratos forzosos ni letras chiquitas.
          </p>

          {/* Toggle Facturación Mensual / Anual */}
          <div className="mt-8 inline-flex items-center gap-3 p-1 rounded-full bg-neutral-900 border border-neutral-800 shadow-inner">
            <button
              type="button"
              onClick={() => {
                setAnnualBilling(false);
                pushEvent('billing_frequency_change', { frequency: 'monthly' });
              }}
              className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-full transition-all cursor-pointer ${
                !annualBilling ? 'bg-orange-600 text-white shadow-sm' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Facturación Mensual
            </button>
            <button
              type="button"
              onClick={() => {
                setAnnualBilling(true);
                pushEvent('billing_frequency_change', { frequency: 'annual' });
              }}
              className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-full flex items-center gap-1.5 transition-all cursor-pointer ${
                annualBilling ? 'bg-orange-600 text-white shadow-sm' : 'text-neutral-400 hover:text-white'
              }`}
            >
              Pago Anual
              <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded-full font-bold border border-emerald-500/30">
                -20%
              </span>
            </button>
          </div>
        </div>

        {/* Grid de Planes */}
        <div
          ref={containerRef}
          className={`grid grid-cols-1 ${
            plans.length === 1
              ? 'max-w-md mx-auto'
              : plans.length === 2
              ? 'md:grid-cols-2 max-w-4xl mx-auto'
              : plans.length === 3
              ? 'lg:grid-cols-3 max-w-6xl mx-auto'
              : 'md:grid-cols-2 lg:grid-cols-4 max-w-7xl mx-auto'
          } gap-8 items-stretch`}
        >
          {plans.map((plan, idx) => {
            const disc = plan.annualDiscount ?? 20;
            const monthlyPrice = plan.priceMonthly ?? 0;
            const annualMonthlyEquivalent = plan.priceAnnual
              ? Math.round(plan.priceAnnual / 12)
              : Math.round(monthlyPrice * (1 - disc / 100));

            const isHighlighted = !!plan.isPopular;
            const isEnterprise =
              plan.slug === 'enterprise' ||
              monthlyPrice === 0 ||
              plan.name.toLowerCase().includes('enterprise') ||
              plan.name.toLowerCase().includes('franquicia') ||
              plan.name.toLowerCase().includes('cadena');

            // Módulos base incluidos desde el modelo de plan
            const hasSunat = !!plan.modules?.electronicBilling;
            const hasStore = !!plan.modules?.delivery;

            // Addons opcionales seleccionados por el usuario
            const addSunat = !hasSunat && isAddonSelected(plan.id, 'sunat');
            const addStore = !hasStore && isAddonSelected(plan.id, 'store');

            const extraMonthly = (addSunat ? 20 : 0) + (addStore ? 20 : 0);
            const extraAnnual = (addSunat ? 16 : 0) + (addStore ? 16 : 0);

            const displayPrice = isEnterprise && monthlyPrice === 0
              ? null
              : annualBilling
              ? annualMonthlyEquivalent + extraAnnual
              : monthlyPrice + extraMonthly;

            const strikeThroughPrice = monthlyPrice + extraMonthly;

            // Link de registro o contacto con addons dinámicos
            const activeAddons = [addSunat ? 'sunat' : '', addStore ? 'store' : ''].filter(Boolean);
            let href = `/register?plan=${encodeURIComponent(plan.slug)}`;
            if (activeAddons.length > 0) {
              href += `&addons=${activeAddons.join(',')}`;
            } else if (isEnterprise) {
              href = `https://wa.me/51983495868?text=${encodeURIComponent(
                `Hola, deseo información sobre el Plan ${plan.name} de Komi SaaS`
              )}`;
            }

            const ctaText = isEnterprise
              ? 'Contactar Asesor'
              : `Comenzar con ${plan.name.split('/')[0].trim()}`;

            return (
              <div
                key={plan.id}
                style={{ transitionDelay: isVisible ? `${idx * 80}ms` : '0ms' }}
                className={`relative rounded-2xl flex flex-col justify-between transition-all duration-500 ease-out ${
                  isVisible
                    ? isHighlighted
                      ? 'opacity-100 translate-y-0 lg:-translate-y-2'
                      : 'opacity-100 translate-y-0'
                    : 'opacity-0 translate-y-4'
                } ${
                  isHighlighted
                    ? 'bg-neutral-900/95 border-2 border-orange-500/80 shadow-[0_12px_45px_rgba(234,88,12,0.18)] hover:border-orange-500 hover:shadow-[0_16px_50px_rgba(234,88,12,0.25)] p-7 sm:p-8 z-20 backdrop-blur-md'
                    : 'bg-neutral-900/40 border border-white/10 hover:border-orange-500/40 hover:shadow-[0_0_30px_rgba(234,88,12,0.1)] p-6 sm:p-7 backdrop-blur-sm'
                }`}
              >
                {/* Badge Flotante para el Plan Recomendado */}
                {isHighlighted && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs font-bold px-3.5 py-1 rounded-full flex items-center shadow-md whitespace-nowrap">
                    <span>{plan.category || 'Más Recomendado'}</span>
                  </div>
                )}

                <div>
                  {/* Encabezado del Plan */}
                  <div className="mb-4">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider mb-2 border ${
                        isHighlighted
                          ? 'bg-orange-500/20 text-orange-400 border-orange-500/30'
                          : isEnterprise
                          ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                          : 'bg-neutral-800 text-neutral-300 border-neutral-700/60'
                      }`}
                    >
                      {isHighlighted ? 'Más Popular' : plan.category || (isEnterprise ? 'Multisede' : 'Plan Base')}
                    </span>
                    <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                      {plan.name}
                    </h3>
                    <p className="text-neutral-400 text-xs sm:text-sm mt-1.5 min-h-[38px] leading-relaxed">
                      {plan.description}
                    </p>
                  </div>

                  {/* Precio */}
                  <div className="my-6 pb-6 border-b border-neutral-800/80">
                    {displayPrice !== null ? (
                      <div className="flex items-baseline gap-1">
                        <span className="text-sm font-semibold text-neutral-400">S/</span>
                        <span className="text-4xl sm:text-5xl font-extrabold text-white font-mono tracking-tight">
                          {displayPrice}
                        </span>
                        <span className="text-xs text-neutral-400 font-medium">/mes</span>
                        {annualBilling && (
                          <span className="text-xs text-neutral-500 line-through ml-2 font-mono">
                            S/{strikeThroughPrice}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-baseline">
                        <span className="text-3xl sm:text-4xl font-extrabold text-white font-mono tracking-tight">
                          A Medida
                        </span>
                      </div>
                    )}
                    {annualBilling && displayPrice !== null && (
                      <p className="text-[11px] text-emerald-400 font-mono mt-1">Facturado anualmente (-20%)</p>
                    )}
                  </div>

                  {/* Lista de Características Incluidas */}
                  <div className="space-y-3 mb-6">
                    <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                      Incluido en este plan:
                    </p>
                    <ul className="space-y-2.5 text-sm">
                      {plan.features && plan.features.length > 0 ? (
                        plan.features.map((feature, idx) => (
                          <li key={idx} className="flex items-start gap-2.5 text-neutral-300 text-xs sm:text-sm">
                            {isHighlighted && idx === 0 && feature.toLowerCase().includes('todo') ? (
                              <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                            ) : (
                              <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            )}
                            <span className="leading-snug">{feature}</span>
                          </li>
                        ))
                      ) : (
                        <li className="flex items-start gap-2.5 text-neutral-300 text-xs sm:text-sm">
                          <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>1 Local y Acceso Completo</span>
                        </li>
                      )}
                    </ul>
                  </div>

                  {/* Módulos Adicionales Opcionales (SUNAT y Tienda Online) */}
                  {(!hasSunat || !hasStore) && (
                    <div className="mb-6 pt-5 border-t border-neutral-800/80 space-y-2.5">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-xs font-semibold text-white">
                          Módulos Adicionales Opcionales:
                        </p>
                        <span className="text-[10px] text-neutral-400">Añadir con 1 clic</span>
                      </div>

                      {/* Addon 1: Facturación SUNAT si NO viene incluida */}
                      {!hasSunat && (
                        <div
                          role="checkbox"
                          aria-checked={addSunat}
                          tabIndex={0}
                          onClick={() => toggleAddon(plan.id, 'sunat')}
                          onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && toggleAddon(plan.id, 'sunat')}
                          className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-all select-none ${
                            addSunat
                              ? 'bg-orange-500/10 border-orange-500/50 text-white shadow-sm'
                              : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                                addSunat ? 'bg-orange-500 border-orange-500 text-white' : 'border-neutral-700 bg-neutral-800'
                              }`}
                            >
                              {addSunat && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>
                            <span className="font-medium text-neutral-200">Facturación SUNAT (Boletas / Facturas)</span>
                          </div>
                          <span className="text-[11px] font-mono font-bold text-orange-400 bg-orange-500/10 px-2 py-0.5 rounded border border-orange-500/20 whitespace-nowrap ml-2 shrink-0">
                            +S/ 20 / mes
                          </span>
                        </div>
                      )}

                      {/* Addon 2: Tienda Online si NO viene incluida */}
                      {!hasStore && (
                        <div
                          role="checkbox"
                          aria-checked={addStore}
                          tabIndex={0}
                          onClick={() => toggleAddon(plan.id, 'store')}
                          onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && toggleAddon(plan.id, 'store')}
                          className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer transition-all select-none ${
                            addStore
                              ? 'bg-orange-500/10 border-orange-500/50 text-white shadow-sm'
                              : 'bg-neutral-900/60 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                                addStore ? 'bg-orange-500 border-orange-500 text-white' : 'border-neutral-700 bg-neutral-800'
                              }`}
                            >
                              {addStore && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>
                            <span className="font-medium text-neutral-200">Tienda Online & Delivery WhatsApp</span>
                          </div>
                          <span className="text-[11px] font-mono font-bold text-orange-400 bg-orange-500/10 px-2 py-0.5 rounded border border-orange-500/20 whitespace-nowrap ml-2 shrink-0">
                            +S/ 20 / mes
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Badge de Módulos Incluidos en Planes Superiores */}
                  {(hasSunat || hasStore) && (
                    <div className="mb-6 pt-4 border-t border-neutral-800/80">
                      <div
                        className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-semibold ${
                          isHighlighted
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                            : isEnterprise
                            ? 'bg-purple-500/10 border-purple-500/30 text-purple-300'
                            : 'bg-neutral-900/60 border-neutral-800 text-neutral-300'
                        }`}
                      >
                        <BadgeCheck
                          className={`w-4 h-4 shrink-0 ${
                            isEnterprise ? 'text-purple-400' : 'text-emerald-400'
                          }`}
                        />
                        <span>
                          {hasSunat && hasStore
                            ? 'Módulos SUNAT y Tienda Online 100% incluidos'
                            : hasStore
                            ? 'Tienda Online y Delivery QR 100% incluidos'
                            : 'Facturación Electrónica SUNAT 100% incluida'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Botón CTA del Plan */}
                <div className="pt-4 border-t border-neutral-800/80">
                  <Link
                    href={href}
                    {...(isEnterprise ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    onClick={() => {
                      pushEvent('select_plan', {
                        plan_id: plan.id,
                        plan_name: plan.name,
                        billing: annualBilling ? 'annual' : 'monthly',
                        price: displayPrice,
                        addon_sunat: addSunat,
                        addon_store: addStore,
                        location: 'pricing_table',
                      });
                    }}
                    className={`relative overflow-hidden group w-full py-3.5 px-6 rounded-xl font-medium text-sm transition-all text-center flex items-center justify-center gap-2 ${
                      isHighlighted
                        ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white hover:brightness-110 shadow-lg shadow-orange-500/25 active:scale-[0.99]'
                        : 'bg-neutral-800/80 hover:bg-neutral-800 text-neutral-200 border border-neutral-700/60 hover:text-white active:scale-[0.99]'
                    }`}
                  >
                    {/* Shimmer diagonal sweep en hover para plan destacado */}
                    {isHighlighted && (
                      <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out bg-gradient-to-r from-transparent via-white/25 to-transparent pointer-events-none -skew-x-12" />
                    )}
                    <span className="relative z-10">{ctaText}</span>
                    <ArrowRight className="w-4 h-4 relative z-10 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {/* Barra de Beneficios y Garantías */}
        <div className="mt-16 pt-10 border-t border-neutral-800/80 max-w-6xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 text-center">
            <div className="flex flex-col items-center p-4 rounded-2xl bg-neutral-900/40 border border-white/5 hover:border-white/10 transition-colors">
              <ShieldCheck className="w-6 h-6 text-emerald-400 mb-2" />
              <span className="text-xs font-bold text-white">Activación Inmediata</span>
              <span className="text-[11px] text-neutral-400 mt-0.5">Tu restaurante listo en minutos</span>
            </div>

            <div className="flex flex-col items-center p-4 rounded-2xl bg-neutral-900/40 border border-white/5 hover:border-white/10 transition-colors">
              <Zap className="w-6 h-6 text-orange-400 mb-2" />
              <span className="text-xs font-bold text-white">0% Comisiones</span>
              <span className="text-[11px] text-neutral-400 mt-0.5">El 100% de tus ventas es tuyo</span>
            </div>

            <div className="flex flex-col items-center p-4 rounded-2xl bg-neutral-900/40 border border-white/5 hover:border-white/10 transition-colors">
              <Building2 className="w-6 h-6 text-amber-400 mb-2" />
              <span className="text-xs font-bold text-white">Capacitación Incluida</span>
              <span className="text-[11px] text-neutral-400 mt-0.5">Para meseros, cajeros y cocina</span>
            </div>

            <div className="flex flex-col items-center p-4 rounded-2xl bg-neutral-900/40 border border-white/5 hover:border-white/10 transition-colors">
              <CheckCircle2 className="w-6 h-6 text-orange-400 mb-2" />
              <span className="text-xs font-bold text-white">Cancela Cuando Quieras</span>
              <span className="text-[11px] text-neutral-400 mt-0.5">Sin contratos forzosos</span>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
