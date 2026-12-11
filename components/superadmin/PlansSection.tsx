"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { 
  Layers, 
  Plus, 
  Edit3, 
  Check, 
  Archive, 
  RotateCcw, 
  RefreshCw, 
  Users, 
  Building2, 
  Package, 
  DollarSign, 
  AlertTriangle,
  Smartphone,
  ChefHat,
  Store,
  Bike,
  Receipt,
  Clock,
  FileText,
  MessageCircle,
  HelpCircle,
  X,
  Shield,
  Lock,
  Trash2,
  Tag,
  CheckCircle2,
  Sliders,
  Info,
  Star
} from "lucide-react";
import { SaaSPlan } from "@/lib/services/superadmin.service";

interface PlanFormState {
  id?: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  status: 'active' | 'inactive';
  visibility: 'public' | 'hidden';
  billingInterval: 'monthly' | 'annual' | 'quarterly' | 'semester';
  currency: 'PEN' | 'USD';
  priceMonthly: number;
  setupFee: number;
  annualDiscount: number;
  priceAnnual: number;
  trialDays: number;
  limits: {
    maxProducts: number;
    productsLimitType: 'hard' | 'soft' | 'unlimited';
    maxBranches: number;
    branchesLimitType: 'hard' | 'soft' | 'unlimited';
    maxUsers: number;
    usersLimitType: 'hard' | 'soft' | 'unlimited';
    maxTables: number;
    tablesLimitType: 'hard' | 'soft' | 'unlimited';
    maxOrdersPerMonth: number;
    ordersLimitType: 'hard' | 'soft' | 'unlimited';
  };
  modules: {
    waiterApp: boolean;
    kitchenKDS: boolean;
    qrMenu: boolean;
    delivery: boolean;
    cashControl: boolean;
    dailyMenuSchedule: boolean;
    electronicBilling: boolean;
    multiBranch: boolean;
    whatsappSupport: boolean;
  };
  isPopular: boolean;
  isDeprecated: boolean;
  features: string[];
  featureInput: string;
}

const getInitialForm = (plan?: SaaSPlan | null): PlanFormState => {
  if (!plan) {
    return {
      name: "",
      slug: "",
      category: "Restaurantes & Bares",
      description: "",
      status: "active",
      visibility: "public",
      billingInterval: "monthly",
      currency: "PEN",
      priceMonthly: 79,
      setupFee: 0,
      annualDiscount: 20,
      priceAnnual: 759,
      trialDays: 14,
      limits: {
        maxProducts: 150,
        productsLimitType: "hard",
        maxBranches: 1,
        branchesLimitType: "hard",
        maxUsers: 5,
        usersLimitType: "hard",
        maxTables: 20,
        tablesLimitType: "hard",
        maxOrdersPerMonth: 1000,
        ordersLimitType: "soft",
      },
      modules: {
        waiterApp: true,
        kitchenKDS: true,
        qrMenu: true,
        delivery: true,
        cashControl: true,
        dailyMenuSchedule: true,
        electronicBilling: false,
        multiBranch: false,
        whatsappSupport: true,
      },
      isPopular: false,
      isDeprecated: false,
      features: [
        "Comandero móvil para meseros",
        "Pantalla KDS en cocina en vivo",
        "Menú QR y delivery propio",
        "Control de caja y reportes",
      ],
      featureInput: "",
    };
  }

  const disc = plan.annualDiscount ?? 20;
  const calcAnnual = plan.priceAnnual || Math.round(plan.priceMonthly * 12 * (1 - disc / 100));

  return {
    id: plan.id,
    name: plan.name || "",
    slug: plan.slug || "",
    category: plan.category || "Restaurantes & Bares",
    description: plan.description || "",
    status: plan.status || (plan.isDeprecated ? "inactive" : "active"),
    visibility: plan.visibility || "public",
    billingInterval: plan.billingInterval || "monthly",
    currency: plan.currency || "PEN",
    priceMonthly: plan.priceMonthly ?? 0,
    setupFee: plan.setupFee ?? 0,
    annualDiscount: disc,
    priceAnnual: calcAnnual,
    trialDays: plan.trialDays ?? 14,
    limits: {
      maxProducts: plan.limits?.maxProducts ?? 100,
      productsLimitType: plan.limits?.productsLimitType ?? (plan.limits?.maxProducts === -1 ? "unlimited" : "hard"),
      maxBranches: plan.limits?.maxBranches ?? 1,
      branchesLimitType: plan.limits?.branchesLimitType ?? (plan.limits?.maxBranches === -1 ? "unlimited" : "hard"),
      maxUsers: plan.limits?.maxUsers ?? 5,
      usersLimitType: plan.limits?.usersLimitType ?? (plan.limits?.maxUsers === -1 ? "unlimited" : "hard"),
      maxTables: plan.limits?.maxTables ?? (plan.slug === 'pro' || plan.slug === 'enterprise' ? -1 : 20),
      tablesLimitType: plan.limits?.tablesLimitType ?? (plan.limits?.maxTables === -1 ? "unlimited" : "hard"),
      maxOrdersPerMonth: plan.limits?.maxOrdersPerMonth ?? -1,
      ordersLimitType: plan.limits?.ordersLimitType ?? "unlimited",
    },
    modules: {
      waiterApp: plan.modules?.waiterApp ?? true,
      kitchenKDS: plan.modules?.kitchenKDS ?? (plan.slug !== 'free'),
      qrMenu: plan.modules?.qrMenu ?? true,
      delivery: plan.modules?.delivery ?? (plan.slug !== 'free'),
      cashControl: plan.modules?.cashControl ?? (plan.slug !== 'free'),
      dailyMenuSchedule: plan.modules?.dailyMenuSchedule ?? (plan.slug !== 'free'),
      electronicBilling: plan.modules?.electronicBilling ?? (plan.slug === 'pro' || plan.slug === 'enterprise'),
      multiBranch: plan.modules?.multiBranch ?? (plan.slug === 'enterprise'),
      whatsappSupport: plan.modules?.whatsappSupport ?? (plan.slug !== 'free'),
    },
    isPopular: !!plan.isPopular,
    isDeprecated: !!plan.isDeprecated,
    features: plan.features || [],
    featureInput: "",
  };
};

