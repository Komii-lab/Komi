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
  Compass,
  SquarePlus,
  Copy,
  TriangleAlert,
  Chrome,
  QrCode,
  Globe,
} from "lucide-react";
import apkManifest from "@/lib/apk-manifest.json";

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

/** Pasos visuales exclusivos para iPhone (Safari) */
const IPHONE_STEPS: Array<{ icon: typeof Share; title: string; detail: string }> = [
  {
    icon: Compass,
    title: "Abre esta página en Safari",
    detail: "Debe ser Safari (icono azul). En Chrome o Instagram no aparece la opción.",
  },
  {
    icon: Share,
    title: "Toca Compartir",
    detail: "El cuadrado con flecha hacia arriba: abajo al centro (iPhone) o arriba (iPad).",
  },
  {
    icon: SquarePlus,
    title: 'Elige "Añadir a pantalla de inicio"',
    detail: "Desliza el menú hacia arriba hasta encontrar la opción y tócala.",
  },
  {
    icon: Check,
    title: 'Pulsa "Añadir"',
    detail: "El icono de Komi queda en tu pantalla principal y abre como app.",
  },
];

/** Detecta si en iPhone están en un navegador donde Apple NO permite instalar */
function iosInstallBlocker(): string | null {
  try {
    if (typeof window === "undefined") return null;
    const ua = window.navigator.userAgent || "";
    if (!/iPhone|iPad|iPod/.test(ua)) return null;
    if (/CriOS|FxiOS|EdgiOS|OPiOS|Brave|DuckDuckGo/.test(ua))
      return "Estás en Chrome u otro navegador: Apple solo permite instalar desde Safari.";
    if (/FBAN|FBAV|Instagram|Line\/|Twitter|TikTok|WhatsApp/.test(ua))
      return "Estás dentro de otra app (Instagram, WhatsApp, TikTok…): abre el enlace en Safari.";
    return null;
  } catch {
    return null;
  }
}

function detectPlatform(): DownloadPlatform {
  try {
    if (typeof window === "undefined" || typeof window.navigator === "undefined") return "android";
    const nav = window.navigator as any;
    const ua: string = nav.userAgent || "";
    // Señal principal: Client Hints (más fiable que el userAgent)
    const hint: string = String(nav.userAgentData?.platform || "").toLowerCase();
    const smallScreen = window.innerWidth < 768;

    // Android (incluye tablets Android)
    if (hint === "android" || /Android/.test(ua)) {
      if (/Mobile/.test(ua) || smallScreen) return "android";
      return "tablet";
    }
    // iPhone / iPad (iPadOS se hace pasar por Macintosh con táctil)
    if (
      hint === "ios" ||
      /iPhone|iPod/.test(ua) ||
      /iPad/.test(ua) ||
      (/Macintosh/.test(ua) && "ontouchend" in document)
    ) {
      if (/iPad/.test(ua) || (/Macintosh/.test(ua) && "ontouchend" in document)) return "tablet";
      return "iphone";
    }
    // Escritorio
    if (hint === "windows" || hint === "macos" || hint === "linux" || hint === "chromeos") return "pc";
    if (/Windows|Macintosh|Linux|X11|CrOS/.test(ua)) return "pc";
    return smallScreen ? "android" : "pc";
  } catch {
    return "android";
  }
}

const PLATFORM_LABEL: Record<DownloadPlatform, string> = {
  android: "Android",
  iphone: "iPhone",
  tablet: "Tablet / iPad",
  pc: "PC / Mac",
};

type VisualStep = { icon: typeof Share; title: string; detail: string };

const ANDROID_STEPS: VisualStep[] = [
  {
    icon: Chrome,
    title: "Abre esta página en Chrome",
    detail: "Debe ser Google Chrome (o Edge). Abajo tienes opciones para otros navegadores.",
  },
  {
    icon: MoreVertical,
    title: "Toca el menú ⋮",
    detail: "Los tres puntitos de arriba a la derecha en Chrome.",
  },
  {
    icon: SquarePlus,
    title: 'Elige "Instalar aplicación"',
    detail: 'Si no sale, usa "Añadir a pantalla principal". Es lo mismo.',
  },
  {
    icon: Check,
    title: 'Confirma con "Instalar"',
    detail: "El icono de Komi queda en tu pantalla principal y abre como app.",
  },
];

const ANDROID_ALT_BROWSERS: Array<{ name: string; how: string }> = [
  { name: "Samsung Internet", how: "Menú ☰ → “Añadir página a…” → “Pantalla principal”." },
  { name: "Microsoft Edge", how: "Menú ••• (abajo) → “Añadir a pantalla principal”." },
  { name: "Firefox", how: "Menú ⋮ → “Instalar” (si sale) o “Añadir a pantalla principal”." },
  { name: "Opera", how: "Menú ☰ → “Pantalla principal”." },
];

