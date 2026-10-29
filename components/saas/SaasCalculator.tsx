'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  Store, 
  ArrowRight, 
  ShieldCheck, 
  Zap, 
  Smartphone, 
  Monitor, 
  Lock 
} from 'lucide-react';
import LazyVideo from '@/components/shared/LazyVideo';

export default function SaasCalculator() {
  const [viewMode, setViewMode] = useState<'desktop' | 'mobile'>('desktop');

  return (
    <section id="tienda-online" className="py-24 bg-neutral-950 relative overflow-hidden">
      {/* Anchor compatible con enlaces #calculadora */}
      <span id="calculadora" className="sr-only" />

      {/* Halos de luz esmeralda y teal en el fondo */}
      <div className="absolute top-1/2 right-1/4 -translate-y-1/2 w-[600px] h-[500px] bg-emerald-600/15 blur-[160px] pointer-events-none -z-10" />
      <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-[450px] h-[400px] bg-teal-600/10 blur-[140px] pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center max-w-6xl mx-auto">
          
          {/* ================= COLUMNA IZQUIERDA: PROPUESTA DE VALOR ================= */}
          <div className="lg:col-span-6 flex flex-col items-start text-left">
            
            {/* Badge de sección */}
            <span className="inline-flex items-center gap-2 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-400 bg-emerald-950/40 border border-emerald-500/20 rounded-full mb-5 shadow-sm">
              <Store className="w-3.5 h-3.5" />
              Canal de Venta Propio • 0% Comisiones
            </span>

            {/* Titular Completo */}
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight">
              Tu Propia Tienda Online y Menú QR,{' '}
              <span className="bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
                sin regalar tu margen a terceros
              </span>
            </h2>

            {/* Explicación 0% comisiones */}
            <p className="mt-5 text-base sm:text-lg text-neutral-300 leading-relaxed">
              Las plataformas tradicionales cobran hasta el 28% de cada plato que vendes. Con tu carta digital Komi, tus clientes piden directo desde la mesa o por WhatsApp y el 100% del dinero entra a tu cuenta bancaria o Yape sin intermediarios.
            </p>

            {/* Los 3 Checks con viñetas estilizadas */}
            <div className="mt-8 space-y-4 w-full">
              <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-neutral-900/40 border border-white/5 backdrop-blur-sm">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">0% Comisiones por Pedido</h3>
                  <p className="text-xs text-neutral-400 mt-0.5 leading-relaxed">
                    La ganancia íntegra va a tu negocio. Sin costos por transacción ni comisiones sorpresa.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-neutral-900/40 border border-white/5 backdrop-blur-sm">
                <div className="w-9 h-9 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 shrink-0 mt-0.5">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Envío a Cocina al Instante (KDS)</h3>
                  <p className="text-xs text-neutral-400 mt-0.5 leading-relaxed">
                    El cliente escanea el QR en mesa o pide delivery web y la comanda timbra de inmediato en la pantalla de cocina.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-neutral-900/40 border border-white/5 backdrop-blur-sm">
                <div className="w-9 h-9 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 shrink-0 mt-0.5">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Cobro Directo con Yape, Plin y POS</h3>
                  <p className="text-xs text-neutral-400 mt-0.5 leading-relaxed">
                    Tus comensales pagan con su billetera digital favorita mostrando constancia o contra entrega.
                  </p>
                </div>
              </div>
            </div>

            {/* Botones de Acción */}
            <div className="mt-8 flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
              <Link
                href="/register"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 py-3.5 px-8 rounded-xl font-bold text-sm text-neutral-950 bg-gradient-to-r from-emerald-400 to-teal-300 hover:brightness-110 shadow-lg shadow-emerald-500/20 transition-all group active:scale-[0.99]"
              >
                <span>Crear Mi Menú QR Gratis</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
              <Link
                href="/t/el-rincon-criollo"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl font-medium text-sm text-neutral-200 bg-neutral-900 hover:bg-neutral-850 border border-white/10 transition-all hover:text-white active:scale-[0.99]"
              >
                <Store className="w-4 h-4 text-emerald-400" />
                <span>Probar Carta Demo en Vivo</span>
              </Link>
            </div>

          </div>

          {/* ================= COLUMNA DERECHA: SHOWCASE INTERACTIVO CON TABS ================= */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center relative w-full">
            {/* Halo de luz esmeralda */}
            <div className="absolute -inset-6 bg-emerald-500/15 blur-3xl -z-10 rounded-full pointer-events-none" />

            {/* Selector de Vista interactivo (Tabs pastilla) */}
            <div className="inline-flex items-center p-1 rounded-full bg-neutral-900 border border-neutral-800 mb-6 shadow-inner z-10 max-w-full">
              <button
                type="button"
                onClick={() => setViewMode('desktop')}
                className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  viewMode === 'desktop'
                    ? 'bg-emerald-500 text-neutral-950 shadow-md font-bold'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Modo Escritorio / PC</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('mobile')}
                className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                  viewMode === 'mobile'
                    ? 'bg-emerald-500 text-neutral-950 shadow-md font-bold'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Modo Móvil / Celular</span>
              </button>
            </div>

            {/* CONTENIDO 1: MODO ESCRITORIO (Ventana Navegador Panorámica) */}
            {viewMode === 'desktop' && (
              <div className="w-full rounded-2xl border border-white/10 bg-neutral-900/90 overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-xl transition-all">
                {/* Barra de Ventana tipo Navegador macOS */}
                <div className="flex items-center justify-between px-3 sm:px-3.5 py-2 sm:py-2.5 bg-neutral-900 border-b border-neutral-800">
                  <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80 shrink-0" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80 shrink-0" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 shrink-0" />
                    <div className="flex items-center gap-1.5 ml-1 sm:ml-2 px-2 sm:px-2.5 py-0.5 rounded-md bg-neutral-950 border border-neutral-800 text-[10px] sm:text-[11px] font-mono text-neutral-300 truncate max-w-[150px] sm:max-w-none">
                      <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span className="hidden sm:inline">https://</span>
                      <span className="truncate">tutienda.komi.pe/carta</span>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] sm:text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    En Vivo
                  </span>
                </div>

                {/* Video Desktop */}
                <div className="relative aspect-video w-full bg-black select-none" onContextMenu={(e) => e.preventDefault()}>
                  <LazyVideo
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
                    className="w-full h-full object-cover block pointer-events-none"
                  />
                </div>
              </div>
            )}

            {/* CONTENIDO 2: MODO CELULAR (Smartphone vertical 9:19) */}
            {viewMode === 'mobile' && (
              <div className="relative w-full max-w-[270px] sm:max-w-[290px] rounded-[36px] p-2.5 bg-gradient-to-b from-neutral-800 via-neutral-900 to-neutral-950 border border-white/15 shadow-[0_25px_60px_rgba(0,0,0,0.9)] backdrop-blur-xl transition-all">
                {/* Notch / Isla superior */}
                <div className="absolute top-4 left-1/2 -translate-x-1/2 w-20 h-4 bg-black/90 rounded-full z-20 border border-neutral-800 flex items-center justify-center">
                  <span className="w-2 h-2 rounded-full bg-neutral-700" />
                </div>

                {/* Pantalla del Celular */}
                <div 
                  className="relative aspect-[460/853] w-full rounded-[28px] overflow-hidden bg-black select-none border border-neutral-800/80" 
                  onContextMenu={(e) => e.preventDefault()}
                >
                  <LazyVideo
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
                    className="w-full h-full object-cover block pointer-events-none"
                  />

                  {/* Badge Flotante superior */}
                  <div className="absolute top-8 left-3 right-3 z-10 flex items-center justify-between pointer-events-none">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-black/75 text-emerald-400 border border-emerald-500/30 backdrop-blur-md shadow-md">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Carta QR en Mesa
                    </span>
                    <span className="text-[10px] font-mono text-neutral-300 bg-black/60 px-2 py-0.5 rounded-md border border-white/10 backdrop-blur-md">
                      tutienda.pe
                    </span>
                  </div>

                  {/* Gradiente inferior */}
                  <div className="absolute inset-x-0 bottom-0 p-4 pt-12 bg-gradient-to-t from-black via-black/80 to-transparent flex flex-col pointer-events-none">
                    <p className="text-xs font-bold text-white">Pedidos Delivery & Mesa</p>
                    <p className="text-[11px] text-neutral-400">Directo al WhatsApp de tu restaurante</p>
                  </div>
                </div>
              </div>
            )}

          </div>

        </div>
      </div>
    </section>
  );
}
