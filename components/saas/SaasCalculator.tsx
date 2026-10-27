"use client";
import { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import LazyVideo from "@/components/shared/LazyVideo";
import { 
  Calculator, 
  ArrowRight, 
  TrendingUp, 
  UtensilsCrossed, 
  Monitor, 
  Smartphone, 
  Lock, 
  CheckCircle2,
  Store,
  CreditCard
} from "lucide-react";

// Formato consistente independiente del locale del servidor/cliente
const formatNumber = (num: number): string => {
  return new Intl.NumberFormat("es-PE").format(num);
};

export default function SaasCalculator() {
  const [mounted, setMounted] = useState(false);
  const [ordersPerMonth, setOrdersPerMonth] = useState<number>(400);
  const [avgTicket, setAvgTicket] = useState<number>(45);
  const [viewMode, setViewMode] = useState<"desktop" | "mobile">("desktop");

  const desktopVideoRef = useRef<HTMLVideoElement>(null);
  const mobileVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setMounted(true);

    // Reproducción automática ininterrumpida sin controles
    const startVideos = () => {
      if (desktopVideoRef.current) {
        desktopVideoRef.current.muted = true;
        desktopVideoRef.current.play().catch(() => {});
      }
      if (mobileVideoRef.current) {
        mobileVideoRef.current.muted = true;
        mobileVideoRef.current.play().catch(() => {});
      }
    };

    startVideos();
  }, []);

  // Al alternar entre desktop y móvil, continuar reproduciendo sin reiniciar
  useEffect(() => {
    if (viewMode === "desktop" && desktopVideoRef.current) {
      desktopVideoRef.current.play().catch(() => {});
    } else if (viewMode === "mobile" && mobileVideoRef.current) {
      mobileVideoRef.current.play().catch(() => {});
    }
  }, [viewMode]);

  const { thirdPartyCommission, saasCost, monthlySavings, annualSavings } = useMemo(() => {
    const totalVolume = ordersPerMonth * avgTicket;
    // Comisión promedio de apps de delivery: 27%
    const commission = totalVolume * 0.27;
    const planPro = 149; // S/ 149 al mes
    const saved = Math.max(0, commission - planPro);
    return {
      thirdPartyCommission: Math.round(commission),
      saasCost: planPro,
      monthlySavings: Math.round(saved),
      annualSavings: Math.round(saved * 12),
    };
  }, [ordersPerMonth, avgTicket]);

  return (
    <section id="calculadora" className="scroll-mt-24 sm:scroll-mt-28 py-14 sm:py-20 lg:py-24 relative overflow-hidden">
      {/* Luces sutiles de ambiente */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[650px] h-[380px] bg-emerald-500/10 blur-[130px] pointer-events-none rounded-full" />
      <div className="absolute bottom-10 right-10 w-[400px] h-[300px] bg-teal-500/10 blur-[110px] pointer-events-none rounded-full" />

      {/* Contenedor amplio para dar más ancho a ambos bloques */}
      <div className="max-w-[1400px] 2xl:max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* ================= ENCABEZADO DE SECCIÓN ================= */}
        <div className="text-center max-w-3xl mx-auto mb-8 sm:mb-12 space-y-3 px-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 text-xs sm:text-sm font-semibold border border-emerald-500/20 shadow-sm">
            <Calculator className="w-4 h-4 text-emerald-400" />
            <span>Calculadora de Rentabilidad & Canal Propio</span>
          </div>

          <h2 className="text-2xl sm:text-4xl lg:text-5xl font-heading font-black text-white leading-tight tracking-tight">
            ¿Cuánto dinero estás regalando en comisiones cada mes?
          </h2>

          <p className="text-xs sm:text-base text-neutral-300 leading-relaxed max-w-2xl mx-auto">
            Las apps de delivery cobran entre el 25% y 30% de cada plato que vendes. Con nuestro canal propio de Delivery QR y pedidos web, todo ese dinero se queda en tu restaurante.
          </p>
        </div>

        {/* ================= GRID PRINCIPAL: 50% Y 50% CON MISMO ANCHO Y MISMA ALTURA ================= */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-stretch">
          
          {/* ================= TARJETA 1: CALCULADORA (MISMO ANCHO Y ALTURA) ================= */}
          <div className="h-full bg-gradient-to-br from-neutral-900/95 via-neutral-950 to-neutral-900/95 border border-neutral-800 rounded-2xl sm:rounded-3xl p-5 sm:p-7 lg:p-8 shadow-2xl flex flex-col justify-between space-y-6">
            
            {/* Cabecera de la Calculadora */}
            <div className="flex items-center justify-between border-b border-neutral-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white">Simula tus Ventas</h3>
                  <p className="text-xs text-neutral-400">Calcula tu ahorro real frente a comisiones</p>
                </div>
              </div>
              <span className="text-[11px] font-mono font-medium text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-3 py-1 rounded-md shrink-0">
                Ahorro Real
              </span>
            </div>

            {/* Contenido Central: Sliders + Resultados */}
            <div className="space-y-4 flex-1 flex flex-col justify-center">
              {/* Slider 1: Pedidos por mes */}
              <div className="space-y-2">
                <div className="flex flex-wrap justify-between items-center gap-2 text-xs sm:text-sm">
                  <span className="font-semibold text-neutral-200">Pedidos de delivery al mes:</span>
                  <span
                    suppressHydrationWarning
                    className="font-mono font-bold text-orange-400 text-xs sm:text-sm bg-orange-500/10 px-3 py-1 rounded-md border border-orange-500/20 shrink-0"
                  >
                    {mounted ? formatNumber(ordersPerMonth) : ordersPerMonth} pedidos
                  </span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="2000"
                  step="25"
                  value={ordersPerMonth}
                  onChange={(e) => setOrdersPerMonth(Number(e.target.value))}
                  className="w-full h-2 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-orange-500"
                />
                <div className="flex justify-between text-[11px] text-neutral-500 font-mono">
                  <span>50 pedidos</span>
                  <span>1,000 pedidos</span>
                  <span>2,000 pedidos</span>
                </div>
              </div>

              {/* Slider 2: Ticket promedio */}
              <div className="space-y-2">
                <div className="flex flex-wrap justify-between items-center gap-2 text-xs sm:text-sm">
                  <span className="font-semibold text-neutral-200">Ticket promedio por pedido:</span>
                  <span
                    suppressHydrationWarning
                    className="font-mono font-bold text-amber-400 text-xs sm:text-sm bg-amber-500/10 px-3 py-1 rounded-md border border-amber-500/20 shrink-0"
                  >
                    S/ {avgTicket.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min="15"
                  max="150"
                  step="5"
                  value={avgTicket}
                  onChange={(e) => setAvgTicket(Number(e.target.value))}
                  className="w-full h-2 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                />
                <div className="flex justify-between text-[11px] text-neutral-500 font-mono">
                  <span>S/ 15</span>
                  <span>S/ 80</span>
                  <span>S/ 150</span>
                </div>
              </div>

              {/* Comparativa */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between gap-2 text-xs sm:text-sm border-b border-neutral-800 pb-2">
                  <span className="text-neutral-400">Comisiones estimadas a apps (27%):</span>
                  <span
                    suppressHydrationWarning
                    className="font-mono font-bold text-red-400 text-sm sm:text-base line-through shrink-0"
                  >
                    - S/ {mounted ? formatNumber(thirdPartyCommission) : thirdPartyCommission} / mes
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs sm:text-sm border-b border-neutral-800 pb-2">
                  <span className="text-neutral-400">Costo mensual Komi SaaS:</span>
                  <span
                    suppressHydrationWarning
                    className="font-mono font-bold text-white text-sm sm:text-base shrink-0"
                  >
                    S/ {saasCost} / mes fijo
                  </span>
                </div>
              </div>

              {/* Tarjeta de Ahorro Destacado */}
              <div className="bg-gradient-to-tr from-emerald-950/70 via-emerald-900/30 to-emerald-950/60 border border-emerald-500/35 rounded-2xl p-4 sm:p-5 text-center space-y-2 shadow-lg shadow-emerald-950/40">
                <p className="text-[11px] sm:text-xs uppercase font-bold text-emerald-400 tracking-wider flex items-center justify-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Tu Ahorro Neto Mensual
                </p>
                <div
                  suppressHydrationWarning
                  className="text-3xl sm:text-4xl lg:text-5xl font-heading font-black text-emerald-300 tracking-tight"
                >
                  S/ {mounted ? formatNumber(monthlySavings) : monthlySavings}
                </div>
                <p suppressHydrationWarning className="text-[11px] sm:text-xs text-emerald-200/90">
                  ¡Ahorras aproximadamente <strong className="text-white">S/ {mounted ? formatNumber(annualSavings) : annualSavings}</strong> al año en comisiones!
                </p>
                <div className="pt-2 border-t border-emerald-500/20 text-[11px] sm:text-xs text-emerald-100/90 leading-relaxed bg-emerald-950/60 rounded-xl p-2.5">
                  Komi cuesta desde <strong className="text-white font-bold">S/ 50 al mes</strong>. Te ahorras <strong className="text-emerald-300 font-extrabold">S/ {mounted ? formatNumber(Math.max(0, thirdPartyCommission - 50)) : (thirdPartyCommission - 50)} limpios</strong> en tu cuenta bancaria desde el primer mes.
                </div>
              </div>
            </div>

            {/* Botón Inferior: Exactamente la misma altura que el de la derecha */}
            <div className="pt-1">
              <Link
                href="/register"
                className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs sm:text-sm shadow-xl shadow-emerald-600/25 transition-all hover:scale-[1.01]"
              >
                <UtensilsCrossed className="w-4 h-4" />
                <span>Empezar a Ahorrar con mi Restaurante</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* ================= TARJETA 2: SHOWCASE TIENDA ONLINE (MISMO ANCHO Y ALTURA) ================= */}
          <div className="h-full bg-gradient-to-br from-neutral-900/95 via-neutral-950 to-neutral-900/95 border border-neutral-800 rounded-2xl sm:rounded-3xl p-5 sm:p-7 lg:p-8 shadow-2xl flex flex-col justify-between space-y-6">
            
            {/* Cabecera del Showcase + Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-800 pb-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                    <Store className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-white">Tu Tienda Online Propia</h3>
                    <p className="text-xs text-neutral-400">Canal directo para tus clientes sin pagar comisiones</p>
                  </div>
                </div>
              </div>

              {/* Selector Desktop / Móvil */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-neutral-950/90 rounded-xl border border-neutral-800 w-full sm:w-auto shrink-0 shadow-inner">
                <button
                  type="button"
                  onClick={() => setViewMode("desktop")}
                  className={`flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    viewMode === "desktop"
                      ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/30"
                      : "text-neutral-400 hover:text-white hover:bg-neutral-800/50"
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>PC / Escritorio</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode("mobile")}
                  className={`flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    viewMode === "mobile"
                      ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/30"
                      : "text-neutral-400 hover:text-white hover:bg-neutral-800/50"
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Celular / Móvil</span>
                </button>
              </div>
            </div>

            {/* Contenido Central: Video Showcase */}
            <div className="flex-1 flex flex-col justify-center">
              
              {/* VISTA ESCRITORIO */}
              {viewMode === "desktop" && (
              <div className="block space-y-4">
                <div className="w-full rounded-xl sm:rounded-2xl border border-neutral-700/80 bg-neutral-900 shadow-2xl overflow-hidden ring-1 ring-white/5">
                  {/* Browser Chrome */}
                  <div className="bg-neutral-950/95 px-3.5 py-2 border-b border-neutral-800 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80 inline-block" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80 inline-block" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 inline-block" />
                    </div>

                    <div className="flex items-center gap-1.5 px-3 py-0.5 bg-neutral-900 rounded-md border border-neutral-800 text-[11px] font-mono text-neutral-300 max-w-[240px] w-full justify-center">
                      <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span className="truncate">tutienda.komi.pe/carta</span>
                    </div>

                    <div className="flex items-center gap-1 text-[10px] text-emerald-400 font-bold bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span>En vivo</span>
                    </div>
                  </div>

                  {/* Video Escritorio */}
                  <div className="relative bg-black w-full overflow-hidden select-none" onContextMenu={(e) => e.preventDefault()}>
                    <LazyVideo
                      ref={desktopVideoRef}
                      src="/tiendaonline-desk.webm"
                      poster="/tiendaonline-desk-poster.webp"
                      rootMargin="0px"
                      autoPlay
                      loop
                      muted
                      playsInline
                      controls={false}
                      disablePictureInPicture
                      disableRemotePlayback
                      className="w-full h-auto max-h-[300px] object-cover block pointer-events-none"
                    />
                  </div>
                </div>

                {/* 3 Beneficios Desktop */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                  <div className="p-3 rounded-xl bg-neutral-950/60 border border-neutral-800/80">
                    <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-bold mb-1">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>0% Comisiones</span>
                    </div>
                    <p className="text-[11px] text-neutral-400 leading-snug">
                      El 100% de la venta va directo a tu cuenta bancaria sin intermediarios.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-950/60 border border-neutral-800/80">
                    <div className="flex items-center gap-1.5 text-orange-400 text-xs font-bold mb-1">
                      <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
                      <span>Envío a Cocina</span>
                    </div>
                    <p className="text-[11px] text-neutral-400 leading-snug">
                      Pedidos web entran al KDS y avisan al WhatsApp del cliente.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-950/60 border border-neutral-800/80">
                    <div className="flex items-center gap-1.5 text-teal-400 text-xs font-bold mb-1">
                      <CreditCard className="w-3.5 h-3.5 shrink-0" />
                      <span>Yape, Plin y POS</span>
                    </div>
                    <p className="text-[11px] text-neutral-400 leading-snug">
                      Cobros inmediatos con QR, tarjeta o pago al recibir.
                    </p>
                  </div>
                </div>
              </div>
              )}

              {/* VISTA MÓVIL */}
              {viewMode === "mobile" && (
              <div className="block">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                  
                  {/* Video Móvil Integrado Directamente (Sin teléfono exterior ni bordes artificiales) */}
                  <div className="sm:col-span-5 flex justify-center py-1">
                    <div 
                      className="w-[195px] sm:w-[220px] rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl shadow-emerald-500/10 select-none bg-black relative"
                      onContextMenu={(e) => e.preventDefault()}
                    >
                      <LazyVideo
                        ref={mobileVideoRef}
                        src="/tiendaonline-movil.webm"
                        poster="/tiendaonline-movil-poster.webp"
                        rootMargin="0px"
                        autoPlay
                        loop
                        muted
                        playsInline
                        controls={false}
                        disablePictureInPicture
                        disableRemotePlayback
                        className="w-full h-auto aspect-[460/853] object-cover block pointer-events-none"
                      />
                    </div>
                  </div>

                  {/* 3 Beneficios Móvil */}
                  <div className="sm:col-span-7 space-y-3">
                    <div className="p-3.5 rounded-xl bg-neutral-950/60 border border-neutral-800/80">
                      <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-bold mb-1">
                        <Smartphone className="w-3.5 h-3.5 shrink-0" />
                        <span>Pedidos desde Celular</span>
                      </div>
                      <p className="text-xs text-neutral-400 leading-snug">
                        Tus clientes no descargan apps pesadas. Abren el link o QR y piden en segundos.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-neutral-950/60 border border-neutral-800/80">
                      <div className="flex items-center gap-1.5 text-orange-400 text-xs font-bold mb-1">
                        <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
                        <span>QR en Mesa y Delivery</span>
                      </div>
                      <p className="text-xs text-neutral-400 leading-snug">
                        Misma carta digital para atender comensales en salón o pedidos a domicilio.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-neutral-950/60 border border-neutral-800/80">
                      <div className="flex items-center gap-1.5 text-teal-400 text-xs font-bold mb-1">
                        <CreditCard className="w-3.5 h-3.5 shrink-0" />
                        <span>WhatsApp Integrado</span>
                      </div>
                      <p className="text-xs text-neutral-400 leading-snug">
                        Confirmación inmediata y comprobante enviados directamente a tu chat.
                      </p>
                    </div>
                  </div>

                </div>
              </div>
              )}

            </div>

            {/* Botón Inferior: Exactamente la misma altura que el de la izquierda */}
            <div className="pt-1">
              <Link
                href="/t/el-rincon-criollo"
                target="_blank"
                className="w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-neutral-900 hover:bg-neutral-850 border border-neutral-700/80 hover:border-emerald-500/50 text-white font-bold text-xs sm:text-sm transition-all shadow-lg hover:scale-[1.01]"
              >
                <Store className="w-4 h-4 text-emerald-400" />
                <span>Explorar Tienda Online de Demostración</span>
                <ArrowRight className="w-4 h-4 text-neutral-400" />
              </Link>
            </div>

          </div>

        </div>
      </div>
    </section>
  );
}