const TABLET_STEPS: VisualStep[] = [
  {
    icon: Tablet,
    title: "Elige tu tipo de tablet",
    detail: "iPad usa Safari; tablet Android usa Chrome. Abajo el paso a paso de cada una.",
  },
  {
    icon: Share,
    title: "iPad: Compartir → Añadir",
    detail: "En Safari toca Compartir (arriba) → “Añadir a pantalla de inicio” → Añadir.",
  },
  {
    icon: MoreVertical,
    title: "Android: menú ⋮ → Instalar",
    detail: "En Chrome toca ⋮ → “Instalar aplicación” y confirma.",
  },
  {
    icon: Check,
    title: "Abre Komi desde el icono",
    detail: "Queda en la pantalla principal y abre a pantalla completa.",
  },
];

const PC_STEPS: VisualStep[] = [
  {
    icon: Monitor,
    title: "Abre esta página en Chrome o Edge",
    detail: "En la computadora usa Chrome, Edge o Safari (Mac).",
  },
  {
    icon: Download,
    title: "Pulsa el icono Instalar",
    detail: "Aparece a la derecha de la barra de direcciones. Si no, menú ⋮ → “Instalar”.",
  },
  {
    icon: Share,
    title: "En Safari (Mac): Compartir → Dock",
    detail: "Menú Compartir → “Añadir al Dock” y confirma.",
  },
  {
    icon: Check,
    title: "Komi abre en su propia ventana",
    detail: "Queda como una app más de tu computadora.",
  },
];

const VISUAL_STEPS: Record<DownloadPlatform, VisualStep[]> = {
  android: ANDROID_STEPS,
  iphone: IPHONE_STEPS,
  tablet: TABLET_STEPS,
  pc: PC_STEPS,
};

