"use client";

import React from 'react';
import { Smartphone, QrCode, ShieldCheck, TrendingUp, Zap } from 'lucide-react';

export default function SaasFeatures() {
  return (
    <section id="modulos" className="py-24 bg-neutral-950 relative overflow-hidden">
      {/* Halo de luz sutil en el fondo */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[400px] bg-orange-600/10 blur-[140px] pointer-events-none -z-10" />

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

        {/* Bento Grid Asimétrico */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6">
          
          {/* Tarjeta 1 (Protagónica - Doble ancho / 7 columnas): Comandero + KDS */}
          <div className="md:col-span-2 lg:col-span-7 bg-neutral-900/40 border border-white/10 hover:border-orange-500/30 rounded-2xl p-6 sm:p-8 backdrop-blur-sm transition-all flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 mb-6">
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
          <div className="md:col-span-2 lg:col-span-5 bg-neutral-900/40 border border-white/10 hover:border-orange-500/30 rounded-2xl p-6 sm:p-8 backdrop-blur-sm transition-all flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 mb-6">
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
          <div className="md:col-span-1 lg:col-span-4 bg-neutral-900/40 border border-white/10 hover:border-orange-500/30 rounded-2xl p-6 sm:p-8 backdrop-blur-sm transition-all">
            <div className="w-12 h-12 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 mb-6">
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
          <div className="md:col-span-1 lg:col-span-4 bg-neutral-900/40 border border-white/10 hover:border-orange-500/30 rounded-2xl p-6 sm:p-8 backdrop-blur-sm transition-all">
            <div className="w-12 h-12 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 mb-6">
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
          <div className="md:col-span-2 lg:col-span-4 bg-neutral-900/40 border border-white/10 hover:border-orange-500/30 rounded-2xl p-6 sm:p-8 backdrop-blur-sm transition-all">
            <div className="w-12 h-12 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 mb-6">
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
