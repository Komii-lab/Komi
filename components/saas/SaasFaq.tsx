"use client";
import { useState, useRef, useEffect } from "react";
import { ChevronDown, HelpCircle, Volume2, VolumeX, Sparkles, Smartphone } from "lucide-react";
import LazyVideo from "@/components/shared/LazyVideo";

export default function SaasFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = true;
      videoRef.current.play().catch(() => {});
    }
  }, []);

  const toggleSound = () => {
    if (videoRef.current) {
      const nextMuted = !videoRef.current.muted;
      videoRef.current.muted = nextMuted;
      setIsMuted(nextMuted);
    }
  };

  const faqs = [
    {
      q: "¿Qué pasa si se corta el internet en pleno servicio?",
      a: "Tu operación no se detiene. Komi cuenta con arquitectura offline-first con sincronización automática en segundo plano: los mozos pueden seguir enviando comandas y registrando pedidos en red local interna o mediante datos móviles (4G/5G). En cuanto el internet regresa, todos los datos se consolidan en la nube en menos de 1 segundo sin perder ninguna orden."
    },
    {
      q: "¿Necesito comprar impresoras o pantallas especiales?",
      a: "No, cero inversión forzosa. Komi corre en cualquier navegador de smartphones, tablets o laptops que tu equipo ya tenga. Si ya posees impresoras térmicas de tickets (USB, Bluetooth o de red), el sistema se conecta a ellas directamente; si prefieres cero papel, la pantalla KDS reemplaza las impresoras al 100%."
    },
    {
      q: "¿Cómo funciona la carta QR y el cobro con Yape o Plin?",
      a: "Tus clientes escanean el código QR en la mesa o entran a tu enlace de delivery. Seleccionan sus platos y pagan directamente enviando dinero a tu número o QR de Yape/Plin configurado en el panel. El dinero entra directo a tu cuenta bancaria sin retenciones ni comisiones de intermediarios."
    },
    {
      q: "¿Puedo manejar más de un restaurante o varias sucursales?",
      a: "Sí. La plataforma está construida con arquitectura multi-tenant. Con el plan Enterprise puedes gestionar múltiples locales bajo una misma cuenta, ver reportes consolidados y comparar el rendimiento de cada sede."
    },
    {
      q: "¿Cómo acceden los meseros y el personal de cocina?",
      a: "El personal ingresa con su número de DNI o credenciales individuales asignadas por el administrador. Cada perfil tiene permisos estrictos: los meseros solo toman pedidos de sus mesas y no pueden borrar comandas sin autorización; los cocineros solo ven la cola de pedidos en preparación."
    },
    {
      q: "¿Cómo inicio a operar mi restaurante con Komi?",
      a: "Te registras en minutos, configuras tu carta digital y asignas tus mesas o zonas de delivery. Nuestro equipo te asiste en la migración de tus platos y la capacitación de tu personal para que comiences a atender pedidos el mismo día sin fricciones."
    }
  ];

  return (
    <section id="faq" className="scroll-mt-24 sm:scroll-mt-28 py-16 sm:py-24 bg-neutral-950 relative overflow-hidden">
      {/* Resplandores de fondo */}
      <div className="absolute top-1/3 left-1/4 w-[500px] h-[350px] bg-orange-500/5 blur-[120px] pointer-events-none rounded-full" />
      <div className="absolute bottom-10 right-1/4 w-[400px] h-[300px] bg-amber-500/5 blur-[100px] pointer-events-none rounded-full" />

      <div className="max-w-[1360px] 2xl:max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Encabezado */}
        <div className="text-center space-y-4 mb-12 sm:mb-16 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-neutral-900 border border-neutral-800 text-xs font-semibold text-neutral-300 shadow-sm">
            <HelpCircle className="w-3.5 h-3.5 text-orange-400" />
            <span>Resolvemos tus Dudas</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-heading font-black text-white tracking-tight">
            Preguntas Frecuentes
          </h2>
          <p className="text-sm sm:text-base text-neutral-400 max-w-2xl mx-auto leading-relaxed">
            Todo lo que necesitas saber antes de implementar el sistema en tu restaurante.
          </p>
        </div>

        {/* Grid: Acordeón a la izquierda | Video Vertical a la derecha */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* ================= COLUMNA ACORDEÓN ================= */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-3">
            {faqs.map((faq, index) => {
              const isOpen = openIndex === index;
              return (
                <div
                  key={index}
                  className="bg-neutral-900/60 border border-neutral-800/90 hover:border-neutral-700/80 rounded-2xl overflow-hidden transition-all duration-200"
                >
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                    className="w-full flex items-center justify-between p-4 sm:p-5 text-left hover:bg-neutral-800/40 transition-colors cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-bold text-white pr-4">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-neutral-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-orange-400" : ""
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-5 sm:px-5 sm:pb-6 text-xs sm:text-sm text-neutral-300 leading-relaxed border-t border-neutral-800/60 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ================= COLUMNA VIDEO VERTICAL ================= */}
          <div className="lg:col-span-5 xl:col-span-4 flex flex-col items-center justify-center">
            <div className="relative w-full max-w-[270px] sm:max-w-[310px] mx-auto">
              
              {/* Resplandor suave detrás del video */}
              <div className="absolute -inset-2 bg-gradient-to-tr from-orange-500/15 via-amber-500/10 to-transparent blur-2xl -z-10 rounded-3xl" />

              {/* Contenedor del Video Vertical */}
              <div 
                className="w-full rounded-3xl overflow-hidden shadow-2xl border border-neutral-800 bg-neutral-950 relative select-none"
                onContextMenu={(e) => e.preventDefault()}
              >
                {/* Pill superior */}
                <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between pointer-events-none">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-950/80 backdrop-blur-md border border-neutral-800 text-[11px] font-bold text-white shadow-md">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Komi en Vivo</span>
                  </span>

                  {/* Botón flotante para activar / silenciar audio */}
                  <button
                    type="button"
                    onClick={toggleSound}
                    className="w-7 h-7 rounded-full bg-neutral-950/80 backdrop-blur-md border border-neutral-800 text-neutral-300 hover:text-white flex items-center justify-center transition-all shadow-md pointer-events-auto cursor-pointer"
                    title={isMuted ? "Activar audio" : "Silenciar audio"}
                  >
                    {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                  </button>
                </div>

                {/* Video Vertical 9:16 con reproducción continua sin controles */}
                <LazyVideo
                  ref={videoRef}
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
                  className="w-full h-auto aspect-[9/16] object-cover block pointer-events-none"
                />

                {/* Gradiente sutil inferior */}
                <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-neutral-950/90 to-transparent pointer-events-none" />
              </div>

              {/* Tarjeta descriptiva debajo del video */}
              <div className="mt-3.5 p-3 rounded-2xl bg-neutral-900/60 border border-neutral-800/80 text-center">
                <p className="text-xs text-neutral-300 font-medium leading-snug flex items-center justify-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                  <span>Demostración de pedidos y comandas en tiempo real</span>
                </p>
              </div>

            </div>
          </div>

        </div>

      </div>
    </section>
  );
}