export default function PlansSection() {
  const [plans, setPlans] = useState<SaaSPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modal State
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [formData, setFormData] = useState<PlanFormState>(getInitialForm());

  const fetchPlans = () => {
    setLoading(true);
    fetch("/api/superadmin/plans", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((res) => {
        if (res.ok) setPlans(res.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  const openCreateModal = () => {
    setFormData(getInitialForm(null));
    setModalMode('create');
  };

  const openEditModal = (plan: SaaSPlan) => {
    setFormData(getInitialForm(plan));
    setModalMode('edit');
  };

  const closeModal = () => {
    setModalMode(null);
  };

  // Auto calculate annual price when monthly or discount changes
  const handlePriceMonthlyChange = (val: number) => {
    const disc = formData.annualDiscount || 0;
    const calcAnnual = Math.round(val * 12 * (1 - disc / 100));
    setFormData(prev => ({
      ...prev,
      priceMonthly: val,
      priceAnnual: calcAnnual,
    }));
  };

  const handleAnnualDiscountChange = (disc: number) => {
    const calcAnnual = Math.round(formData.priceMonthly * 12 * (1 - disc / 100));
    setFormData(prev => ({
      ...prev,
      annualDiscount: disc,
      priceAnnual: calcAnnual,
    }));
  };

  // Handle limit type change (Hard vs Soft vs Unlimited)
  const handleLimitTypeChange = (
    key: 'products' | 'branches' | 'users' | 'tables' | 'orders',
    type: 'hard' | 'soft' | 'unlimited'
  ) => {
    setFormData(prev => {
      const nextLimits = { ...prev.limits };
      if (key === 'products') {
        nextLimits.productsLimitType = type;
        if (type === 'unlimited') nextLimits.maxProducts = -1;
        else if (nextLimits.maxProducts <= 0) nextLimits.maxProducts = 100;
      } else if (key === 'branches') {
        nextLimits.branchesLimitType = type;
        if (type === 'unlimited') nextLimits.maxBranches = -1;
        else if (nextLimits.maxBranches <= 0) nextLimits.maxBranches = 1;
      } else if (key === 'users') {
        nextLimits.usersLimitType = type;
        if (type === 'unlimited') nextLimits.maxUsers = -1;
        else if (nextLimits.maxUsers <= 0) nextLimits.maxUsers = 5;
      } else if (key === 'tables') {
        nextLimits.tablesLimitType = type;
        if (type === 'unlimited') nextLimits.maxTables = -1;
        else if (nextLimits.maxTables <= 0) nextLimits.maxTables = 20;
      } else if (key === 'orders') {
        nextLimits.ordersLimitType = type;
        if (type === 'unlimited') nextLimits.maxOrdersPerMonth = -1;
        else if (nextLimits.maxOrdersPerMonth <= 0) nextLimits.maxOrdersPerMonth = 500;
      }
      return { ...prev, limits: nextLimits };
    });
  };

  // Add feature bullet
  const handleAddFeature = () => {
    if (!formData.featureInput.trim()) return;
    setFormData(prev => ({
      ...prev,
      features: [...prev.features, prev.featureInput.trim()],
      featureInput: "",
    }));
  };

  const handleRemoveFeature = (idx: number) => {
    setFormData(prev => ({
      ...prev,
      features: prev.features.filter((_, i) => i !== idx),
    }));
  };

  // Submit Handler
  const handleSubmitPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const { featureInput: _discarded, ...cleanPlanData } = formData;
      if (modalMode === 'create') {
        const res = await fetch("/api/superadmin/plans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(cleanPlanData),
        });
        const json = await res.json();
        if (json.ok) {
          closeModal();
          fetchPlans();
        } else {
          alert(json.error || "Error al crear el plan");
        }
      } else if (modalMode === 'edit' && cleanPlanData.id) {
        const res = await fetch("/api/superadmin/plans", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...cleanPlanData, id: cleanPlanData.id }),
        });
        const json = await res.json();
        if (json.ok) {
          closeModal();
          fetchPlans();
        } else {
          alert(json.error || "Error al actualizar el plan");
        }
      }
    } catch (err: any) {
      alert(err.message || "Error al procesar el plan");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTogglePopular = async (plan: SaaSPlan) => {
    const willBePopular = !plan.isPopular;
    setPlans(prev =>
      prev.map(p => (p.id === plan.id ? { ...p, isPopular: willBePopular } : p))
    );

    try {
      const res = await fetch("/api/superadmin/plans", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: plan.id, isPopular: willBePopular }),
      });
      const json = await res.json();
      if (!json.ok) {
        fetchPlans();
        alert(json.error || "Error al actualizar estado destacado");
      }
    } catch (err: any) {
      fetchPlans();
      alert(err.message || "Error al actualizar estado destacado");
    }
  };

  const handleToggleDeprecate = async (plan: SaaSPlan) => {
    const isDeprecated = !plan.isDeprecated;
    const confirmMsg = isDeprecated 
      ? `¿Marcar como obsoleto/deprecado el plan "${plan.name}"? Ya no aparecerá para nuevos clientes, pero los que ya lo contrataron lo conservarán.`
      : `¿Reactivar el plan "${plan.name}" en el catálogo público?`;

    if (!confirm(confirmMsg)) return;

    try {
      const res = await fetch("/api/superadmin/plans", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ id: plan.id, isDeprecated }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        fetchPlans();
      } else {
        alert(json.error || "No se pudo actualizar el estado del plan.");
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleResetToOfficial = async () => {
    if (!confirm("¿Deseas restablecer el catálogo a los 3 planes oficiales (Starter S/79, Pro S/149, Enterprise S/299)? Se actualizarán precios, límites y módulos.")) return;
    setLoading(true);
    try {
      const res = await fetch("/api/superadmin/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      const json = await res.json();
      if (json.ok) {
        setPlans(json.data);
      } else {
        alert(json.error || "Error al restablecer planes");
      }
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const currencySymbol = (curr?: string) => (curr === 'USD' ? '$' : 'S/');

  return (
    <div className="space-y-6">
      {/* Cabecera Principal */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">
              Matriz Tarifaria
            </span>
            <span className="text-xs text-stone-400">Control Detallado de Planes, Características y Límites</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
            Gestión de Planes SaaS
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={fetchPlans}
            className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer"
            title="Refrescar catálogo"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>

          <button
            onClick={handleResetToOfficial}
            className="px-3.5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-800 text-stone-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Sincronizar y cargar los 3 planes oficiales"
          >
            <RotateCcw size={14} className="text-amber-400" />
            <span className="hidden sm:inline">Restablecer Oficiales</span>
          </button>

          <button
            onClick={openCreateModal}
            className="px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-orange-500/20 transition-all cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
          >
            <Plus size={16} />
            <span>Crear Nuevo Plan</span>
          </button>
        </div>
      </div>

      {/* Grid de Planes (1 col en móvil, 2 en tablet portrait, 3 en desktop medio, 4 en grande) */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-stone-400">
          <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs">Cargando planes tarifarios...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {plans.map((p) => {
            const curr = currencySymbol(p.currency);
            return (
              <div
                key={p.id}
                className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl border flex flex-col justify-between transition-all relative overflow-hidden ${
                  p.isDeprecated
                    ? "bg-stone-950/40 border-stone-800/80 opacity-60"
                    : p.isPopular
                    ? "bg-gradient-to-b from-stone-900/90 to-stone-950 border-orange-500/70 shadow-xl shadow-orange-500/15 ring-1 ring-orange-500/40"
                    : "bg-stone-900/80 border-stone-800 hover:border-stone-700"
                }`}
              >
                {p.isPopular && !p.isDeprecated && (
                  <div className="absolute top-0 right-0 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-bl-xl shadow-md flex items-center gap-1">
                    <Star size={10} className="fill-white" />
                    <span>Destacado Landing</span>
                  </div>
                )}

                {p.isDeprecated && (
                  <div className="absolute top-0 right-0 bg-stone-700 text-stone-300 text-[9px] font-bold uppercase tracking-wider px-3 py-1 rounded-bl-xl">
                    Obsoleto / Deprecado
                  </div>
                )}

                <div className="space-y-4">
                  {/* Encabezado y Categoría */}
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-stone-800 text-stone-300 border border-stone-700">
                        {p.category || "General"}
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${p.status === 'inactive' ? 'bg-red-500/10 text-red-400' : 'bg-emerald-500/10 text-emerald-400'}`}>
                        {p.status === 'inactive' ? 'Inactivo' : 'Activo'}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-white tracking-tight">{p.name}</h3>
                    <p className="text-xs text-stone-400 mt-1 line-clamp-2 leading-relaxed">
                      {p.description}
                    </p>
                  </div>

                  {/* Precios */}
                  <div className="p-3.5 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-1">
                    <div className="flex items-baseline gap-1">
                      <span className="text-2xl font-black text-white">
                        {curr} {p.priceMonthly}
                      </span>
                      <span className="text-xs text-stone-400 font-semibold">/ mes</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-stone-400 pt-1 border-t border-stone-800/80">
                      <span>Anual: <strong className="text-stone-200">{curr} {p.priceAnnual}</strong></span>
                      {p.annualDiscount ? (
                        <span className="text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded text-[10px]">
                          {p.annualDiscount}% OFF
                        </span>
                      ) : null}
                    </div>
                    {p.setupFee ? (
                      <p className="text-[10px] text-amber-400/90 pt-0.5">
                        + {curr} {p.setupFee} activación
                      </p>
                    ) : null}
                  </div>

                  {/* Límites de Capacidad Detallados */}
                  <div className="space-y-1.5 text-xs text-stone-300 bg-stone-950/40 p-2.5 rounded-xl border border-stone-800/60">
                    <p className="text-[10px] uppercase font-bold text-stone-500 tracking-wider mb-1">
                      Límites de Capacidad:
                    </p>
                    <div className="flex items-center justify-between">
                      <span className="text-stone-400 flex items-center gap-1.5">
                        <Package size={13} className="text-stone-500" /> Productos:
                      </span>
                      <span className="flex items-center gap-1 font-semibold text-white">
                        {p.limits.maxProducts === -1 ? "Ilimitados" : p.limits.maxProducts}
                        <span className="text-[9px] uppercase px-1 py-0.2 rounded bg-stone-800 text-stone-400">
                          {p.limits.productsLimitType || (p.limits.maxProducts === -1 ? "unlimited" : "hard")}
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-stone-400 flex items-center gap-1.5">
                        <Building2 size={13} className="text-stone-500" /> Sucursales:
                      </span>
                      <span className="flex items-center gap-1 font-semibold text-white">
                        {p.limits.maxBranches === -1 ? "Ilimitadas" : `${p.limits.maxBranches} local(es)`}
                        <span className="text-[9px] uppercase px-1 py-0.2 rounded bg-stone-800 text-stone-400">
                          {p.limits.branchesLimitType || "hard"}
                        </span>
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-stone-400 flex items-center gap-1.5">
                        <Users size={13} className="text-stone-500" /> Usuarios:
                      </span>
                      <span className="flex items-center gap-1 font-semibold text-white">
                        {p.limits.maxUsers === -1 ? "Ilimitados" : `${p.limits.maxUsers} usuarios`}
                        <span className="text-[9px] uppercase px-1 py-0.2 rounded bg-stone-800 text-stone-400">
                          {p.limits.usersLimitType || "hard"}
                        </span>
                      </span>
                    </div>

                    {p.limits.maxTables !== undefined && (
                      <div className="flex items-center justify-between">
                        <span className="text-stone-400 flex items-center gap-1.5">
                          <Store size={13} className="text-stone-500" /> Mesas:
                        </span>
                        <span className="flex items-center gap-1 font-semibold text-white">
                          {p.limits.maxTables === -1 ? "Ilimitadas" : `${p.limits.maxTables} mesas`}
                          <span className="text-[9px] uppercase px-1 py-0.2 rounded bg-stone-800 text-stone-400">
                            {p.limits.tablesLimitType || (p.limits.maxTables === -1 ? "unlimited" : "hard")}
                          </span>
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Módulos incluidos (Mini Badges) */}
                  {p.modules && (
                    <div className="pt-2 border-t border-stone-800/80">
                      <p className="text-[10px] uppercase font-bold text-stone-500 tracking-wider mb-1.5">
                        Módulos Activos:
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {p.modules.waiterApp && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                            Mesero
                          </span>
                        )}
                        {p.modules.kitchenKDS && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                            Cocina KDS
                          </span>
                        )}
                        {p.modules.qrMenu && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/20">
                            Carta QR
                          </span>
                        )}
                        {p.modules.delivery && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                            Delivery
                          </span>
                        )}
                        {p.modules.cashControl && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">
                            Caja
                          </span>
                        )}
                        {p.modules.electronicBilling && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20">
                            SUNAT
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Características visibles */}
                  <div className="pt-2 border-t border-stone-800/80 space-y-1">
                    {p.features.map((feat, fIdx) => (
                      <div key={fIdx} className="flex items-center gap-1.5 text-[11px] text-stone-400">
                        <Check size={12} className="text-emerald-400 shrink-0" />
                        <span className="truncate">{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Botones de Acción */}
                <div className="pt-4 border-t border-stone-800/80 mt-4 flex items-center justify-between gap-2">
                  <button
                    onClick={() => openEditModal(p)}
                    className="flex-1 py-2 px-2.5 rounded-xl bg-stone-800 hover:bg-stone-750 text-stone-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Edit3 size={13} />
                    <span>Editar</span>
                  </button>

                  <button
                    onClick={() => handleTogglePopular(p)}
                    className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      p.isPopular
                        ? "bg-amber-500/20 border-amber-500/50 text-amber-300 hover:bg-amber-500/30 shadow-sm"
                        : "bg-stone-800 border-stone-700 text-stone-400 hover:text-amber-400 hover:border-amber-500/40 hover:bg-stone-750"
                    }`}
                    title={p.isPopular ? "Quitar destacado del Landing" : "Destacar este plan en el Landing (Más Popular)"}
                  >
                    <Star size={13} className={p.isPopular ? "fill-amber-400 text-amber-400" : "text-stone-400"} />
                    <span>{p.isPopular ? "Destacado" : "Destacar"}</span>
                  </button>

                  <button
                    onClick={() => handleToggleDeprecate(p)}
                    className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                      p.isDeprecated
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                        : "bg-stone-800 border-stone-700 text-stone-400 hover:text-amber-400 hover:bg-stone-750"
                    }`}
                    title={p.isDeprecated ? "Reactivar Plan" : "Marcar como Obsoleto (Deprecar)"}
                  >
                    {p.isDeprecated ? <RotateCcw size={15} /> : <Archive size={15} />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DETALLADO DE CONTROL DE PLANES (CREAR & EDITAR)                     */}
      {/* ========================================================================= */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="max-w-2xl w-full bg-[#0d111c] border border-[#202945] rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden my-4 sm:my-6 animate-in fade-in zoom-in-95 duration-200">
            {/* Cabecera del Modal */}
            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-5 border-b border-[#1e2640] bg-[#0f1424]">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <Layers size={18} className="text-blue-500" />
                  {modalMode === 'create' ? "Crear Nuevo Plan" : `Editar Plan: ${formData.name}`}
                </h3>
                <p className="text-[11px] sm:text-xs text-stone-400 mt-0.5">
                  {modalMode === 'create'
                    ? "Crear plan de suscripción con límites y precios"
                    : "Configurar límites, módulos y precios del plan"}
                </p>
              </div>
              <button 
                onClick={closeModal} 
                className="w-8 h-8 rounded-full bg-stone-800/80 hover:bg-stone-700 text-stone-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Formulario */}
            <form onSubmit={handleSubmitPlan} className="p-4 sm:p-6 space-y-4 sm:space-y-6 max-h-[calc(88dvh-6rem)] overflow-y-auto pr-2 sm:pr-3">
              {/* SECCIÓN 1: INFORMACIÓN BÁSICA */}
              <div className="bg-[#13192b]/70 border border-[#202945] rounded-2xl p-5 space-y-4">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Info size={16} className="text-blue-400" />
                  Información Básica
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                      Nombre del Plan *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Ej: Pro Restobar"
                      className="w-full px-3.5 py-2.5 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                      Categoría / Tipo de Negocio
                    </label>
                    <input
                      type="text"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      placeholder="Ej: Restaurantes, Bares, Dark Kitchen..."
                      className="w-full px-3.5 py-2.5 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs focus:border-blue-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                    Descripción
                  </label>
                  <textarea
                    rows={2}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Describe el público objetivo o valor principal del plan..."
                    className="w-full px-3.5 py-2.5 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs focus:border-blue-500 outline-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                      Estado
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                      className="w-full px-3 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs focus:border-blue-500 outline-none cursor-pointer"
                    >
                      <option value="active">Activo</option>
                      <option value="inactive">Inactivo</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                      Visibilidad
                    </label>
                    <select
                      value={formData.visibility}
                      onChange={(e) => setFormData({ ...formData, visibility: e.target.value as any })}
                      className="w-full px-3 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs focus:border-blue-500 outline-none cursor-pointer"
                    >
                      <option value="public">Público</option>
                      <option value="hidden">Oculto (Privado)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                      Intervalo de Facturación
                    </label>
                    <select
                      value={formData.billingInterval}
                      onChange={(e) => setFormData({ ...formData, billingInterval: e.target.value as any })}
                      className="w-full px-3 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs focus:border-blue-500 outline-none cursor-pointer"
                    >
                      <option value="monthly">Mensual</option>
                      <option value="annual">Anual</option>
                      <option value="quarterly">Trimestral</option>
                      <option value="semester">Semestral</option>
                    </select>
                  </div>
                </div>

                {modalMode === 'create' && (
                  <div>
                    <label className="text-xs font-semibold text-stone-300 block mb-1">
                      Slug Identificador Único *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.slug}
                      onChange={(e) => setFormData({ ...formData, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })}
                      placeholder="ej: pro-restobar"
                      className="w-full px-3.5 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white font-mono text-xs focus:border-blue-500 outline-none"
                    />
                  </div>
                )}
              </div>

              {/* SECCIÓN 2: PRECIOS */}
              <div className="bg-[#13192b]/70 border border-[#202945] rounded-2xl p-5 space-y-4">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <DollarSign size={16} className="text-emerald-400" />
                  Precios &amp; Facturación
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                      Moneda
                    </label>
                    <select
                      value={formData.currency}
                      onChange={(e) => setFormData({ ...formData, currency: e.target.value as any })}
                      className="w-full px-3 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs focus:border-blue-500 outline-none cursor-pointer"
                    >
                      <option value="PEN">PEN - Soles (S/)</option>
                      <option value="USD">USD - Dólares ($)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                      Precio Base (Mensual) *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={formData.priceMonthly}
                      onChange={(e) => handlePriceMonthlyChange(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs font-mono font-bold focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                      Tarifa de Configuración (Opcional)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formData.setupFee}
                      onChange={(e) => setFormData({ ...formData, setupFee: Number(e.target.value) })}
                      placeholder="0"
                      className="w-full px-3 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs font-mono focus:border-blue-500 outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                      Descuento Anual (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={formData.annualDiscount}
                      onChange={(e) => handleAnnualDiscountChange(Number(e.target.value))}
                      placeholder="20"
                      className="w-full px-3 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs font-mono focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                      Precio Anual Calculado
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={formData.priceAnnual}
                      onChange={(e) => setFormData({ ...formData, priceAnnual: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs font-mono font-bold focus:border-blue-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                      Días de Prueba Gratuita
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={formData.trialDays}
                      onChange={(e) => setFormData({ ...formData, trialDays: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs font-mono focus:border-blue-500 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* SECCIÓN 3: CARACTERÍSTICAS Y LÍMITES (ENFOQUE PRINCIPAL) */}
              <div className="bg-[#13192b]/70 border border-[#202945] rounded-2xl p-5 space-y-5">
                <div>
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sliders size={16} className="text-amber-400" />
                    Características y Límites
                  </h4>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Define la capacidad máxima de cada recurso y el tipo de restricción (Estricta, Flexible o Ilimitada).
                  </p>
                </div>

                {/* Sub-bloque A: Límites de Recursos */}
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Sucursales */}
                    <div>
                      <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                        Sucursales / Locales
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          disabled={formData.limits.branchesLimitType === 'unlimited'}
                          value={formData.limits.branchesLimitType === 'unlimited' ? '' : formData.limits.maxBranches}
                          onChange={(e) => setFormData({
                            ...formData,
                            limits: { ...formData.limits, maxBranches: Number(e.target.value) }
                          })}
                          placeholder={formData.limits.branchesLimitType === 'unlimited' ? '∞ Ilimitado' : '1'}
                          className="flex-1 px-3 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs font-mono disabled:opacity-50 disabled:bg-stone-900 outline-none"
                        />
                        <select
                          value={formData.limits.branchesLimitType}
                          onChange={(e) => handleLimitTypeChange('branches', e.target.value as any)}
                          className="w-32 px-2.5 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs cursor-pointer focus:border-blue-500 outline-none"
                        >
                          <option value="hard">Hard (Estricto)</option>
                          <option value="soft">Soft (Flexible)</option>
                          <option value="unlimited">Ilimitado</option>
                        </select>
                      </div>
                    </div>

                    {/* Usuarios */}
                    <div>
                      <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                        Usuarios / Personal
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          disabled={formData.limits.usersLimitType === 'unlimited'}
                          value={formData.limits.usersLimitType === 'unlimited' ? '' : formData.limits.maxUsers}
                          onChange={(e) => setFormData({
                            ...formData,
                            limits: { ...formData.limits, maxUsers: Number(e.target.value) }
                          })}
                          placeholder={formData.limits.usersLimitType === 'unlimited' ? '∞ Ilimitado' : '5'}
                          className="flex-1 px-3 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs font-mono disabled:opacity-50 disabled:bg-stone-900 outline-none"
                        />
                        <select
                          value={formData.limits.usersLimitType}
                          onChange={(e) => handleLimitTypeChange('users', e.target.value as any)}
                          className="w-32 px-2.5 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs cursor-pointer focus:border-blue-500 outline-none"
                        >
                          <option value="hard">Hard (Estricto)</option>
                          <option value="soft">Soft (Flexible)</option>
                          <option value="unlimited">Ilimitado</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Productos */}
                    <div>
                      <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                        Productos en Carta
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          disabled={formData.limits.productsLimitType === 'unlimited'}
                          value={formData.limits.productsLimitType === 'unlimited' ? '' : formData.limits.maxProducts}
                          onChange={(e) => setFormData({
                            ...formData,
                            limits: { ...formData.limits, maxProducts: Number(e.target.value) }
                          })}
                          placeholder={formData.limits.productsLimitType === 'unlimited' ? '∞ Ilimitado' : '100'}
                          className="flex-1 px-3 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs font-mono disabled:opacity-50 disabled:bg-stone-900 outline-none"
                        />
                        <select
                          value={formData.limits.productsLimitType}
                          onChange={(e) => handleLimitTypeChange('products', e.target.value as any)}
                          className="w-32 px-2.5 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs cursor-pointer focus:border-blue-500 outline-none"
                        >
                          <option value="hard">Hard (Estricto)</option>
                          <option value="soft">Soft (Flexible)</option>
                          <option value="unlimited">Ilimitado</option>
                        </select>
                      </div>
                    </div>

                    {/* Mesas */}
                    <div>
                      <label className="text-xs font-semibold text-stone-300 block mb-1.5">
                        Mesas en Salón
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          disabled={formData.limits.tablesLimitType === 'unlimited'}
                          value={formData.limits.tablesLimitType === 'unlimited' ? '' : formData.limits.maxTables}
                          onChange={(e) => setFormData({
                            ...formData,
                            limits: { ...formData.limits, maxTables: Number(e.target.value) }
                          })}
                          placeholder={formData.limits.tablesLimitType === 'unlimited' ? '∞ Ilimitado' : '20'}
                          className="flex-1 px-3 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs font-mono disabled:opacity-50 disabled:bg-stone-900 outline-none"
                        />
                        <select
                          value={formData.limits.tablesLimitType}
                          onChange={(e) => handleLimitTypeChange('tables', e.target.value as any)}
                          className="w-32 px-2.5 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs cursor-pointer focus:border-blue-500 outline-none"
                        >
                          <option value="hard">Hard (Estricto)</option>
                          <option value="soft">Soft (Flexible)</option>
                          <option value="unlimited">Ilimitado</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sub-bloque B: Módulos del Sistema Incluidos */}
                <div className="pt-3 border-t border-[#202945] space-y-3">
                  <label className="text-xs font-semibold text-stone-300 block">
                    Módulos y Funcionalidades del Sistema Incluidos:
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <label className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${formData.modules.waiterApp ? 'bg-orange-600/15 border-orange-500/40 text-orange-200' : 'bg-[#0a0e1a] border-[#26304d] text-stone-400'}`}>
                      <input
                        type="checkbox"
                        checked={formData.modules.waiterApp}
                        onChange={(e) => setFormData({
                          ...formData,
                          modules: { ...formData.modules, waiterApp: e.target.checked }
                        })}
                        className="rounded text-orange-500 shrink-0"
                      />
                      <Smartphone size={15} className="shrink-0" />
                      <span className="text-xs font-medium">Comandero Móvil</span>
                    </label>

                    <label className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${formData.modules.kitchenKDS ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-200' : 'bg-[#0a0e1a] border-[#26304d] text-stone-400'}`}>
                      <input
                        type="checkbox"
                        checked={formData.modules.kitchenKDS}
                        onChange={(e) => setFormData({
                          ...formData,
                          modules: { ...formData.modules, kitchenKDS: e.target.checked }
                        })}
                        className="rounded text-emerald-500 shrink-0"
                      />
                      <ChefHat size={15} className="shrink-0" />
                      <span className="text-xs font-medium">Cocina KDS en Vivo</span>
                    </label>

                    <label className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${formData.modules.qrMenu ? 'bg-sky-600/15 border-sky-500/40 text-sky-200' : 'bg-[#0a0e1a] border-[#26304d] text-stone-400'}`}>
                      <input
                        type="checkbox"
                        checked={formData.modules.qrMenu}
                        onChange={(e) => setFormData({
                          ...formData,
                          modules: { ...formData.modules, qrMenu: e.target.checked }
                        })}
                        className="rounded text-sky-500 shrink-0"
                      />
                      <Store size={15} className="shrink-0" />
                      <span className="text-xs font-medium">Carta QR en Mesa</span>
                    </label>

                    <label className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${formData.modules.delivery ? 'bg-amber-600/15 border-amber-500/40 text-amber-200' : 'bg-[#0a0e1a] border-[#26304d] text-stone-400'}`}>
                      <input
                        type="checkbox"
                        checked={formData.modules.delivery}
                        onChange={(e) => setFormData({
                          ...formData,
                          modules: { ...formData.modules, delivery: e.target.checked }
                        })}
                        className="rounded text-amber-500 shrink-0"
                      />
                      <Bike size={15} className="shrink-0" />
                      <span className="text-xs font-medium">Delivery Propio (0%)</span>
                    </label>

                    <label className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${formData.modules.cashControl ? 'bg-purple-600/15 border-purple-500/40 text-purple-200' : 'bg-[#0a0e1a] border-[#26304d] text-stone-400'}`}>
                      <input
                        type="checkbox"
                        checked={formData.modules.cashControl}
                        onChange={(e) => setFormData({
                          ...formData,
                          modules: { ...formData.modules, cashControl: e.target.checked }
                        })}
                        className="rounded text-purple-500 shrink-0"
                      />
                      <Receipt size={15} className="shrink-0" />
                      <span className="text-xs font-medium">Control de Caja</span>
                    </label>

                    <label className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${formData.modules.dailyMenuSchedule ? 'bg-teal-600/15 border-teal-500/40 text-teal-200' : 'bg-[#0a0e1a] border-[#26304d] text-stone-400'}`}>
                      <input
                        type="checkbox"
                        checked={formData.modules.dailyMenuSchedule}
                        onChange={(e) => setFormData({
                          ...formData,
                          modules: { ...formData.modules, dailyMenuSchedule: e.target.checked }
                        })}
                        className="rounded text-teal-500 shrink-0"
                      />
                      <Clock size={15} className="shrink-0" />
                      <span className="text-xs font-medium">Menú por Horarios</span>
                    </label>

                    <label className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${formData.modules.electronicBilling ? 'bg-rose-600/15 border-rose-500/40 text-rose-200' : 'bg-[#0a0e1a] border-[#26304d] text-stone-400'}`}>
                      <input
                        type="checkbox"
                        checked={formData.modules.electronicBilling}
                        onChange={(e) => setFormData({
                          ...formData,
                          modules: { ...formData.modules, electronicBilling: e.target.checked }
                        })}
                        className="rounded text-rose-500 shrink-0"
                      />
                      <FileText size={15} className="shrink-0" />
                      <span className="text-xs font-medium">Facturación SUNAT</span>
                    </label>

                    <label className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${formData.modules.multiBranch ? 'bg-indigo-600/15 border-indigo-500/40 text-indigo-200' : 'bg-[#0a0e1a] border-[#26304d] text-stone-400'}`}>
                      <input
                        type="checkbox"
                        checked={formData.modules.multiBranch}
                        onChange={(e) => setFormData({
                          ...formData,
                          modules: { ...formData.modules, multiBranch: e.target.checked }
                        })}
                        className="rounded text-indigo-500 shrink-0"
                      />
                      <Building2 size={15} className="shrink-0" />
                      <span className="text-xs font-medium">Multi-Sucursal</span>
                    </label>

                    <label className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${formData.modules.whatsappSupport ? 'bg-emerald-600/15 border-emerald-500/40 text-emerald-200' : 'bg-[#0a0e1a] border-[#26304d] text-stone-400'}`}>
                      <input
                        type="checkbox"
                        checked={formData.modules.whatsappSupport}
                        onChange={(e) => setFormData({
                          ...formData,
                          modules: { ...formData.modules, whatsappSupport: e.target.checked }
                        })}
                        className="rounded text-emerald-500 shrink-0"
                      />
                      <Image src="/Wspicono.png" alt="WhatsApp" width={16} height={16} className="w-4 h-4 object-contain shrink-0" />
                      <span className="text-xs font-medium">Soporte WhatsApp</span>
                    </label>
                  </div>
                </div>

                {/* Sub-bloque C: Viñetas públicas (Features para Landing & Checkout) */}
                <div className="pt-3 border-t border-[#202945] space-y-2.5">
                  <label className="text-xs font-semibold text-stone-300 block">
                    Viñetas Comerciales del Plan (Features para clientes):
                  </label>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={formData.featureInput}
                      onChange={(e) => setFormData({ ...formData, featureInput: e.target.value })}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddFeature(); } }}
                      placeholder="Ej: Carta con fotos HD y modificadores..."
                      className="flex-1 px-3.5 py-2 bg-[#0a0e1a] border border-[#26304d] rounded-xl text-white text-xs outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddFeature}
                      className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      + Agregar
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {formData.features.map((feat, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-900 border border-stone-800 text-stone-300 text-[11px]"
                      >
                        <Check size={11} className="text-emerald-400 shrink-0" />
                        <span>{feat}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveFeature(idx)}
                          className="hover:text-red-400 ml-0.5 cursor-pointer"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* SECCIÓN 4: OPCIONES ADICIONALES */}
              <div className="flex items-center justify-between p-4 bg-[#13192b]/50 border border-[#202945] rounded-2xl">
                <div>
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Star size={14} className={formData.isPopular ? "fill-amber-400 text-amber-400" : "text-stone-400"} />
                    Destacar en el Landing (Recomendado / &quot;MÁS POPULAR&quot;)
                  </span>
                  <span className="text-[11px] text-stone-400 block mt-0.5">
                    Resalta visualmente este plan en la página principal con badge superior, borde luminoso naranja y escala destacada.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={formData.isPopular}
                  onChange={(e) => setFormData({ ...formData, isPopular: e.target.checked })}
                  className="w-5 h-5 rounded accent-orange-500 cursor-pointer"
                />
              </div>

              {/* Acciones de Footer */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#1e2640]">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-400 hover:text-white hover:bg-stone-800/60 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs shadow-lg shadow-orange-500/30 transition-all cursor-pointer hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
                >
                  {isSubmitting ? "Guardando..." : modalMode === 'create' ? "Crear Plan" : "Actualizar Plan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
