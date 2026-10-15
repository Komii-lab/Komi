"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  X,
  Download,
  Smartphone,
  Tablet,
  Monitor,
  Share,
  MoreVertical,
  Check,
  LogIn,
} from "lucide-react";

export type DownloadPlatform = "android" | "iphone" | "tablet" | "pc";

interface DownloadAppModalProps {
  open: boolean;
  onClose: () => void;
}

const PLATFORMS: Array<{
  id: DownloadPlatform;
  label: string;
  sub: string;
  icon: typeof Smartphone;
  accent: string;
}> = [
  { id: "android", label: "Android", sub: "Celular", icon: Smartphone, accent: "text-emerald-400" },
  { id: "iphone", label: "iPhone", sub: "iOS / Safari", icon: Smartphone, accent: "text-sky-400" },
  { id: "tablet", label: "Tablet / iPad", sub: "Pantalla grande", icon: Tablet, accent: "text-violet-400" },
  { id: "pc", label: "PC / Mac", sub: "Escritorio", icon: Monitor, accent: "text-amber-400" },
];

function detectPlatform(): DownloadPlatform {
  try {
    if (typeof window === "undefined") return "android";
    const ua = window.navigator.userAgent || "";
    if (/iPad/.test(ua) || (/Macintosh/.test(ua) && "ontouchend" in document)) return "tablet";
    if (/iPhone|iPod/.test(ua)) return "iphone";
    if (/Android/.test(ua)) return /Mobile/.test(ua) ? "android" : "tablet";
    if (/Windows|Macintosh|Linux|X11|CrOS/.test(ua)) return "pc";
    return window.innerWidth >= 768 ? "pc" : "android";
  } catch {
    return "android";
  }
}

const STEPS: Record<DownloadPlatform, string[]> = {
  android: [
    "Abre esta página en Google Chrome.",
    "Toca el menú ⋮ (arriba a la derecha).",
    'Elige "Instalar aplicación" o "Añadir a pantalla principal".',
    'Confirma con "Instalar". El icono de Komi quedará como app.',
  ],
  iphone: [
    "Abre esta página en Safari (no en Chrome).",
    "Toca el botón Compartir (cuadrado con flecha ↑).",
    'Desliza y elige "Añadir a pantalla de inicio".',
    'Pulsa "Añadir". El icono de Komi quedará como app.',
  ],
  tablet: [
    "En iPad: abre en Safari → Compartir → “Añadir a pantalla de inicio”.",
    "En tablet Android: abre en Chrome → menú ⋮ → “Instalar aplicación”.",
    "Confirma la instalación y abre Komi desde el nuevo icono.",
  ],
  pc: [
    "En Chrome o Edge: busca el icono Instalar en la barra de direcciones (o menú ⋮ → “Instalar”).",
    "En Safari (Mac): Compartir → “Añadir al Dock”.",
    'Confirma con "Instalar". Komi se abrirá en su propia ventana.',
  ],
};

export default function DownloadAppModal({ open, onClose }: DownloadAppModalProps) {
  const [platform, setPlatform] = useState<DownloadPlatform>("android");
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (open) {
      setPlatform(detectPlatform());
      setInstalled(false);
    }
  }, [open ]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, [open ]);

  if (!open) return null;

  const handleInstallNow = async () => {
    if (!deferredPrompt) return;
    try {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") setInstalled(true);
      setDeferredPrompt(null);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto bg-stone-900 border border-stone-800 rounded-t-3xl sm:rounded-3xl shadow-2xl pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-0 animate-in fade-in slide-in-from-bottom-4 duration-200">
        {/* Cabecera */}
        <div className="sticky top-0 bg-stone-900/95 backdrop-blur-md px-5 sm:px-6 pt-5 sm:pt-6 pb-4 border-b border-stone-800 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-orange-600/15 border border-orange-500/30 text-orange-400 flex items-center justify-center shrink-0">
              <Download size={22} />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
                Descargar Komi como App
              </h3>
              <p className="text-xs text-stone-400">
                Elige tu dispositivo y sigue los pasos
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-2.5 min-w-[44px] min-h-[44px] rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition-colors shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-5 sm:px-6 py-5 space-y-5">
          {/* Selector de plataforma */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="tablist" aria-label="Plataformas">
            {PLATFORMS.map((p) => {
              const active = platform === p.id;
              const Icon = p.icon;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPlatform(p.id)}
                  className={`min-h-[76px] px-2 py-3 rounded-2xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                    active
                      ? "bg-orange-600/15 border-orange-500/60 text-white shadow-lg shadow-orange-600/10"
                      : "bg-stone-950/60 border-stone-800 text-stone-400 hover:text-white hover:border-stone-700"
                  }`}
                >
                  <Icon size={22} className={active ? "text-orange-400" : p.accent} />
                  <span className="text-xs font-black leading-tight">{p.label}</span>
                  <span className="text-[10px] opacity-70 leading-tight">{p.sub}</span>
                </button>
              );
            })}
          </div>

          {/* Botón instalar directo (solo Android/PC con Chrome cuando el navegador lo permite) */}
          {deferredPrompt && (platform === "android" || platform === "pc" || platform === "tablet") && (
            <button
              type="button"
              onClick={handleInstallNow}
              className="w-full min-h-[48px] py-3 px-4 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white text-sm font-black flex items-center justify-center gap-2 shadow-lg shadow-orange-600/25 transition-all cursor-pointer"
            >
              <Download size={18} />
              Instalar ahora en este dispositivo
            </button>
          )}

          {installed && (
            <p className="flex items-center gap-2 text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-3 py-2.5">
              <Check size={16} className="shrink-0" />
              ¡Instalación iniciada! Busca el icono de Komi en tu pantalla principal.
            </p>
          )}

          {/* Pasos */}
          <ol className="space-y-2.5">
            {STEPS[platform].map((step, i) => (
              <li
                key={i}
                className="flex items-start gap-3 p-3 rounded-2xl bg-stone-950/60 border border-stone-800/80"
              >
                <span className="w-6 h-6 rounded-full bg-orange-600/20 border border-orange-500/30 text-orange-400 text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <span className="text-xs sm:text-sm text-stone-200 leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>

          {/* Ayuda visual según plataforma */}
          <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-stone-950/40 border border-stone-800/60 text-[11px] text-stone-400">
            {platform === "iphone" || platform === "tablet" ? (
              <Share size={16} className="text-sky-400 shrink-0" />
            ) : (
              <MoreVertical size={16} className="text-stone-400 shrink-0" />
            )}
            <span>
              {platform === "android" && "El menú ⋮ está arriba a la derecha en Chrome."}
              {platform === "iphone" && "El botón Compartir está abajo (iPhone) en la barra de Safari."}
              {platform === "tablet" && "En iPad el botón Compartir está arriba; en Android, el menú ⋮."}
              {platform === "pc" && "El icono Instalar aparece a la derecha de la barra de direcciones."}
            </span>
          </div>

          {/* Acciones */}
          <div className="flex flex-col sm:flex-row gap-2">
            <Link
              href="/login"
              className="flex-1 min-h-[48px] py-3 px-4 rounded-2xl bg-stone-800 hover:bg-stone-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <LogIn size={16} />
              Ir a iniciar sesión
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[48px] py-3 px-4 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-black transition-colors cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
