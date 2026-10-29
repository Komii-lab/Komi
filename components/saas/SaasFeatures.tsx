"use client";

import React, { useState, useEffect, useRef } from 'react';
import { Smartphone, QrCode, ShieldCheck, TrendingUp, Zap } from 'lucide-react';

export default function SaasFeatures() {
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

  return (
    <section id="modulos" className="py-24 bg-neutral-950 relative overflow-hidden">
      {/* Halo radial difuso naranja/ámbar para atmósfera y profundidad */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[500px] bg-gradient-to-b from-orange-600/15 via-amber-500/10 to-transparent blur-[140px] pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Cabecera de la sección */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-xs uppercase tracking-widest text-orange-400 font-semibold px-3 py-1 rounded-full bg-orange-950/40 border border-orange-500/20">
            Flujo Operativo Completo
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white">
            Todo lo que necesitas para operar,{' '}
            <span className="bg-gradient-to-r from-orange-400 to-amber-400 bg-clip-text text-transparent">
              en un solo lugar
            </span>
          </h2>
          <p className="mt-4 text-base sm:text-lg text-neutral-400">
            Elimina comandas perdidas, errores de cobro y retrasos en cocina conectando todos los puntos clave de tu restaurante.
          </p>
        </div>

        {/* Bento Grid Asimétrico con Iluminación Superior y Elevación */}
        <div
          ref={containerRef}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6"
        >
          
          {/* Tarjeta 1 (Protagónica - Doble ancho / 7 columnas): Comandero + KDS */}
          <div
            style={{ transitionDelay: isVisible ? '0ms' : '0ms' }}
            className={`group md:col-span-2 lg:col-span-7 bg-gradient-to-b from-neutral-900/60 to-neutral-950/80 border border-white/10 border-t border-white/15 hover:border-orange-500/40 hover:border-t-orange-400/50 hover:shadow-[0_0_30px_rgba(234,88,12,0.12),0_15px_35px_-10px_rgba(0,0,0,0.85)] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.1)] rounded-2xl p-6 sm:p-8 backdrop-blur-sm transition-all duration-500 ease-out hover:-translate-y-0.5 flex flex-col justify-between ${
              isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 mb-6 group-hover:scale-105 transition-transform duration-300">
                <Smartphone className="w-6 h-6" />
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-white mb-2">
                Comandero Móvil y Cocina KDS en Tiempo Real
              </h3>
              <p className="text-neutral-400 text-sm sm:text-base leading-relaxed">
                Tus mozos toman pedidos desde cualquier smartphone. La comanda impacta la pantalla del chef al instante, eliminando papelitos, confusiones y retrasos.
              </p>
            </div>
            
            {/* Visualización interna tipo UI de comanda */}
            <div className="mt-6 p-4 rounded-xl bg-black/50 border border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="text-xs font-mono text-neutral-300 truncate">Mesa 4 • Broaster + Inca Kola 1.5L</span>
              </div>
              <span className="text-xs px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-400 font-semibold border border-emerald-500/30 shrink-0 self-start sm:self-auto">
                En Preparación (1m 12s)
              </span>
            </div>
          </div>

          {/* Tarjeta 2 (5 columnas): Menú QR & Delivery 0% */}
          <div
            style={{ transitionDelay: isVisible ? '80ms' : '0ms' }}
            className={`group md:col-span-2 lg:col-span-5 bg-gradient-to-b from-neutral-900/60 to-neutral-950/80 border border-white/10 border-t border-white/15 hover:border-orange-500/40 hover:border-t-orange-400/50 hover:shadow-[0_0_30px_rgba(234,88,12,0.12),0_15px_35px_-10px_rgba(0,0,0,0.85)] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.1)] rounded-2xl p-6 sm:p-8 backdrop-blur-sm transition-all duration-500 ease-out hover:-translate-y-0.5 flex flex-col justify-between ${
              isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <div>
              <div className="w-12 h-12 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 mb-6 group-hover:scale-105 transition-transform duration-300">
                <QrCode className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">
                Menú QR y Pedidos al 0% Comisión
              </h3>
              <p className="text-neutral-400 text-sm leading-relaxed">
                Tus clientes ordenan desde la mesa o piden delivery directo a tu WhatsApp. Conserva el 100% de tus ventas sin ceder comisiones a terceros.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-neutral-800 flex justify-between items-center text-xs text-neutral-400">
              <span>Ahorro por pedido:</span>
              <span className="text-emerald-400 font-bold font-mono">0% comisiones</span>
            </div>
          </div>

          {/* Tarjeta 3 (4 columnas): Caja & Arqueo Ciego */}
          <div
            style={{ transitionDelay: isVisible ? '160ms' : '0ms' }}
            className={`group md:col-span-1 lg:col-span-4 bg-gradient-to-b from-neutral-900/60 to-neutral-950/80 border border-white/10 border-t border-white/15 hover:border-orange-500/40 hover:border-t-orange-400/50 hover:shadow-[0_0_30px_rgba(234,88,12,0.12),0_15px_35px_-10px_rgba(0,0,0,0.85)] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.1)] rounded-2xl p-6 sm:p-8 backdrop-blur-sm transition-all duration-500 ease-out hover:-translate-y-0.5 ${
              isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <div className="w-12 h-12 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 mb-6 group-hover:scale-105 transition-transform duration-300">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">
              Caja Blindada y Cierre Ciego
            </h3>
            <p className="text-neutral-400 text-sm leading-relaxed">
              Arqueos exactos con separación de efectivo, transferencias y tarjetas para evitar descuadres o fugas al cierre del turno.
            </p>
          </div>

          {/* Tarjeta 4 (4 columnas): Control de Stock & Merma */}
          <div
            style={{ transitionDelay: isVisible ? '240ms' : '0ms' }}
            className={`group md:col-span-1 lg:col-span-4 bg-gradient-to-b from-neutral-900/60 to-neutral-950/80 border border-white/10 border-t border-white/15 hover:border-orange-500/40 hover:border-t-orange-400/50 hover:shadow-[0_0_30px_rgba(234,88,12,0.12),0_15px_35px_-10px_rgba(0,0,0,0.85)] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.1)] rounded-2xl p-6 sm:p-8 backdrop-blur-sm transition-all duration-500 ease-out hover:-translate-y-0.5 ${
              isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <div className="w-12 h-12 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 mb-6 group-hover:scale-105 transition-transform duration-300">
              <Zap className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">
              Descargo de Insumos Automático
            </h3>
            <p className="text-neutral-400 text-sm leading-relaxed">
              Cada plato vendido descuenta sus insumos en cocina. Notificaciones oportunas antes de que se agote un producto clave.
            </p>
          </div>

          {/* Tarjeta 5 (4 columnas): Reportes & Métricas */}
          <div
            style={{ transitionDelay: isVisible ? '320ms' : '0ms' }}
            className={`group md:col-span-2 lg:col-span-4 bg-gradient-to-b from-neutral-900/60 to-neutral-950/80 border border-white/10 border-t border-white/15 hover:border-orange-500/40 hover:border-t-orange-400/50 hover:shadow-[0_0_30px_rgba(234,88,12,0.12),0_15px_35px_-10px_rgba(0,0,0,0.85)] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.7),inset_0_1px_0_0_rgba(255,255,255,0.1)] rounded-2xl p-6 sm:p-8 backdrop-blur-sm transition-all duration-500 ease-out hover:-translate-y-0.5 ${
              isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <div className="w-12 h-12 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 mb-6 group-hover:scale-105 transition-transform duration-300">
              <TrendingUp className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">
              Métricas de Venta y Margen
            </h3>
            <p className="text-neutral-400 text-sm leading-relaxed">
              Horas pico, rotación de mesas y platos con mayor rentabilidad accesibles en vivo desde tu teléfono.
            </p>
          </div>

        </div>
      </div>
    </section>
  );
}
