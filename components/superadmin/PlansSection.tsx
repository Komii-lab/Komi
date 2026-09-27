"use client";

import { useEffect, useState } from "react";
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
  Sparkles,
  AlertTriangle
} from "lucide-react";
import { SaaSPlan } from "@/lib/services/superadmin.service";

export default function PlansSection() {
  const [plans, setPlans] = useState<SaaSPlan[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal States
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SaaSPlan | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    description: "",
    priceMonthly: 59,
    priceAnnual: 590,
    limits: {
      maxProducts: 150,
      maxBranches: 2,
      maxUsers: 8,
    },
    isPopular: false,
    isDeprecated: false,
    features: ["Carta digital QR", "POS Táctil", "Cocina KDS", "Soporte WhatsApp"],
    featureInput: "",
  });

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

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/superadmin/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const json = await res.json();
      if (json.ok) {
        setShowCreateModal(false);
        fetchPlans();
      } else {
        alert(json.error || "Error al crear el plan");
      }
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleUpdatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    try {
      const res = await fetch("/api/superadmin/plans", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingPlan),
      });
      const json = await res.json();
      if (json.ok) {
        setEditingPlan(null);
        fetchPlans();
      } else {
        alert(json.error || "Error al actualizar el plan");
      }
    } catch (err: any) {
      alert(err.message);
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
        body: JSON.stringify({ id: plan.id, isDeprecated }),
      });
      if (res.ok) fetchPlans();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
              Matriz Tarifaria
            </span>
            <span className="text-xs text-stone-400">Planes y Límites de Capacidad</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
            Gestión de Planes SaaS
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchPlans}
            className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer"
            title="Refrescar catálogo"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs flex items-center gap-2 shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
          >
            <Plus size={16} />
            <span>Crear Nuevo Plan</span>
          </button>
        </div>
      </div>

      {/* Grid de Planes */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-stone-400">
          <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs">Cargando planes tarifarios...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {plans.map((p) => (
            <div
              key={p.id}
              className={`p-5 rounded-3xl border flex flex-col justify-between transition-all relative overflow-hidden ${
                p.isDeprecated
                  ? "bg-stone-900/40 border-stone-800 opacity-60"
                  : p.isPopular
                  ? "bg-stone-900/90 border-amber-500/50 shadow-xl shadow-amber-500/5"
                  : "bg-stone-900/80 border-stone-800 hover:border-stone-700"
              }`}
            >
              {p.isPopular && !p.isDeprecated && (
                <div className="absolute top-0 right-0 bg-amber-500 text-stone-950 text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-bl-xl shadow-md">
                  Más Popular
                </div>
              )}

              {p.isDeprecated && (
                <div className="absolute top-0 right-0 bg-stone-700 text-stone-300 text-[9px] font-bold uppercase tracking-wider px-3 py-1 rounded-bl-xl">
                  Obsoleto / Deprecado
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-bold text-white">{p.name}</h3>
                  <p className="text-xs text-stone-400 mt-1 line-clamp-2 leading-relaxed">
                    {p.description}
                  </p>
                </div>

                {/* Precios */}
                <div className="p-3 rounded-2xl bg-stone-950/70 border border-stone-800">
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-black text-white">S/ {p.priceMonthly}</span>
                    <span className="text-xs text-stone-400 font-semibold">/ mes</span>
                  </div>
                  <span className="text-[11px] text-stone-500 block mt-0.5">
                    Anual: <strong className="text-stone-300">S/ {p.priceAnnual}</strong> / año
                  </span>
                </div>

                {/* Límites de Capacidad */}
                <div className="space-y-1.5 text-xs text-stone-300">
                  <div className="flex items-center justify-between">
                    <span className="text-stone-400 flex items-center gap-1.5">
                      <Package size={13} className="text-stone-500" /> Productos:
                    </span>
                    <strong className="text-white">
                      {p.limits.maxProducts === -1 ? "Ilimitados" : p.limits.maxProducts}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-stone-400 flex items-center gap-1.5">
                      <Building2 size={13} className="text-stone-500" /> Sucursales:
                    </span>
                    <strong className="text-white">{p.limits.maxBranches} local{p.limits.maxBranches > 1 ? "es" : ""}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-stone-400 flex items-center gap-1.5">
                      <Users size={13} className="text-stone-500" /> Usuarios:
                    </span>
                    <strong className="text-white">Hasta {p.limits.maxUsers}</strong>
                  </div>
                </div>

                {/* Características destacadas */}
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
                  onClick={() => setEditingPlan(p)}
                  className="flex-1 py-1.5 px-3 rounded-xl bg-stone-800 hover:bg-stone-750 text-stone-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Edit3 size={13} />
                  <span>Editar Plan</span>
                </button>

                <button
                  onClick={() => handleToggleDeprecate(p)}
                  className={`p-1.5 rounded-xl border transition-colors cursor-pointer ${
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
          ))}
        </div>
      )}

      {/* MODAL CREAR PLAN */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-stone-900 border border-stone-700 rounded-3xl p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Layers size={18} className="text-amber-400" />
                Crear Nuevo Plan Tarifario
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-stone-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleCreatePlan} className="space-y-3.5 text-xs">
              <div>
                <label className="text-stone-300 font-semibold block mb-1">Nombre del Plan</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ej: Plan Dark Kitchen"
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-amber-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Slug identificador</label>
                  <input
                    type="text"
                    required
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })}
                    placeholder="darkkitchen"
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono focus:border-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Precio Mensual (S/)</label>
                  <input
                    type="number"
                    required
                    value={formData.priceMonthly}
                    onChange={(e) => setFormData({ ...formData, priceMonthly: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-amber-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-stone-300 font-semibold block mb-1">Precio Anual con Descuento (S/)</label>
                <input
                  type="number"
                  required
                  value={formData.priceAnnual}
                  onChange={(e) => setFormData({ ...formData, priceAnnual: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="text-stone-300 font-semibold block mb-1">Descripción Breve</label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Explicación del público objetivo..."
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white focus:border-amber-500 outline-none resize-none"
                />
              </div>

              {/* Límites */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-stone-400 text-[10px] block mb-1">Límite Productos</label>
                  <input
                    type="number"
                    value={formData.limits.maxProducts}
                    onChange={(e) => setFormData({ ...formData, limits: { ...formData.limits, maxProducts: Number(e.target.value) } })}
                    className="w-full px-2 py-1.5 bg-stone-950 border border-stone-800 rounded-lg text-white text-center"
                    placeholder="-1 para ilimitado"
                  />
                </div>
                <div>
                  <label className="text-stone-400 text-[10px] block mb-1">Sucursales</label>
                  <input
                    type="number"
                    value={formData.limits.maxBranches}
                    onChange={(e) => setFormData({ ...formData, limits: { ...formData.limits, maxBranches: Number(e.target.value) } })}
                    className="w-full px-2 py-1.5 bg-stone-950 border border-stone-800 rounded-lg text-white text-center"
                  />
                </div>
                <div>
                  <label className="text-stone-400 text-[10px] block mb-1">Usuarios</label>
                  <input
                    type="number"
                    value={formData.limits.maxUsers}
                    onChange={(e) => setFormData({ ...formData, limits: { ...formData.limits, maxUsers: Number(e.target.value) } })}
                    className="w-full px-2 py-1.5 bg-stone-950 border border-stone-800 rounded-lg text-white text-center"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3.5 py-2 rounded-xl text-stone-400 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold shadow-md cursor-pointer"
                >
                  Guardar Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL EDITAR PLAN */}
      {editingPlan && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-stone-900 border border-stone-700 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Edit3 size={16} className="text-amber-400" />
                Editar Plan: {editingPlan.name}
              </h3>
              <button onClick={() => setEditingPlan(null)} className="text-stone-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleUpdatePlan} className="space-y-3.5 text-xs">
              <div>
                <label className="text-stone-300 font-semibold block mb-1">Nombre Comercial</label>
                <input
                  type="text"
                  required
                  value={editingPlan.name}
                  onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Precio Mensual (S/)</label>
                  <input
                    type="number"
                    required
                    value={editingPlan.priceMonthly}
                    onChange={(e) => setEditingPlan({ ...editingPlan, priceMonthly: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="text-stone-300 font-semibold block mb-1">Precio Anual (S/)</label>
                  <input
                    type="number"
                    required
                    value={editingPlan.priceAnnual}
                    onChange={(e) => setEditingPlan({ ...editingPlan, priceAnnual: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-stone-300 font-semibold block mb-1">Límites de Capacidad</label>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <span className="text-[10px] text-stone-500 block">Productos (-1 libre)</span>
                    <input
                      type="number"
                      value={editingPlan.limits.maxProducts}
                      onChange={(e) => setEditingPlan({
                        ...editingPlan,
                        limits: { ...editingPlan.limits, maxProducts: Number(e.target.value) }
                      })}
                      className="w-full px-2 py-1.5 bg-stone-950 border border-stone-800 rounded-lg text-white text-center"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-stone-500 block">Sucursales</span>
                    <input
                      type="number"
                      value={editingPlan.limits.maxBranches}
                      onChange={(e) => setEditingPlan({
                        ...editingPlan,
                        limits: { ...editingPlan.limits, maxBranches: Number(e.target.value) }
                      })}
                      className="w-full px-2 py-1.5 bg-stone-950 border border-stone-800 rounded-lg text-white text-center"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-stone-500 block">Usuarios</span>
                    <input
                      type="number"
                      value={editingPlan.limits.maxUsers}
                      onChange={(e) => setEditingPlan({
                        ...editingPlan,
                        limits: { ...editingPlan.limits, maxUsers: Number(e.target.value) }
                      })}
                      className="w-full px-2 py-1.5 bg-stone-950 border border-stone-800 rounded-lg text-white text-center"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isPopular"
                  checked={editingPlan.isPopular}
                  onChange={(e) => setEditingPlan({ ...editingPlan, isPopular: e.target.checked })}
                  className="rounded text-amber-500"
                />
                <label htmlFor="isPopular" className="text-stone-300 cursor-pointer">
                  Marcar como "Más Popular" (Badge destacado)
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setEditingPlan(null)}
                  className="px-3.5 py-2 rounded-xl text-stone-400 hover:text-white"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold shadow-md cursor-pointer"
                >
                  Actualizar Plan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
