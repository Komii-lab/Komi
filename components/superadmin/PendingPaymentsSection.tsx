"use client";

import { useEffect, useState } from "react";
import { 
  FileCheck2, 
  Check, 
  X, 
  ExternalLink, 
  Clock, 
  Building2, 
  RefreshCw, 
  CreditCard, 
  AlertCircle,
  Eye,
  CheckCircle2
} from "lucide-react";
import { SaaSPendingPayment } from "@/lib/services/superadmin.service";

export default function PendingPaymentsSection() {
  const [payments, setPayments] = useState<SaaSPendingPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [activeVoucher, setActiveVoucher] = useState<string | null>(null);

  const fetchPayments = () => {
    setLoading(true);
    fetch(`/api/superadmin/pending-payments?_t=${Date.now()}`, { credentials: "same-origin", cache: "no-store" })
      .then((r) => r.json())
      .then((res) => {
        if (res.ok) setPayments(res.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const handleAction = async (id: string, action: 'approve' | 'reject') => {
    if (processingId) return;
    let reason = "";
    if (action === 'reject') {
      const input = prompt("Ingresa el motivo del rechazo del comprobante (opcional):");
      if (input === null) return;
      reason = input;
    } else {
      if (!confirm("¿Aprobar este pago de suscripción? La membresía de la cuenta se activará/renovará de forma inmediata.")) return;
    }

    setProcessingId(id);
    try {
      const res = await fetch("/api/superadmin/pending-payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ id, action, reason }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        fetchPayments();
      } else {
        alert(json.error || "Error al procesar la solicitud");
      }
    } catch (err: any) {
      alert(err.message);
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
              Validación de Comprobantes
            </span>
            <span className="text-xs text-stone-400">Transferencias BCP, Yape y Plin por Verificar</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
            Bandeja de Pagos Pendientes
          </h1>
        </div>

        <button
          onClick={fetchPayments}
          className="self-start sm:self-auto p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer"
          title="Refrescar solicitudes"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {/* Grid de Solicitudes */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-stone-400">
          <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs">Consultando bandeja de depósitos...</p>
        </div>
      ) : payments.length === 0 ? (
        <div className="p-12 rounded-3xl bg-stone-900/60 border border-stone-800 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto border border-emerald-500/20">
            <CheckCircle2 size={24} />
          </div>
          <h3 className="text-base font-bold text-white">¡Bandeja al día!</h3>
          <p className="text-xs text-stone-400 max-w-sm mx-auto">
            No hay solicitudes de pago ni comprobantes pendientes de validación en este momento.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {payments.map((p) => (
            <div
              key={p.id}
              className={`p-5 rounded-3xl border transition-all flex flex-col justify-between ${
                p.status === 'pending'
                  ? 'bg-stone-900/90 border-amber-500/40 shadow-lg shadow-amber-500/5'
                  : p.status === 'approved'
                  ? 'bg-stone-900/60 border-emerald-500/30'
                  : 'bg-stone-900/60 border-stone-800 opacity-60'
              }`}
            >
              <div className="space-y-4">
                {/* Header de la tarjeta */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-stone-800 text-stone-300 font-mono">
                        {p.method.toUpperCase()}
                      </span>
                      <span className="text-xs text-stone-400 font-mono">{p.reference}</span>
                    </div>
                    <h3 className="text-base font-bold text-white mt-1">{p.accountName}</h3>
                    <p className="text-xs text-amber-400 font-semibold">{p.planName}</p>
                  </div>

                  <div className="text-right">
                    <span className="text-xl font-black text-white block">
                      S/ {p.amount.toFixed(2)}
                    </span>
                    <span className="text-[10px] text-stone-400 uppercase font-semibold">
                      Ciclo {p.billingCycle === 'annual' ? 'Anual' : 'Mensual'}
                    </span>
                  </div>
                </div>

                {/* Voucher Preview Banner */}
                {p.voucherUrl && (
                  <div
                    onClick={() => setActiveVoucher(p.voucherUrl)}
                    className="p-2.5 rounded-2xl bg-stone-950 border border-stone-800 hover:border-amber-500/50 flex items-center justify-between gap-2 text-xs text-stone-300 cursor-pointer transition-colors group"
                  >
                    <div className="flex items-center gap-2">
                      <Eye size={15} className="text-amber-400 group-hover:scale-110 transition-transform" />
                      <span className="font-medium">Ver comprobante / voucher adjunto</span>
                    </div>
                    <span className="text-[10px] text-stone-500">Click para ampliar</span>
                  </div>
                )}

                {/* Notas o motivo */}
                {p.notes && (
                  <div className="p-3 rounded-xl bg-stone-950/80 border border-stone-800/80 text-[11px] text-stone-300 leading-snug">
                    <span className="text-stone-500 font-semibold block uppercase text-[10px]">Detalles:</span>
                    {p.notes}
                  </div>
                )}

                <div className="flex items-center gap-2 text-[11px] text-stone-500">
                  <Clock size={12} />
                  <span>Recibido: {new Date(p.createdAt).toLocaleDateString()} {new Date(p.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>

              {/* Botones de Acción */}
              <div className="pt-3.5 border-t border-stone-800/80 mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className={`text-[11px] font-bold uppercase px-2.5 py-1 rounded-full border self-start ${
                  p.status === 'pending' ? 'bg-amber-500/15 text-amber-300 border-amber-500/30' :
                  p.status === 'approved' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' :
                  'bg-rose-500/15 text-rose-400 border-rose-500/30'
                }`}>
                  {p.status === 'pending' ? 'Pendiente de Revisión' :
                   p.status === 'approved' ? 'Aprobado y Activo' : 'Rechazado'}
                </span>

                {p.status === 'pending' && (
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      onClick={() => handleAction(p.id, 'reject')}
                      disabled={processingId === p.id}
                      className="flex-1 sm:flex-none px-3.5 py-2 sm:py-1.5 rounded-xl bg-stone-800 hover:bg-rose-500/20 disabled:opacity-50 text-stone-300 hover:text-rose-400 text-xs font-semibold border border-stone-700 hover:border-rose-500/30 transition-all cursor-pointer text-center"
                    >
                      Rechazar
                    </button>

                    <button
                      onClick={() => handleAction(p.id, 'approve')}
                      disabled={processingId === p.id}
                      className="flex-1 sm:flex-none px-4 py-2 sm:py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-stone-950 text-xs font-bold shadow-md shadow-emerald-500/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer text-center"
                    >
                      <Check size={14} />
                      <span>{processingId === p.id ? "Procesando..." : "Aprobar Pago"}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL ZOOM VOUCHER */}
      {activeVoucher && (
        <div
          onClick={() => setActiveVoucher(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-lg w-full bg-stone-900 border border-stone-700 rounded-3xl p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between border-b border-stone-800 pb-2">
              <span className="text-xs font-bold text-white">Inspección de Comprobante / Voucher</span>
              <button onClick={() => setActiveVoucher(null)} className="text-stone-400 hover:text-white">✕</button>
            </div>
            <div className="relative rounded-2xl overflow-hidden bg-black max-h-[70vh] flex items-center justify-center">
              <img
                src={activeVoucher}
                alt="Comprobante"
                className="max-h-[65vh] w-auto object-contain rounded-xl"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
