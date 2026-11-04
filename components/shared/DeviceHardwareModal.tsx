"use client";

import React, { useState, useEffect } from "react";
import {
  Bluetooth,
  Bell,
  CheckCircle2,
  AlertCircle,
  Printer,
  Smartphone,
  RefreshCw,
  X,
  Volume2,
  ShieldCheck,
  Radio,
  SlidersHorizontal,
} from "lucide-react";
import { Capacitor } from "@capacitor/core";
import {
  connectBluetoothPrinter,
  disconnectBluetoothPrinter,
  printTestTicket,
  getPrinterConnectionStatus,
  isBluetoothSupported,
} from "@/lib/escpos-printer";
import { initPushNotifications, isPushSupported } from "@/lib/services/push-notifications";
import { useOpsNotificationStore } from "@/lib/stores/ops-notifications";

export function DeviceHardwareButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [isNative, setIsNative] = useState(false);
  const [btStatus, setBtStatus] = useState(() => getPrinterConnectionStatus());
  const [connectingBt, setConnectingBt] = useState(false);
  const [printingTest, setPrintingTest] = useState(false);
  const [pushStatus, setPushStatus] = useState<"granted" | "denied" | "prompt" | "unsupported">("prompt");
  const [activatingPush, setActivatingPush] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  const { notify } = useOpsNotificationStore();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const native = Capacitor.isNativePlatform();
    setIsNative(native);

    // Revisar permisos de notificación iniciales
    if (native) {
      import("@capacitor/push-notifications")
        .then(({ PushNotifications }) => PushNotifications.checkPermissions())
        .then((res) => {
          setPushStatus(res.receive === "granted" ? "granted" : res.receive === "denied" ? "denied" : "prompt");
        })
        .catch(() => setPushStatus("prompt"));
    } else if (typeof Notification !== "undefined") {
      setPushStatus(
        Notification.permission === "granted"
          ? "granted"
          : Notification.permission === "denied"
          ? "denied"
          : "prompt"
      );
    } else {
      setPushStatus("unsupported");
    }

    // En la app nativa, KomiNotificationService gestiona las notificaciones en segundo plano
    // sin requerir registro FCM en cada montaje de pantalla.
  }, []);

  const refreshStatus = () => {
    setBtStatus(getPrinterConnectionStatus());
  };

  const showMsg = (type: "success" | "error" | "info", text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleConnectBt = async () => {
    try {
      setConnectingBt(true);
      showMsg("info", "Buscando tiqueteras Bluetooth cercanas...");
      const res = await connectBluetoothPrinter();
      refreshStatus();
      if (res.success) {
        showMsg("success", `¡Tiquetera conectada: ${res.deviceName}!`);
      } else if (res.error) {
        showMsg("error", res.error);
      }
    } catch (err: any) {
      showMsg("error", err?.message || "Error al conectar Bluetooth.");
    } finally {
      setConnectingBt(false);
    }
  };

  const handleDisconnectBt = async () => {
    try {
      await disconnectBluetoothPrinter();
      refreshStatus();
      showMsg("info", "Tiquetera Bluetooth desconectada.");
    } catch (err: any) {
      showMsg("error", err?.message || "Error al desconectar.");
    }
  };

  const handlePrintTest = async () => {
    try {
      setPrintingTest(true);
      showMsg("info", "Enviando ticket de prueba...");
      const res = await printTestTicket("Komi Staff POS");
      if (res.success) {
        showMsg("success", "¡Ticket de prueba enviado!");
      } else {
        showMsg("error", res.error || "No se pudo imprimir. Conecta la tiquetera primero.");
      }
    } catch (err: any) {
      showMsg("error", err?.message || "Error al imprimir prueba.");
    } finally {
      setPrintingTest(false);
    }
  };

  const handleActivatePush = async () => {
    try {
      setActivatingPush(true);
      const res = await initPushNotifications();
      if (res.success) {
        setPushStatus("granted");
        showMsg("success", "¡Notificaciones push activadas correctamente!");
      } else {
        if (res.error?.includes("rechazado")) {
          setPushStatus("denied");
        }
        showMsg("error", res.error || "No se pudo activar las notificaciones.");
      }
    } catch (err: any) {
      showMsg("error", err?.message || "Error solicitando permisos.");
    } finally {
      setActivatingPush(false);
    }
  };

  const handleTestAlert = () => {
    if (typeof window !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate([200, 100, 200, 100, 300]);
      } catch {}
    }

    notify({
      type: "order_ready",
      title: "Prueba de Hardware Komi",
      subtitle: "Vibración, sonido y alerta en pantalla funcionando",
      tableNumber: "1",
    });

    showMsg("success", "¡Alerta emitida con vibración y sonido!");
  };

  return (
    <>
      {/* Botón trigger para la barra de navegación / cabecera */}
      <button
        type="button"
        onClick={() => {
          refreshStatus();
          setIsOpen(true);
        }}
        className={`flex items-center justify-center gap-2 px-3.5 py-2 rounded-2xl border text-xs font-bold transition-all shadow-sm cursor-pointer select-none active:scale-95 ${
          btStatus.hasBluetooth
            ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25"
            : "bg-stone-900 border-amber-500/40 text-amber-300 hover:bg-stone-800 hover:border-amber-500"
        }`}
        title="Hardware & Dispositivos (Bluetooth / Notificaciones)"
      >
        <span className={`w-2 h-2 rounded-full ${btStatus.hasBluetooth ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
        <Bluetooth size={15} className={btStatus.hasBluetooth ? "text-emerald-400" : "text-amber-400"} />
        <span className="font-bold tracking-tight">
          {btStatus.hasBluetooth ? "Tiquetera Lista" : "Conectar Tiquetera"}
        </span>
      </button>

      {/* Modal Desplegable de Configuración de Hardware */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col text-white">
            {/* Cabecera del Modal */}
            <div className="p-5 border-b border-stone-800 flex items-center justify-between bg-stone-950/60">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center">
                  <SlidersHorizontal size={20} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-white tracking-tight">
                    Dispositivos & Hardware Komi
                  </h2>
                  <p className="text-xs text-stone-400">
                    {isNative ? "App Nativa Android (Capacitor)" : "Navegador Web / PWA"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-2 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Mensaje de retroalimentación temporal */}
            {feedback && (
              <div
                className={`mx-5 mt-4 p-3 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
                  feedback.type === "success"
                    ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                    : feedback.type === "info"
                    ? "bg-sky-500/15 border-sky-500/30 text-sky-300"
                    : "bg-rose-500/15 border-rose-500/30 text-rose-300"
                }`}
              >
                {feedback.type === "success" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                <span>{feedback.text}</span>
              </div>
            )}

            <div className="p-5 space-y-5 overflow-y-auto max-h-[75vh]">
              {/* SECCIÓN 1: BLUETOOTH / TIQUETERAS */}
              <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800/90 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-400 border border-blue-500/30 flex items-center justify-center">
                      <Bluetooth size={18} />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-white">Tiquetera Térmica (Bluetooth)</h3>
                      <p className="text-[11px] text-stone-400">
                        Impresoras portátiles 58mm y 80mm ESC/POS
                      </p>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      btStatus.hasBluetooth
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                        : "bg-stone-800 text-stone-400 border-stone-700"
                    }`}
                  >
                    {btStatus.hasBluetooth ? "Conectada" : "Desconectada"}
                  </span>
                </div>

                {btStatus.hasBluetooth && (
                  <div className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-xs text-stone-300 flex items-center justify-between">
                    <span className="truncate font-semibold text-white">
                      {btStatus.deviceName || "Impresora Térmica"}
                    </span>
                    <button
                      type="button"
                      onClick={handleDisconnectBt}
                      className="text-xs text-rose-400 hover:text-rose-300 font-bold ml-2 cursor-pointer"
                    >
                      Desconectar
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  <button
                    type="button"
                    onClick={handleConnectBt}
                    disabled={connectingBt}
                    className="flex-1 min-w-[140px] flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Bluetooth size={14} className={connectingBt ? "animate-spin" : ""} />
                    <span>{connectingBt ? "Buscando..." : "Buscar Tiquetera"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintTest}
                    disabled={printingTest}
                    className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Printer size={14} />
                    <span>Probar Ticket</span>
                  </button>
                </div>
              </div>

              {/* SECCIÓN 2: NOTIFICACIONES PUSH & ALERTAS */}
              <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800/90 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center">
                      <Bell size={18} />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-white">Notificaciones & Alertas</h3>
                      <p className="text-[11px] text-stone-400">
                        Avisos de cocina, delivery y estado de pedidos
                      </p>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      pushStatus === "granted"
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                        : pushStatus === "denied"
                        ? "bg-rose-500/20 text-rose-300 border-rose-500/30"
                        : "bg-amber-500/20 text-amber-300 border-amber-500/30"
                    }`}
                  >
                    {pushStatus === "granted"
                      ? "Activo"
                      : pushStatus === "denied"
                      ? "Bloqueado"
                      : "Pendiente"}
                  </span>
                </div>

                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  {pushStatus !== "granted" && (
                    <button
                      type="button"
                      onClick={handleActivatePush}
                      disabled={activatingPush}
                      className="flex-1 min-w-[140px] flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Bell size={14} />
                      <span>{activatingPush ? "Solicitando..." : "Activar Notificaciones"}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleTestAlert}
                    className="flex-1 min-w-[140px] flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Volume2 size={14} />
                    <span>Probar Sonido & Vibración</span>
                  </button>
                </div>
              </div>

              {/* SECCIÓN 3: DIAGNÓSTICO DEL SISTEMA */}
              <div className="p-3.5 rounded-2xl bg-stone-900/50 border border-stone-800 text-[11px] text-stone-400 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span>Modo de Ejecución:</span>
                  <span className="font-semibold text-white">
                    {isNative ? "Capacitor Nativo (Android)" : "Web Navegador"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Permisos Bluetooth:</span>
                  <span className="font-semibold text-emerald-400">
                    {isBluetoothSupported() ? "Habilitado" : "No disponible"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Permisos Push:</span>
                  <span className="font-semibold text-white">
                    {pushStatus === "granted" ? "Concedido" : pushStatus === "denied" ? "Rechazado en Android" : "Listo para solicitar"}
                  </span>
                </div>
              </div>
            </div>

            {/* Pie del Modal */}
            <div className="p-4 border-t border-stone-800 bg-stone-950/80 flex justify-end">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
