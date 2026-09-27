"use client";

import { useEffect, useState } from "react";
import { 
  CreditCard, 
  Plus, 
  Search, 
  PauseCircle, 
  PlayCircle, 
  XCircle, 
  RotateCcw, 
  RefreshCw,
  Building2,
  Calendar,
  DollarSign,
  CheckCircle2,
  Clock
} from "lucide-react";
import { SaaSSubscription, SaaSAccount, SaaSPlan } from "@/lib/services/superadmin.service";

export default function SubscriptionsSection() {
  const [subscriptions, setSubscriptions] = useState<SaaSSubscription[]>([]);
  const [accounts, setAccounts] = useState<SaaSAccount[]>([]);
  const [plans, setPlans] = useState<SaaSPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Assign Plan Modal
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignData, setAssignData] = useState({
    accountId: "",
    planId: "plan_pro",
    billingCycle: "monthly" as 'monthly' | 'annual',
  });

  const fetchSubscriptions = () => {
    setLoading(true);
    Promise.all([
      fetch("/api/superadmin/subscriptions", { credentials: "same-origin" }).then(r => r.json()),
      fetch("/api/superadmin/accounts", { credentials: "same-origin" }).then(r => r.json()),
      fetch("/api/superadmin/plans", { credentials: "same-origin" }).then(r => r.json()),
    ])
      .then(([subRes, accRes, planRes]) => {
        if (subRes.ok) setSubscriptions(subRes.data);
        if (accRes.ok) {
          setAccounts(accRes.data);
          if (accRes.data.length > 0 && !assignData.accountId) {
            setAssignData(prev => ({ ...prev, accountId: accRes.data[0].id }));
          }
        }
        if (planRes.ok) setPlans(planRes.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const handleUpdateStatus = async (id: string, status: SaaSSubscription['status'], promptText: string) => {
    if (!confirm(promptText)) return;

    try {
      const res = await fetch("/api/superadmin/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (res.ok) fetchSubscriptions();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleAssignPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/superadmin/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(assignData),
      });
      const json = await res.json();
      if (json.ok) {
        setShowAssignModal(false);
        fetchSubscriptions();
      } else {
        alert(json.error || "Error al asignar la suscripción");
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const filteredSubs = subscriptions.filter(s => {
    const matchesSearch =
      s.accountName.toLowerCase().includes(search.toLowerCase()) ||
      s.planName.toLowerCase().includes(search.toLowerCase()) ||
      s.id.toLowerCase().includes(search.toLowerCase());

    const matchesStatus = statusFilter === "all" || s.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              Membresías Recurrentes
            </span>
            <span className="text-xs text-stone-400">Ciclos de Cobro y Facturación SaaS</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
            Suscripciones y Membresías
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchSubscriptions}
            className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer"
            title="Refrescar suscripciones"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>

          <button
            onClick={() => setShowAssignModal(true)}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
          >
            <Plus size={16} />
            <span>Asignar Suscripción</span>
          </button>
        </div>
      </div>

      {/* Barra de Filtros */}
      <div className="p-3.5 rounded-2xl bg-stone-900/80 border border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por cliente, plan o suscripción..."
            className="w-full pl-9 pr-4 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-emerald-500 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-stone-200 focus:outline-none focus:border-emerald-500"
          >
            <option value="all">Todos los estados</option>
            <option value="active">Activas</option>
            <option value="trial">En Prueba</option>
            <option value="paused">Pausadas</option>
            <option value="canceled">Canceladas</option>
            <option value="expired">Vencidas</option>
          </select>
        </div>
      </div>

      {/* Tabla de Suscripciones */}
      <div className="rounded-3xl bg-stone-900/80 border border-stone-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-950/70 border-b border-stone-800 text-stone-400 uppercase font-semibold">
              <tr>
                <th className="py-3.5 px-4">Cliente / Empresa</th>
                <th className="py-3.5 px-4">Plan Asociado</th>
                <th className="py-3.5 px-4">Ciclo</th>
                <th className="py-3.5 px-4">Precio Actual</th>
                <th className="py-3.5 px-4">Estado</th>
                <th className="py-3.5 px-4">Próxima Renovación</th>
                <th className="py-3.5 px-4 text-right">Acciones de Cobro</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/80">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-stone-500">
                    <div className="flex flex-col items-center gap-2">
                      <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                      <span>Cargando estado de suscripciones...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredSubs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-stone-500">
                    No se encontraron suscripciones registradas.
                  </td>
                </tr>
              ) : (
                filteredSubs.map((sub) => (
                  <tr key={sub.id} className="hover:bg-stone-850/50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div>
                        <span className="font-bold text-white text-sm block">{sub.accountName}</span>
                        <span className="text-[11px] font-mono text-stone-400">{sub.id}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-stone-200">{sub.planName}</span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] uppercase font-bold bg-stone-800 text-stone-300 border border-stone-700">
                        {sub.billingCycle === 'annual' ? 'Anual' : 'Mensual'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 font-bold text-white text-sm">
                      S/ {sub.price.toFixed(2)}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                        sub.status === 'active' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' :
                        sub.status === 'trial' ? 'bg-blue-500/15 text-blue-400 border-blue-500/30' :
                        sub.status === 'paused' ? 'bg-amber-500/15 text-amber-400 border-amber-500/30' :
                        sub.status === 'canceled' ? 'bg-stone-800 text-stone-400 border-stone-700' :
                        'bg-rose-500/15 text-rose-400 border-rose-500/30'
                      }`}>
                        {sub.status === 'active' ? 'Activa' :
                         sub.status === 'trial' ? 'En Prueba' :
                         sub.status === 'paused' ? 'Pausada' :
                         sub.status === 'canceled' ? 'Cancelada' : 'Vencida'}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-stone-400 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <Calendar size={12} className="text-stone-500" />
                        <span>{new Date(sub.nextBillingDate).toLocaleDateString()}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Pausar / Reanudar */}
                        {sub.status === 'active' && (
                          <button
                            onClick={() => handleUpdateStatus(sub.id, 'paused', `¿Pausar la suscripción de "${sub.accountName}"? Se congelará el cobro temporalmente.`)}
                            className="p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 transition-colors cursor-pointer"
                            title="Pausar Suscripción"
                          >
                            <PauseCircle size={15} />
                          </button>
                        )}

                        {sub.status === 'paused' && (
                          <button
                            onClick={() => handleUpdateStatus(sub.id, 'active', `¿Reanudar la suscripción de "${sub.accountName}"? La cuenta volverá a activarse.`)}
                            className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 transition-colors cursor-pointer"
                            title="Reanudar Suscripción"
                          >
                            <PlayCircle size={15} />
                          </button>
                        )}

                        {/* Cancelar / Reactivar */}
                        {sub.status !== 'canceled' && (
                          <button
                            onClick={() => handleUpdateStatus(sub.id, 'canceled', `¿Cancelar la suscripción de "${sub.accountName}"?`)}
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition-colors cursor-pointer"
                            title="Cancelar Suscripción"
                          >
                            <XCircle size={15} />
                          </button>
                        )}

                        {sub.status === 'canceled' && (
                          <button
                            onClick={() => handleUpdateStatus(sub.id, 'active', `¿Reactivar la suscripción cancelada de "${sub.accountName}"?`)}
                            className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 transition-colors cursor-pointer"
                            title="Reactivar Suscripción"
                          >
                            <RotateCcw size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL ASIGNAR PLAN */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-stone-900 border border-stone-700 rounded-3xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <CreditCard size={18} className="text-emerald-400" />
                Asignar Plan o Renovar Membresía
              </h3>
              <button onClick={() => setShowAssignModal(false)} className="text-stone-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleAssignPlan} className="space-y-3.5 text-xs">
              <div>
                <label className="text-stone-300 font-semibold block mb-1">Empresa / Restaurante</label>
                <select
                  required
                  value={assignData.accountId}
                  onChange={(e) => setAssignData({ ...assignData, accountId: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-emerald-500 outline-none"
                >
                  {accounts.map(a => (
                    <option key={a.id} value={a.id}>{a.name} ({a.slug})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-stone-300 font-semibold block mb-1">Plan a Contratar</label>
                <select
                  required
                  value={assignData.planId}
                  onChange={(e) => setAssignData({ ...assignData, planId: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-emerald-500 outline-none"
                >
                  {plans.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} - Mensual: S/ {p.priceMonthly} | Anual: S/ {p.priceAnnual}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-stone-300 font-semibold block mb-1">Ciclo de Facturación</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAssignData({ ...assignData, billingCycle: 'monthly' })}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                      assignData.billingCycle === 'monthly'
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                        : 'bg-stone-950 border-stone-800 text-stone-400'
                    }`}
                  >
                    Mensual
                  </button>

                  <button
                    type="button"
                    onClick={() => setAssignData({ ...assignData, billingCycle: 'annual' })}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                      assignData.billingCycle === 'annual'
                        ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                        : 'bg-stone-950 border-stone-800 text-stone-400'
                    }`}
                  >
                    Anual (Descuento)
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-3.5 py-2 rounded-xl text-stone-400 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold shadow-md cursor-pointer"
                >
                  Confirmar Asignación
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
