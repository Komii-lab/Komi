"use client";

import { useEffect, useState } from "react";
import {
  Wallet,
  Building2,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  Save,
  Phone,
  CreditCard,
  QrCode,
  ShieldCheck,
  Eye,
  Info
} from "lucide-react";
import { SaaSPaymentSettings } from "@/lib/services/superadmin.service";

interface PaymentConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const COMMON_BANKS = [
  "Banco de Crédito del Perú (BCP)",
  "BBVA Continental",
  "Interbank",
  "Scotiabank Perú",
  "Banco de la Nación",
  "BanBif",
  "Pichincha",
  "Caja Arequipa",
  "Caja Huancayo",
  "Caja Piura",
];

export default function PaymentConfigModal({
  isOpen,
  onClose,
  onSuccess,
}: PaymentConfigModalProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form states
  const [yapeActive, setYapeActive] = useState(true);
  const [yapeNumber, setYapeNumber] = useState("");
  const [yapeHolder, setYapeHolder] = useState("");

  const [bankActive, setBankActive] = useState(false);
  const [bankName, setBankName] = useState("Banco de Crédito del Perú (BCP)");
  const [bankAccount, setBankAccount] = useState("");
  const [bankCci, setBankCci] = useState("");
  const [bankHolder, setBankHolder] = useState("");

  const [supportPhone, setSupportPhone] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    setStatusMessage(null);
    setLoading(true);

    fetch(`/api/superadmin/payment-settings?_t=${Date.now()}`, { credentials: "same-origin" })
      .then((r) => r.json())
      .then((res) => {
        if (res.ok && res.data) {
          const d: SaaSPaymentSettings = res.data;
          setYapeActive(Boolean(d.yapeActive));
          setYapeNumber(d.yapeNumber || "");
          setYapeHolder(d.yapeHolder || "");

          setBankActive(Boolean(d.bankActive));
          setBankName(d.bankName || "Banco de Crédito del Perú (BCP)");
          setBankAccount(d.bankAccount || "");
          setBankCci(d.bankCci || "");
          setBankHolder(d.bankHolder || "");

          setSupportPhone(d.supportPhone || "");
        }
      })
      .catch((err) => {
        console.error("Error loading payment settings:", err);
      })
      .finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);

    try {
      const payload: Partial<SaaSPaymentSettings> = {
        yapeActive,
        yapeNumber: yapeNumber.trim(),
        yapeHolder: yapeHolder.trim(),
        bankActive,
        bankName: bankName.trim(),
        bankAccount: bankAccount.trim(),
        bankCci: bankCci.trim(),
        bankHolder: bankHolder.trim(),
        supportPhone: supportPhone.trim(),
      };

      const res = await fetch("/api/superadmin/payment-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (json.ok) {
        setStatusMessage({ type: 'success', text: "Cuentas de cobro actualizadas correctamente. El modal de bloqueo ya refleja estos cambios." });
        if (onSuccess) onSuccess();
        setTimeout(() => {
          onClose();
        }, 1200);
      } else {
        setStatusMessage({ type: 'error', text: json.error || "Error al guardar los datos de cobro" });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message || "Error de conexión al guardar" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="max-w-2xl w-full bg-stone-900 border border-stone-800 rounded-3xl p-4 sm:p-6 sm:p-7 shadow-2xl space-y-6 my-auto max-h-[92dvh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
        
        {/* Cabecera del Modal */}
        <div className="flex items-start justify-between border-b border-stone-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-purple-500/20 text-purple-400 flex items-center justify-center border border-purple-500/30">
              <Wallet size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-white">Configurar Cuentas de Cobro</h2>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-purple-500/20 text-purple-400 border border-purple-500/30">
                  Membresías SaaS
                </span>
              </div>
              <p className="text-xs text-stone-400 mt-0.5">
                Define qué medios de pago verán los clientes cuando su cuenta esté vencida o bloqueada.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Mensaje de estado */}
        {statusMessage && (
          <div
            className={`p-3.5 rounded-2xl text-xs flex items-center gap-2.5 font-medium border ${
              statusMessage.type === "success"
                ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                : "bg-rose-500/15 border-rose-500/30 text-rose-300"
            }`}
          >
            {statusMessage.type === "success" ? (
              <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle size={16} className="text-rose-400 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-stone-400 text-xs flex flex-col items-center gap-2">
            <Loader2 className="w-7 h-7 text-purple-400 animate-spin" />
            <span>Cargando configuración de cobro...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            
            {/* SECCIÓN 1: YAPE & PLIN */}
            <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
              yapeActive 
                ? "bg-purple-950/20 border-purple-500/40" 
                : "bg-stone-950/40 border-stone-800 opacity-75"
            }`}>
              <div className="flex items-center justify-between pb-3 border-b border-stone-800/80 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-300 flex items-center justify-center font-bold text-xs">
                    📱
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Yape & Plin</h3>
                    <p className="text-[11px] text-stone-400">Pago móvil directo con número de celular</p>
                  </div>
                </div>

                {/* Switch Yape */}
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <span className={`text-xs font-bold ${yapeActive ? "text-purple-400" : "text-stone-500"}`}>
                    {yapeActive ? "Habilitado" : "Deshabilitado"}
                  </span>
                  <div
                    onClick={() => setYapeActive(!yapeActive)}
                    className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors duration-200 ease-in-out ${
                      yapeActive ? "bg-purple-600" : "bg-stone-800"
                    }`}
                  >
                    <div
                      className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                        yapeActive ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </div>
                </label>
              </div>

              {yapeActive ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-stone-300 font-semibold mb-1">
                      Número de Celular Yape / Plin *
                    </label>
                    <input
                      type="text"
                      value={yapeNumber}
                      onChange={(e) => setYapeNumber(e.target.value)}
                      placeholder="946 826 535"
                      required={yapeActive}
                      className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-xs outline-none focus:border-purple-500"
                    />
                  </div>

                  <div>
                    <label className="block text-stone-300 font-semibold mb-1">
                      Nombre del Titular de Yape *
                    </label>
                    <input
                      type="text"
                      value={yapeHolder}
                      onChange={(e) => setYapeHolder(e.target.value)}
                      placeholder="Marlon Pecho / Komi SaaS"
                      required={yapeActive}
                      className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs outline-none focus:border-purple-500"
                    />
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-stone-500 italic">
                  Yape & Plin está desactivado. No se mostrará a los restaurantes bloqueados.
                </p>
              )}
            </div>

            {/* SECCIÓN 2: CUENTA BANCARIA / TRANSFERENCIA */}
            <div className={`p-4 sm:p-5 rounded-2xl border transition-all ${
              bankActive 
                ? "bg-orange-950/20 border-orange-500/40" 
                : "bg-stone-950/40 border-stone-800"
            }`}>
              <div className="flex items-center justify-between pb-3 border-b border-stone-800/80 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-orange-500/20 text-orange-300 flex items-center justify-center font-bold text-xs">
                    🏦
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Cuenta Bancaria (Transferencias / CCI)</h3>
                    <p className="text-[11px] text-stone-400">Depósito en ventanilla, cajero o transferencia interbancaria</p>
                  </div>
                </div>

                {/* Switch Banco */}
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <span className={`text-xs font-bold ${bankActive ? "text-orange-400" : "text-stone-500"}`}>
                    {bankActive ? "Habilitado" : "Deshabilitado"}
                  </span>
                  <div
                    onClick={() => setBankActive(!bankActive)}
                    className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors duration-200 ease-in-out ${
                      bankActive ? "bg-orange-500" : "bg-stone-800"
                    }`}
                  >
                    <div
                      className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-200 ease-in-out ${
                        bankActive ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </div>
                </label>
              </div>

              {bankActive ? (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-stone-300 font-semibold mb-1">
                        Entidad Financiera / Banco *
                      </label>
                      <input
                        type="text"
                        list="common-banks"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="Banco de Crédito del Perú (BCP)"
                        required={bankActive}
                        className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs outline-none focus:border-orange-500"
                      />
                      <datalist id="common-banks">
                        {COMMON_BANKS.map((b) => (
                          <option key={b} value={b} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label className="block text-stone-300 font-semibold mb-1">
                        Nombre del Titular de la Cuenta *
                      </label>
                      <input
                        type="text"
                        value={bankHolder}
                        onChange={(e) => setBankHolder(e.target.value)}
                        placeholder="Marlon Pecho / Empresa S.A.C."
                        required={bankActive}
                        className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-stone-300 font-semibold mb-1">
                        Número de Cuenta Bancaria *
                      </label>
                      <input
                        type="text"
                        value={bankAccount}
                        onChange={(e) => setBankAccount(e.target.value)}
                        placeholder="194-98471203-0-45"
                        required={bankActive}
                        className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-xs outline-none focus:border-orange-500"
                      />
                    </div>

                    <div>
                      <label className="block text-stone-300 font-semibold mb-1">
                        Código Interbancario (CCI) (Opcional)
                      </label>
                      <input
                        type="text"
                        value={bankCci}
                        onChange={(e) => setBankCci(e.target.value)}
                        placeholder="002-194-009847120304-58"
                        className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-xs outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-stone-950/60 border border-stone-800/80 flex items-center gap-2 text-[11px] text-stone-400">
                  <Info size={14} className="text-amber-400 shrink-0" />
                  <span>
                    La cuenta bancaria está <strong className="text-stone-300">desactivada</strong>. Los restaurantes bloqueados solo verán la opción de Yape y no se mostrarán números de cuenta bancaria.
                  </span>
                </div>
              )}
            </div>

            {/* SECCIÓN 3: WHATSAPP DE SOPORTE */}
            <div className="p-4 sm:p-5 rounded-2xl bg-stone-950/40 border border-stone-800 space-y-2 text-xs">
              <div className="flex items-center gap-2">
                <Phone size={15} className="text-emerald-400" />
                <h3 className="text-sm font-bold text-white">WhatsApp para Recepción de Comprobantes</h3>
              </div>
              <p className="text-[11px] text-stone-400">
                Número donde los clientes enviarán la captura o foto de su pago para solicitar la reactivación inmediata.
              </p>
              <div className="w-full sm:w-1/2 pt-1">
                <input
                  type="text"
                  value={supportPhone}
                  onChange={(e) => setSupportPhone(e.target.value)}
                  placeholder="946826535"
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-xs outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* VISTA PREVIA EN VIVO */}
            <div className="p-4 rounded-2xl bg-stone-950 border border-stone-800/90 space-y-2">
              <span className="text-[10px] uppercase font-bold text-stone-500 tracking-wider block">
                Vista Previa de lo que Verá el Cliente Bloqueado:
              </span>
              <div className="space-y-2">
                {yapeActive && (
                  <div className="p-2.5 rounded-xl bg-stone-900 border border-purple-500/30 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[10px] font-bold text-purple-400 uppercase block">Yape & Plin</span>
                      <span className="font-mono font-bold text-white">{yapeNumber || "946 826 535"}</span>
                      <span className="text-[10px] text-stone-400 block">Titular: {yapeHolder || "Marlon Pecho"}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-purple-500/20 text-purple-300 font-bold">Activo</span>
                  </div>
                )}

                {bankActive && (
                  <div className="p-2.5 rounded-xl bg-stone-900 border border-orange-500/30 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[10px] font-bold text-orange-400 uppercase block">{bankName}</span>
                      <span className="font-mono font-bold text-white text-[11px]">Cuenta: {bankAccount || "Por definir"}</span>
                      {bankCci && <span className="font-mono text-[10px] text-stone-400 block">CCI: {bankCci}</span>}
                    </div>
                    <span className="px-2 py-0.5 rounded text-[10px] bg-orange-500/20 text-orange-300 font-bold">Activo</span>
                  </div>
                )}

                {!yapeActive && !bankActive && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs">
                    ⚠️ Ambas cuentas están desactivadas. El cliente solo verá el botón directo para contactar a tu WhatsApp.
                  </div>
                )}
              </div>
            </div>

            {/* BOTONES DE ACCIÓN */}
            <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 sm:gap-3 pt-3 border-t border-stone-800">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-stone-400 hover:text-white transition cursor-pointer text-xs text-center"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-purple-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    <span>Guardar Cuentas de Cobro</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
