'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, MessageCircle, ShieldCheck } from 'lucide-react';
import { pushEvent } from '@/lib/analytics';

export default function SaasCta() {
  return (
    <section className="py-20 bg-neutral-950 relative overflow-hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Contenedor Dark Premium con halo y bordes en degradado */}
        <div className="relative rounded-3xl border-2 border-orange-500/30 bg-gradient-to-b from-neutral-900/90 via-neutral-900/60 to-black p-8 sm:p-14 text-center overflow-hidden shadow-[0_20px_60px_rgba(234,88,12,0.12)]">
          
          {/* Halo difuso interno */}
          <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-[500px] h-[250px] bg-orange-500/20 blur-[100px] pointer-events-none" />

          {/* Badge */}
          <div className="inline-flex items-center px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-orange-400 bg-orange-950/60 border border-orange-500/30 rounded-full mb-6">
            Empieza Hoy Mismo
          </div>

          {/* Titular */}
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight max-w-3xl mx-auto leading-tight">
            ¿Listo para modernizar tu restaurante y{' '}
            <span className="bg-gradient-to-r from-orange-400 to-amber-300 bg-clip-text text-transparent">
              recuperar tu margen?
            </span>
          </h2>

          <p className="mt-5 text-sm sm:text-base text-neutral-300 max-w-2xl mx-auto leading-relaxed">
            Configura tu menú digital, mesas y personal en menos de 5 minutos. Empieza a operar hoy mismo sin contratos forzosos ni comisiones por venta.
          </p>

          {/* Botones de Acción */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/register"
              onClick={() => pushEvent('cta_click', { target: 'register', location: 'footer_cta' })}
              className="relative overflow-hidden w-full sm:w-auto inline-flex items-center justify-center gap-2 py-3.5 px-8 rounded-xl font-bold text-sm text-neutral-950 bg-gradient-to-r from-orange-400 via-amber-400 to-orange-500 hover:brightness-110 shadow-lg shadow-orange-500/25 transition-all group active:scale-[0.99]"
            >
              {/* Shimmer diagonal sweep en hover */}
              <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none -skew-x-12" />
              <span className="relative z-10">Comenzar Ahora con Komi</span>
              <ArrowRight className="w-4 h-4 relative z-10 transition-transform group-hover:translate-x-1" />
            </Link>

            <a
              href="https://wa.me/51983495868?text=Hola,%20quiero%20hablar%20con%20un%20asesor%20sobre%20Komi"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => pushEvent('contact_click', { channel: 'whatsapp', location: 'footer_cta' })}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl font-semibold text-sm text-white bg-neutral-800/80 hover:bg-neutral-800 border border-white/10 transition-all active:scale-[0.99]"
            >
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              <span>Hablar con un Asesor por WhatsApp</span>
            </a>
          </div>

          {/* Micro-garantías */}
          <div className="mt-8 pt-6 border-t border-neutral-800/80 flex flex-wrap justify-center gap-6 text-xs text-neutral-400">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-orange-400" />
              14 días de prueba completa
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-orange-400" />
              Sin tarjeta de crédito requerida
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-orange-400" />
              Cancela cuando quieras con un clic
            </span>
          </div>

        </div>

      </div>
    </section>
  );
}
