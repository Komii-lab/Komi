"use client";

import { useEffect, useState } from "react";
import { 
  FileText, 
  Plus, 
  Search, 
  DollarSign, 
  Calendar, 
  Building2, 
  RefreshCw, 
  CheckCircle2,
  Download,
  Wallet,
  SlidersHorizontal
} from "lucide-react";
import { SaaSPayment, SaaSAccount, SaaSPaymentSettings } from "@/lib/services/superadmin.service";
import PaymentConfigModal from "./PaymentConfigModal";

export default function PaymentsHistorySection() {
  const [payments, setPayments] = useState<SaaSPayment[]>([]);
  const [accounts, setAccounts] = useState<SaaSAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Configuración de cobros (Yape / Bancos)
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [paymentSettings, setPaymentSettings] = useState<SaaSPaymentSettings | null>(null);

  // Modal manual payment
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualData, setManualData] = useState({
    accountId: "",
    amount: 99,
    method: "Efectivo / Cobro Directo",
    reference: "",
    planName: "Pro Restobar",
    billingCycle: "monthly" as 'monthly' | 'annual',
  });

  const fetchPaymentSettings = () => {
    fetch("/api/superadmin/payment-settings", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((res) => {
        if (res.ok && res.data) setPaymentSettings(res.data);
      })
      .catch(console.error);
  };

  const fetchPayments = () => {
    setLoading(true);
    fetchPaymentSettings();
    Promise.all([
      fetch("/api/superadmin/payments", { credentials: "same-origin" }).then(r => r.json()),
      fetch("/api/superadmin/accounts", { credentials: "same-origin" }).then(r => r.json()),
    ])
      .then(([payRes, accRes]) => {
        if (payRes.ok) setPayments(payRes.data);
        if (accRes.ok) {
          setAccounts(accRes.data);
          if (accRes.data.length > 0 && !manualData.accountId) {
            setManualData(prev => ({ ...prev, accountId: accRes.data[0].id }));
          }
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const handleRegisterManual = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/superadmin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(manualData),
      });
      const json = await res.json();
      if (json.ok) {
        setShowManualModal(false);
        fetchPayments();
      } else {
        alert(json.error || "Error al registrar pago");
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const filteredPayments = payments.filter(p =>
    p.accountName.toLowerCase().includes(search.toLowerCase()) ||
    p.id.toLowerCase().includes(search.toLowerCase()) ||
    p.reference.toLowerCase().includes(search.toLowerCase()) ||
    p.method.toLowerCase().includes(search.toLowerCase())
  );

  const totalCollected = payments.reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              Libro Mayor Inmutable
            </span>
            <span className="text-xs text-stone-400">Auditoría Financiera de la Plataforma</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
            Historial de Pagos de Membresías
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={fetchPayments}
            className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer"
            title="Refrescar pagos"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>

          <button
            onClick={() => setShowConfigModal(true)}
            className="px-4 py-2.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/40 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-sm"
          >
            <Wallet size={16} className="text-purple-400" />
            <span>Configurar Cuentas de Cobro</span>
          </button>

          <button
            onClick={() => setShowManualModal(true)}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
          >
            <Plus size={16} />
            <span>Registrar Cobro Manual / Offline</span>
          </button>
        </div>
      </div>

      {/* KPI Rápido */}
      <div className="p-4 rounded-3xl bg-stone-900/80 border border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs text-stone-400 font-semibold uppercase">Total Cobrado en Membresías</span>
          <p className="text-2xl sm:text-3xl font-black text-white mt-0.5">
            S/ {totalCollected.toLocaleString()} PEN
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-stone-400">
          <CheckCircle2 size={16} className="text-emerald-400" />
          <span>{payments.length} transacciones auditadas y selladas criptográficamente</span>
        </div>
      </div>

      {/* BANNER DINÁMICO: Cuentas de Cobro Activas para Clientes Bloqueados */}
      <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-purple-950/25 via-stone-900/90 to-blue-950/20 border border-purple-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-purple-500/20 text-purple-400 flex items-center justify-center border border-purple-500/30 shrink-0 mt-0.5 sm:mt-0">
            <Wallet size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-white">Canales de Cobro para Membresías</h3>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-stone-800 text-stone-300 border border-stone-700">
                Visible en Pantalla de Bloqueo
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-1.5 text-xs text-stone-400">
              {/* Estado Yape */}
              <span className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${paymentSettings?.yapeActive ? "bg-purple-400 shadow-sm shadow-purple-400" : "bg-stone-600"}`} />
                <span>
                  Yape & Plin:{" "}
                  <strong className={paymentSettings?.yapeActive ? "text-purple-300 font-mono" : "text-stone-500"}>
                    {paymentSettings?.yapeActive ? (paymentSettings.yapeNumber || "Habilitado") : "Desactivado"}
                  </strong>
                </span>
              </span>

              <span className="text-stone-700 hidden sm:inline">•</span>

              {/* Estado Banco */}
              <span className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${paymentSettings?.bankActive ? "bg-blue-400 shadow-sm shadow-blue-400" : "bg-stone-600"}`} />
                <span>
                  Cuenta Bancaria:{" "}
                  <strong className={paymentSettings?.bankActive ? "text-blue-300" : "text-stone-500"}>
                    {paymentSettings?.bankActive ? (paymentSettings.bankName || "Habilitada") : "Desactivada (Oculta)"}
                  </strong>
                </span>
              </span>

              {paymentSettings?.supportPhone && (
                <>
                  <span className="text-stone-700 hidden sm:inline">•</span>
                  <span>
                    WhatsApp Soporte: <strong className="text-emerald-400 font-mono">{paymentSettings.supportPhone}</strong>
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <button
          onClick={() => setShowConfigModal(true)}
          className="px-4 py-2 rounded-xl bg-purple-600/25 hover:bg-purple-600/40 text-purple-200 border border-purple-500/40 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shrink-0 self-start md:self-auto"
        >
          <SlidersHorizontal size={14} />
          <span>Editar Medios de Pago</span>
        </button>
      </div>

      {/* Buscador */}
      <div className="p-3.5 rounded-2xl bg-stone-900/80 border border-stone-800 flex items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por ID, empresa, método o referencia..."
            className="w-full pl-9 pr-4 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-emerald-500 transition-colors"
          />
        </div>
      </div>

      {/* Lista de Transacciones: Tarjetas Móviles (<md) + Tabla Pro (>=md) */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <div className="py-12 text-center text-stone-500 bg-stone-900/60 border border-stone-800 rounded-3xl p-6">
            <div className="flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs">Consultando libro mayor de transacciones...</span>
            </div>
          </div>
        ) : filteredPayments.length === 0 ? (
          <div className="py-12 text-center text-stone-500 bg-stone-900/60 border border-stone-800 rounded-3xl p-6 text-xs">
            No se encontraron transacciones registradas.
          </div>
        ) : (
          filteredPayments.map((p) => (
            <div key={p.id} className="p-4 rounded-2xl bg-stone-900/90 border border-stone-800 space-y-3 shadow-lg">
              <div className="flex items-center justify-between gap-2 border-b border-stone-800/80 pb-2.5">
                <span className="font-mono text-xs font-bold text-stone-300 bg-stone-950 px-2 py-1 rounded border border-stone-800 truncate max-w-[180px]">
                  {p.id}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                  {p.status === 'success' ? 'Exitoso' : 'Reembolsado'}
                </span>
              </div>

              <div>
                <span className="font-bold text-white text-sm block">{p.accountName}</span>
                <span className="text-[11px] font-mono text-stone-500">{p.accountId}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-stone-950/70 border border-stone-800/70 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-stone-500 block">Plan / Ciclo</span>
                  <span className="font-semibold text-stone-200">{p.planName}</span>
                  <span className="text-[10px] text-stone-400 uppercase block">{p.billingCycle}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-semibold text-stone-500 block">Método</span>
                  <span className="font-medium text-stone-200">{p.method}</span>
                  <span className="text-[10px] text-stone-500 font-mono block truncate">{p.reference || 'Sin ref'}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-stone-400">
                  {new Date(p.paidAt).toLocaleDateString()} {new Date(p.paidAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                <span className="text-base font-black text-emerald-400">
                  S/ {p.amount.toFixed(2)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Tabla de Pagos Inmutable (Desktop y Tablet) */}
      <div className="hidden md:block rounded-3xl bg-stone-900/80 border border-stone-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-950/70 border-b border-stone-800 text-stone-400 uppercase font-semibold">
              <tr>
                <th className="py-3.5 px-4">ID Transacción</th>
                <th className="py-3.5 px-4">Empresa / Tienda</th>
                <th className="py-3.5 px-4">Plan & Ciclo</th>
                <th className="py-3.5 px-4">Método & Referencia</th>
                <th className="py-3.5 px-4 text-right">Monto</th>
                <th className="py-3.5 px-4">Fecha de Cobro</th>
                <th className="py-3.5 px-4 text-center">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/80">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-stone-500">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                      <span>Consultando libro mayor de transacciones...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-stone-500">
                    No se encontraron transacciones registradas.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-stone-850/50 transition-colors font-mono">
                    <td className="py-3.5 px-4 text-stone-300 font-bold">
                      {p.id}
                    </td>

                    <td className="py-3.5 px-4 font-sans">
                      <span className="font-bold text-white text-sm block">{p.accountName}</span>
                      <span className="text-[11px] font-mono text-stone-500">{p.accountId}</span>
                    </td>

                    <td className="py-3.5 px-4 font-sans">
                      <span className="font-semibold text-stone-200 block">{p.planName}</span>
                      <span className="text-[10px] text-stone-400 uppercase">{p.billingCycle}</span>
                    </td>

                    <td className="py-3.5 px-4 font-sans">
                      <span className="font-medium text-stone-200 block">{p.method}</span>
                      <span className="text-[10px] text-stone-500 font-mono">{p.reference}</span>
                    </td>

                    <td className="py-3.5 px-4 text-right font-bold text-white text-sm">
                      S/ {p.amount.toFixed(2)}
                    </td>

                    <td className="py-3.5 px-4 text-stone-400 font-sans text-[11px]">
                      {new Date(p.paidAt).toLocaleDateString()} {new Date(p.paidAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>

                    <td className="py-3.5 px-4 text-center font-sans">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        {p.status === 'success' ? 'Exitoso' : 'Reembolsado'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL REGISTRAR COBRO MANUAL */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="max-w-md w-full bg-stone-900 border border-stone-700 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <DollarSign size={18} className="text-emerald-400" />
                Registrar Cobro Manual / Offline
              </h3>
              <button onClick={() => setShowManualModal(false)} className="text-stone-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleRegisterManual} className="space-y-3.5 text-xs">
              <div>
                <label className="text-stone-300 font-semibold block mb-1">Empresa / Restaurante</label>
                <select
                  required
                  value={manualData.accountId}
                  onChange={(e) => setManualData({ ...manualData, accountId: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-emerald-500 outline-none"
                >
                  {accounts.map(a => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Monto Cobrado (S/)</label>
                  <input
                    type="number"
                    required
                    value={manualData.amount}
                    onChange={(e) => setManualData({ ...manualData, amount: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-emerald-500 outline-none"
                  />
                </div>
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Ciclo</label>
                  <select
                    value={manualData.billingCycle}
                    onChange={(e) => setManualData({ ...manualData, billingCycle: e.target.value as any })}
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-emerald-500 outline-none"
                  >
                    <option value="monthly">Mensual</option>
                    <option value="annual">Anual</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-stone-300 font-semibold block mb-1">Método de Cobro</label>
                <input
                  type="text"
                  required
                  value={manualData.method}
                  onChange={(e) => setManualData({ ...manualData, method: e.target.value })}
                  placeholder="Ej: Efectivo, Depósito en ventanilla, POS Físico"
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-stone-300 font-semibold block mb-1">Número de Operación / Referencia</label>
                <input
                  type="text"
                  value={manualData.reference}
                  onChange={(e) => setManualData({ ...manualData, reference: e.target.value })}
                  placeholder="Ej: REC-MAN-2026-001"
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-3.5 py-2 rounded-xl text-stone-400 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold shadow-md cursor-pointer"
                >
                  Asentar en Libro Mayor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Configuración de Cuentas de Cobro (Yape / Bancos) */}
      <PaymentConfigModal
        isOpen={showConfigModal}
        onClose={() => setShowConfigModal(false)}
        onSuccess={() => {
          fetchPaymentSettings();
        }}
      />
    </div>
  );
}
