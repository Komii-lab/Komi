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
  ShieldCheck,
  Timer,
  ArrowRight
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
    startDate: '',
    nextBillingDate: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [editNotice, setEditNotice] = useState<string | null>(null);
  const [subActionError, setSubActionError] = useState<string | null>(null);

  // Modal Configuración SUNAT
  const [sunatAccount, setSunatAccount] = useState<SaaSAccount | null>(null);
  const [showSunatModal, setShowSunatModal] = useState(false);

  const isFetchingRef = useRef(false);

  // Tick para refrescar vigencias relativas cada 15s en la UI
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), 15000);
    return () => clearInterval(timer);
  }, []);

  // Funciones de formateo y cálculo de fechas (Hora oficial Perú America/Lima UTC-5)
  const parseSubDateMs = (dateStr?: string): number => {
    if (!dateStr) return NaN;
    const trimmed = dateStr.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return new Date(`${trimmed}T23:59:59-05:00`).getTime();
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(trimmed)) {
      return new Date(`${trimmed}-05:00`).getTime();
    }
    return new Date(trimmed).getTime();
  };

  const getLimaParts = (ms: number) => {
    const dtf = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const parts = Object.fromEntries(dtf.formatToParts(new Date(ms)).map(p => [p.type, p.value]));
    return {
      year: parts.year,
      month: parts.month,
      day: parts.day,
      hour: parts.hour === '24' ? '00' : parts.hour,
      minute: parts.minute,
    };
  };

  const toDateInputValue = (dateStr?: string): string => {
    if (!dateStr) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr.trim())) return dateStr.trim();
    const ms = parseSubDateMs(dateStr);
    if (isNaN(ms)) return '';
    const p = getLimaParts(ms);
    return `${p.year}-${p.month}-${p.day}`;
  };

  const toDatetimeLocalValue = (dateStr?: string): string => {
    if (!dateStr) return '';
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(dateStr.trim())) return dateStr.trim();
    const ms = parseSubDateMs(dateStr);
    if (isNaN(ms)) return '';
    const p = getLimaParts(ms);
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  };

  const formatFriendlyDate = (dateStr?: string, withTime = true): string => {
    if (!dateStr) return 'No definida';
    const trimmed = dateStr.trim();
    const ms = !withTime && /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
      ? new Date(`${trimmed}T12:00:00-05:00`).getTime()
      : parseSubDateMs(trimmed);

    if (isNaN(ms)) return 'Fecha inválida';
    return new Date(ms).toLocaleString('es-PE', {
      timeZone: 'America/Lima',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
    });
  };

  const calculateVigencia = (expiryStr?: string, status?: SaaSSubscription['status'], pausedRemainingMs?: number | null) => {
    if (status === 'paused') {
      const remDays = pausedRemainingMs && pausedRemainingMs > 0
        ? Math.ceil(pausedRemainingMs / (1000 * 60 * 60 * 24))
        : 0;
      return {
        label: remDays > 0 ? `Pausada (${remDays}d congelados)` : 'Pausada (sin días)',
        isExpired: false,
        days: remDays,
        hours: 0,
        minutes: 0,
        statusClass: 'text-amber-300 bg-amber-500/15 border-amber-500/30',
      };
    }

    if (!expiryStr) {
      return {
        label: 'Sin fecha de vencimiento',
        isExpired: false,
        days: 0,
        hours: 0,
        minutes: 0,
        statusClass: 'text-stone-400 bg-stone-800/50 border-stone-700/60'
      };
    }

    const expiry = parseSubDateMs(expiryStr);

    if (isNaN(expiry)) {
      return {
        label: 'Fecha no válida',
        isExpired: false,
        days: 0,
        hours: 0,
        minutes: 0,
        statusClass: 'text-stone-400 bg-stone-800/50 border-stone-700/60'
      };
    }

    const now = Date.now();
    const diffMs = expiry - now;
    const isExpired = diffMs <= 0;
    const absDiffMs = Math.abs(diffMs);
    const days = Math.floor(absDiffMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((absDiffMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((absDiffMs % (1000 * 60 * 60)) / (1000 * 60));

    if (isExpired) {
      let expiredText = '';
      if (days === 0 && hours === 0) {
        expiredText = `Vencida hace ${Math.max(1, minutes)}m`;
      } else if (days === 0) {
        expiredText = `Vencida hace ${hours}h ${minutes}m`;
      } else {
        expiredText = `Vencida hace ${days}d ${hours}h`;
      }
      return {
        label: expiredText,
        isExpired: true,
        days,
        hours,
        minutes,
        statusClass: 'text-rose-400 bg-rose-500/15 border-rose-500/30'
      };
    }

    if (days === 0 && hours === 0) {
      return {
        label: `Vence en ${Math.max(1, minutes)}m`,
        isExpired: false,
        days,
        hours,
        minutes,
        statusClass: 'text-amber-400 bg-amber-500/15 border-amber-500/30 animate-pulse'
      };
    }

    if (days === 0) {
      return {
        label: `Vence hoy (${hours}h ${minutes}m)`,
        isExpired: false,
        days,
        hours,
        minutes,
        statusClass: 'text-amber-400 bg-amber-500/15 border-amber-500/30'
      };
    }

    if (days <= 5) {
      return {
        label: `Por vencer (${days}d ${hours}h)`,
        isExpired: false,
        days,
        hours,
        minutes,
        statusClass: 'text-amber-400 bg-amber-500/15 border-amber-500/30'
      };
    }

    return {
      label: `Vigente por ${days} días`,
      isExpired: false,
      days,
      hours,
      minutes,
      statusClass: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30'
    };
  };

  const fetchSubscriptions = () => {
    isFetchingRef.current = true;
    setLoading(true);
    setSubActionError(null);
    const t = Date.now();
    Promise.all([
      fetch(`/api/superadmin/subscriptions?_t=${t}`, { credentials: "same-origin", cache: "no-store" }).then(r => r.json()),
      fetch(`/api/superadmin/accounts?light=true&refresh=true&t=${t}`, { credentials: "same-origin", cache: "no-store" }).then(r => r.json()),
      fetch(`/api/superadmin/plans?_t=${t}`, { credentials: "same-origin", cache: "no-store" }).then(r => r.json()),
    ])
      .then(([subRes, accRes, planRes]) => {
        if (subRes.ok) {
          setSubscriptions(subRes.data);
        } else {
          setSubActionError(subRes.error || "No se pudieron cargar las suscripciones (sesión expirada o sin permisos).");
        }
        if (accRes.ok) {
          setAccounts(accRes.data);
          if (accRes.data.length > 0 && !assignData.accountId) {
            setAssignData(prev => ({ ...prev, accountId: accRes.data[0].id }));
          }
        }
        if (planRes.ok) setPlans(planRes.data);
      })
      .catch((err) => {
        console.error(err);
        setSubActionError(err?.message || "Error de conexión cargando suscripciones.");
      })
      .finally(() => {
        isFetchingRef.current = false;
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const handleUpdateStatus = async (sub: SaaSSubscription, status: SaaSSubscription['status'], promptText: string) => {
    if (!confirm(promptText)) return;

    try {
      const res = await fetch("/api/superadmin/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ id: sub.id, status }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        fetchSubscriptions();
      } else if (json?.code === 'REQUIRES_NEW_DEADLINE') {
        handleOpenEditModal(sub, json.error || "La suscripción ya venció. Define una nueva fecha límite o extiende días para reactivarla.");
      } else {
        alert(json.error || "No se pudo actualizar el estado de la suscripción.");
      }
    } catch (err: any) {
      alert(err.message || "Error de conexión al actualizar estado.");
    }
  };

  const handleQuickExtend = async (sub: SaaSSubscription, days: number) => {
    const confirmLabel = sub.status === 'paused' || sub.status === 'canceled'
      ? `¿Extender ${days} días y reactivar la suscripción de "${sub.accountName}"?`
      : `¿Extender ${days} días la suscripción de "${sub.accountName}"?`;
    if (!confirm(confirmLabel)) return;

    try {
      const targetStatus: SaaSSubscription['status'] = sub.status === 'trial' ? 'trial' : 'active';
      const res = await fetch("/api/superadmin/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ id: sub.id, extendDays: days, status: targetStatus }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        fetchSubscriptions();
      } else {
        alert(json.error || "No se pudo extender la suscripción.");
      }
    } catch (err: any) {
      alert(err.message || "Error de conexión al extender suscripción.");
    }
  };

  const handleOpenEditModal = (sub: SaaSSubscription, notice: string | null = null) => {
    setEditingSub(sub);
    setEditNotice(notice);
    const startDateFormatted = sub.startDate
      ? toDateInputValue(sub.startDate)
      : toDateInputValue(new Date().toISOString());

    let nextBillingFormatted = '';
    if (sub.nextBillingDate) {
      nextBillingFormatted = toDatetimeLocalValue(sub.nextBillingDate);
    } else {
      const p = getLimaParts(Date.now() + 30 * 86400000);
      nextBillingFormatted = `${p.year}-${p.month}-${p.day}T23:59`;
    }

    setEditForm({
      status: sub.status,
      planId: sub.planId,
      billingCycle: sub.billingCycle,
      price: sub.price,
      startDate: startDateFormatted,
      nextBillingDate: nextBillingFormatted,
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

  const handleQuickTimePreset = (timeStr: string) => {
    setEditForm(prev => {
      const datePart = prev.nextBillingDate ? prev.nextBillingDate.split('T')[0] : toDateInputValue(new Date().toISOString());
      const nextDt = `${datePart}T${timeStr}`;
      const expTime = parseSubDateMs(nextDt);
      const isPast = !isNaN(expTime) && expTime <= Date.now();
      return {
        ...prev,
        nextBillingDate: nextDt,
        status: prev.status !== 'canceled' && prev.status !== 'paused'
          ? (isPast ? 'expired' : (prev.status === 'trial' ? 'trial' : 'active'))
          : prev.status
      };
    });
  };

  const handleAddDaysToEditDate = (days: number) => {
    setEditForm(prev => {
      const nowMs = Date.now();
      let baseMs = nowMs;
      let timePart = '23:59';
      if (prev.nextBillingDate) {
        const [, tp] = prev.nextBillingDate.split('T');
        const parsedMs = parseSubDateMs(prev.nextBillingDate);
        if (!isNaN(parsedMs) && parsedMs > nowMs) {
          baseMs = parsedMs;
        }
        if (tp) timePart = tp.slice(0, 5);
      }
      const p = getLimaParts(baseMs + days * 86400000);
      const dateStr = `${p.year}-${p.month}-${p.day}`;
      return {
        ...prev,
        nextBillingDate: `${dateStr}T${timePart}`,
        status: prev.status === 'expired' ? 'active' : prev.status
      };
    });
  };

  const handleSetEndOfMonth = () => {
    setEditForm(prev => {
      const nowMs = Date.now();
      const parsedMs = prev.nextBillingDate ? parseSubDateMs(prev.nextBillingDate) : NaN;
      const refMs = !isNaN(parsedMs) && parsedMs > nowMs ? parsedMs : nowMs;
      const p = getLimaParts(refMs);
      const year = Number(p.year);
      const month = Number(p.month);
      const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const pad = (n: number) => n.toString().padStart(2, '0');
      const nextDt = `${year}-${pad(month)}-${pad(lastDay)}T23:59`;
      return {
        ...prev,
        nextBillingDate: nextDt,
        status: prev.status === 'expired' ? 'active' : prev.status
      };
    });
  };

  const handleSaveEditSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSub) return;
    setSavingEdit(true);
    setEditNotice(null);

    try {
      let startDateIso: string | undefined = undefined;
      if (editForm.startDate) {
        const ms = new Date(`${editForm.startDate}T00:00:00-05:00`).getTime();
        if (!isNaN(ms)) startDateIso = new Date(ms).toISOString();
      }

      let nextBillingIso: string | undefined = undefined;
      if (editForm.nextBillingDate) {
        const ms = parseSubDateMs(editForm.nextBillingDate);
        if (!isNaN(ms)) {
          nextBillingIso = new Date(ms).toISOString();
        }
      }

      const res = await fetch("/api/superadmin/subscriptions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          id: editingSub.id,
          status: editForm.status,
          planId: editForm.planId,
          billingCycle: editForm.billingCycle,
          price: editForm.price,
          startDate: startDateIso,
          nextBillingDate: nextBillingIso,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setEditingSub(null);
        setEditNotice(null);
        fetchSubscriptions();
      } else {
        setEditNotice(json.error || "Error al actualizar suscripción");
      }
    } catch (err: any) {
      setEditNotice(err.message || "Error de conexión al guardar");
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

      {subActionError && (
        <div className="p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-200 text-xs flex items-center justify-between gap-3">
          <span>{subActionError}</span>
          <button
            type="button"
            onClick={fetchSubscriptions}
            className="px-3 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 font-bold text-rose-100 cursor-pointer shrink-0"
          >
            Reintentar
          </button>
        </div>
      )}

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
                    <span className="text-[10px] uppercase font-bold text-stone-500 block">Precio & Vigencia</span>
                    <span className="font-bold text-white text-sm">S/ {sub.price.toFixed(2)}</span>
                    <span className="text-[10.5px] text-stone-300 block truncate">
                      Vence: {formatFriendlyDate(sub.nextBillingDate, true)}
                    </span>
                    {(() => {
                      const vig = calculateVigencia(sub.nextBillingDate, sub.status, sub.pausedRemainingMs);
                      return (
                        <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[9.5px] font-bold border ${vig.statusClass}`}>
                          {vig.label}
                        </span>
                      );
                    })()}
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

                    {(sub.status === 'active' || sub.status === 'trial') && (
                      <button
                        onClick={() => handleUpdateStatus(sub, 'paused', `¿Pausar la suscripción de "${sub.accountName}"?`)}
                        className="p-2 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/30 transition-colors cursor-pointer"
                        title="Pausar"
                      >
                        <PauseCircle size={15} />
                      </button>
                    )}

                    {sub.status === 'paused' && (
                      <button
                        onClick={() => handleUpdateStatus(sub, 'active', `¿Reanudar suscripción de "${sub.accountName}"?`)}
                        className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 transition-colors cursor-pointer"
                        title="Reanudar"
                      >
                        <PlayCircle size={15} />
                      </button>
                    )}

                    {sub.status !== 'canceled' && (
                      <button
                        onClick={() => handleUpdateStatus(sub, 'canceled', `¿Cancelar la suscripción de "${sub.accountName}"?`)}
                        className="p-2 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/30 transition-colors cursor-pointer"
                        title="Cancelar"
                      >
                        <XCircle size={15} />
                      </button>
                    )}

                    {sub.status === 'canceled' && (
                      <button
                        onClick={() => handleUpdateStatus(sub, 'active', `¿Reactivar la suscripción cancelada de "${sub.accountName}"?`)}
                        className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 transition-colors cursor-pointer"
                        title="Reactivar"
                      >
                        <RotateCcw size={15} />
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
                <th className="py-3 px-4">Vigencia y Vencimiento</th>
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

                    <td className="py-3 px-4 text-stone-300 text-[11px]">
                      {(() => {
                        const vig = calculateVigencia(sub.nextBillingDate, sub.status, sub.pausedRemainingMs);
                        return (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 font-mono text-[11.5px] text-white">
                              <Calendar size={12} className="text-purple-400 shrink-0" />
                              <span>{formatFriendlyDate(sub.nextBillingDate, true)}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              {sub.startDate && (
                                <span className="text-[10px] text-stone-500 font-mono">
                                  Inicio: {formatFriendlyDate(sub.startDate, false)}
                                </span>
                              )}
                              <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold border ${vig.statusClass}`}>
                                {vig.label}
                              </span>
                            </div>
                          </div>
                        );
                      })()}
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
                        {(sub.status === 'active' || sub.status === 'trial') && (
                          <button
                            onClick={() => handleUpdateStatus(sub, 'paused', `¿Pausar la suscripción de "${sub.accountName}"? Se congelará el acceso temporalmente.`)}
                            className="p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 transition-colors cursor-pointer"
                            title="Pausar Suscripción"
                          >
                            <PauseCircle size={15} />
                          </button>
                        )}

                        {sub.status === 'paused' && (
                          <button
                            onClick={() => handleUpdateStatus(sub, 'active', `¿Continuar y reanudar la suscripción de "${sub.accountName}"? La cuenta volverá a activarse.`)}
                            className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 transition-colors cursor-pointer"
                            title="Continuar / Reanudar Suscripción"
                          >
                            <PlayCircle size={15} />
                          </button>
                        )}

                        {/* CANCELAR / REACTIVAR */}
                        {sub.status !== 'canceled' && (
                          <button
                            onClick={() => handleUpdateStatus(sub, 'canceled', `¿Cancelar la suscripción de "${sub.accountName}"?`)}
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition-colors cursor-pointer"
                            title="Cancelar Suscripción"
                          >
                            <XCircle size={15} />
                          </button>
                        )}

                        {sub.status === 'canceled' && (
                          <button
                            onClick={() => handleUpdateStatus(sub, 'active', `¿Reactivar la suscripción cancelada de "${sub.accountName}"?`)}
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

      {/* MODAL GESTIONAR SUSCRIPCIÓN COMPLETA (Layout Ancho, Sin Scroll Vertical en Desktop) */}
      {editingSub && (() => {
        const vigencia = calculateVigencia(editForm.nextBillingDate, editForm.status, editingSub.pausedRemainingMs);
        const selectedPlan = plans.find(p => p.id === editForm.planId);
        const standardPrice = selectedPlan
          ? (editForm.billingCycle === 'annual' ? selectedPlan.priceAnnual : selectedPlan.priceMonthly)
          : 0;
        const isPriceCustomized = editForm.price !== standardPrice && standardPrice > 0;

        return (
          <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
            <div className="max-w-4xl lg:max-w-5xl w-full bg-stone-900 border border-stone-800 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150 my-auto max-h-[95vh] overflow-y-auto md:overflow-visible">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-stone-800/80 pb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-400">
                    <SlidersHorizontal size={20} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                        Gestionar Suscripción — {editingSub.accountName}
                      </h3>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${vigencia.statusClass}`}>
                        {vigencia.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-stone-400 font-mono mt-0.5">
                      <span>ID: {editingSub.id}</span>
                      <span className="text-stone-600">•</span>
                      <span className="text-stone-300">Cuenta: {editingSub.accountId}</span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setEditingSub(null)}
                  className="text-stone-400 hover:text-white p-1.5 rounded-xl hover:bg-stone-800 transition-colors"
                  title="Cerrar modal"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSaveEditSub} className="space-y-4 text-xs">
                {editNotice && (
                  <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs flex items-center gap-2">
                    <AlertTriangle size={15} className="text-amber-400 shrink-0" />
                    <span>{editNotice}</span>
                  </div>
                )}
                {/* GRID DE 2 COLUMNAS EN DESKTOP */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">

                  {/* COLUMNA IZQUIERDA: ESTADO + PLAN + PRECIO */}
                  <div className="md:col-span-6 space-y-3.5">
                    {/* 1. Estado de la suscripción */}
                    <div className="p-3.5 rounded-2xl bg-stone-950/70 border border-stone-800/80 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="text-stone-200 font-bold flex items-center gap-1.5">
                          <ShieldCheck size={14} className="text-emerald-400" />
                          Estado de Suscripción & Acceso
                        </label>
                        <span className="text-[10px] text-stone-400">Control de activación</span>
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {(['active', 'paused', 'canceled', 'trial', 'expired'] as const).map(st => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setEditForm(prev => ({ ...prev, status: st }))}
                            className={`py-2 px-1 rounded-xl border font-bold text-center cursor-pointer transition text-[11px] ${
                              editForm.status === st
                                ? st === 'active' ? 'bg-emerald-500 text-stone-950 border-emerald-400 shadow-md shadow-emerald-500/20' :
                                  st === 'paused' ? 'bg-amber-500 text-stone-950 border-amber-400 shadow-md shadow-amber-500/20' :
                                  st === 'canceled' ? 'bg-rose-500 text-white border-rose-400 shadow-md shadow-rose-500/20' :
                                  st === 'trial' ? 'bg-blue-500 text-white border-blue-400 shadow-md shadow-blue-500/20' :
                                  'bg-orange-500 text-stone-950 border-orange-400 shadow-md shadow-orange-500/20'
                                : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-white hover:border-stone-700'
                            }`}
                          >
                            {st === 'active' ? 'Activa' :
                             st === 'paused' ? 'Pausada' :
                             st === 'canceled' ? 'Cancelada' :
                             st === 'trial' ? 'Prueba' : 'Vencida'}
                          </button>
                        ))}
                      </div>
                      <p className="text-[10.5px] text-stone-400">
                        {editForm.status === 'active' && '✓ El cliente tiene acceso completo a comandera, caja, tienda web y reportes.'}
                        {editForm.status === 'trial' && '✓ Suscripción en modo demo/prueba de cortesía con límites activos.'}
                        {editForm.status === 'paused' && 'Tienda en pausa temporal; los accesos de venta quedan suspendidos.'}
                        {editForm.status === 'expired' && 'Suscripción vencida; se requiere renovación o prórroga para habilitar.'}
                        {editForm.status === 'canceled' && '✕ Suscripción dada de baja definitivamente por administración.'}
                      </p>
                    </div>

                    {/* 2. Plan comercial en caliente */}
                    <div className="p-3.5 rounded-2xl bg-stone-950/70 border border-stone-800/80 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white text-xs flex items-center gap-1.5">
                          <Layers size={14} className="text-amber-400" />
                          Plan y Condiciones Comerciales
                        </span>
                        <span className="text-[10px] text-stone-400">Afecta límites al instante</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-stone-300 text-[11px] block mb-1 font-semibold">Plan Asignado</label>
                          <select
                            value={editForm.planId}
                            onChange={(e) => handlePlanChangeInEdit(e.target.value)}
                            className="w-full px-3 py-2 bg-stone-900 border border-stone-700/80 rounded-xl text-white outline-none focus:border-emerald-500 font-semibold cursor-pointer"
                          >
                            {plans.map(p => (
                              <option key={p.id} value={p.id}>
                                {p.name} (S/ {p.priceMonthly}/mes)
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="text-stone-300 text-[11px] block mb-1 font-semibold">Ciclo de Facturación</label>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCycleChangeInEdit('monthly')}
                              className={`py-2 px-2 rounded-xl border text-[11px] font-bold cursor-pointer transition ${
                                editForm.billingCycle === 'monthly'
                                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                                  : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-white'
                              }`}
                            >
                              Mensual
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCycleChangeInEdit('annual')}
                              className={`py-2 px-2 rounded-xl border text-[11px] font-bold cursor-pointer transition relative ${
                                editForm.billingCycle === 'annual'
                                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                                  : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-white'
                              }`}
                            >
                              Anual
                              <span className="absolute -top-2 -right-1 px-1.5 py-0.2 bg-amber-500 text-stone-950 text-[8px] font-black rounded-full">
                                -20%
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-stone-300 text-[11px] font-semibold">
                            Precio Cobrado (Soles)
                          </label>
                          {isPriceCustomized && (
                            <button
                              type="button"
                              onClick={() => setEditForm(prev => ({ ...prev, price: standardPrice }))}
                              className="text-[10px] text-amber-400 hover:underline cursor-pointer"
                            >
                              Restablecer sugerido (S/ {standardPrice})
                            </button>
                          )}
                        </div>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 font-bold">S/</span>
                          <input
                            type="number"
                            step="0.01"
                            value={editForm.price}
                            onChange={(e) => setEditForm(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))}
                            className="w-full pl-8 pr-3 py-2 bg-stone-900 border border-stone-700/80 rounded-xl text-white font-bold outline-none focus:border-emerald-500 font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* COLUMNA DERECHA: FECHAS, HORAS Y PRÓRROGAS */}
                  <div className="md:col-span-6 space-y-3.5">
                    <div className="p-3.5 rounded-2xl bg-stone-950/70 border border-stone-800/80 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white text-xs flex items-center gap-1.5">
                          <Clock size={14} className="text-purple-400" />
                          Vigencia, Horario y Prórroga de Servicio
                        </span>
                        <span className="text-[10px] text-stone-400 font-mono">Lima (UTC-5)</span>
                      </div>

                      {/* FECHA DE INICIO Y VENCIMIENTO */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-stone-300 text-[11px] font-semibold flex items-center gap-1">
                              <Calendar size={12} className="text-stone-400" />
                              Fecha de Inicio
                            </label>
                            <button
                              type="button"
                              onClick={() => setEditForm(prev => ({ ...prev, startDate: toDateInputValue(new Date().toISOString()) }))}
                              className="text-[10px] text-stone-400 hover:text-emerald-400 cursor-pointer"
                            >
                              Hoy
                            </button>
                          </div>
                          <input
                            type="date"
                            required
                            value={editForm.startDate}
                            onChange={(e) => setEditForm(prev => ({ ...prev, startDate: e.target.value }))}
                            className="w-full px-3 py-2 bg-stone-900 border border-stone-700/80 rounded-xl text-white outline-none focus:border-purple-500 font-mono text-[11.5px]"
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-stone-300 text-[11px] font-semibold flex items-center gap-1">
                              <Timer size={12} className="text-purple-400" />
                              Vencimiento (Fecha y Hora)
                            </label>
                            <span className="text-[10px] text-purple-300 font-medium">Editable</span>
                          </div>
                          <input
                            type="datetime-local"
                            required
                            value={editForm.nextBillingDate}
                            onChange={(e) => {
                              const val = e.target.value;
                              let newStatus = editForm.status;
                              if (val && editForm.status !== 'canceled' && editForm.status !== 'paused') {
                                const dtMs = parseSubDateMs(val);
                                if (!isNaN(dtMs)) {
                                  if (dtMs <= Date.now()) {
                                    newStatus = 'expired';
                                  } else if (newStatus === 'expired') {
                                    newStatus = 'active';
                                  }
                                }
                              }
                              setEditForm(prev => ({ ...prev, nextBillingDate: val, status: newStatus }));
                            }}
                            className="w-full px-3 py-2 bg-stone-900 border border-purple-500/40 rounded-xl text-white outline-none focus:border-purple-400 font-mono text-[11.5px] focus:ring-1 focus:ring-purple-500/30"
                          />
                        </div>
                      </div>

                      {/* AJUSTES RÁPIDOS DE HORA */}
                      <div>
                        <span className="text-[10.5px] text-stone-400 block mb-1 font-medium">Ajuste rápido de hora de corte:</span>
                        <div className="grid grid-cols-4 gap-1.5">
                          {[
                            { label: '23:59 (Fin día)', value: '23:59' },
                            { label: '12:00 (Mediodía)', value: '12:00' },
                            { label: '08:00 (Apertura)', value: '08:00' },
                            { label: '00:00 (Medianoche)', value: '00:00' },
                          ].map(hp => (
                            <button
                              key={hp.value}
                              type="button"
                              onClick={() => handleQuickTimePreset(hp.value)}
                              className="py-1 px-1 rounded-lg bg-stone-900 hover:bg-stone-850 text-stone-300 border border-stone-800 text-[10px] font-medium transition cursor-pointer text-center"
                            >
                              {hp.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* AÑADIR PRÓRROGA RÁPIDA */}
                      <div>
                        <span className="text-[10.5px] text-stone-400 block mb-1 font-medium">Añadir prórroga rápida:</span>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                          {[7, 15, 30, 60, 365].map(d => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => handleAddDaysToEditDate(d)}
                              className="py-1.5 px-1.5 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-bold cursor-pointer transition text-center"
                            >
                              +{d} {d === 365 ? 'año' : 'd'}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={handleSetEndOfMonth}
                            className="py-1.5 px-1 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 border border-purple-500/40 text-[10px] font-bold cursor-pointer transition text-center"
                            title="Fijar vencimiento al último día del mes a las 23:59"
                          >
                            Fin de Mes
                          </button>
                        </div>
                      </div>

                      {/* RESUMEN VISUAL DE VIGENCIA */}
                      <div className="p-3 rounded-xl bg-stone-900/90 border border-stone-800 flex items-center justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <span className="text-[10px] text-stone-400 block uppercase font-bold tracking-wide">
                            Periodo Calculado
                          </span>
                          <div className="text-white font-mono text-xs flex items-center gap-1.5 flex-wrap">
                            <span>{formatFriendlyDate(editForm.startDate, false)}</span>
                            <ArrowRight size={12} className="text-stone-500 shrink-0" />
                            <span className="font-bold text-emerald-400">{formatFriendlyDate(editForm.nextBillingDate, true)}</span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10.5px] font-bold border ${vigencia.statusClass}`}>
                            {vigencia.label}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* BOTONES MODAL FOOTER */}
                <div className="flex flex-wrap items-center justify-between pt-3 border-t border-stone-800/80 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const accId = editingSub.accountId;
                      setEditingSub(null);
                      handleOpenSunat(accId);
                    }}
                    className="px-3.5 py-2 rounded-xl text-orange-400 bg-orange-500/10 hover:bg-orange-500/20 border border-orange-500/25 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <Receipt size={14} />
                    <span>Configurar SUNAT de esta cuenta</span>
                  </button>

                  <div className="flex items-center gap-2.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => setEditingSub(null)}
                      className="px-4 py-2 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800/60 font-medium transition cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={savingEdit}
                      className="px-6 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold shadow-lg shadow-emerald-500/20 cursor-pointer disabled:opacity-50 flex items-center gap-1.5 transition active:scale-95"
                    >
                      {savingEdit ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-stone-950 border-t-transparent rounded-full animate-spin" />
                          <span>Guardando...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={15} />
                          <span>Guardar Cambios</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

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
