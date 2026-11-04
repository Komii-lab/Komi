"use client";

import React, { useState, useEffect } from "react";
import {
  Smartphone,
  Download,
  QrCode,
  Copy,
  Check,
  RefreshCw,
  AlertTriangle,
  Info,
  ShieldCheck,
  FileCode,
  ExternalLink,
  Cpu,
  Layers,
  ArrowDownToLine,
  CheckCircle2,
} from "lucide-react";
import QRCode from "qrcode";

interface ApkData {
  packageName: string;
  version: string;
  versionCode: number;
  targetSdk: number;
  minSdk: number;
  apks: {
    debug: {
      filename: string;
      downloadUrl: string;
      apiDownloadUrl: string;
      exists: boolean;
      sizeMb: string;
      sizeBytes: number;
      updatedAt: string | null;
    };
    release: {
      filename: string;
      downloadUrl: string;
      apiDownloadUrl: string;
      exists: boolean;
      sizeMb: string;
      sizeBytes: number;
      updatedAt: string | null;
    };
  };
}

export default function ApkDownloadSection() {
  const [apkData, setApkData] = useState<ApkData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>("");

  // El ?v= fuerza al navegador a bajar el APK nuevo en vez de reutilizar
  // el archivo cacheado de una versión anterior.
  const apkVersionCode = apkData?.versionCode || 3;
  const debugDownloadPath = `/downloads/komi-staff-debug.apk?v=${apkVersionCode}`;
  const releaseDownloadPath = `/downloads/komi-staff-release.apk?v=${apkVersionCode}`;

  const fetchApkData = async () => {
    try {
      setRefreshing(true);
      const res = await fetch(`/api/superadmin/apk?t=${Date.now()}`, { cache: "no-store" });
      const json = await res.json();
      if (json.ok && json.data) {
        setApkData(json.data);
      }
    } catch (e) {
      console.error("Error al obtener datos del APK:", e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchApkData();
  }, []);

  // Generar Código QR con la URL absoluta del APK
  useEffect(() => {
    if (typeof window !== "undefined") {
      const fullDownloadUrl = `${window.location.origin}${debugDownloadPath}`;
      QRCode.toDataURL(fullDownloadUrl, {
        width: 240,
        margin: 2,
        color: {
          dark: "#000000",
          light: "#ffffff",
        },
      })
        .then((url) => setQrCodeDataUrl(url))
        .catch((err) => console.error("Error generando QR:", err));
    }
  }, [debugDownloadPath]);

  const handleCopyLink = (urlPath: string) => {
    if (typeof window === "undefined") return;
    const fullUrl = `${window.location.origin}${urlPath}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedUrl(urlPath);
    setTimeout(() => setCopiedUrl(null), 3000);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Cabecera de la Sección */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-stone-900/80 border border-stone-800 rounded-3xl p-5 lg:p-6 backdrop-blur-xl">
        <div className="flex items-start sm:items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-stone-950 font-black shadow-lg shadow-emerald-500/20 shrink-0">
            <Smartphone size={26} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                App Móvil Android (APK)
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                v{apkData?.version || "1.2"} Staff
              </span>
            </div>
            <p className="text-xs sm:text-sm text-stone-400 mt-0.5">
              Descarga directa, instalación y distribución del APK para celulares de meseros, cocina y personal.
            </p>
          </div>
        </div>

        <button
          onClick={fetchApkData}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-stone-800/80 hover:bg-stone-700 text-stone-300 hover:text-white text-xs font-semibold border border-stone-700/60 transition-all cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
          <span>Actualizar Estado</span>
        </button>
      </div>

      {/* Grid Principal: Descarga Directa + Código QR */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Tarjeta de Descarga Principal (Debug APK) */}
        <div className="lg:col-span-2 bg-gradient-to-br from-stone-900 via-stone-900/95 to-stone-950 border border-stone-800 rounded-3xl p-6 relative overflow-hidden flex flex-col justify-between shadow-xl">
          {/* Luz de fondo decorativa */}
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                <CheckCircle2 size={13} /> LISTO PARA INSTALAR (DEBUG)
              </span>
              <div className="text-right">
                <span className="block text-xs font-mono text-stone-400">
                  {apkData?.apks.debug.sizeMb || "18 MB"}
                </span>
                {apkData?.apks.debug.updatedAt && (
                  <span className="block text-[10px] text-stone-500">
                    Actualizado:{" "}
                    {new Date(apkData.apks.debug.updatedAt).toLocaleString("es-PE", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                )}
              </div>
            </div>

            <div>
              <h2 className="text-2xl font-black text-white tracking-tight">
                Komi Staff & Restobar App
              </h2>
              <p className="text-sm text-stone-400 mt-1 leading-relaxed">
                Compilado oficial de prueba para smartphones y tablets Android. No requiere firmas de Google Play Store y se puede instalar directamente en cualquier teléfono activando orígenes desconocidos.
              </p>
            </div>

            {/* Metadatos Técnicos Rápidos */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
              <div className="bg-stone-950/70 border border-stone-800/80 rounded-2xl p-3">
                <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">Paquete</span>
                <span className="text-xs font-mono font-bold text-stone-300 truncate block mt-0.5" title="com.quebravazo.staff">
                  com.quebravazo.staff
                </span>
              </div>
              <div className="bg-stone-950/70 border border-stone-800/80 rounded-2xl p-3">
                <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">Versión</span>
                <span className="text-xs font-mono font-bold text-amber-400 block mt-0.5">
                  {apkData ? `${apkData.version} (Build ${apkData.versionCode})` : "1.2 (Build 3)"}
                </span>
              </div>
              <div className="bg-stone-950/70 border border-stone-800/80 rounded-2xl p-3">
                <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">Android Mínimo</span>
                <span className="text-xs font-mono font-bold text-stone-300 block mt-0.5">
                  Android 7.0+ (SDK 24)
                </span>
              </div>
              <div className="bg-stone-950/70 border border-stone-800/80 rounded-2xl p-3">
                <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">Target SDK</span>
                <span className="text-xs font-mono font-bold text-emerald-400 block mt-0.5">
                  Android 14 (SDK 34)
                </span>
              </div>
            </div>
          </div>

          {/* Botones de Acción */}
          <div className="relative z-10 pt-6 mt-6 border-t border-stone-800/80 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <a
              href={debugDownloadPath}
              download="komi-staff-debug.apk"
              className="flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-black text-sm transition-all shadow-lg shadow-emerald-500/25 active:scale-[0.98] cursor-pointer"
            >
              <ArrowDownToLine size={18} strokeWidth={2.5} />
              <span>Descargar APK Debug (.apk)</span>
            </a>

            <button
              onClick={() => handleCopyLink(debugDownloadPath)}
              className="inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs border border-stone-700 transition-colors cursor-pointer"
              title="Copiar enlace directo para enviar por WhatsApp"
            >
              {copiedUrl === debugDownloadPath ? (
                <>
                  <Check size={16} className="text-emerald-400" />
                  <span className="text-emerald-400">¡Enlace Copiado!</span>
                </>
              ) : (
                <>
                  <Copy size={16} />
                  <span>Copiar Link WhatsApp</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Tarjeta de Código QR para Descargar desde el Celular */}
        <div className="bg-stone-900/80 border border-stone-800 rounded-3xl p-6 flex flex-col items-center justify-center text-center relative backdrop-blur-xl">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center mb-3">
            <QrCode size={22} />
          </div>

          <h3 className="text-base font-bold text-white">Escanear para Descargar</h3>
          <p className="text-xs text-stone-400 mt-1 max-w-xs">
            Apunta con la cámara de tu celular a este código para iniciar la descarga del APK directamente.
          </p>

          <div className="my-4 p-3 bg-white rounded-2xl shadow-xl shadow-black/40 border border-stone-200">
            {qrCodeDataUrl ? (
              <img
                src={qrCodeDataUrl}
                alt="QR Descarga APK Komi"
                className="w-44 h-44 object-contain"
              />
            ) : (
              <div className="w-44 h-44 flex items-center justify-center text-stone-400 text-xs">
                Generando QR...
              </div>
            )}
          </div>

          <span className="text-[11px] font-mono text-stone-400 bg-stone-950/80 px-3 py-1.5 rounded-xl border border-stone-800/80 truncate max-w-full">
            {debugDownloadPath}
          </span>
        </div>
      </div>

      {/* Tarjeta Secundaria: APK Release & Versiones */}
      <div className="bg-stone-900/60 border border-stone-800 rounded-3xl p-5 lg:p-6 backdrop-blur-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-stone-800 border border-stone-700/80 flex items-center justify-center text-stone-300 shrink-0">
              <FileCode size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-white">Versión Release (Sin firmar)</h4>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-800 text-stone-400 border border-stone-700">
                  {apkData?.apks.release.sizeMb || "761 KB"}
                </span>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Binario minificado con ProGuard/R8 para firma con Keystore de producción o subida a distribución empresarial.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href={releaseDownloadPath}
              download="komi-staff-release.apk"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold border border-stone-700 transition-colors cursor-pointer"
            >
              <Download size={14} />
              <span>Descargar Release (.apk)</span>
            </a>
          </div>
        </div>
      </div>

      {/* Pasos de Instalación en Android */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-stone-900/40 border border-stone-800/80 rounded-2xl p-4.5 space-y-2">
          <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-400 font-black text-xs flex items-center justify-center">
            1
          </div>
          <h4 className="text-xs font-bold text-white">Descarga el APK</h4>
          <p className="text-xs text-stone-400 leading-relaxed">
            Descarga el archivo en el celular desde este panel o escaneando el código QR.
          </p>
        </div>

        <div className="bg-stone-900/40 border border-stone-800/80 rounded-2xl p-4.5 space-y-2">
          <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-400 font-black text-xs flex items-center justify-center">
            2
          </div>
          <h4 className="text-xs font-bold text-white">Permitir Fuentes Desconocidas</h4>
          <p className="text-xs text-stone-400 leading-relaxed">
            Si Android muestra la advertencia de seguridad, toca <strong>Ajustes</strong> y activa la casilla <strong>&quot;Permitir desde esta fuente&quot;</strong>.
          </p>
        </div>

        <div className="bg-stone-900/40 border border-stone-800/80 rounded-2xl p-4.5 space-y-2">
          <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-400 font-black text-xs flex items-center justify-center">
            3
          </div>
          <h4 className="text-xs font-bold text-white">Instalar y Abrir</h4>
          <p className="text-xs text-stone-400 leading-relaxed">
            Pulsa <strong>Instalar</strong>. La app de Komi quedará con su icono en el cajón de aplicaciones de tu teléfono.
          </p>
        </div>
      </div>

      {/* Nota técnica sobre Hardware (Bluetooth & Notificaciones) */}
      <div className="bg-amber-500/[0.04] border border-amber-500/25 rounded-3xl p-5 lg:p-6 space-y-3">
        <div className="flex items-center gap-2.5 text-amber-400">
          <Info size={18} className="shrink-0" />
          <h4 className="text-sm font-bold">Nota sobre Bluetooth y Notificaciones en esta versión del APK</h4>
        </div>
        <p className="text-xs text-stone-300 leading-relaxed">
          Este APK es un contenedor <strong>WebView optimizado</strong>. Para usar la <strong>impresión por Bluetooth en tiqueteras térmicas</strong>, recuerda que actualmente la web utiliza la <em>Web Bluetooth API</em>, la cual funciona abriendo la aplicación directamente desde <strong>Google Chrome en Android</strong> (o agregándola a la pantalla principal como PWA).
        </p>
        <p className="text-xs text-stone-400 leading-relaxed">
          Si requieres que el APK instalado use Bluetooth nativo y Notificaciones Push en segundo plano sin depender del navegador, se puede implementar el puente nativo con Capacitor o un bridge de Java.
        </p>
      </div>
    </div>
  );
}