export default function DownloadAppModal({ open, onClose }: DownloadAppModalProps) {
  // Detección inmediata (inicializador) para no pintar otra plataforma primero
  const [platform, setPlatform] = useState<DownloadPlatform>(() => detectPlatform());
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [blockerMsg] = useState<string | null>(() => iosInstallBlocker());
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  // QR con el enlace para escanear desde el celular (útil si abren esto en la PC)
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    (async () => {
      try {
        const QRCode = (await import("qrcode")).default;
        const url = await QRCode.toDataURL(window.location.origin, {
          width: 320,
          margin: 2,
          color: { dark: "#000000", light: "#ffffff" },
          errorCorrectionLevel: "M",
        });
        if (!cancelled) {
          setQrDataUrl(url);
        }
      } catch {
        if (!cancelled) {
          setQrDataUrl("");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleCopyLink = async () => {
    try {
      const url = typeof window !== "undefined" ? window.location.origin : "";
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      }
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2500);
    } catch {}
  };

  useEffect(() => {
    if (open) {
      setPlatform(detectPlatform());
      setInstalled(false);
    }
  }, [open ]);

  useEffect(() => {
    if (!open) return;
    // El evento beforeinstallprompt se dispara al cargar la página (antes de
    // abrir el modal), así que se recupera el que guardó PwaRegistration.
    try {
      const saved = (window as any).__komiInstallPrompt;
      if (saved) setDeferredPrompt(saved);
    } catch {}
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      try {
        (window as any).__komiInstallPrompt = e;
      } catch {}
    };
    const handleAvailable = () => {
      try {
        const saved = (window as any).__komiInstallPrompt;
        if (saved) setDeferredPrompt(saved);
      } catch {}
    };
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("komi_install_available", handleAvailable);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("komi_install_available", handleAvailable);
    };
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
                Sin archivos ni Play Store: se instala desde el navegador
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

          {/* Dispositivo detectado + cambio manual */}
          <p className="text-center text-[11px] text-stone-500 -mt-2">
            Detectamos tu dispositivo:{" "}
            <span className="font-black text-stone-200">{PLATFORM_LABEL[platform]}</span>
            <span className="opacity-70"> · si no es correcto, elige arriba</span>
          </p>

          {/* Botón de instalación directa (Android / PC con Chrome o Edge).
              En iPhone Apple no permite instalar automáticamente: ahí solo valen los pasos. */}
          {deferredPrompt && platform !== "iphone" ? (
            <button
              type="button"
              onClick={handleInstallNow}
              className="w-full min-h-[52px] py-3.5 px-4 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white text-base font-black flex items-center justify-center gap-2 shadow-lg shadow-orange-600/25 transition-all cursor-pointer"
            >
              <Download size={20} />
              Descargar e instalar ahora
            </button>
          ) : (
            platform === "iphone" && (
              <p className="text-[11px] text-sky-300/90 bg-sky-500/10 border border-sky-500/25 rounded-xl px-3 py-2.5 leading-relaxed">
                En iPhone no existe botón de descarga: Apple solo permite instalar
                con los 4 pasos de abajo (toma 20 segundos).
              </p>
            )
          )}

          {installed && (
            <p className="flex items-center gap-2 text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-3 py-2.5">
              <Check size={16} className="shrink-0" />
              ¡Instalación iniciada! Busca el icono de Komi en tu pantalla principal.
            </p>
          )}

          {/* Aviso cuando en iPhone están en un navegador/app donde NO se puede instalar */}
          {blockerMsg && (platform === "iphone" || platform === "tablet") && (
            <div className="space-y-2.5 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30">
              <p className="flex items-start gap-2 text-xs font-bold text-amber-300 leading-relaxed">
                <TriangleAlert size={16} className="shrink-0 mt-0.5" />
                {blockerMsg}
              </p>
              <button
                type="button"
                onClick={handleCopyLink}
                className="w-full min-h-[48px] py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-sm font-black flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {linkCopied ? <Check size={16} /> : <Copy size={16} />}
                {linkCopied ? "¡Enlace copiado!" : "Copiar enlace para abrir en Safari"}
              </button>
              <p className="text-[11px] text-amber-200/70 leading-relaxed">
                Pega el enlace en Safari y vuelve a este menú para continuar.
              </p>
            </div>
          )}

          {/* Pasos visuales */}
          <ol className="space-y-2.5">
            {VISUAL_STEPS[platform].map((step, i) => {
              const Icon = step.icon;
              const accent =
                platform === "iphone"
                  ? "bg-sky-500/15 border-sky-500/30 text-sky-400"
                  : platform === "android"
                  ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                  : platform === "tablet"
                  ? "bg-violet-500/15 border-violet-500/30 text-violet-400"
                  : "bg-amber-500/15 border-amber-500/30 text-amber-400";
              return (
                <li
                  key={i}
                  className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-stone-950/60 border border-stone-800/80"
                >
                  <span className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${accent}`}>
                    <Icon size={22} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-black text-white leading-tight">
                      <span className="opacity-60 mr-1.5">{i + 1}.</span>
                      {step.title}
                    </p>
                    <p className="text-xs text-stone-400 leading-relaxed mt-0.5">
                      {step.detail}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Otros navegadores Android */}
          {platform === "android" && (
            <div className="p-3.5 rounded-2xl bg-stone-950/40 border border-stone-800/60 space-y-2">
              <p className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-stone-300">
                <Globe size={14} className="text-emerald-400" />
                ¿Usas otro navegador?
              </p>
              <ul className="space-y-1.5">
                {ANDROID_ALT_BROWSERS.map((b) => (
                  <li key={b.name} className="text-[11px] text-stone-400 leading-relaxed">
                    <span className="font-bold text-stone-200">{b.name}:</span> {b.how}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* APK Nativa exclusiva para personal del restaurante */}
          {platform === "android" && (
            <div className="p-3.5 rounded-2xl bg-emerald-950/20 border border-emerald-500/25 space-y-2.5">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                  <Smartphone size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-white leading-tight">
                    App Nativa para Personal (APK Android)
                  </p>
                  <p className="text-[11px] text-stone-400 leading-relaxed mt-0.5">
                    Opcional para mozos, cocina y barra: app en Kotlin nativo con modo offline y alertas sin depender del navegador.
                  </p>
                </div>
              </div>
              <a
                href={`/downloads/komi-staff-native-release.apk?v=${apkManifest.apks.release.hash}`}
                download="komi-staff-native-release.apk"
                className="min-h-[44px] w-full px-3.5 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35 text-xs font-black flex items-center justify-center gap-2 transition-colors"
              >
                <Download size={15} />
                Descargar APK Nativo (.apk)
              </a>
            </div>
          )}

          {/* QR + copiar enlace (para pasar la app al celular) */}
          {platform !== "pc" && (
            <div className="p-3.5 rounded-2xl bg-stone-950/40 border border-stone-800/60 flex items-center gap-3.5">
              {qrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrDataUrl}
                  alt="QR para descargar Komi"
                  className="w-20 h-20 rounded-xl bg-white p-1 shrink-0"
                />
              ) : (
                <span className="w-20 h-20 rounded-xl bg-stone-800 flex items-center justify-center shrink-0">
                  <QrCode size={28} className="text-stone-500" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-black text-white leading-tight">
                  ¿Ves esto en otro dispositivo?
                </p>
                <p className="text-[11px] text-stone-400 leading-relaxed mt-0.5 mb-2">
                  Escanea el QR con tu celular o copia el enlace y ábrelo ahí.
                </p>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {linkCopied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  {linkCopied ? "¡Copiado!" : "Copiar enlace"}
                </button>
              </div>
            </div>
          )}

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
