"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { Plus, Edit2, Trash2, ChevronUp, ChevronDown, X, Check, Loader2, Package, Zap, Ban, UtensilsCrossed, Search, FolderKanban, CheckCircle2 } from "lucide-react";
import { useAuthStore } from "@/lib/stores/auth";

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  display_order: number;
  is_active: boolean;
  menu_type: string;
  image: string;
  charges_taper?: boolean;
  send_to_kitchen?: boolean;
}

const BASE_MENU_TYPES = [
  { value: "criollo", label: "Criollo", color: "bg-amber-500/10 text-amber-400" },
  { value: "rapida", label: "Rápida", color: "bg-orange-500/10 text-orange-400" },
  { value: "ambos", label: "Ambos", color: "bg-purple-500/10 text-purple-400" },
];

function getMenuStyle(value: string, extraTypes: { value: string; label: string; color: string }[] = []) {
  const all = [...BASE_MENU_TYPES, ...extraTypes];
  return all.find((m) => m.value === value) || { value, label: value.charAt(0).toUpperCase() + value.slice(1), color: "bg-purple-500/10 text-purple-400" };
}

const emptyForm = {
  name: "",
  slug: "",
  description: "",
  menu_type: "ambos",
  display_order: 0,
  is_active: true,
  image: "",
  charges_taper: true,
  send_to_kitchen: true,
};

