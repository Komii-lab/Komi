"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import LazyVideo from "@/components/shared/LazyVideo";
import { pushEvent } from "@/lib/analytics";
import { 
  Smartphone, 
  ChefHat, 
  Store, 
  BarChart3, 
  ArrowRight, 
  Volume2, 
  VolumeX, 
  CheckCircle2, 
  Check,
  Clock, 
  ChevronRight 
} from "lucide-react";

export default function SaasHero() {
  const [activeTab, setActiveTab] = useState<'waiter' | 'chef' | 'menu' | 'owner'>('waiter');

  // Video State
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [currentStep, setCurrentStep] = useState<number>(1);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => {
      const cur = video.currentTime;

      // El software interactivo ocurre entre 0s y 9.1s.
      // Si llega a 9.1s (inicio de la placa fija con texto), reinicia en bucle continuo a 0s.
      if (cur >= 9.1) {
        video.currentTime = 0;
        video.play().catch(() => {});
        setCurrentStep(1);
        return;
      }

      if (cur < 4) {
        setCurrentStep(1);
      } else if (cur < 7.4) {
        setCurrentStep(2);
      } else {
        setCurrentStep(3);
      }
    };

    const handleEnded = () => {
      if (videoRef.current) {
        videoRef.current.currentTime = 0;
        videoRef.current.play().catch(() => {});
        setCurrentStep(1);
      }
    };

    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("ended", handleEnded);

    return () => {
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("ended", handleEnded);
    };
  }, []);

  const toggleMute = () => {
    if (!videoRef.current) return;
    const nextMuted = !isMuted;
    videoRef.current.muted = nextMuted;
    setIsMuted(nextMuted);
  };

  const jumpToStep = (stepNumber: number) => {
    if (!videoRef.current) return;
    if (stepNumber === 1) videoRef.current.currentTime = 0;
    else if (stepNumber === 2) videoRef.current.currentTime = 4;
    else if (stepNumber === 3) videoRef.current.currentTime = 7.4;
    videoRef.current.play().catch(() => {});
  };

  return (
    <section className="relative overflow-hidden bg-[#0A0A0A] py-20 lg:py-28">
      {/* Glow / Halo de luz desenfocado detrás de la sección interactiva */}
      <div className="pointer-events-none absolute top-1/2 right-0 -translate-y-1/2 translate-x-1/4 w-[600px] h-[600px] bg-gradient-to-tr from-orange-600/20 to-amber-500/10 blur-[130px] rounded-full -z-10" />

      {/* Grid sutil de fondo con máscara radial */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] -z-10 pointer-events-none" />

      <div className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* COMPOSICIÓN HERO SUPERIOR EN 2 COLUMNAS (ALTO APROVECHAMIENTO DE ANCHO) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 xl:gap-12 items-center">
          
          {/* COLUMNA IZQUIERDA: COPYWRITING DE ALTO IMPACTO (6 COLUMNAS EN LG) */}
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6 text-left">
            {/* Tag superior */}
            <span className="inline-flex items-center gap-2 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-orange-400 bg-orange-950/40 border border-orange-500/20 rounded-full w-fit">
              <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse" />
              SISTEMA OPERATIVO Y COMANDERO INTELIGENTE
            </span>

            {/* H1 con gradiente limpio y max-w-2xl para lectura fluida */}
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.15]">
              El Sistema Operativo para Restaurantes que{" "}
              <span className="bg-gradient-to-r from-orange-400 via-amber-400 to-orange-500 bg-clip-text text-transparent">
                Acelera tu Cocina y Elimina el Caos
              </span>
            </h1>

            {/* Frase de impacto y beneficios escaneables (Checkmarks CRO) */}
            <p className="mt-4 text-base sm:text-lg text-neutral-200 font-medium leading-relaxed">
              El sistema en la nube que conecta tus mozos, cocina y caja desde cualquier celular o tablet.
            </p>

            <ul className="mt-4 space-y-2.5 text-sm sm:text-base text-neutral-300">
              <li className="flex items-start gap-2.5">
                <span className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-orange-500/20 text-orange-400">
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
                <span>
                  <strong className="text-white font-semibold">Comandas directas:</strong> de la mesa a la cocina en 2 segundos, sin papelitos.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-orange-500/20 text-orange-400">
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
                <span>
                  <strong className="text-white font-semibold">Caja blindada:</strong> arqueo ciego y cobros sin descuadres al final del turno.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-orange-500/20 text-orange-400">
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
                <span>
                  <strong className="text-white font-semibold">Delivery propio:</strong> pedidos por QR y WhatsApp con 0% de comisiones.
                </span>
              </li>
            </ul>

            {/* Botones de acción CTA */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-2">
              <a
                href="https://wa.me/51983495868?text=Hola,%20deseo%20pedir%20una%20demo%20por%20WhatsApp%20de%20Komi%20para%20mi%20restaurante"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => pushEvent('contact_click', { channel: 'whatsapp', location: 'hero' })}
                className="relative overflow-hidden group flex items-center justify-center gap-3 bg-gradient-to-r from-orange-500 to-amber-600 hover:brightness-110 shadow-lg shadow-orange-500/25 rounded-xl px-6 py-3.5 font-medium text-white transition-all hover:scale-[1.01] active:scale-[0.99]"
              >
                {/* Shimmer diagonal sweep en hover */}
                <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out bg-gradient-to-r from-transparent via-white/25 to-transparent pointer-events-none -skew-x-12" />
                <Image src="/Wspicono.png" alt="WhatsApp" width={20} height={20} className="w-5 h-5 object-contain shrink-0 relative z-10" />
                <span className="relative z-10">Pedir demo por WhatsApp</span>
                <ArrowRight className="w-4 h-4 relative z-10 transition-transform group-hover:translate-x-0.5" />
              </a>

              <a
                href="#precios"
                onClick={() => pushEvent('navigation_click', { destination: 'precios', location: 'hero' })}
                className="flex items-center justify-center gap-2.5 bg-neutral-900/80 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 rounded-xl px-6 py-3.5 font-medium transition-all"
              >
                <span>Ver Precios</span>
                <ArrowRight className="w-4 h-4 text-orange-400" />
              </a>
            </div>

            {/* Badges de confianza sutiles */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-neutral-400 pt-1 pb-4 lg:pb-0">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Asesoría y demo guiada
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Activación en minutos
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                Multiplataforma
              </span>
            </div>
          </div>

          {/* COLUMNA DERECHA: VENTANA FLOTANTE DE CRISTAL (6 COLUMNAS EN LG) */}
          <div className="lg:col-span-6 xl:col-span-6 relative mt-4 lg:mt-0">
            {/* Halo radial difuso naranja/ámbar detrás del mockup para profundidad y atmósfera */}
            <div className="pointer-events-none absolute -inset-10 sm:-inset-16 bg-gradient-to-b from-orange-600/20 via-amber-500/10 to-transparent blur-[140px] rounded-full -z-10" />
            <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] sm:w-[650px] h-[450px] bg-gradient-to-b from-orange-600/15 to-transparent blur-[140px] rounded-full -z-10" />

            <div className="relative rounded-2xl border border-neutral-700/80 bg-neutral-900/60 backdrop-blur-2xl shadow-[0_20px_50px_rgba(0,0,0,0.8),0_0_40px_rgba(249,115,22,0.12)] p-2 sm:p-3 overflow-hidden">
              
              {/* Header de ventana tipo Mac / Navegador */}
              <div className="flex items-center justify-between px-3 py-2 border-b border-neutral-800/60 mb-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/80" />
                  <span className="w-2.5 h-2.5 rounded-full bg-green-500/80" />
                  <span className="text-xs text-neutral-400 font-medium ml-2">Mesa 3 • Salón Principal</span>
                </div>
                
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    En Servicio
                  </span>
                  
                  {/* Micro-botón circular translúcido de audio */}
                  <button 
                    type="button"
                    onClick={toggleMute} 
                    className="p-1.5 rounded-full bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors cursor-pointer"
                    title={isMuted ? "Activar sonido" : "Silenciar"}
                  >
                    {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-orange-400" />}
                  </button>
                </div>
              </div>

              {/* Contenedor del video */}
              <div className="relative aspect-video rounded-lg overflow-hidden bg-black group">
                <LazyVideo
                  ref={videoRef}
                  src="/Videohero.mp4"
                  poster="/Videohero-poster.webp"
                  autoPlay
                  muted={isMuted}
                  playsInline
                  className="w-full h-full object-cover select-none rounded-lg"
                />
              </div>

              {/* Stepper dinámico adaptativo: barra segmentada en móvil y tarjetas completas en tablet/desktop */}
              {/* Vista móvil: Barra de progreso segmentada continua con 3 botones táctiles */}
              <div className="grid grid-cols-3 gap-1.5 sm:hidden mt-2.5 pt-1 border-t border-neutral-800/50">
                <button
                  type="button"
                  onClick={() => jumpToStep(1)}
                  className="flex flex-col gap-1 py-1 px-1.5 text-left cursor-pointer"
                >
                  <div className={`h-1.5 w-full rounded-full transition-all ${
                    currentStep === 1 ? 'bg-orange-500 shadow-sm shadow-orange-500/50' : 'bg-neutral-800'
                  }`} />
                  <span className={`text-[10px] truncate font-medium ${
                    currentStep === 1 ? 'text-orange-400 font-bold' : 'text-neutral-400'
                  }`}>
                    1. Comandero
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => jumpToStep(2)}
                  className="flex flex-col gap-1 py-1 px-1.5 text-left cursor-pointer"
                >
                  <div className={`h-1.5 w-full rounded-full transition-all ${
                    currentStep === 2 ? 'bg-orange-500 shadow-sm shadow-orange-500/50' : 'bg-neutral-800'
                  }`} />
                  <span className={`text-[10px] truncate font-medium ${
                    currentStep === 2 ? 'text-orange-400 font-bold' : 'text-neutral-400'
                  }`}>
                    2. Cocina KDS
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => jumpToStep(3)}
                  className="flex flex-col gap-1 py-1 px-1.5 text-left cursor-pointer"
                >
                  <div className={`h-1.5 w-full rounded-full transition-all ${
                    currentStep === 3 ? 'bg-orange-500 shadow-sm shadow-orange-500/50' : 'bg-neutral-800'
                  }`} />
                  <span className={`text-[10px] truncate font-medium ${
                    currentStep === 3 ? 'text-orange-400 font-bold' : 'text-neutral-400'
                  }`}>
                    3. Despacho
                  </span>
                </button>
              </div>

              {/* Vista tablet / desktop: 3 Tarjetas interactivas con numeración */}
              <div className="hidden sm:grid sm:grid-cols-3 gap-2 mt-3">
                <button
                  type="button"
                  onClick={() => jumpToStep(1)}
                  className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                    currentStep === 1 
                      ? 'border-orange-500/80 bg-orange-500/10' 
                      : 'border-neutral-800/80 bg-neutral-900/20 hover:border-neutral-700'
                  }`}
                >
                  <span className="text-[10px] font-mono text-neutral-400">01</span>
                  <p className="text-xs font-semibold text-white">Comanda Móvil</p>
                </button>

                <button
                  type="button"
                  onClick={() => jumpToStep(2)}
                  className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                    currentStep === 2 
                      ? 'border-orange-500/80 bg-orange-500/10' 
                      : 'border-neutral-800/80 bg-neutral-900/20 hover:border-neutral-700'
                  }`}
                >
                  <span className="text-[10px] font-mono text-neutral-400">02</span>
                  <p className="text-xs font-semibold text-white">Pantalla de Cocina</p>
                </button>

                <button
                  type="button"
                  onClick={() => jumpToStep(3)}
                  className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                    currentStep === 3 
                      ? 'border-orange-500/80 bg-orange-500/10' 
                      : 'border-neutral-800/80 bg-neutral-900/20 hover:border-neutral-700'
                  }`}
                >
                  <span className="text-[10px] font-mono text-neutral-400">03</span>
                  <p className="text-xs font-semibold text-white">Despacho</p>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 4. BARRA DE MÉTRICAS FLOTANTE Y ABIERTA (DIVIDERS SUTILES) */}
        <div className="mt-16 pt-10 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 sm:divide-x divide-white/10 gap-6 sm:gap-0 max-w-6xl mx-auto">
          <div className="sm:px-6 flex flex-col text-left sm:text-center">
            <p className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight font-heading drop-shadow-sm">
              2 <span className="text-xl sm:text-2xl text-orange-400 font-bold">seg</span>
            </p>
            <p className="text-xs sm:text-sm text-neutral-400 mt-2 font-medium leading-snug">
              Comanda en cocina al instante
            </p>
          </div>

          <div className="sm:px-6 flex flex-col text-left sm:text-center">
            <p className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight font-heading drop-shadow-sm">
              0<span className="text-xl sm:text-2xl text-emerald-400 font-bold">%</span>
            </p>
            <p className="text-xs sm:text-sm text-neutral-400 mt-2 font-medium leading-snug">
              Comisiones en pedidos y delivery
            </p>
          </div>

          <div className="sm:px-6 flex flex-col text-left sm:text-center">
            <p className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight font-heading drop-shadow-sm">
              100<span className="text-xl sm:text-2xl text-amber-400 font-bold">%</span>
            </p>
            <p className="text-xs sm:text-sm text-neutral-400 mt-2 font-medium leading-snug">
              En cualquier celular o tablet
            </p>
          </div>

          <div className="sm:px-6 flex flex-col text-left sm:text-center">
            <p className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight font-heading drop-shadow-sm">
              Asesoría
            </p>
            <p className="text-xs sm:text-sm text-neutral-400 mt-2 font-medium leading-snug">
              Inducción y guía del sistema
            </p>
          </div>
        </div>

        {/* SIMULADOR INTERACTIVO DE MÓDULOS (SECCIÓN DE EXPLORACIÓN DETALLADA) */}
        <div id="simulador" className="mt-20 max-w-5xl mx-auto scroll-mt-24">
          <div className="text-center mb-8 space-y-2">
            <h3 className="text-2xl sm:text-3xl font-heading font-black text-white">
              Simulador Interactivo de Pantallas
            </h3>
            <p className="text-sm text-neutral-400 max-w-xl mx-auto">
              Haz clic en cada rol para ver cómo interactúan meseros, cocina, clientes y dueños en tiempo real.
            </p>
          </div>

          {/* Barra de pestañas adaptativa: píldora expandible en móvil, completa en desktop */}
          <div className="flex items-center gap-1.5 p-1.5 bg-neutral-900/90 border border-neutral-800 rounded-2xl max-w-4xl mx-auto shadow-2xl justify-between sm:justify-center">
            {/* 1. Comandero Mesero */}
            <button
              type="button"
              onClick={() => setActiveTab('waiter')}
              aria-label="Comandero Mesero"
              className={`flex items-center gap-2 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer shrink-0 sm:flex-1 justify-center ${
                activeTab === 'waiter'
                  ? 'flex-1 sm:flex-1 px-3 sm:px-5 bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-md'
                  : 'w-10 h-10 p-0 sm:w-auto sm:h-auto sm:px-5 text-neutral-400 hover:text-white hover:bg-neutral-800/60'
              }`}
            >
              <Smartphone className="w-4 h-4 shrink-0" />
              <span className={activeTab === 'waiter' ? 'inline' : 'hidden sm:inline'}>
                <span className="hidden sm:inline">1. </span>Mesero
              </span>
            </button>

            {/* 2. Cocina KDS */}
            <button
              type="button"
              onClick={() => setActiveTab('chef')}
              aria-label="Cocina KDS"
              className={`flex items-center gap-2 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer shrink-0 sm:flex-1 justify-center ${
                activeTab === 'chef'
                  ? 'flex-1 sm:flex-1 px-3 sm:px-5 bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-md'
                  : 'w-10 h-10 p-0 sm:w-auto sm:h-auto sm:px-5 text-neutral-400 hover:text-white hover:bg-neutral-800/60'
              }`}
            >
              <ChefHat className="w-4 h-4 shrink-0" />
              <span className={activeTab === 'chef' ? 'inline' : 'hidden sm:inline'}>
                <span className="hidden sm:inline">2. </span>Cocina KDS
              </span>
            </button>

            {/* 3. Carta QR / Delivery */}
            <button
              type="button"
              onClick={() => setActiveTab('menu')}
              aria-label="Carta QR / Delivery"
              className={`flex items-center gap-2 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer shrink-0 sm:flex-1 justify-center ${
                activeTab === 'menu'
                  ? 'flex-1 sm:flex-1 px-3 sm:px-5 bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-md'
                  : 'w-10 h-10 p-0 sm:w-auto sm:h-auto sm:px-5 text-neutral-400 hover:text-white hover:bg-neutral-800/60'
              }`}
            >
              <Store className="w-4 h-4 shrink-0" />
              <span className={activeTab === 'menu' ? 'inline' : 'hidden sm:inline'}>
                <span className="hidden sm:inline">3. </span>Carta QR
              </span>
            </button>

            {/* 4. Panel de Dueño */}
            <button
              type="button"
              onClick={() => setActiveTab('owner')}
              aria-label="Panel de Dueño"
              className={`flex items-center gap-2 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer shrink-0 sm:flex-1 justify-center ${
                activeTab === 'owner'
                  ? 'flex-1 sm:flex-1 px-3 sm:px-5 bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-md'
                  : 'w-10 h-10 p-0 sm:w-auto sm:h-auto sm:px-5 text-neutral-400 hover:text-white hover:bg-neutral-800/60'
              }`}
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              <span className={activeTab === 'owner' ? 'inline' : 'hidden sm:inline'}>
                <span className="hidden sm:inline">4. </span>Dueño
              </span>
            </button>
          </div>

          {/* Marco del visor interactivo */}
          <div className="mt-4 relative rounded-2xl bg-neutral-900 border border-neutral-800 shadow-2xl p-4 sm:p-6 lg:p-8 overflow-hidden">
            {/* Cabecera de ventana estilo browser/app */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-800 pb-4 mb-6">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-3 h-3 rounded-full bg-red-500/80 shrink-0 inline-block" />
                <span className="w-3 h-3 rounded-full bg-amber-500/80 shrink-0 inline-block" />
                <span className="w-3 h-3 rounded-full bg-emerald-500/80 shrink-0 inline-block" />
                <span className="text-xs text-neutral-400 font-mono ml-2 truncate">
                  resto-os.cloud / {activeTab}
                </span>
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-3 flex-wrap">
                <span className="text-xs text-emerald-400 flex items-center gap-1 font-medium bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-800/50 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Sincronizado en Vivo
                </span>
                <Link
                  href={
                    activeTab === 'waiter' ? '/demos?role=waiter' :
                    activeTab === 'chef' ? '/demos?role=chef' :
                    activeTab === 'menu' ? '/demos?role=store' : '/demos?role=admin'
                  }
                  className="text-xs font-semibold text-orange-400 hover:text-orange-300 flex items-center gap-1 hover:underline shrink-0"
                >
                  Abrir demo completa
                  <ChevronRight className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {/* Contenido según pestaña */}
            {activeTab === 'waiter' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-6 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-orange-500/20 text-orange-400 text-xs font-semibold">
                    <Smartphone className="w-3.5 h-3.5" />
                    Comandero Móvil para Meseros
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-heading font-black text-white">
                    Toma pedidos en mesa sin libretas ni errores
                  </h3>
                  <p className="text-sm text-neutral-300 leading-relaxed">
                    Tus mozos eligen la mesa, agregan productos con observaciones (&quot;sin cebolla&quot;, &quot;término medio&quot;) y con un toque la comanda sale disparada a cocina y barra.
                  </p>
                  <ul className="space-y-2 text-xs sm:text-sm text-neutral-300">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0" />
                      Visualización de 20+ mesas (Libres, Ocupadas, Por Cobrar).
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0" />
                      Acceso ultrarrápido con número de DNI personal.
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0" />
                      Cálculo automático de cuenta y propina.
                    </li>
                  </ul>
                  <div className="pt-2">
                    <Link
                      href="/demos?role=waiter"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white font-semibold text-sm shadow-md transition-colors"
                    >
                      <span>Probar Demo de Mesero en Vivo</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>

                <div className="md:col-span-6 bg-neutral-950 p-4 rounded-xl border border-neutral-800">
                  <div className="flex items-center justify-between mb-3 text-xs text-neutral-400 border-b border-neutral-800 pb-2">
                    <span className="font-semibold text-neutral-200">Plano de Mesas en Vivo</span>
                    <span className="text-emerald-400 font-medium">8 Ocupadas / 12 Libres</span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 text-center text-xs">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((num) => {
                      const isOccupied = [2, 3, 6, 7, 11].includes(num);
                      return (
                        <div
                          key={num}
                          className={`p-3 rounded-lg border font-bold transition-all ${
                            isOccupied
                              ? "bg-orange-500/20 border-orange-500/40 text-orange-300"
                              : "bg-neutral-900 border-neutral-800 text-neutral-300 hover:border-neutral-700"
                          }`}
                        >
                          <div className="text-[10px] text-neutral-400 font-normal">Mesa</div>
                          <div className="text-base">{num}</div>
                          <div className="text-[9px] uppercase font-semibold mt-1">
                            {isOccupied ? "Ocupada" : "Libre"}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'chef' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-6 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-emerald-500/20 text-emerald-400 text-xs font-semibold">
                    <ChefHat className="w-3.5 h-3.5" />
                    Pantalla KDS en Cocina (Kitchen Display)
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-heading font-black text-white">
                    Despacha 2x más rápido con comandas en vivo
                  </h3>
                  <p className="text-sm text-neutral-300 leading-relaxed">
                    Adiós a los papeles mojados y comandas perdidas. El equipo de cocina ve los pedidos en columnas con cronómetro y alertas visuales cuando un plato supera el tiempo estipulado.
                  </p>
                  <ul className="space-y-2 text-xs sm:text-sm text-neutral-300">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      Tickets en tiempo real clasificados por mesa o delivery.
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      Cronómetro de espera por ticket (verde / amarillo / rojo).
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      Marcar &quot;Listo para Servir&quot; con un solo toque.
                    </li>
                  </ul>
                  <div className="pt-2">
                    <Link
                      href="/demos?role=chef"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm shadow-md transition-colors"
                    >
                      <span>Probar Demo de Cocina KDS en Vivo</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>

                <div className="md:col-span-6 bg-neutral-950 p-4 rounded-xl border border-neutral-800 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {/* Ticket 1 */}
                    <div className="bg-neutral-900 border border-emerald-500/40 rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-emerald-400">Mesa 04 (Salón)</span>
                        <span className="text-neutral-400 flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3 text-emerald-400" />
                          04:12m
                        </span>
                      </div>
                      <div className="text-neutral-200 text-xs space-y-1">
                        <div className="font-semibold">1x 1/4 Pollo a la Brasa</div>
                        <div className="text-[11px] text-neutral-400 pl-2">Papas crocantes</div>
                        <div className="font-semibold">1x Alitas BBQ (x12)</div>
                        <div className="text-[11px] text-amber-300 pl-2">Salsa aparte</div>
                      </div>
                      <div className="pt-1">
                        <span className="inline-block w-full py-1 text-center bg-emerald-600/30 text-emerald-300 rounded text-[10px] font-bold">
                          EN PREPARACIÓN
                        </span>
                      </div>
                    </div>

                    {/* Ticket 2 */}
                    <div className="bg-neutral-900 border border-amber-500/40 rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-amber-400">Delivery #108</span>
                        <span className="text-amber-400 flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3" />
                          12:45m
                        </span>
                      </div>
                      <div className="text-neutral-200 text-xs space-y-1">
                        <div className="font-semibold">2x Hamburguesa Royale</div>
                        <div className="text-[11px] text-neutral-400 pl-2">Con huevo y queso</div>
                        <div className="font-semibold">1x Porción Tequeños</div>
                      </div>
                      <div className="pt-1">
                        <span className="inline-block w-full py-1 text-center bg-amber-600/30 text-amber-300 rounded text-[10px] font-bold">
                          APURAR PEDIDO
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'menu' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-6 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-sky-500/20 text-sky-400 text-xs font-semibold">
                    <Store className="w-3.5 h-3.5" />
                    Menú Digital QR y Delivery Propio
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-heading font-black text-white">
                    Vende online directamente sin comisiones abusivas
                  </h3>
                  <p className="text-sm text-neutral-300 leading-relaxed">
                    Tus comensales escanean el QR en mesa o piden a domicilio desde su celular. Integrado con pagos Yape, Plin y pedidos que caen directo a tu WhatsApp y sistema.
                  </p>
                  <ul className="space-y-2 text-xs sm:text-sm text-neutral-300">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
                      Carta visual responsive con fotos apetitosas y precios actualizados.
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
                      0% de comisiones por venta (ahorra el 25-30% de apps).
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
                      Soporte de menú criollo al mediodía y comida rápida nocturna.
                    </li>
                  </ul>
                  <div className="pt-2">
                    <Link
                      href="/t/quebravazo"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold text-sm shadow-md transition-colors"
                    >
                      <span>Probar Carta QR y Delivery en Vivo</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>

                <div className="md:col-span-6 bg-neutral-950 p-4 rounded-xl border border-neutral-800">
                  <div className="max-w-xs mx-auto bg-neutral-900 border border-neutral-800 rounded-2xl p-4 shadow-xl">
                    <div className="flex items-center justify-between border-b border-neutral-800 pb-2 mb-3">
                      <div className="text-xs font-bold text-white">Carta Digital QR</div>
                      <span className="text-[10px] bg-sky-500/20 text-sky-400 px-2 py-0.5 rounded font-mono">
                        Mesa 12
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      <div className="flex gap-3 items-center p-2 rounded-lg bg-neutral-950 border border-neutral-800/80">
                        <div className="w-12 h-12 rounded-lg bg-orange-600/30 flex items-center justify-center text-orange-400 font-bold text-xs">
                          BURGER
                        </div>
                        <div className="flex-1">
                          <p className="text-xs font-bold text-white">Bravaza Doble Queso</p>
                          <p className="text-[11px] text-neutral-400">S/ 24.90</p>
                        </div>
                        <span className="text-xs font-bold px-2 py-1 rounded bg-orange-600 text-white">+</span>
                      </div>

                      <div className="flex gap-3 items-center p-2 rounded-lg bg-neutral-950 border border-neutral-800/80">
                        <div className="w-12 h-12 rounded-lg bg-amber-600/30 flex items-center justify-center text-amber-400 font-bold text-xs">
                          POLLO
                        </div>
                        <div className="flex-1">
                          <p className="text-xs font-bold text-white">1/4 Broaster Clásico</p>
                          <p className="text-[11px] text-neutral-400">S/ 18.50</p>
                        </div>
                        <span className="text-xs font-bold px-2 py-1 rounded bg-orange-600 text-white">+</span>
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-neutral-800 flex items-center justify-between text-xs font-bold text-white">
                      <span>Total: S/ 43.40</span>
                      <span className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px]">
                        Pagar con Yape
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'owner' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                <div className="md:col-span-6 space-y-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-purple-500/20 text-purple-400 text-xs font-semibold">
                    <BarChart3 className="w-3.5 h-3.5" />
                    Panel de Control y Dueño
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-heading font-black text-white">
                    Toma decisiones con métricas reales de tu negocio
                  </h3>
                  <p className="text-sm text-neutral-300 leading-relaxed">
                    Sabe en cualquier momento desde tu teléfono cuánto estás vendiendo hoy, cuáles son tus platos más rentables, el rendimiento de tus meseros y el cierre de caja exacto.
                  </p>
                  <ul className="space-y-2 text-xs sm:text-sm text-neutral-300">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
                      Ventas en vivo discriminadas por salón, delivery y método de pago.
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
                      Cierre de caja sin descuadres ni fugas de dinero.
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-purple-400 shrink-0" />
                      Control multi-sucursal desde una sola cuenta.
                    </li>
                  </ul>
                  <div className="pt-2">
                    <Link
                      href="/demos?role=admin"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold text-sm shadow-md transition-colors"
                    >
                      <span>Probar Demo de Dueño en Vivo</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>

                <div className="md:col-span-6 bg-neutral-950 p-4 rounded-xl border border-neutral-800 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="p-3 bg-neutral-900 border border-neutral-800 rounded-lg">
                      <p className="text-[10px] text-neutral-400 uppercase">Ventas de Hoy</p>
                      <p className="text-base font-bold text-white mt-1">S/ 3,420</p>
                      <span className="text-[10px] text-emerald-400 font-semibold">+18% vs ayer</span>
                    </div>
                    <div className="p-3 bg-neutral-900 border border-neutral-800 rounded-lg">
                      <p className="text-[10px] text-neutral-400 uppercase">Pedidos</p>
                      <p className="text-base font-bold text-white mt-1">84</p>
                      <span className="text-[10px] text-neutral-400">Ticket prom: S/ 40.7</span>
                    </div>
                    <div className="p-3 bg-neutral-900 border border-neutral-800 rounded-lg">
                      <p className="text-[10px] text-neutral-400 uppercase">Yape / Plin</p>
                      <p className="text-base font-bold text-emerald-400 mt-1">68%</p>
                      <span className="text-[10px] text-neutral-400">Sin comisiones</span>
                    </div>
                  </div>

                  <div className="p-3 bg-neutral-900 border border-neutral-800 rounded-lg space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">Top Platos Más Vendidos</span>
                      <span className="text-[10px] text-neutral-400">Hoy</span>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between text-neutral-300">
                        <span>1. 1/4 Pollo Broaster Especial</span>
                        <span className="font-mono text-neutral-400">34 vendidos</span>
                      </div>
                      <div className="flex items-center justify-between text-neutral-300">
                        <span>2. Hamburguesa Bravaza</span>
                        <span className="font-mono text-neutral-400">22 vendidos</span>
                      </div>
                      <div className="flex items-center justify-between text-neutral-300">
                        <span>3. Alitas BBQ x12</span>
                        <span className="font-mono text-neutral-400">18 vendidos</span>
                      </div>
                    </div>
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
