'use client';

import React, { useState } from 'react';
import { ChevronDown, HelpCircle, MessageCircle } from 'lucide-react';
import LazyVideo from '@/components/shared/LazyVideo';

interface FaqItem {
  question: string;
  answer: string;
}

const FAQS: FaqItem[] = [
  {
    question: '¿Qué pasa si se corta el internet en pleno servicio?',
    answer:
      'Tu operación no se detiene. Komi cuenta con arquitectura offline-first con sincronización automática en segundo plano: los mozos pueden seguir enviando comandas y registrando pedidos en red local interna o mediante datos móviles (4G/5G). En cuanto el internet regresa, todos los datos se consolidan en la nube en menos de 1 segundo sin perder ninguna orden.',
  },
  {
    question: '¿Necesito comprar impresoras o pantallas especiales?',
    answer:
      'No. Komi funciona directamente desde cualquier smartphone, tablet o computadora que ya tengas en el local. Para tickets físicos, se conecta con cualquier ticketera térmica estándar USB, Bluetooth o de red.',
  },
  {
    question: '¿Cómo funciona la carta QR y el cobro con Yape o Plin?',
    answer:
      'Cada mesa cuenta con su propio QR dinámico. El cliente escanea, selecciona sus platos y puede pagar al instante mostrando la constancia digital o pidiendo la cuenta en mesa al mozo. Todo sin pagar comisiones por transacción a plataformas intermediarias.',
  },
  {
    question: '¿Puedo manejar más de un restaurante o varias sucursales?',
    answer:
      'Sí. Desde el panel Super Admin centralizado puedes ver las ventas consolidadas en tiempo real, transferir stock entre locales y auditar cada sucursal de manera independiente.',
  },
  {
    question: '¿Cómo acceden los meseros y el personal de cocina?',
    answer:
      'Mediante un PIN de 4 dígitos ultra rápido o escaneando un código QR asignado a su turno. Cada rol tiene permisos estrictos: el chef solo ve órdenes de cocina, el mozo comanda y solo el administrador accede a caja y finanzas.',
  },
  {
    question: '¿Cómo inicio a operar mi restaurante con Komi?',
    answer:
      'El registro toma menos de 2 minutos. Cargas tus productos o nos envías tu menú actual por WhatsApp y nuestro equipo te asiste en la configuración sin costos adicionales.',
  },
];

export default function SaasFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleFaq = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section id="faq" className="py-24 bg-neutral-950 relative overflow-hidden">
      {/* Halo de luz difuso ámbar/naranja */}
      <div className="absolute top-1/2 right-1/4 -translate-y-1/2 w-[600px] h-[450px] bg-orange-600/10 blur-[150px] pointer-events-none -z-10" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Cabecera */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-orange-400 font-semibold px-3 py-1 rounded-full bg-orange-950/40 border border-orange-500/20">
            <HelpCircle className="w-3.5 h-3.5" />
            Resolvemos tus Dudas
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white">
            Preguntas Frecuentes
          </h2>
          <p className="mt-4 text-base sm:text-lg text-neutral-400">
            Todo lo que necesitas saber antes de implementar el sistema en tu restaurante.
          </p>
        </div>

        {/* Layout en 2 Columnas (7 cols acordeón + 5 cols Video interactivo) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center max-w-6xl mx-auto">
          
          {/* Acordeón de FAQs */}
          <div className="lg:col-span-7 space-y-3.5">
            {FAQS.map((faq, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={idx}
                  className={`rounded-2xl transition-all duration-200 border ${
                    isOpen
                      ? 'bg-neutral-900/80 border-orange-500/40 shadow-[0_4px_20px_rgba(234,88,12,0.08)]'
                      : 'bg-neutral-900/30 border-white/5 hover:border-white/15'
                  }`}
                >
                  <button
                    onClick={() => toggleFaq(idx)}
                    className="w-full text-left px-6 py-5 flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-semibold text-white">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-neutral-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-orange-400' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-6 pb-6 pt-1 text-xs sm:text-sm text-neutral-300 leading-relaxed border-t border-neutral-800/60 mt-1">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Columna Derecha: El Video estilizado como Smartphone Flotante */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="relative w-full max-w-[320px] rounded-[32px] p-2 bg-gradient-to-b from-neutral-800 via-neutral-900 to-black border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-xl group">
              
              {/* Notch / Indicador superior */}
              <div className="absolute top-4 left-1/2 -translate-x-1/2 w-20 h-4 bg-black/80 rounded-full z-20 border border-neutral-800 flex items-center justify-center">
                <span className="w-2 h-2 rounded-full bg-neutral-700" />
              </div>

              {/* Contenedor del Video en Loop con archivo real */}
              <div className="relative aspect-[9/16] w-full rounded-[24px] overflow-hidden bg-black select-none" onContextMenu={(e) => e.preventDefault()}>
                <LazyVideo
                  src="/Videoherovertical.mp4"
                  poster="/Videoherovertical-poster.webp"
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

                {/* Badge flotante elegante dentro del video */}
                <div className="absolute top-8 left-4 right-4 z-10 flex items-center justify-between pointer-events-none">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-black/60 text-emerald-400 border border-emerald-500/30 backdrop-blur-md">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Komi en Salón
                  </span>
                </div>

                {/* Pie del Video con gradiente de lectura */}
                <div className="absolute inset-x-0 bottom-0 p-4 pt-12 bg-gradient-to-t from-black via-black/70 to-transparent flex flex-col pointer-events-none">
                  <p className="text-xs font-semibold text-white">Demostración en Vivo</p>
                  <p className="text-[11px] text-neutral-400">De la mesa a la cocina en 2 segundos</p>
                </div>
              </div>

            </div>

            {/* Enlace directo a WhatsApp debajo del video */}
            <a
              href="https://wa.me/51983495868?text=Hola,%20quiero%20hacer%20una%20consulta%20sobre%20el%20sistema%20Komi"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 text-xs text-neutral-400 hover:text-orange-400 transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              <span>¿Otra duda? Pregúntale a un asesor por WhatsApp</span>
            </a>
          </div>

        </div>

      </div>
    </section>
  );
}