export default function AdminCategories() {
  const { user } = useAuthStore();
  const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || (user as any)?.accountId || '';
  const tenantQs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : "";
  const tenantHeaders: Record<string, string> = tenantTarget ? { "x-restaurant-id": tenantTarget } : {};
  const isFetchingRef = useRef(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [scheduleTypes, setScheduleTypes] = useState<{ value: string; label: string; color: string }[]>([]);
  const [searchCat, setSearchCat] = useState("");
  const [catFilter, setCatFilter] = useState<"all" | "active" | "kitchen" | "direct" | "taper">("all");
  const [showCatKpis, setShowCatKpis] = useState(false);

  const filteredCategories = useMemo(() => {
    const q = searchCat.trim().toLowerCase();
    return categories.filter((c) => {
      if (catFilter === "active" && !c.is_active) return false;
      if (catFilter === "kitchen" && c.send_to_kitchen === false) return false;
      if (catFilter === "direct" && c.send_to_kitchen !== false) return false;
      if (catFilter === "taper" && c.charges_taper === false) return false;
      if (!q) return true;
      return `${c.name} ${c.slug} ${c.description || ""}`.toLowerCase().includes(q);
    });
  }, [categories, searchCat, catFilter]);

  const catStats = useMemo(() => {
    const active = categories.filter((c) => c.is_active).length;
    const kitchen = categories.filter((c) => c.send_to_kitchen !== false).length;
    const taper = categories.filter((c) => c.charges_taper !== false).length;
    return { total: categories.length, active, kitchen, taper };
  }, [categories]);

  const fetchCategories = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const [catRes, schedRes] = await Promise.all([
        fetch(`/api/admin/categories${tenantQs}`, { headers: tenantHeaders }),
        fetch(`/api/admin/schedules${tenantQs}`, { headers: tenantHeaders }),
      ]);
      const catJson = await catRes.json();
      const schedJson = await schedRes.json();
      setCategories(catJson.data || []);
      const seen = new Set<string>();
      const types: { value: string; label: string; color: string }[] = [];
      for (const s of schedJson.data || []) {
        const t = s.menu_type as string;
        if (seen.has(t) || BASE_MENU_TYPES.some((b) => b.value === t)) continue;
        seen.add(t);
        types.push({ value: t, label: t.charAt(0).toUpperCase() + t.slice(1), color: "bg-purple-500/10 text-purple-400" });
      }
      setScheduleTypes(types);
    } catch {} finally {
      setLoading(false);
      isFetchingRef.current = false;
    }
  }, [tenantTarget]);

  async function handleSeed() {
    setSeeding(true);
    setSeedError("");
    try {
      const res = await fetch(`/api/admin/categories/seed${tenantQs}`, { method: "POST", headers: tenantHeaders });
      const json = await res.json();
      if (!res.ok) {
        setSeedError(json.error || "Error al restaurar categorías");
      } else {
        setCategories(json.data || []);
      }
    } catch {
      setSeedError("Error de red al restaurar categorías");
    } finally {
      setSeeding(false);
    }
  }

  useEffect(() => { fetchCategories(); }, [fetchCategories]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  }

  function openEdit(cat: Category) {
    setEditing(cat);
    setForm({
      name: cat.name,
      slug: cat.slug,
      description: cat.description || "",
      menu_type: cat.menu_type,
      display_order: cat.display_order,
      is_active: cat.is_active,
      image: cat.image || "",
      charges_taper: cat.charges_taper !== false,
      send_to_kitchen: cat.send_to_kitchen !== false,
    });
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const slug = form.slug || form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const method = editing ? "PUT" : "POST";
      const url = editing ? `/api/admin/categories/${editing.id}${tenantQs}` : `/api/admin/categories${tenantQs}`;
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify({ ...form, slug }),
      });
      if (res.ok) {
        setShowForm(false);
        setEditing(null);
        await fetchCategories();
      }
    } catch {} finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await fetch(`/api/admin/categories/${id}${tenantQs}`, { method: "DELETE", headers: tenantHeaders });
      setDeleteId(null);
      await fetchCategories();
    } catch {}
  }

  async function handleToggle(cat: Category) {
    try {
      await fetch(`/api/admin/categories/${cat.id}${tenantQs}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify({ is_active: !cat.is_active }),
      });
      await fetchCategories();
    } catch {}
  }

  async function handleToggleTaper(cat: Category) {
    try {
      const nextVal = cat.charges_taper === false ? true : false;
      await fetch(`/api/admin/categories/${cat.id}${tenantQs}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify({ charges_taper: nextVal }),
      });
      await fetchCategories();
    } catch {}
  }

  async function handleToggleKitchen(cat: Category) {
    try {
      const nextVal = cat.send_to_kitchen === false ? true : false;
      await fetch(`/api/admin/categories/${cat.id}${tenantQs}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify({ send_to_kitchen: nextVal }),
      });
      await fetchCategories();
    } catch {}
  }

  async function handleReorder(id: string, direction: "up" | "down") {
    const idx = categories.findIndex((c) => c.id === id);
    if (idx === -1) return;
    const newOrder = [...categories];
    const swapIdx = direction === "up" ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= newOrder.length) return;
    [newOrder[idx], newOrder[swapIdx]] = [newOrder[swapIdx], newOrder[idx]];
    setCategories(newOrder);
    await Promise.all(
      newOrder.map((cat, orderIndex) =>
        fetch(`/api/admin/categories/${cat.id}${tenantQs}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...tenantHeaders },
          body: JSON.stringify({ display_order: orderIndex }),
        })
      )
    );
    await fetchCategories();
  }

  function getMenuLabel(value: string) {
    return getMenuStyle(value, scheduleTypes);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <FolderKanban className="w-6 h-6 text-amber-400 shrink-0" />
            <span>Categorías de la Carta</span>
          </h1>
          <p className="text-stone-400 text-xs sm:text-sm mt-0.5">
            Organiza el orden en carta, envío a cocina (KDS) y cobro automático de táper.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black font-extrabold rounded-xl transition-all text-xs sm:text-sm shadow-lg shadow-amber-500/20 cursor-pointer"
        >
          <Plus size={16} />
          <span>Nueva categoría</span>
        </button>
      </div>

      {/* KPIs compactos (colapsables) */}
      {categories.length > 0 && showCatKpis && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 animate-in fade-in duration-150">
          <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Total</p>
              <p className="text-xl sm:text-2xl font-black text-white font-mono mt-0.5">{catStats.total}</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-stone-800 text-stone-300 flex items-center justify-center shrink-0">
              <FolderKanban size={16} />
            </div>
          </div>
          <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Activas</p>
              <p className="text-xl sm:text-2xl font-black text-emerald-400 font-mono mt-0.5">{catStats.active}</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 size={16} />
            </div>
          </div>
          <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Cocina (KDS)</p>
              <p className="text-xl sm:text-2xl font-black text-orange-400 font-mono mt-0.5">{catStats.kitchen}</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-400 flex items-center justify-center shrink-0">
              <UtensilsCrossed size={16} />
            </div>
          </div>
          <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Con Táper</p>
              <p className="text-xl sm:text-2xl font-black text-amber-400 font-mono mt-0.5">{catStats.taper}</p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <Package size={16} />
            </div>
          </div>
        </div>
      )}

      {/* Buscador y Filtros */}
      {categories.length > 0 && (
        <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
          <div className="flex items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchCat}
                onChange={(e) => setSearchCat(e.target.value)}
                placeholder="Buscar categoría por nombre o slug..."
                className="w-full pl-10 pr-4 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs sm:text-sm text-white placeholder-stone-500 focus:outline-none focus:border-amber-500/50 h-10"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowCatKpis((prev) => !prev)}
              title={showCatKpis ? "Ocultar resumen" : "Ver resumen de categorías"}
              className={`h-10 w-10 shrink-0 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                showCatKpis
                  ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                  : "bg-stone-900 border-stone-800 text-stone-400 hover:text-white"
              }`}
            >
              <ChevronDown
                size={16}
                className={`transition-transform duration-200 ${showCatKpis ? "rotate-180" : ""}`}
              />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "Todas" },
                { id: "active", label: "Activas" },
                { id: "kitchen", label: "Cocina (KDS)" },
                { id: "direct", label: "Venta Directa" },
                { id: "taper", label: "Con Táper" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setCatFilter(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer border ${
                  catFilter === f.id
                    ? "bg-amber-500 text-black border-amber-500"
                    : "bg-stone-900 hover:bg-stone-800 text-stone-300 border-stone-800"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Empty state */}
      {categories.length === 0 && (
        <div className="bg-stone-900 border border-stone-800 rounded-2xl p-12 text-center">
          <p className="text-stone-400 mb-4">No hay categorías en la base de datos.</p>
          <button
            onClick={handleSeed}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:bg-stone-700 disabled:text-stone-500 text-black font-semibold rounded-xl transition-colors text-sm"
          >
            {seeding ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Plus size={16} />
            )}
            Restaurar categorías por defecto
          </button>
          {seedError && (
            <p className="text-rose-400 text-sm mt-3">{seedError}</p>
          )}
        </div>
      )}

      {/* Table */}
      {categories.length > 0 && (
        <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden">
          {/* Vista Desktop (Tabla) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
              <tr className="border-b border-stone-800">
                <th className="text-left px-2 sm:px-4 py-3 text-stone-500 font-medium text-xs uppercase tracking-wider w-12 sm:w-16">Orden</th>
                <th className="text-left px-2 sm:px-4 py-3 text-stone-500 font-medium text-xs uppercase tracking-wider">Nombre</th>
                <th className="text-left px-2 sm:px-4 py-3 text-stone-500 font-medium text-xs uppercase tracking-wider hidden md:table-cell">Slug</th>
                <th className="text-left px-2 sm:px-4 py-3 text-stone-500 font-medium text-xs uppercase tracking-wider">Menú</th>
                <th className="text-left px-2 sm:px-4 py-3 text-stone-500 font-medium text-xs uppercase tracking-wider">Táper (+S/1)</th>
                <th className="text-left px-2 sm:px-4 py-3 text-stone-500 font-medium text-xs uppercase tracking-wider">Destino</th>
                <th className="text-left px-2 sm:px-4 py-3 text-stone-500 font-medium text-xs uppercase tracking-wider w-16 sm:w-20">Activo</th>
                <th className="text-right px-2 sm:px-4 py-3 text-stone-500 font-medium text-xs uppercase tracking-wider w-20 sm:w-24">Acciones</th>
              </tr>
              </thead>
              <tbody>
                {filteredCategories.map((cat, i) => {
                  const menu = getMenuLabel(cat.menu_type);
                  return (
                    <tr key={cat.id} className="border-b border-stone-800/50 hover:bg-stone-800/30 transition-colors">
                      <td className="px-2 sm:px-4 py-3">
                        <div className="flex items-center gap-0.5 sm:gap-1">
                          <button
                            onClick={() => handleReorder(cat.id, "up")}
                            disabled={i === 0}
                            className="p-0.5 sm:p-1 text-stone-500 hover:text-white disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                          >
                            <ChevronUp size={12} />
                          </button>
                          <span className="text-stone-400 text-[10px] sm:text-xs w-3 sm:w-4 text-center">{i + 1}</span>
                          <button
                            onClick={() => handleReorder(cat.id, "down")}
                            disabled={i === categories.length - 1}
                            className="p-0.5 sm:p-1 text-stone-500 hover:text-white disabled:opacity-20 disabled:cursor-not-allowed transition-colors"
                          >
                            <ChevronDown size={12} />
                          </button>
                        </div>
                      </td>
                      <td className="px-2 sm:px-4 py-3">
                        <span className="text-white font-medium text-sm">{cat.name}</span>
                      </td>
                      <td className="px-2 sm:px-4 py-3 hidden md:table-cell">
                        <code className="text-stone-400 text-xs bg-stone-800 px-2 py-0.5 rounded">{cat.slug}</code>
                      </td>
                      <td className="px-2 sm:px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-medium ${menu.color}`}>
                          {menu.label}
                        </span>
                      </td>
                      <td className="px-2 sm:px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleTaper(cat)}
                          title={cat.charges_taper !== false ? "Cobra S/1.00 de táper para llevar (clic para alternar)" : "Exento de táper para llevar (clic para alternar)"}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-bold border transition-all cursor-pointer ${
                            cat.charges_taper !== false
                              ? "bg-amber-500/10 text-amber-400 border-amber-500/30 hover:bg-amber-500/20"
                              : "bg-stone-800 text-stone-400 border-stone-700 hover:border-stone-600"
                          }`}
                        >
                          {cat.charges_taper !== false ? (
                            <>
                              <Package size={12} />
                              <span>+S/ 1.00</span>
                            </>
                          ) : (
                            <>
                              <Ban size={12} />
                              <span>Sin táper</span>
                            </>
                          )}
                        </button>
                      </td>
                      <td className="px-2 sm:px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleKitchen(cat)}
                          title={cat.send_to_kitchen !== false ? "Va a Cocina KDS (clic para cambiar a Venta Directa)" : "Venta Directa sin cocina (clic para cambiar a Cocina KDS)"}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-bold border transition-all cursor-pointer ${
                            cat.send_to_kitchen !== false
                              ? "bg-orange-500/10 text-orange-400 border-orange-500/30 hover:bg-orange-500/20"
                              : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20"
                          }`}
                        >
                          {cat.send_to_kitchen !== false ? (
                            <>
                              <UtensilsCrossed size={12} />
                              <span>Cocina (KDS)</span>
                            </>
                          ) : (
                            <>
                              <Zap size={12} />
                              <span>Venta Directa</span>
                            </>
                          )}
                        </button>
                      </td>
                      <td className="px-2 sm:px-4 py-3">
                        <button
                          onClick={() => handleToggle(cat)}
                          className={`w-8 h-4 sm:w-9 sm:h-5 rounded-full transition-colors relative ${
                            cat.is_active ? "bg-emerald-500" : "bg-stone-700"
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 left-0.5 w-3 h-3 sm:w-4 sm:h-4 bg-white rounded-full shadow transition-transform ${
                              cat.is_active ? "translate-x-3 sm:translate-x-4" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </td>
                      <td className="px-2 sm:px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEdit(cat)}
                            className="p-1 sm:p-2 text-stone-400 hover:text-amber-400 hover:bg-amber-500/10 rounded-lg transition-colors"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={() => setDeleteId(cat.id)}
                            className="p-1 sm:p-2 text-stone-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Vista Movil (Tarjetas táctiles sin scroll lateral) */}
          <div className="block md:hidden p-3 space-y-3">
            {filteredCategories.map((cat, i) => {
              const menu = getMenuLabel(cat.menu_type);
              return (
                <div
                  key={cat.id}
                  className="bg-stone-950/70 border border-stone-800/80 rounded-xl p-3.5 space-y-3 transition-colors hover:border-stone-700"
                >
                  {/* Fila superior: Orden + Nombre + Switch activo */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-0.5 bg-stone-900 px-1 py-0.5 rounded-lg border border-stone-800">
                        <button
                          onClick={() => handleReorder(cat.id, "up")}
                          disabled={i === 0}
                          className="p-0.5 text-stone-400 hover:text-white disabled:opacity-20 disabled:cursor-not-allowed"
                        >
                          <ChevronUp size={12} />
                        </button>
                        <span className="text-stone-300 font-mono text-[10px] w-3 text-center">{i + 1}</span>
                        <button
                          onClick={() => handleReorder(cat.id, "down")}
                          disabled={i === categories.length - 1}
                          className="p-0.5 text-stone-400 hover:text-white disabled:opacity-20 disabled:cursor-not-allowed"
                        >
                          <ChevronDown size={12} />
                        </button>
                      </div>
                      <h4 className="text-white font-bold text-sm tracking-tight">{cat.name}</h4>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-stone-400">
                        {cat.is_active ? "Activo" : "Inactivo"}
                      </span>
                      <button
                        onClick={() => handleToggle(cat)}
                        className={`w-8 h-4 rounded-full transition-colors relative ${
                          cat.is_active ? "bg-emerald-500" : "bg-stone-700"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full shadow transition-transform ${
                            cat.is_active ? "translate-x-4" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Fila central: Badges y controles */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium ${menu.color}`}>
                      {menu.label}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleToggleTaper(cat)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-all cursor-pointer ${
                        cat.charges_taper !== false
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                          : "bg-stone-800 text-stone-400 border-stone-700"
                      }`}
                    >
                      {cat.charges_taper !== false ? (
                        <>
                          <Package size={10} />
                          <span>+S/ 1.00</span>
                        </>
                      ) : (
                        <>
                          <Ban size={10} />
                          <span>Sin táper</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleKitchen(cat)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-all cursor-pointer ${
                        cat.send_to_kitchen !== false
                          ? "bg-orange-500/10 text-orange-400 border-orange-500/30"
                          : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                      }`}
                    >
                      {cat.send_to_kitchen !== false ? (
                        <>
                          <UtensilsCrossed size={10} />
                          <span>Cocina (KDS)</span>
                        </>
                      ) : (
                        <>
                          <Zap size={10} />
                          <span>Venta Directa</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Fila inferior: Slug y acciones */}
                  <div className="pt-2 border-t border-stone-800/60 flex items-center justify-between">
                    <code className="text-stone-400 text-[10px] bg-stone-900 px-2 py-0.5 rounded font-mono border border-stone-800">
                      {cat.slug}
                    </code>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => openEdit(cat)}
                        className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white text-xs font-medium flex items-center gap-1 transition-colors"
                      >
                        <Edit2 size={12} />
                        <span>Editar</span>
                      </button>
                      <button
                        onClick={() => setDeleteId(cat.id)}
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !saving && setShowForm(false)} />
          <div className="relative bg-stone-900 border border-stone-800 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between p-5 border-b border-stone-800">
              <h2 className="text-lg font-bold text-white">
                {editing ? "Editar categoría" : "Nueva categoría"}
              </h2>
              <button onClick={() => setShowForm(false)} disabled={saving} className="text-stone-400 hover:text-white transition-colors">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-stone-300 mb-1.5">Nombre *</label>
                <input
                  type="text" required value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value, slug: editing ? form.slug : e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") })}
                  className="w-full px-4 py-2.5 bg-stone-800 border border-stone-700 rounded-xl text-white placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 text-sm"
                  placeholder="Ej: Broaster"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stone-300 mb-1.5">Slug</label>
                <input
                  type="text" value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-800 border border-stone-700 rounded-xl text-white placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 text-sm"
                  placeholder="Auto-generado"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stone-300 mb-1.5">Descripción</label>
                <textarea
                  value={form.description} rows={2}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-800 border border-stone-700 rounded-xl text-white placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 text-sm resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-stone-300 mb-1.5">Tipo de menú</label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {[...BASE_MENU_TYPES, ...scheduleTypes].map((mt) => (
                    <button
                      key={mt.value} type="button"
                      onClick={() => setForm({ ...form, menu_type: mt.value })}
                      className={`px-3 py-2 rounded-xl text-xs font-medium transition-all border ${
                        form.menu_type === mt.value
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
                          : "bg-stone-800 text-stone-400 border-stone-700 hover:border-stone-600"
                      }`}
                    >
                      {mt.label}
                    </button>
                  ))}
                </div>
                <input type="text" value={![...BASE_MENU_TYPES, ...scheduleTypes].some(m => m.value === form.menu_type) ? form.menu_type : ''}
                  onChange={(e) => setForm({ ...form, menu_type: e.target.value })}
                  className="w-full px-4 py-2.5 bg-stone-800 border border-stone-700 rounded-xl text-white placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 text-sm"
                  placeholder="O escribe un tipo personalizado"
                />
              </div>

              {/* Cobro de Táper para Llevar (+S/ 1.00) */}
              {/* Cobro de Táper para Llevar (+S/ 1.00) */}
              <div className="p-3.5 rounded-xl bg-stone-850 bg-stone-800/80 border border-stone-700/80 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <label className="text-sm font-bold text-white flex items-center gap-1.5">
                      <Package size={16} className="text-amber-400" />
                      <span>Cobro de táper para llevar (+S/ 1.00)</span>
                    </label>
                    <p className="text-[11px] text-stone-400">
                      Aplica el costo de empaque térmico en pedidos Para Llevar. Desactivar para bebidas o productos ya empacados.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, charges_taper: !form.charges_taper })}
                    className={`w-10 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                      form.charges_taper ? "bg-amber-500" : "bg-stone-700"
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                        form.charges_taper ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
                <div className="text-[11px] font-semibold pt-1 border-t border-stone-700/50">
                  {form.charges_taper ? (
                    <span className="text-amber-400 flex items-center gap-1">
                      <Check size={12} />
                      <span>Cobra +S/ 1.00 por táper en pedidos para llevar</span>
                    </span>
                  ) : (
                    <span className="text-stone-400">Exento de costo de táper</span>
                  )}
                </div>
              </div>

              {/* Destino de la comanda: Cocina KDS vs Venta Directa */}
              <div className="p-3.5 rounded-xl bg-stone-800/80 border border-stone-700/80 space-y-2.5">
                <div>
                  <label className="text-sm font-bold text-white block">
                    Destino del Pedido / Flujo Operativo
                  </label>
                  <p className="text-[11px] text-stone-400 mt-0.5">
                    ¿Requiere preparación en cocina o se despacha directamente en barra/caja?
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, send_to_kitchen: true })}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      form.send_to_kitchen
                        ? "bg-orange-500/15 border-orange-500 text-white shadow-sm ring-1 ring-orange-500/50"
                        : "bg-stone-900 border-stone-700 text-stone-400 hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold text-xs text-orange-400">
                      <UtensilsCrossed size={14} />
                      <span>Cocina (KDS)</span>
                    </div>
                    <p className="text-[10px] text-stone-400 mt-1 leading-snug">
                      Va a pantalla del chef y comanda de cocina.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setForm({ ...form, send_to_kitchen: false })}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      !form.send_to_kitchen
                        ? "bg-emerald-500/15 border-emerald-500 text-white shadow-sm ring-1 ring-emerald-500/50"
                        : "bg-stone-900 border-stone-700 text-stone-400 hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold text-xs text-emerald-400">
                      <Zap size={14} />
                      <span>Venta Directa</span>
                    </div>
                    <p className="text-[10px] text-stone-400 mt-1 leading-snug">
                      Despacho inmediato (bebidas, snacks, etc).
                    </p>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <label className="text-sm font-medium text-stone-300">Activo</label>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, is_active: !form.is_active })}
                    className={`w-9 h-5 rounded-full transition-colors relative ${
                      form.is_active ? "bg-emerald-500" : "bg-stone-700"
                    }`}
                  >
                    <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                      form.is_active ? "translate-x-4" : "translate-x-0.5"
                    }`} />
                  </button>
                </div>
                <div className="w-20">
                  <label className="block text-xs text-stone-500 mb-1">Orden</label>
                  <input
                    type="number" min={0} value={form.display_order}
                    onChange={(e) => setForm({ ...form, display_order: parseInt(e.target.value) || 0 })}
                    className="w-full px-2 py-1.5 bg-stone-800 border border-stone-700 rounded-lg text-white text-sm text-center focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button" onClick={() => setShowForm(false)} disabled={saving}
                  className="flex-1 py-2.5 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl transition-colors text-sm font-medium"
                >
                  Cancelar
                </button>
                <button
                  type="submit" disabled={saving || !form.name.trim()}
                  className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:bg-stone-700 disabled:text-stone-500 text-black font-semibold rounded-xl transition-colors text-sm flex items-center justify-center gap-2"
                >
                  {saving && <Loader2 size={14} className="animate-spin" />}
                  {editing ? "Guardar cambios" : "Crear categoría"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {deleteId && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setDeleteId(null)} />
          <div className="relative bg-stone-900 border border-stone-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl text-center">
            <div className="w-12 h-12 bg-rose-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Trash2 className="w-6 h-6 text-rose-400" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">¿Eliminar categoría?</h3>
            <p className="text-stone-400 text-sm mb-6">Esta acción no se puede deshacer. Los productos asociados quedarán sin categoría.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteId(null)} className="flex-1 py-2.5 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl transition-colors text-sm font-medium">
                Cancelar
              </button>
              <button onClick={() => handleDelete(deleteId)} className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-semibold rounded-xl transition-colors text-sm">
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
