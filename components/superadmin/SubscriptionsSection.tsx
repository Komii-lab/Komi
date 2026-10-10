"use client";

import { useEffect, useState, useRef } from "react";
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
  Clock,
  SlidersHorizontal,
  Edit3,
  Receipt,
  AlertTriangle,
  X,
  Layers,
  Sparkles
} from "lucide-react";
import { SaaSSubscription, SaaSAccount, SaaSPlan } from "@/lib/services/superadmin.service";
import SunatBillingModal from "./SunatBillingModal";

export default function SubscriptionsSection() {
  const [subscriptions, setSubscriptions] = useState<SaaSSubscription[]>([]);
  const [accounts, setAccounts] = useState<SaaSAccount[]>([]);
  const [plans, setPlans] = useState<SaaSPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Modal Asignar Plan
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [assignData, setAssignData] = useState({
    accountId: "",
    planId: "plan_pro",
    billingCycle: "monthly" as 'monthly' | 'annual',
  });

  // Modal Gestionar / Editar Suscripción Completa
  const [editingSub, setEditingSub] = useState<SaaSSubscription | null>(null);
  const [editForm, setEditForm] = useState({
    status: 'active' as SaaSSubscription['status'],
    planId: '',
    billingCycle: 'monthly' as 'monthly' | 'annual',
    price: 0,
    nextBillingDate: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Modal Configuración SUNAT
  const [sunatAccount, setSunatAccount] = useState<SaaSAccount | null>(null);
  const [showSunatModal, setShowSunatModal] = useState(false);

  const isFetchingRef = useRef(false);

  const fetchSubscriptions = () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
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
      .finally(() => {
        isFetchingRef.current = false;
        setLoading(false);
      });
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

  const handleQuickExtend = async (sub: SaaSSubscription, days: number) => {
    if (!confirm(`¿Extender ${days} días la suscripción de "${sub.accountName}"?`)) return;

    try {
      const res = await fetch("/api/superadmin/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: sub.id, extendDays: days, status: sub.status === 'expired' ? 'active' : undefined }),
      });
      if (res.ok) fetchSubscriptions();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleOpenEditModal = (sub: SaaSSubscription) => {
    setEditingSub(sub);
    const dateFormatted = sub.nextBillingDate 
      ? new Date(sub.nextBillingDate).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];

    setEditForm({
      status: sub.status,
      planId: sub.planId,
      billingCycle: sub.billingCycle,
      price: sub.price,
      nextBillingDate: dateFormatted,
    });
  };

  const handlePlanChangeInEdit = (newPlanId: string) => {
    const p = plans.find(x => x.id === newPlanId);
    setEditForm(prev => ({
      ...prev,
      planId: newPlanId,
      price: p ? (prev.billingCycle === 'annual' ? p.priceAnnual : p.priceMonthly) : prev.price
    }));
  };

  const handleCycleChangeInEdit = (cycle: 'monthly' | 'annual') => {
    const p = plans.find(x => x.id === editForm.planId);
    setEditForm(prev => ({
      ...prev,
      billingCycle: cycle,
      price: p ? (cycle === 'annual' ? p.priceAnnual : p.priceMonthly) : prev.price
    }));
  };

  const handleAddDaysToEditDate = (days: number) => {
    const current = editForm.nextBillingDate ? new Date(editForm.nextBillingDate) : new Date();
    const newDate = new Date(current.getTime() + days * 86400000);
    setEditForm(prev => ({
      ...prev,
      nextBillingDate: newDate.toISOString().split('T')[0]
    }));
  };

  const handleSaveEditSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSub) return;
    setSavingEdit(true);

    try {
      const res = await fetch("/api/superadmin/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingSub.id,
          status: editForm.status,
          planId: editForm.planId,
          billingCycle: editForm.billingCycle,
          price: editForm.price,
          nextBillingDate: editForm.nextBillingDate,
        }),
      });

      const json = await res.json();
      if (json.ok) {
        setEditingSub(null);
        fetchSubscriptions();
      } else {
        alert(json.error || "Error al actualizar suscripción");
      }
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleOpenSunat = (accountId: string) => {
    const acc = accounts.find(a => a.id === accountId || a.slug === accountId);
    if (acc) {
      setSunatAccount(acc);
      setShowSunatModal(true);
    } else {
      // Intentar abrir con datos de la suscripción
      const sub = subscriptions.find(s => s.accountId === accountId);
      if (sub) {
        setSunatAccount({
          id: sub.accountId,
          name: sub.accountName,
          slug: sub.accountId.replace('acc_', ''),
          status: 'active',
          planId: sub.planId,
          planName: sub.planName,
          ownerId: sub.accountId,
          ownerName: sub.accountName,
          ownerEmail: "",
          phone: "",
          address: "",
          createdAt: new Date().toISOString(),
          salesCount: 0,
          totalRevenue: 0,
          productsCount: 0,
          branchesCount: 1,
        });
        setShowSunatModal(true);
      }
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

      {/* Tabla de Suscripciones: Tarjetas en móvil + Tabla en Tablet/Desktop */}
      <div className="rounded-2xl sm:rounded-3xl bg-stone-900/80 border border-stone-800 overflow-hidden shadow-xl">
        {/* VISTA MÓVIL (< 768px): Tarjetas táctiles individuales */}
        <div className="md:hidden divide-y divide-stone-800/80">
          {loading ? (
            <div className="py-12 text-center text-stone-500 flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs">Cargando estado de suscripciones...</span>
            </div>
          ) : filteredSubs.length === 0 ? (
            <div className="py-12 text-center text-stone-500 text-xs px-4">
              No se encontraron suscripciones registradas.
            </div>
          ) : (
            filteredSubs.map((sub) => (
              <div key={sub.id} className="p-4 space-y-3 hover:bg-stone-850/40 transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-bold text-white text-sm block truncate">{sub.accountName}</span>
                    <span className="text-[11px] font-mono text-stone-400 block truncate">{sub.id}</span>
                  </div>

                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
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
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-stone-950/60 p-2.5 rounded-xl border border-stone-800/60">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-500 block">Plan & Ciclo</span>
                    <span className="font-semibold text-stone-200 block truncate">{sub.planName}</span>
                    <span className="text-[10px] uppercase font-mono text-stone-400">
                      {sub.billingCycle === 'annual' ? 'Anual' : 'Mensual'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-500 block">Precio & Renovación</span>
                    <span className="font-bold text-white text-sm">S/ {sub.price.toFixed(2)}</span>
                    <span className="text-[10px] text-stone-400 block truncate">
                      {new Date(sub.nextBillingDate).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {/* Botones de acción táctiles */}
                <div className="flex items-center justify-between gap-1.5 pt-1">
                  <button
                    onClick={() => handleOpenEditModal(sub)}
                    className="flex-1 py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <SlidersHorizontal size={14} />
                    <span>Gestionar</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleOpenSunat(sub.accountId)}
                      className="p-2 rounded-xl bg-orange-500/10 text-orange-400 border border-orange-500/30 transition-colors cursor-pointer"
                      title="SUNAT"
                    >
                      <Receipt size={15} />
                    </button>

                    <button
                      onClick={() => handleQuickExtend(sub, 30)}
                      className="px-2.5 py-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/30 transition-colors cursor-pointer text-[11px] font-bold"
                      title="Prórroga +30 días"
                    >
                      +30d
                    </button>

                    {sub.status === 'active' && (
                      <button
                        onClick={() => handleUpdateStatus(sub.id, 'paused', `¿Pausar la suscripción de "${sub.accountName}"?`)}
                        className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/30 transition-colors cursor-pointer"
                        title="Pausar"
                      >
                        <PauseCircle size={15} />
                      </button>
                    )}

                    {sub.status === 'paused' && (
                      <button
                        onClick={() => handleUpdateStatus(sub.id, 'active', `¿Reanudar suscripción de "${sub.accountName}"?`)}
                        className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 transition-colors cursor-pointer"
                        title="Reanudar"
                      >
                        <PlayCircle size={15} />
                      </button>
                    )}

                    {sub.status !== 'canceled' && (
                      <button
                        onClick={() => handleUpdateStatus(sub.id, 'canceled', `¿Cancelar la suscripción de "${sub.accountName}"?`)}
                        className="p-2 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/30 transition-colors cursor-pointer"
                        title="Cancelar"
                      >
                        <XCircle size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* VISTA TABLET & DESKTOP (>= 768px): Tabla amplia */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-950/70 border-b border-stone-800 text-stone-400 uppercase font-semibold text-[11px]">
              <tr>
                <th className="py-3 px-4">Cliente / Empresa</th>
                <th className="py-3 px-4">Plan Asociado</th>
                <th className="py-3 px-4">Ciclo</th>
                <th className="py-3 px-4">Precio Actual</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4">Próxima Renovación</th>
                <th className="py-3 px-4 text-right">Acciones de Cobro y Control</th>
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
                    <td className="py-3 px-4">
                      <div>
                        <span className="font-bold text-white text-sm block">{sub.accountName}</span>
                        <span className="text-[11px] font-mono text-stone-400">{sub.id}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span className="font-semibold text-stone-200">{sub.planName}</span>
                    </td>

                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] uppercase font-bold bg-stone-800 text-stone-300 border border-stone-700">
                        {sub.billingCycle === 'annual' ? 'Anual' : 'Mensual'}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-bold text-white text-sm">
                      S/ {sub.price.toFixed(2)}
                    </td>

                    <td className="py-3 px-4">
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

                    <td className="py-3 px-4 text-stone-400 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <Calendar size={12} className="text-stone-500" />
                        <span>{new Date(sub.nextBillingDate).toLocaleDateString()}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                        {/* BOTÓN GESTIONAR COMPLETO (Plan, Tiempo, Estado) */}
                        <button
                          onClick={() => handleOpenEditModal(sub)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                          title="Gestionar Plan, Prórroga y Fechas"
                        >
                          <SlidersHorizontal size={13} />
                          <span>Gestionar</span>
                        </button>

                        {/* CONFIGURAR SUNAT */}
                        <button
                          onClick={() => handleOpenSunat(sub.accountId)}
                          className="p-1.5 rounded-lg bg-orange-500/10 hover:bg-orange-500/20 text-orange-400 border border-orange-500/30 transition-colors cursor-pointer"
                          title="Configuración Fiscal SUNAT"
                        >
                          <Receipt size={14} />
                        </button>

                        {/* EXTENDER TIEMPO RÁPIDO (+30d) */}
                        <button
                          onClick={() => handleQuickExtend(sub, 30)}
                          className="p-1.5 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border border-purple-500/30 transition-colors cursor-pointer text-[10px] font-bold"
                          title="Prórroga rápida +30 días"
                        >
                          +30d
                        </button>

                        {/* PAUSAR / REANUDAR (CONTINUAR) */}
                        {sub.status === 'active' && (
                          <button
                            onClick={() => handleUpdateStatus(sub.id, 'paused', `¿Pausar la suscripción de "${sub.accountName}"? Se congelará el acceso temporalmente.`)}
                            className="p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 transition-colors cursor-pointer"
                            title="Pausar Suscripción"
                          >
                            <PauseCircle size={15} />
                          </button>
                        )}

                        {sub.status === 'paused' && (
                          <button
                            onClick={() => handleUpdateStatus(sub.id, 'active', `¿Continuar y reanudar la suscripción de "${sub.accountName}"? La cuenta volverá a activarse.`)}
                            className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 transition-colors cursor-pointer"
                            title="Continuar / Reanudar Suscripción"
                          >
                            <PlayCircle size={15} />
                          </button>
                        )}

                        {/* CANCELAR / REACTIVAR */}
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

      {/* MODAL GESTIONAR SUSCRIPCIÓN COMPLETA (Plan, Fecha/Prórroga, Estado) */}
      {editingSub && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-xl w-full bg-stone-900 border border-stone-800 rounded-3xl p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150 my-6">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                  <SlidersHorizontal size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Gestionar Suscripción — {editingSub.accountName}
                  </h3>
                  <p className="text-[11px] text-stone-400 font-mono">ID: {editingSub.id}</p>
                </div>
              </div>
              <button
                onClick={() => setEditingSub(null)}
                className="text-stone-400 hover:text-white p-1 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEditSub} className="space-y-4 text-xs">
              {/* 1. ESTADO DE LA SUSCRIPCIÓN */}
              <div>
                <label className="text-stone-300 font-semibold block mb-1.5">
                  Estado de la Suscripción
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {(['active', 'paused', 'canceled', 'trial', 'expired'] as const).map(st => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setEditForm(prev => ({ ...prev, status: st }))}
                      className={`py-2 px-2 rounded-xl border font-bold text-center cursor-pointer transition text-[11px] ${
                        editForm.status === st
                          ? st === 'active' ? 'bg-emerald-500 text-stone-950 border-emerald-400' :
                            st === 'paused' ? 'bg-amber-500 text-stone-950 border-amber-400' :
                            st === 'canceled' ? 'bg-rose-500 text-white border-rose-400' :
                            st === 'trial' ? 'bg-blue-500 text-white border-blue-400' :
                            'bg-orange-500 text-stone-950 border-orange-400'
                          : 'bg-stone-950 border-stone-800 text-stone-400 hover:text-white'
                      }`}
                    >
                      {st === 'active' ? 'Activa' :
                       st === 'paused' ? 'Pausada' :
                       st === 'canceled' ? 'Cancelada' :
                       st === 'trial' ? 'Prueba' : 'Vencida'}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. CAMBIO DE PLAN EN CALIENTE */}
              <div className="p-3.5 rounded-2xl bg-stone-950/70 border border-stone-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-xs flex items-center gap-1.5">
                    <Layers size={14} className="text-amber-400" />
                    Cambio de Plan en Caliente
                  </span>
                  <span className="text-[10px] text-stone-500">Afecta límites al instante</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-stone-400 text-[11px] block mb-1">Plan</label>
                    <select
                      value={editForm.planId}
                      onChange={(e) => handlePlanChangeInEdit(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-xl text-white outline-none focus:border-emerald-500"
                    >
                      {plans.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} (S/ {p.priceMonthly}/mes)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-stone-400 text-[11px] block mb-1">Ciclo de Facturación</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCycleChangeInEdit('monthly')}
                        className={`py-2 px-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
                          editForm.billingCycle === 'monthly'
                            ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                            : 'bg-stone-900 border-stone-800 text-stone-400'
                        }`}
                      >
                        Mensual
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCycleChangeInEdit('annual')}
                        className={`py-2 px-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
                          editForm.billingCycle === 'annual'
                            ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                            : 'bg-stone-900 border-stone-800 text-stone-400'
                        }`}
                      >
                        Anual
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-stone-400 text-[11px] block mb-1">
                    Precio Cobrado (Soles)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500 font-bold">S/</span>
                    <input
                      type="number"
                      step="0.01"
                      value={editForm.price}
                      onChange={(e) => setEditForm(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))}
                      className="w-full pl-8 pr-3 py-2 bg-stone-900 border border-stone-700 rounded-xl text-white font-bold outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* 3. CONTROL DE TIEMPO Y PRÓRROGA */}
              <div className="p-3.5 rounded-2xl bg-stone-950/70 border border-stone-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-xs flex items-center gap-1.5">
                    <Clock size={14} className="text-purple-400" />
                    Control de Tiempo y Próxima Renovación
                  </span>
                  <span className="text-[10px] text-stone-500">Prórrogas y vencimiento</span>
                </div>

                <div>
                  <label className="text-stone-400 text-[11px] block mb-1">Fecha de Renovación / Fin de Periodo</label>
                  <input
                    type="date"
                    required
                    value={editForm.nextBillingDate}
                    onChange={(e) => setEditForm(prev => ({ ...prev, nextBillingDate: e.target.value }))}
                    className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-xl text-white outline-none focus:border-purple-500 font-mono"
                  />
                </div>

                <div>
                  <span className="text-[11px] text-stone-400 block mb-1.5">Añadir Prórroga Rápida:</span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[7, 15, 30, 60, 365].map(d => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handleAddDaysToEditDate(d)}
                        className="py-1.5 px-2 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-bold cursor-pointer transition text-center"
                      >
                        +{d} {d === 365 ? 'año' : 'días'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* BOTONES MODAL */}
              <div className="flex items-center justify-between pt-2 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => {
                    const accId = editingSub.accountId;
                    setEditingSub(null);
                    handleOpenSunat(accId);
                  }}
                  className="px-3 py-2 rounded-xl text-orange-400 bg-orange-500/10 hover:bg-orange-500/20 border border-orange-500/20 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Receipt size={14} />
                  <span>Configurar SUNAT</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSub(null)}
                    className="px-3.5 py-2 rounded-xl text-stone-400 hover:text-white"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold shadow-md cursor-pointer disabled:opacity-50"
                  >
                    {savingEdit ? "Guardando..." : "Guardar Cambios"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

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

      {/* MODAL CONFIGURACIÓN SUNAT */}
      <SunatBillingModal
        isOpen={showSunatModal}
        onClose={() => setShowSunatModal(false)}
        restaurant={sunatAccount}
        onSuccess={fetchSubscriptions}
      />
    </div>
  );
}
