"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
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
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"bluetooth" | "notifications">("bluetooth");
  const [isNative, setIsNative] = useState(false);
  const [btStatus, setBtStatus] = useState(() => getPrinterConnectionStatus());
  const [connectingBt, setConnectingBt] = useState(false);
  const [printingTest, setPrintingTest] = useState(false);
  const [pushStatus, setPushStatus] = useState<"granted" | "denied" | "prompt" | "unsupported">("prompt");
  const [activatingPush, setActivatingPush] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error" | "info"; text: string } | null>(null);

  const { notify } = useOpsNotificationStore();

  useEffect(() => {
    setMounted(true);
  }, []);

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

      {/* Modal Desplegable de Configuración de Hardware en Portal */}
      {isOpen && mounted && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col text-white max-h-[90vh] animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabecera del Modal */}
            <div className="p-4 sm:p-5 border-b border-stone-800 flex items-center justify-between bg-stone-950/70">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                  <SlidersHorizontal size={20} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-white tracking-tight truncate">
                    Dispositivos & Hardware
                  </h2>
                  <p className="text-xs text-stone-400 truncate">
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

            {/* Pestañas para evitar repetición */}
            <div className="flex border-b border-stone-800 bg-stone-950/40 p-1.5 gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab("bluetooth")}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  activeTab === "bluetooth"
                    ? "bg-stone-800 text-white shadow-sm border border-stone-700/60"
                    : "text-stone-400 hover:text-stone-200"
                }`}
              >
                <Bluetooth size={14} className={btStatus.hasBluetooth ? "text-emerald-400" : "text-stone-400"} />
                <span>Bluetooth / Tiquetera</span>
                {btStatus.hasBluetooth && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("notifications")}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  activeTab === "notifications"
                    ? "bg-stone-800 text-white shadow-sm border border-stone-700/60"
                    : "text-stone-400 hover:text-stone-200"
                }`}
              >
                <Bell size={14} className={pushStatus === "granted" ? "text-emerald-400" : "text-amber-400"} />
                <span>Notificaciones</span>
                {pushStatus === "granted" && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                )}
              </button>
            </div>

            {/* Mensaje de retroalimentación temporal */}
            {feedback && (
              <div
                className={`mx-4 mt-3 p-3 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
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

            {/* Cuerpo del Modal con scroll */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 max-h-[60vh]">
              {activeTab === "bluetooth" ? (
                /* TAB BLUETOOTH */
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-blue-500/15 text-blue-400 border border-blue-500/30 flex items-center justify-center">
                          <Bluetooth size={18} />
                        </div>
                        <div>
                          <h3 className="text-xs font-bold text-white">Tiquetera Térmica ESC/POS</h3>
                          <p className="text-[11px] text-stone-400">
                            Impresoras 58mm y 80mm portátiles
                          </p>
                        </div>
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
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
                        className="flex-1 min-w-[130px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Bluetooth size={14} className={connectingBt ? "animate-spin" : ""} />
                        <span>{connectingBt ? "Buscando..." : "Buscar Tiquetera"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handlePrintTest}
                        disabled={printingTest}
                        className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Printer size={14} />
                        <span>Probar Ticket</span>
                      </button>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-stone-950/40 border border-stone-800 text-[11px] text-stone-400 flex items-center justify-between">
                    <span>Soporte Bluetooth en este dispositivo:</span>
                    <span className={`font-semibold ${isBluetoothSupported() ? "text-emerald-400" : "text-amber-400"}`}>
                      {isBluetoothSupported() ? "Habilitado" : "No detectado"}
                    </span>
                  </div>
                </div>
              ) : (
                /* TAB NOTIFICACIONES */
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-3">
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
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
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
                          className="flex-1 min-w-[130px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Bell size={14} />
                          <span>{activatingPush ? "Solicitando..." : "Activar Notificaciones"}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleTestAlert}
                        className="flex-1 min-w-[130px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Volume2 size={14} />
                        <span>Probar Sonido & Vibración</span>
                      </button>
                    </div>
                  </div>

                  <p className="text-[11px] text-stone-400 leading-relaxed px-1">
                    Las notificaciones emiten sonido y vibración cuando un plato o comanda está lista para ser servida o despachada.
                  </p>
                </div>
              )}
            </div>

            {/* Pie del Modal */}
            <div className="p-3 sm:p-4 border-t border-stone-800 bg-stone-950/70 flex justify-end">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Listo
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}

export function DeviceHardwareSettingsCard({ className = "" }: { className?: string }) {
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
        showMsg("success", "¡Ticket de prueba enviado correctamente!");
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
        showMsg("success", "¡Notificaciones activadas!");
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
    <div className={`bg-stone-900/60 border border-stone-800/80 rounded-3xl p-6 sm:p-8 space-y-5 text-xs ${className}`}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-800/80">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
            <Printer className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              Tiquetera Térmica Bluetooth & Hardware Komi
            </h3>
            <p className="text-xs text-stone-400">
              Conexión directa con impresoras térmicas ESC/POS (58mm / 80mm), notificaciones y alertas de caja/pedidos.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
              btStatus.hasBluetooth
                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                : "bg-stone-800 text-stone-400 border-stone-700"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${btStatus.hasBluetooth ? "bg-emerald-400 animate-pulse" : "bg-stone-500"}`} />
            {btStatus.hasBluetooth ? "Tiquetera Conectada" : "Tiquetera Desconectada"}
          </span>
          <button
            type="button"
            onClick={refreshStatus}
            className="p-2 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 border border-stone-800 transition cursor-pointer"
            title="Refrescar estado"
          >
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Feedback banner */}
      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2.5 animate-in fade-in duration-200 ${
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

      {/* Control de Impresora Bluetooth */}
      <div className="p-4 sm:p-5 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/15 text-blue-400 border border-blue-500/30 flex items-center justify-center">
              <Bluetooth size={20} />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white">Impresora Bluetooth ESC/POS</h4>
              <p className="text-[11px] text-stone-400">
                Imprime comandas y tickets de venta sin cables en impresoras portátiles o de mesa
              </p>
            </div>
          </div>
        </div>

        {btStatus.hasBluetooth && (
          <div className="p-3 rounded-xl bg-stone-900 border border-stone-800 text-xs text-stone-300 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="font-semibold text-white">
                Dispositivo: {btStatus.deviceName || "Impresora Térmica"}
              </span>
            </div>
            <button
              type="button"
              onClick={handleDisconnectBt}
              className="text-xs text-rose-400 hover:text-rose-300 font-bold px-2 py-1 rounded hover:bg-rose-500/10 cursor-pointer transition"
            >
              Desconectar
            </button>
          </div>
        )}

        <div className="flex items-center gap-2.5 flex-wrap pt-1">
          <button
            type="button"
            onClick={handleConnectBt}
            disabled={connectingBt}
            className="flex-1 min-w-[160px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-50 active:scale-95 shadow-md shadow-blue-600/20"
          >
            <Bluetooth size={15} className={connectingBt ? "animate-spin" : ""} />
            <span>{connectingBt ? "Buscando dispositivos..." : btStatus.hasBluetooth ? "Cambiar de Impresora" : "Buscar & Conectar Tiquetera"}</span>
          </button>

          <button
            type="button"
            onClick={handlePrintTest}
            disabled={printingTest}
            className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold border border-stone-700 transition-all cursor-pointer disabled:opacity-50 active:scale-95"
          >
            <Printer size={15} />
            <span>{printingTest ? "Imprimiendo..." : "Imprimir Ticket de Prueba"}</span>
          </button>
        </div>
      </div>

      {/* Alertas & Notificaciones de Hardware */}
      <div className="p-4 sm:p-5 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center justify-center">
              <Bell size={20} />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white">Alertas Operativas y Notificaciones</h4>
              <p className="text-[11px] text-stone-400">
                Avisos auditivos y vibratorios para nuevos pedidos en caja, cocina y delivery
              </p>
            </div>
          </div>

          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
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

        <div className="flex items-center gap-2.5 flex-wrap pt-1">
          {pushStatus !== "granted" && (
            <button
              type="button"
              onClick={handleActivatePush}
              disabled={activatingPush}
              className="flex-1 min-w-[160px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-50 active:scale-95"
            >
              <Bell size={15} />
              <span>{activatingPush ? "Solicitando permisos..." : "Activar Notificaciones"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleTestAlert}
            className="flex-1 min-w-[160px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold border border-stone-700 transition-all cursor-pointer active:scale-95"
          >
            <Volume2 size={15} />
            <span>Probar Sonido & Vibración</span>
          </button>
        </div>
      </div>

      {/* Diagnóstico técnico */}
      <div className="p-3.5 rounded-2xl bg-stone-950/40 border border-stone-800/80 text-[11px] text-stone-400 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-stone-500">Plataforma detectada:</span>
          <span className="font-semibold text-white">
            {isNative ? "📱 App Nativa Android (Capacitor)" : "🌐 Navegador Web / PWA"}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-stone-500">Soporte Bluetooth Web/App:</span>
          <span className="font-semibold text-emerald-400">
            {isBluetoothSupported() ? "Disponible" : "No disponible en este navegador"}
          </span>
        </div>
      </div>
    </div>
  );
}
