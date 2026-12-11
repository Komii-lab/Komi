"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useAuthStore } from "@/lib/stores/auth";
import {
  ShieldAlert,
  AlertTriangle,
  CalendarX,
  CreditCard,
  Phone,
  Copy,
  Check,
  LogOut,
  RefreshCw,
  ExternalLink,
  Lock,
  ChevronDown,
  Building2,
  ShieldCheck,
  Send,
  PauseCircle,
} from "lucide-react";
import { SubscriptionAccessStatus } from "@/lib/services/subscription-guard";

interface SubscriptionBlockedModalProps {
  statusData: SubscriptionAccessStatus;
  onRefresh?: () => Promise<void> | void;
}

export default function SubscriptionBlockedModal({
  statusData,
  onRefresh,
}: SubscriptionBlockedModalProps) {
  const router = useRouter();
  const { logout } = useAuthStore();
  const [showPaymentInfo, setShowPaymentInfo] = useState(false);
  const [showRenewalForm, setShowRenewalForm] = useState(false);
  const [renewalMethod, setRenewalMethod] = useState<"yape" | "plin" | "transferencia">("yape");
  const [renewalCycle, setRenewalCycle] = useState<"monthly" | "annual">(statusData.billingCycle || "monthly");
  const [renewalReference, setRenewalReference] = useState("");
  const [renewalNotes, setRenewalNotes] = useState("");
  const [submittingRenewal, setSubmittingRenewal] = useState(false);
  const [renewalSuccess, setRenewalSuccess] = useState<string | null>(null);
  const [renewalError, setRenewalError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignorar si clipboard no está disponible en WebView
    }
  };

  const handleSubmitRenewal = async (e: React.FormEvent) => {
    e.preventDefault();
    setRenewalError(null);
    setRenewalSuccess(null);

    if (renewalReference.trim().length < 3) {
      setRenewalError("Ingresa el número de operación o referencia (mínimo 3 caracteres).");
      return;
    }

    setSubmittingRenewal(true);
    try {
      const res = await fetch("/api/tenant/renewal-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method: renewalMethod,
          billingCycle: renewalCycle,
          reference: renewalReference.trim(),
          notes: renewalNotes.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setRenewalError(json.error || "No se pudo enviar la solicitud. Intenta nuevamente.");
        return;
      }
      setRenewalSuccess("Solicitud enviada a Pagos Pendientes. El equipo de Komi validará tu pago en breve.");
      setRenewalReference("");
      setRenewalNotes("");
    } catch (err: any) {
      setRenewalError(err?.message || "Error de conexión al enviar solicitud.");
    } finally {
      setSubmittingRenewal(false);
    }
  };

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  const handleCheckAgain = async () => {
    setIsRefreshing(true);
    try {
      if (onRefresh) {
        await onRefresh();
      } else {
        window.location.reload();
      }
    } finally {
      setTimeout(() => setIsRefreshing(false), 800);
    }
  };

  const isCanceled = statusData.reason === "canceled";
  const isPaused = statusData.reason === "paused";
  const isSuspended = statusData.reason === "suspended";

  const statusBadge = isCanceled
    ? { label: "Suscripción Cancelada", color: "bg-rose-500/15 text-rose-400 border-rose-500/30", icon: ShieldAlert }
    : isPaused
    ? { label: "Suscripción Pausada", color: "bg-amber-500/15 text-amber-400 border-amber-500/30", icon: PauseCircle }
    : isSuspended
    ? { label: "Acceso Suspendido", color: "bg-amber-500/15 text-amber-400 border-amber-500/30", icon: AlertTriangle }
    : { label: "Renovación Pendiente", color: "bg-orange-500/15 text-orange-400 border-orange-500/30", icon: CalendarX };

  const BadgeIcon = statusBadge.icon;
  const formattedPrice = Number(statusData.price || 0).toFixed(2);
  const cycleSuffix = statusData.billingCycle === "annual" ? "/ año" : "/ mes";
  const phoneDigits = (statusData.contactPhone || "983495868").replace(/\D/g, "") || "983495868";
  const waPhone = phoneDigits.length === 9 ? `51${phoneDigits}` : phoneDigits;

  const whatsappMessage = encodeURIComponent(
    `Hola equipo de Komi SaaS, me comunico para reactivar/renovar la suscripción de mi restaurante "${statusData.accountName}" (Plan: ${statusData.planName} - S/ ${formattedPrice} ${cycleSuffix}). ¿Me pueden brindar soporte?`
  );
  const whatsappUrl = `https://wa.me/${waPhone}?text=${whatsappMessage}`;

  return (
    <div className="fixed inset-0 z-[99999] bg-stone-950/95 backdrop-blur-xl flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-lg bg-stone-900 border border-stone-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 relative overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Glow de fondo */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* 1. Header con Ícono y Badge */}
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-16 h-16 rounded-3xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center text-rose-400 shadow-inner">
            <Lock size={32} className="stroke-[2.2]" />
          </div>

          <div className="space-y-1">
            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border uppercase tracking-wider ${statusBadge.color}`}>
              <BadgeIcon size={14} />
              <span>{statusBadge.label}</span>
            </span>

            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight pt-1">
              {statusData.title}
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-stone-300 leading-relaxed max-w-md">
            {statusData.message}
          </p>
        </div>

        {/* 2. Tarjeta con detalles de la cuenta */}
        <div className="bg-stone-950/80 border border-stone-800 rounded-2xl p-4 divide-y divide-stone-800/80 text-xs">
          <div className="flex items-center justify-between pb-2.5">
            <span className="text-stone-400 font-medium flex items-center gap-1.5">
              <Building2 size={14} className="text-stone-500" />
              Restaurante / Tienda
            </span>
            <span className="text-white font-bold">{statusData.accountName}</span>
          </div>

          <div className="flex items-center justify-between py-2.5">
            <span className="text-stone-400 font-medium flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-amber-400" />
              Plan Contratado
            </span>
            <span className="text-amber-400 font-bold">{statusData.planName}</span>
          </div>

          <div className="flex items-center justify-between pt-2.5">
            <span className="text-stone-400 font-medium flex items-center gap-1.5">
              <CreditCard size={14} className="text-emerald-400" />
              Monto de Renovación
            </span>
            <span className="text-white font-mono font-bold text-sm">
              S/ {formattedPrice} {cycleSuffix}
            </span>
          </div>
        </div>

        {/* 3. Acordeón Dinámico de Cuentas de Pago (Yape / Plin / Bancos) */}
        {(() => {
          const yapeActive = Boolean(
            statusData.paymentDetails?.yapeActive && statusData.paymentDetails?.yapeNumber?.trim()
          );
          const bankActive = Boolean(
            statusData.paymentDetails?.bankActive && statusData.paymentDetails?.bankAccount?.trim()
          );

          if (!yapeActive && !bankActive) return null;

          let accordionTitle = "Ver Cuentas de Pago (Yape y Cuenta Bancaria)";
          if (yapeActive && !bankActive) {
            accordionTitle = "Ver Número de Pago (Yape & Plin)";
          } else if (!yapeActive && bankActive) {
            accordionTitle = `Ver Cuenta de Transferencia (${statusData.paymentDetails?.bankName || "Banco"})`;
          }

          return (
            <div className="border border-stone-800 rounded-2xl overflow-hidden bg-stone-950/50">
              <button
                type="button"
                onClick={() => setShowPaymentInfo(!showPaymentInfo)}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-stone-300 hover:text-white transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <CreditCard size={15} className="text-emerald-400" />
                  <span>{accordionTitle}</span>
                </div>
                <ChevronDown
                  size={16}
                  className={`transform transition-transform text-stone-500 ${showPaymentInfo ? "rotate-180" : ""}`}
                />
              </button>

              {showPaymentInfo && (
                <div className="p-4 pt-1 space-y-3 text-xs border-t border-stone-800/80 bg-stone-950/90 animate-in fade-in duration-150">
                  {/* Yape / Plin (Solo si está activo) */}
                  {yapeActive && (
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-900 border border-stone-800">
                      <div>
                        <span className="text-[10px] font-bold text-purple-400 uppercase tracking-wider block">
                          Yape & Plin
                        </span>
                        <span className="text-sm font-mono font-bold text-white tracking-wide">
                          {statusData.paymentDetails.yapeNumber}
                        </span>
                        {statusData.paymentDetails.yapeHolder && (
                          <span className="text-[11px] text-stone-400 block mt-0.5">
                            Titular: {statusData.paymentDetails.yapeHolder}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(statusData.paymentDetails.yapeNumber.replace(/\s+/g, ""), "yape")}
                        className="p-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 transition-colors cursor-pointer"
                        title="Copiar número"
                      >
                        {copiedKey === "yape" ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                      </button>
                    </div>
                  )}

                  {/* Transferencia Bancaria (Solo si está activa) */}
                  {bankActive && (
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-900 border border-stone-800">
                      <div>
                        <span className="text-[10px] font-bold text-blue-400 uppercase tracking-wider block">
                          {statusData.paymentDetails.bankName || "Transferencia Bancaria"}
                        </span>
                        <span className="text-xs font-mono font-bold text-white tracking-wide block">
                          Cuenta: {statusData.paymentDetails.bankAccount}
                        </span>
                        {statusData.paymentDetails.bankCci && (
                          <span className="text-[10px] font-mono text-stone-400 block">
                            CCI: {statusData.paymentDetails.bankCci}
                          </span>
                        )}
                        {statusData.paymentDetails.bankHolder && (
                          <span className="text-[11px] text-stone-400 block mt-0.5">
                            Titular: {statusData.paymentDetails.bankHolder}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(statusData.paymentDetails.bankAccount.replace(/[\s-]/g, ""), "bcp")}
                        className="p-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 transition-colors cursor-pointer"
                        title="Copiar cuenta bancaria"
                      >
                        {copiedKey === "bcp" ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                      </button>
                    </div>
                  )}

                  <p className="text-[11px] text-stone-400 italic text-center pt-1">
                    Una vez realizado el abono, envía tu constancia por WhatsApp para la reactivación inmediata.
                  </p>
                </div>
              )}
            </div>
          );
        })()}

        {/* 3b. Enviar constancia / solicitar renovación directamente */}
        <div className="border border-stone-800 rounded-2xl overflow-hidden bg-stone-950/50">
          <button
            type="button"
            onClick={() => setShowRenewalForm(!showRenewalForm)}
            className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Send size={14} />
              <span>Enviar constancia / Solicitar renovación aquí</span>
            </div>
            <ChevronDown
              size={16}
              className={`transform transition-transform text-stone-500 ${showRenewalForm ? "rotate-180" : ""}`}
            />
          </button>

          {showRenewalForm && (
            <form onSubmit={handleSubmitRenewal} className="p-4 pt-2 space-y-3 text-xs border-t border-stone-800/80 bg-stone-950/90">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-stone-400 block mb-1">Método de pago</label>
                  <select
                    value={renewalMethod}
                    onChange={(e) => setRenewalMethod(e.target.value as any)}
                    className="w-full px-2.5 py-2 rounded-xl bg-stone-900 border border-stone-800 text-white text-xs outline-none focus:border-emerald-500"
                  >
                    <option value="yape">Yape</option>
                    <option value="plin">Plin</option>
                    <option value="transferencia">Transferencia</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] text-stone-400 block mb-1">Ciclo</label>
                  <select
                    value={renewalCycle}
                    onChange={(e) => setRenewalCycle(e.target.value as any)}
                    className="w-full px-2.5 py-2 rounded-xl bg-stone-900 border border-stone-800 text-white text-xs outline-none focus:border-emerald-500"
                  >
                    <option value="monthly">Mensual</option>
                    <option value="annual">Anual</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] text-stone-400 block mb-1">N° de operación o referencia *</label>
                <input
                  type="text"
                  required
                  value={renewalReference}
                  onChange={(e) => setRenewalReference(e.target.value)}
                  placeholder="Ej. YAPE-849201 o Nro Op. BCP"
                  className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-800 text-white text-xs outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-[11px] text-stone-400 block mb-1">Nota opcional (titular o comentario)</label>
                <input
                  type="text"
                  value={renewalNotes}
                  onChange={(e) => setRenewalNotes(e.target.value)}
                  placeholder="Ej. Abonado hoy 12:15 pm"
                  className="w-full px-3 py-2 rounded-xl bg-stone-900 border border-stone-800 text-white text-xs outline-none focus:border-emerald-500"
                />
              </div>

              {renewalError && (
                <p className="text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-lg px-2.5 py-1.5">
                  {renewalError}
                </p>
              )}
              {renewalSuccess && (
                <p className="text-[11px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-2.5 py-1.5">
                  {renewalSuccess}
                </p>
              )}

              <button
                type="submit"
                disabled={submittingRenewal}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 font-bold text-xs transition-colors cursor-pointer"
              >
                {submittingRenewal ? "Enviando solicitud..." : "Registrar pago para validación"}
              </button>
            </form>
          )}
        </div>

        {/* 4. Botones de Acción */}
        <div className="space-y-2.5 pt-2">
          {/* Botón WhatsApp */}
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-sm transition-all shadow-lg shadow-emerald-500/20 active:scale-98 cursor-pointer"
          >
            <Image src="/Wspicono.png" alt="WhatsApp" width={18} height={18} className="w-[18px] h-[18px] object-contain shrink-0" />
            <span>Contactar Soporte para Renovar / Reactivar</span>
            <ExternalLink size={14} className="opacity-75" />
          </a>

          {/* Botón Verificar de Nuevo */}
          <button
            type="button"
            onClick={handleCheckAgain}
            disabled={isRefreshing}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 font-semibold text-xs transition-colors cursor-pointer border border-stone-700/60"
          >
            <RefreshCw size={14} className={isRefreshing ? "animate-spin text-amber-400" : ""} />
            <span>{isRefreshing ? "Comprobando suscripción..." : "Ya realicé el pago / Verificar estado"}</span>
          </button>

          {/* Botón Cerrar Sesión */}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-1.5 py-2 text-stone-500 hover:text-stone-300 text-xs font-medium transition-colors cursor-pointer"
          >
            <LogOut size={13} />
            <span>Cerrar sesión o ingresar con otra cuenta</span>
          </button>
        </div>

      </div>
    </div>
  );
}
