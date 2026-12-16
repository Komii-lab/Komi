"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Image from "next/image";
import { useAuthStore } from "@/lib/stores/auth";
import {
  Save,
  Loader2,
  Plus,
  Trash2,
  CheckCircle2,
  Utensils,
  Coffee,
  Soup,
  CakeSlice,
  Search,
  X,
  Flame,
  ImageIcon,
  Check,
  Pencil,
  AlertTriangle,
  Clock,
  SlidersHorizontal,
  Download,
  RefreshCw,
  ChevronDown,
} from "lucide-react";
import ImagePicker from "@/components/shared/ImagePicker";

export interface DailyMenuItem {
  id: string;
  title: string;
  image?: string;
  price?: number;
  portions?: number;
  initialPortions?: number;
  available?: boolean;
  notes?: string;
  tag?: string;
}

export interface DailyMenuData {
  active: boolean;
  date: string;
  price: number;
  notes: string;
  image_url: string;
  platos_fuertes: DailyMenuItem[];
  entradas: DailyMenuItem[];
  bebidas: DailyMenuItem[];
  extras: DailyMenuItem[];
}

interface DailyMenuSectionProps {
  hideHeader?: boolean;
  readOnly?: boolean;
}

interface RecentOrderActivity {
  id: string;
  label: string;
  summary: string;
  timeAgo: string;
}

const DEFAULT_IMAGE_PLACEHOLDER =
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80";

const INITIAL_DAILY_MENU: DailyMenuData = {
  active: true,
  date: new Date().toISOString().split("T")[0],
  price: 0,
  notes: "",
  image_url: "",
  platos_fuertes: [],
  entradas: [],
  bebidas: [],
  extras: [],
};

type SectionKey = "platos_fuertes" | "entradas" | "bebidas" | "extras";
type StockFilter = "all" | "available" | "out";

function formatSpanishDateLabel(dateStr?: string): string {
  const date = dateStr ? new Date(`${dateStr}T12:00:00`) : new Date();
  if (Number.isNaN(date.getTime())) return "Hoy";
  const formatted = new Intl.DateTimeFormat("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "short",
  }).format(date);
  return `Hoy: ${formatted.charAt(0).toUpperCase()}${formatted.slice(1)}`;
}

function formatTimeAgo(dateStr?: string): string {
  if (!dateStr) return "ahora";
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return "hace unos seg";
  if (mins < 60) return `hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  return `hace ${hrs} h`;
}

export default function AdminDailyMenu({
  hideHeader = false,
  readOnly = false,
}: DailyMenuSectionProps) {
  const [menuData, setMenuData] = useState<DailyMenuData>(INITIAL_DAILY_MENU);
  const [catalogProducts, setCatalogProducts] = useState<any[]>([]);
  const [recentActivity, setRecentActivity] = useState<RecentOrderActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [activeTab, setActiveTab] = useState<SectionKey>("platos_fuertes");
  const [searchQuery, setSearchQuery] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [showMobileKpis, setShowMobileKpis] = useState(false);

  // Modal para agregar productos a una sección
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSection, setPickerSection] = useState<SectionKey>("platos_fuertes");
  const [pickerSearch, setPickerSearch] = useState("");
  const [customDishTitle, setCustomDishTitle] = useState("");
  const [customDishNotes, setCustomDishNotes] = useState("");
  const [customDishPortions, setCustomDishPortions] = useState(25);

  // Modal de edición general del menú (precio, detalle, fecha)
  const [editMenuModalOpen, setEditMenuModalOpen] = useState(false);

  // Modal de edición de un plato individual / stock
  const [editingDish, setEditingDish] = useState<{
    section: SectionKey;
    item: DailyMenuItem;
  } | null>(null);

  // Modal de Afiche en esquina
  const [aficheModalOpen, setAficheModalOpen] = useState(false);

  const { user } = useAuthStore();
  const tenantTarget =
    user?.storeSlug || (user as any)?.restaurantId || (user as any)?.accountId || "";
  const tenantQs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : "";
  const tenantHeaders: Record<string, string> = tenantTarget
    ? { "x-restaurant-id": tenantTarget }
    : {};
  const isFetchingRef = useRef(false);

  const updateMenuData = (updater: (prev: DailyMenuData) => DailyMenuData) => {
    setMenuData(updater);
    setHasUnsavedChanges(true);
  };

  // Cargar configuración de menú del día, catálogo y actividad reciente
  useEffect(() => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    async function loadData() {
      const headers: Record<string, string> = tenantTarget
        ? { "x-restaurant-id": tenantTarget }
        : {};
      const qs = tenantTarget ? `&slug=${encodeURIComponent(tenantTarget)}` : "";
      try {
        const [settingsRes, productsRes, ordersRes] = await Promise.all([
          fetch(`/api/admin/settings?key=daily_menu${qs}`, { headers }),
          fetch(`/api/admin/product-mappings${tenantQs}`, { headers }),
          fetch(`/api/admin/orders?limit=6${qs}`, { headers }).catch(() => null),
        ]);

        const settingsJson = await settingsRes.json();
        const productsJson = await productsRes.json();

        if (productsJson?.products) {
          setCatalogProducts(productsJson.products);
        }

        if (ordersRes && ordersRes.ok) {
          const ordersJson = await ordersRes.json();
          const ordersList = Array.isArray(ordersJson?.orders) ? ordersJson.orders : [];
          const mapped: RecentOrderActivity[] = ordersList.slice(0, 5).map((o: any) => {
            const tableLabel =
              o.table_number && Number(o.table_number) > 0
                ? `Mesa ${o.table_number}`
                : o.delivery_type === "delivery"
                ? "Delivery"
                : "Para Llevar";
            const itemsArr = Array.isArray(o.items) ? o.items : [];
            const firstItem = itemsArr[0]?.title || itemsArr[0]?.name || "Pedido";
            const extraCount = itemsArr.length > 1 ? ` +${itemsArr.length - 1}` : "";
            return {
              id: String(o.id),
              label: `${tableLabel} pidió ${itemsArr.length || 1} ${itemsArr.length === 1 ? "ítem" : "ítems"}`,
              summary: `${firstItem}${extraCount}`,
              timeAgo: formatTimeAgo(o.created_at),
            };
          });
          setRecentActivity(mapped);
        }

        if (settingsJson?.value && typeof settingsJson.value === "object") {
          const val = settingsJson.value;
          setMenuData({
            active: val.active !== undefined ? val.active : true,
            date: val.date || new Date().toISOString().split("T")[0],
            price: val.price !== undefined ? Number(val.price) : 0,
            notes: val.notes || "",
            image_url: val.image_url || "",
            platos_fuertes: Array.isArray(val.platos_fuertes) ? val.platos_fuertes : [],
            entradas: Array.isArray(val.entradas) ? val.entradas : [],
            bebidas: Array.isArray(val.bebidas) ? val.bebidas : [],
            extras: Array.isArray(val.extras) ? val.extras : [],
          });
          setHasUnsavedChanges(false);
        }
      } catch (e) {
        console.error("Error loading daily menu:", e);
      } finally {
        setLoading(false);
        isFetchingRef.current = false;
      }
    }
    loadData();
  }, [tenantTarget, tenantQs]);

  // Guardar Menú del Día en Supabase
  async function handleSave(overrideData?: DailyMenuData) {
    if (readOnly) return;
    setSaving(true);
    setSaveSuccess(false);
    try {
      const payload = overrideData || menuData;
      const res = await fetch(`/api/admin/settings${tenantQs}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify({
          key: "daily_menu",
          value: payload,
        }),
      });
      if (res.ok) {
        setSaveSuccess(true);
        setHasUnsavedChanges(false);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (e) {
      console.error("Error saving daily menu:", e);
    } finally {
      setSaving(false);
    }
  }

  function handleOpenPicker(section: SectionKey) {
    if (readOnly) return;
    setPickerSection(section);
    setPickerSearch("");
    setCustomDishTitle("");
    setCustomDishNotes("");
    setCustomDishPortions(25);
    setPickerOpen(true);
  }

  function handleAddFromCatalog(p: any) {
    const basePortions = 25;
    const newItem: DailyMenuItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: p.title,
      image: p.image || DEFAULT_IMAGE_PLACEHOLDER,
      price: Number(p.price || menuData.price),
      portions: basePortions,
      initialPortions: basePortions,
      available: true,
      notes: p.description || "",
    };

    updateMenuData((prev) => ({
      ...prev,
      [pickerSection]: [...prev[pickerSection], newItem],
    }));
  }

  function handleAddCustomDish() {
    if (!customDishTitle.trim()) return;
    const portions = customDishPortions > 0 ? customDishPortions : 25;
    const newItem: DailyMenuItem = {
      id: `custom-${Date.now()}`,
      title: customDishTitle.trim(),
      image: DEFAULT_IMAGE_PLACEHOLDER,
      price: menuData.price,
      portions,
      initialPortions: portions,
      available: true,
      notes: customDishNotes.trim() || "Preparado hoy en cocina",
    };

    updateMenuData((prev) => ({
      ...prev,
      [pickerSection]: [...prev[pickerSection], newItem],
    }));
    setCustomDishTitle("");
    setCustomDishNotes("");
  }

  function handleRemoveItem(section: SectionKey, id: string) {
    if (readOnly) return;
    updateMenuData((prev) => ({
      ...prev,
      [section]: prev[section].filter((item) => item.id !== id),
    }));
  }

  function handleUpdateItem(section: SectionKey, id: string, updates: Partial<DailyMenuItem>) {
    if (readOnly) return;
    updateMenuData((prev) => ({
      ...prev,
      [section]: prev[section].map((item) => (item.id === id ? { ...item, ...updates } : item)),
    }));
  }

  function handleDeltaPortions(section: SectionKey, id: string, delta: number) {
    if (readOnly) return;
    updateMenuData((prev) => ({
      ...prev,
      [section]: prev[section].map((item) => {
        if (item.id === id) {
          const current = item.portions ?? 20;
          const next = Math.max(0, current + delta);
          const initial = Math.max(item.initialPortions ?? current, next);
          return {
            ...item,
            portions: next,
            initialPortions: initial,
            available: next > 0,
          };
        }
        return item;
      }),
    }));
  }

  function handleQuickRestock(section: SectionKey, id: string, addAmount = 15) {
    if (readOnly) return;
    updateMenuData((prev) => ({
      ...prev,
      [section]: prev[section].map((item) => {
        if (item.id === id) {
          const next = (item.portions ?? 0) + addAmount;
          const initial = Math.max(item.initialPortions ?? next, next);
          return {
            ...item,
            portions: next,
            initialPortions: initial,
            available: true,
          };
        }
        return item;
      }),
    }));
  }

  const filteredCatalog = useMemo(() => {
    if (!pickerSearch.trim()) return catalogProducts.slice(0, 24);
    const q = pickerSearch.toLowerCase();
    return catalogProducts.filter(
      (p) =>
        p.title?.toLowerCase().includes(q) ||
        p.category_name?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q)
    );
  }, [catalogProducts, pickerSearch]);

  const sectionMeta: Record<SectionKey, { title: string; icon: any; singular: string }> = {
    platos_fuertes: { title: "Platos Fuertes / Segundos", icon: Utensils, singular: "Segundo" },
    entradas: { title: "Entradas / Sopas", icon: Soup, singular: "Entrada" },
    bebidas: { title: "Bebidas del Día", icon: Coffee, singular: "Bebida" },
    extras: { title: "Postres / Extras", icon: CakeSlice, singular: "Extra" },
  };

  // Métricas en tiempo real de todo el menú del día
  const stats = useMemo(() => {
    const allItems = [
      ...menuData.platos_fuertes,
      ...menuData.entradas,
      ...menuData.bebidas,
      ...menuData.extras,
    ];
    let availableDishes = 0;
    let remainingPortions = 0;
    let initialPortions = 0;

    for (const item of allItems) {
      const portions = item.portions ?? 0;
      const initial = Math.max(item.initialPortions ?? portions, portions);
      const isAvail = item.available !== false && portions > 0;
      if (isAvail) availableDishes += 1;
      remainingPortions += portions;
      initialPortions += initial;
    }

    const consumedPortions = Math.max(0, initialPortions - remainingPortions);
    const soldPct =
      initialPortions > 0 ? Math.round((consumedPortions / initialPortions) * 100) : 0;
    const estimatedRevenue = consumedPortions * (menuData.price || 0);

    return {
      totalDishes: allItems.length,
      availableDishes,
      remainingPortions,
      initialPortions,
      consumedPortions,
      soldPct,
      estimatedRevenue,
    };
  }, [menuData]);

  // Platos filtrados en la pestaña activa
  const activeItems = useMemo(() => {
    const list = menuData[activeTab] || [];
    return list.filter((item) => {
      const isAvail = item.available !== false && (item.portions ?? 0) > 0;
      if (stockFilter === "available" && !isAvail) return false;
      if (stockFilter === "out" && isAvail) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.title?.toLowerCase().includes(q) ||
        item.notes?.toLowerCase().includes(q)
      );
    });
  }, [menuData, activeTab, searchQuery, stockFilter]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-stone-400">
        <Loader2 className="w-10 h-10 text-amber-500 animate-spin mb-3" />
        <p className="text-sm font-semibold tracking-wide">Cargando Menú del Día...</p>
      </div>
    );
  }

  return (
    <div className="space-y-3.5 sm:space-y-4 w-full">
      {/* 1. TARJETA HERO DE CONTROL EN VIVO */}
      {!hideHeader ? (
        <div className="bg-stone-900/90 border border-stone-800 rounded-2xl overflow-hidden shadow-xl">
          {/* Fila superior: Título, fecha y estado en sala */}
          <div className="px-3.5 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-2 bg-gradient-to-r from-amber-500/[0.07] via-stone-900 to-stone-900 border-b border-stone-800/80">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="hidden sm:flex w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 items-center justify-center shrink-0">
                <Flame size={20} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-sm sm:text-xl font-black text-white tracking-tight truncate">
                    Menú del Día – Carta de Hoy
                  </h1>
                  <span className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 shrink-0">
                    {formatSpanishDateLabel(menuData.date)}
                  </span>
                </div>
                <p className="hidden sm:block text-stone-400 text-xs mt-0.5 line-clamp-1">
                  {readOnly
                    ? "Consulta los platos disponibles y porciones restantes para informar a sala"
                    : "Configura platos, controla porciones preparadas y marca agotados en tiempo real"}
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold border shrink-0 ${
                menuData.active
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-400"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  menuData.active ? "bg-emerald-400 animate-pulse" : "bg-rose-400"
                }`}
              />
              <span className="hidden sm:inline">
                {menuData.active ? "Activo en sala" : "Pausado en sala"}
              </span>
              <span className="sm:hidden">
                {menuData.active ? "Activo" : "Pausado"}
              </span>
            </span>
          </div>

          {/* Fila central: Precio, Detalle y KPIs */}
          <div className="px-3.5 sm:px-6 py-3 sm:py-4 grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-center border-b border-stone-800/70">
            {/* Precio y Detalle (compacto en móvil + botón para desplegar KPIs) */}
            <div className="lg:col-span-5 flex items-center justify-between gap-3 sm:grid sm:grid-cols-2 sm:gap-4">
              <div className="min-w-0">
                <span className="text-[9px] sm:text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                  Precio Menú
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xl sm:text-2xl font-black text-amber-400 font-mono">
                    S/ {menuData.price > 0 ? menuData.price.toFixed(2) : "0.00"}
                  </span>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => setEditMenuModalOpen(true)}
                      className="p-1 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                      title="Editar precio y detalle"
                    >
                      <Pencil size={13} />
                    </button>
                  )}
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <span className="text-[9px] sm:text-[10px] font-bold text-stone-400 uppercase tracking-wider block">
                  Detalle / Incluye
                </span>
                <p className="text-xs sm:text-sm font-medium text-stone-200 line-clamp-1 sm:line-clamp-2">
                  {menuData.notes || "Entrada + Plato Fuerte + Bebida"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowMobileKpis((prev) => !prev)}
                className="md:hidden p-2 rounded-xl bg-stone-800/80 border border-stone-700/80 text-stone-300 shrink-0 cursor-pointer"
                title="Ver resumen de porciones y consumo"
              >
                <ChevronDown
                  size={15}
                  className={`transition-transform duration-200 ${showMobileKpis ? "rotate-180" : ""}`}
                />
              </button>
            </div>

            {/* KPIs (colapsables en móvil, siempre visibles en md+) */}
            <div
              className={`${
                showMobileKpis ? "grid" : "hidden md:grid"
              } lg:col-span-7 grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone-800/70 lg:border-l lg:border-stone-800/80 lg:pl-6`}
            >
              <div>
                <span className="text-[11px] font-semibold text-stone-400 block">
                  Consumo
                </span>
                <p className="text-xs sm:text-sm font-bold text-white mt-0.5 font-mono">
                  {stats.consumedPortions} / {stats.initialPortions}{" "}
                  <span className="text-stone-400 font-normal">({stats.soldPct}%)</span>
                </p>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-stone-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 rounded-full transition-all duration-300"
                    style={{ width: `${Math.min(100, stats.soldPct)}%` }}
                  />
                </div>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-stone-400 block">
                  Est. Ingresos
                </span>
                <p className="text-sm sm:text-base font-black text-white mt-0.5 font-mono">
                  S/ {stats.estimatedRevenue.toFixed(2)}
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-stone-400 block">
                  Platos Disponibles
                </span>
                <p className="text-sm sm:text-base font-black text-white mt-0.5">
                  {stats.availableDishes}{" "}
                  <span className="text-xs font-medium text-stone-400">activos</span>
                </p>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-stone-400 block">
                  Porciones Restantes
                </span>
                <p className="text-sm sm:text-base font-black text-amber-400 mt-0.5">
                  {stats.remainingPortions}{" "}
                  <span className="text-xs font-medium text-stone-400">totales</span>
                </p>
              </div>
            </div>
          </div>

          {/* Fila inferior: Botones de acción + Toggle Pausar Menú */}
          <div className="px-3.5 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2 bg-stone-950/40">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => setEditMenuModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-stone-800/90 hover:bg-stone-800 border border-stone-700/80 text-stone-200 text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Pencil size={12} />
                  <span>Editar</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setAficheModalOpen(true)}
                className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
                  menuData.image_url
                    ? "bg-stone-800 hover:bg-stone-700 border-amber-500/40 text-amber-300"
                    : "bg-stone-900 hover:bg-stone-800 border-stone-700/80 text-stone-300"
                }`}
              >
                <ImageIcon size={12} />
                <span>Afiche {menuData.image_url ? "✓" : ""}</span>
              </button>

              {!readOnly && (
                <button
                  type="button"
                  onClick={() => handleOpenPicker(activeTab)}
                  className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[11px] sm:text-xs font-bold transition-colors cursor-pointer"
                >
                  <Plus size={13} />
                  <span className="sm:hidden">Plato</span>
                  <span className="hidden sm:inline">Añadir Plato</span>
                </button>
              )}

              {!readOnly && (
                <button
                  type="button"
                  onClick={() => handleSave()}
                  disabled={saving}
                  className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 rounded-xl text-[11px] sm:text-xs font-black transition-all cursor-pointer disabled:opacity-50 ${
                    hasUnsavedChanges
                      ? "bg-gradient-to-r from-amber-500 to-orange-500 text-black shadow-lg shadow-amber-500/20 hover:brightness-110"
                      : "bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300"
                  }`}
                >
                  {saving ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Save size={12} />
                  )}
                  <span>
                    {saving
                      ? "Guardando..."
                      : hasUnsavedChanges
                      ? "Guardar"
                      : "Guardar Menú"}
                  </span>
                </button>
              )}
            </div>

            {!readOnly && (
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <span className="text-[11px] sm:text-xs font-semibold text-stone-300">
                  <span className="hidden sm:inline">
                    {menuData.active ? "Pausar Menú del Día" : "Menú Pausado"}
                  </span>
                  <span className="sm:hidden">
                    {menuData.active ? "Pausar" : "Pausado"}
                  </span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={!menuData.active}
                  onClick={() =>
                    updateMenuData((prev) => ({ ...prev, active: !prev.active }))
                  }
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    !menuData.active ? "bg-amber-500" : "bg-stone-700"
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      !menuData.active ? "translate-x-4.5" : "translate-x-1"
                    }`}
                  />
                </button>
              </label>
            )}
          </div>
        </div>
      ) : (
        /* Vista compacta cuando se incrusta en AdminUnifiedMenu */
        <div className="bg-stone-950/60 border border-stone-800 rounded-2xl p-3 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                Precio Menú
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 font-bold text-xs">
                  S/
                </span>
                <input
                  type="number"
                  step="0.5"
                  value={menuData.price || ""}
                  onChange={(e) =>
                    updateMenuData((prev) => ({
                      ...prev,
                      price: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full pl-8 pr-2.5 py-1.5 bg-stone-900 border border-stone-800 rounded-xl text-white font-mono font-bold text-sm h-9"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="text-[10px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                Detalle / Incluye
              </label>
              <input
                type="text"
                value={menuData.notes}
                onChange={(e) =>
                  updateMenuData((prev) => ({ ...prev, notes: e.target.value }))
                }
                placeholder="Ej: Entrada + Plato Fuerte + Bebida"
                className="w-full px-3 py-1.5 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs h-9"
              />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setAficheModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-stone-800 text-stone-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <ImageIcon size={13} />
              <span>Afiche {menuData.image_url ? "✓" : ""}</span>
            </button>
            <button
              type="button"
              onClick={() => handleSave()}
              disabled={saving}
              className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              <span>Guardar Menú</span>
            </button>
          </div>
        </div>
      )}

      {/* Banner de Éxito */}
      {saveSuccess && (
        <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-xl flex items-center gap-2 text-emerald-400 text-xs sm:text-sm font-bold animate-in fade-in">
          <CheckCircle2 size={16} className="shrink-0" />
          <span>¡Menú del Día y porciones actualizados correctamente en tiempo real!</span>
        </div>
      )}

      {/* 2. BARRA DE PESTAÑAS + BUSCADOR */}
      <div
        className={`flex flex-col gap-3 ${
          hideHeader ? "" : "xl:flex-row xl:items-center justify-between"
        }`}
      >
        <div
          className={`flex items-center gap-2 min-w-0 ${
            hideHeader
              ? "flex-wrap"
              : "overflow-x-auto pb-1 xl:pb-0 no-scrollbar flex-1"
          }`}
        >
          {(Object.keys(sectionMeta) as SectionKey[]).map((key) => {
            const meta = sectionMeta[key];
            const count = menuData[key].length;
            const isActive = activeTab === key;
            const Icon = meta.icon;

            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all cursor-pointer shrink-0 border ${
                  isActive
                    ? "bg-amber-500/10 border-amber-500/60 text-amber-300 shadow-sm"
                    : "bg-stone-900 hover:bg-stone-800/80 text-stone-300 border-stone-800"
                }`}
              >
                <Icon size={15} className={isActive ? "text-amber-400" : "text-stone-400"} />
                <span>{meta.title}</span>
                <span
                  className={`text-[11px] font-mono font-bold px-1.5 py-0.5 rounded-md ${
                    isActive
                      ? "bg-amber-500 text-black font-black"
                      : "bg-stone-800 text-stone-400"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Buscador + Filtro de estado */}
        <div className={`flex items-center gap-2 w-full ${hideHeader ? "" : "xl:w-auto shrink-0"}`}>
          <div className={`relative flex-1 ${hideHeader ? "" : "xl:w-64"}`}>
            <Search className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar plato..."
              className="w-full pl-9 pr-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs sm:text-sm text-white placeholder-stone-500 focus:outline-none focus:border-amber-500/50 h-9"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setStockFilter((prev) =>
                prev === "all" ? "available" : prev === "available" ? "out" : "all"
              )
            }
            title="Filtrar por disponibilidad"
            className={`h-9 px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
              stockFilter === "all"
                ? "bg-stone-900 border-stone-800 text-stone-300 hover:bg-stone-800"
                : stockFilter === "available"
                ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                : "bg-rose-500/15 border-rose-500/30 text-rose-300"
            }`}
          >
            <SlidersHorizontal size={14} />
            <span className="hidden sm:inline">
              {stockFilter === "all"
                ? "Todos"
                : stockFilter === "available"
                ? "Disponibles"
                : "Agotados"}
            </span>
          </button>
        </div>
      </div>

      {/* 3. CONTENIDO PRINCIPAL + SIDEBAR ACTIVIDAD RECIENTE */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Columna Izquierda: Grilla de Platos */}
        <div className={!hideHeader ? "xl:col-span-9 space-y-3" : "xl:col-span-12 space-y-3"}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-sm sm:text-base font-black text-white truncate">
                {sectionMeta[activeTab].title}
              </h2>
              <span className="text-xs text-stone-400 font-semibold">
                ({activeItems.length})
              </span>
            </div>

            {!readOnly && (
              <button
                type="button"
                onClick={() => handleOpenPicker(activeTab)}
                className="sm:hidden inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/30 text-xs font-bold cursor-pointer"
              >
                <Plus size={14} />
                <span>Añadir</span>
              </button>
            )}
          </div>

          {activeItems.length === 0 && menuData[activeTab].length === 0 ? (
            <div className="bg-stone-900/50 border border-dashed border-stone-800 rounded-2xl p-8 sm:p-12 text-center text-stone-400 flex flex-col items-center justify-center">
              <div className="w-12 h-12 rounded-2xl bg-stone-800/80 border border-stone-700/60 flex items-center justify-center text-amber-400/80 mb-3">
                {(() => {
                  const Icon = sectionMeta[activeTab].icon;
                  return <Icon size={24} />;
                })()}
              </div>
              <p className="text-sm font-bold text-white mb-1">
                No hay platos asignados a {sectionMeta[activeTab].title.toLowerCase()} hoy
              </p>
              <p className="text-xs text-stone-500 max-w-md mb-4">
                {readOnly
                  ? "La cocina aún no ha habilitado platos para esta sección del menú."
                  : "Puedes seleccionar platos existentes de la carta o escribir una preparación especial del día."}
              </p>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => handleOpenPicker(activeTab)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-black text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-all hover:brightness-110 shadow-md cursor-pointer"
                >
                  <Plus size={16} />
                  <span>Elegir productos de la carta</span>
                </button>
              )}
            </div>
          ) : (
            <div
              className={`grid gap-3.5 ${
                hideHeader
                  ? "grid-cols-1 sm:grid-cols-2"
                  : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
              }`}
            >
              {activeItems.map((item) => {
                const portions = item.portions ?? 0;
                const initial = Math.max(item.initialPortions ?? portions, portions, 1);
                const isAvailable = item.available !== false && portions > 0;
                const isLowStock = isAvailable && portions <= 6;
                const pct = Math.min(100, Math.round((portions / initial) * 100));

                return (
                  <div
                    key={item.id}
                    className={`bg-stone-900 border rounded-2xl overflow-hidden flex flex-row sm:flex-col justify-between transition-all ${
                      isAvailable
                        ? "border-stone-800 hover:border-stone-700 shadow-md"
                        : "border-rose-900/40 bg-stone-950/80 opacity-85"
                    }`}
                  >
                    {/* Imagen: cuadrada a la izquierda en móvil, cabecera arriba en sm+ */}
                    <div className="relative w-28 sm:w-full h-auto sm:h-36 bg-stone-950 overflow-hidden shrink-0">
                      <Image
                        src={item.image || DEFAULT_IMAGE_PLACEHOLDER}
                        alt={item.title}
                        fill
                        className={`object-cover transition-transform duration-300 ${
                          !isAvailable ? "grayscale opacity-60" : ""
                        }`}
                        unoptimized
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-stone-900/80 via-transparent to-black/30" />

                      {/* Badge superior izquierdo */}
                      <div className="absolute top-2 left-2 flex items-center gap-1">
                        {!isAvailable ? (
                          <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-rose-600/95 text-white text-[9px] sm:text-[10px] font-black tracking-wide uppercase shadow">
                            AGOTADO
                          </span>
                        ) : isLowStock ? (
                          <span className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md bg-amber-500 text-black text-[9px] sm:text-[10px] font-black shadow">
                            <AlertTriangle size={10} />
                            <span className="sm:hidden">Últ. {portions}</span>
                            <span className="hidden sm:inline">Agotándose (Últimas {portions})</span>
                          </span>
                        ) : item.tag ? (
                          <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-stone-950/85 border border-amber-500/40 text-amber-300 text-[9px] sm:text-[10px] font-bold shadow">
                            {item.tag}
                          </span>
                        ) : null}
                      </div>

                      {/* Botones rápidos superior derecho (en sm+) */}
                      {!readOnly && (
                        <div className="hidden sm:flex absolute top-2.5 right-2.5 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingDish({ section: activeTab, item })}
                            className="w-7 h-7 rounded-lg bg-stone-950/80 hover:bg-stone-800 border border-stone-700/80 text-stone-200 flex items-center justify-center transition-colors cursor-pointer"
                            title="Editar plato"
                          >
                            <Pencil size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(activeTab, item.id)}
                            className="w-7 h-7 rounded-lg bg-stone-950/80 hover:bg-rose-500/20 border border-stone-700/80 hover:border-rose-500/40 text-stone-300 hover:text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
                            title="Quitar del menú"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Contenido del plato (derecha en móvil, cuerpo inferior en sm+) */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between p-3 sm:p-3.5 gap-2">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            className="font-bold text-white text-xs sm:text-sm leading-snug line-clamp-1"
                            title={item.title}
                          >
                            {item.title}
                          </h3>
                          {!readOnly && (
                            <div className="flex sm:hidden items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditingDish({ section: activeTab, item })}
                                className="p-1 text-stone-400 hover:text-white"
                                title="Editar plato"
                              >
                                <Pencil size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(activeTab, item.id)}
                                className="p-1 text-stone-400 hover:text-rose-400"
                                title="Quitar del menú"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-400 line-clamp-1 sm:line-clamp-2 mt-0.5 sm:min-h-[2rem]">
                          {item.notes || "Preparado hoy en cocina"}
                        </p>

                        {/* Barra de Estado Disponible / Agotado + Switch */}
                        <div className="mt-2 bg-stone-950/70 border border-stone-800/80 rounded-xl px-2 sm:px-2.5 py-1 flex items-center justify-between">
                          <span
                            className={`text-[10px] sm:text-[11px] font-black tracking-wide flex items-center gap-1 ${
                              isAvailable ? "text-emerald-400" : "text-rose-400"
                            }`}
                          >
                            {isAvailable ? "✓ DISPONIBLE" : "✗ AGOTADO"}
                          </span>

                          {!readOnly && (
                            <div className="flex items-center gap-1.5">
                              <span className="hidden sm:inline text-[10px] text-stone-400 font-medium">
                                {isAvailable ? "Activo" : ""}
                              </span>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={isAvailable}
                                onClick={() =>
                                  handleUpdateItem(activeTab, item.id, {
                                    available: !isAvailable,
                                    portions:
                                      !isAvailable && portions === 0 ? 10 : portions,
                                  })
                                }
                                className={`relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                                  isAvailable ? "bg-emerald-500" : "bg-stone-700"
                                }`}
                              >
                                <span
                                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                                    isAvailable ? "translate-x-4" : "translate-x-1"
                                  }`}
                                />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Footer: Porciones + Barra de progreso + Controles */}
                      <div className="space-y-2">
                        <div>
                          <div className="flex items-center justify-between text-[10px] font-bold text-stone-500 uppercase tracking-wider">
                            <span>
                              Porciones:{" "}
                              <strong className="text-white font-mono">
                                {portions}/{initial}
                              </strong>
                            </span>
                            {isAvailable && <span className="font-mono">{pct}%</span>}
                          </div>
                          {isAvailable && (
                            <div className="mt-1 h-1.5 w-full rounded-full bg-stone-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  isLowStock ? "bg-amber-500" : "bg-amber-400"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          )}
                        </div>

                        {!readOnly && (
                          isAvailable ? (
                            <div className="flex items-center justify-between gap-1.5">
                              <div className="flex items-center bg-stone-950 border border-stone-800 rounded-xl p-0.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeltaPortions(activeTab, item.id, -1)
                                  }
                                  className="w-6 sm:w-7 h-6 sm:h-7 flex items-center justify-center text-stone-400 hover:text-white hover:bg-stone-800 rounded-lg font-bold transition-colors cursor-pointer text-xs"
                                  title="Restar 1"
                                >
                                  -
                                </button>
                                <span className="px-1.5 min-w-[22px] text-center text-xs font-black font-mono text-white">
                                  {portions}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeltaPortions(activeTab, item.id, 1)
                                  }
                                  className="w-6 sm:w-7 h-6 sm:h-7 flex items-center justify-center text-stone-400 hover:text-white hover:bg-stone-800 rounded-lg font-bold transition-colors cursor-pointer text-xs"
                                  title="Sumar 1"
                                >
                                  +
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  setEditingDish({ section: activeTab, item })
                                }
                                className="flex-1 h-7 sm:h-8 px-2 rounded-xl bg-stone-800/80 hover:bg-stone-800 border border-stone-700/80 text-stone-200 text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                              >
                                Editar stock
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleQuickRestock(activeTab, item.id, 15)}
                              className="w-full h-7 sm:h-8 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <RefreshCw size={12} />
                              <span>Reponer (+15)</span>
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Card punteado "+ Añadir Plato al Menú" */}
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => handleOpenPicker(activeTab)}
                  className="min-h-[84px] sm:min-h-[290px] rounded-2xl border-2 border-dashed border-stone-800 hover:border-amber-500/50 bg-stone-900/25 hover:bg-stone-900/60 p-4 sm:p-6 flex flex-row sm:flex-col items-center justify-center text-left sm:text-center gap-3 sm:gap-2 transition-all cursor-pointer group"
                >
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-stone-800/80 group-hover:bg-amber-500/20 text-stone-400 group-hover:text-amber-400 flex items-center justify-center transition-colors shrink-0">
                    <Plus size={18} />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-stone-200 group-hover:text-white">
                      + Añadir Plato al Menú
                    </p>
                    <p className="text-[11px] text-stone-500">
                      Añadir segundo, entrada o bebida
                    </p>
                  </div>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Columna Derecha: Actividad Reciente (solo en vista completa) */}
        {!hideHeader && (
          <div className="xl:col-span-3 bg-stone-900/90 border border-stone-800 rounded-2xl p-4 space-y-3 shadow-lg">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-stone-800/80">
              <div className="w-8 h-8 rounded-xl bg-stone-800 border border-stone-700/80 text-stone-300 flex items-center justify-center shrink-0">
                <Clock size={15} />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-white">
                  Actividad Reciente
                </h3>
                <p className="text-[11px] text-stone-400">Pedidos en Cocina</p>
              </div>
            </div>

            {recentActivity.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-xs text-stone-500">
                  Sin pedidos recientes registrados hoy.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentActivity.map((act) => (
                  <div
                    key={act.id}
                    className="p-2.5 rounded-xl bg-stone-950/60 border border-stone-800/70 flex items-start gap-2.5"
                  >
                    <span className="w-2 h-2 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-stone-200 truncate">
                        {act.label}
                      </p>
                      <p className="text-[11px] text-stone-400 truncate">{act.summary}</p>
                      <p className="text-[10px] text-stone-500 mt-0.5">{act.timeAgo}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. MODAL EDITAR MENÚ GENERAL (PRECIO, DETALLE, FECHA) */}
      {!readOnly && editMenuModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150">
          <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-800 flex items-center justify-between bg-stone-950">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-amber-500/15 text-amber-400">
                  <Pencil size={16} />
                </span>
                <h3 className="text-sm sm:text-base font-bold text-white">
                  Configurar Menú del Día
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditMenuModalOpen(false)}
                className="p-1.5 text-stone-400 hover:text-white rounded-lg hover:bg-stone-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1.5">
                    Precio del Menú (S/)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={menuData.price || ""}
                    onChange={(e) =>
                      updateMenuData((prev) => ({
                        ...prev,
                        price: Number(e.target.value) || 0,
                      }))
                    }
                    placeholder="15.00"
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono font-bold text-sm focus:outline-none focus:border-amber-500/60"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1.5">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={menuData.date}
                    onChange={(e) =>
                      updateMenuData((prev) => ({ ...prev, date: e.target.value }))
                    }
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-amber-500/60"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1.5">
                  Detalle / Lo que incluye
                </label>
                <textarea
                  rows={3}
                  value={menuData.notes}
                  onChange={(e) =>
                    updateMenuData((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  placeholder="Ej: Entrada + Plato Fuerte + Bebida (Chicha / Maracuyá)"
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs sm:text-sm focus:outline-none focus:border-amber-500/60"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-stone-800 bg-stone-950 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditMenuModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditMenuModalOpen(false);
                  handleSave();
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black cursor-pointer"
              >
                Guardar Configuración
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL EDITAR PLATO Y STOCK INDIVIDUAL */}
      {!readOnly && editingDish && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150">
          <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-800 flex items-center justify-between bg-stone-950">
              <h3 className="text-sm sm:text-base font-bold text-white">
                Editar Plato / Stock
              </h3>
              <button
                type="button"
                onClick={() => setEditingDish(null)}
                className="p-1.5 text-stone-400 hover:text-white rounded-lg hover:bg-stone-800 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-3.5 max-h-[75vh] overflow-y-auto">
              <div>
                <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                  Nombre del plato
                </label>
                <input
                  type="text"
                  value={editingDish.item.title}
                  onChange={(e) =>
                    setEditingDish({
                      ...editingDish,
                      item: { ...editingDish.item, title: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-sm focus:outline-none focus:border-amber-500/60"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                  Descripción corta
                </label>
                <input
                  type="text"
                  value={editingDish.item.notes || ""}
                  onChange={(e) =>
                    setEditingDish({
                      ...editingDish,
                      item: { ...editingDish.item, notes: e.target.value },
                    })
                  }
                  placeholder="Ej: Con papas fritas y ensalada fresca"
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs sm:text-sm focus:outline-none focus:border-amber-500/60"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                    Porciones Restantes
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingDish.item.portions ?? 0}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      setEditingDish({
                        ...editingDish,
                        item: {
                          ...editingDish.item,
                          portions: val,
                          available: val > 0,
                        },
                      });
                    }}
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono font-bold text-sm focus:outline-none focus:border-amber-500/60"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                    Stock Inicial Hoy
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={
                      editingDish.item.initialPortions ??
                      editingDish.item.portions ??
                      25
                    }
                    onChange={(e) =>
                      setEditingDish({
                        ...editingDish,
                        item: {
                          ...editingDish.item,
                          initialPortions: Math.max(1, Number(e.target.value) || 1),
                        },
                      })
                    }
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono font-bold text-sm focus:outline-none focus:border-amber-500/60"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
                  Etiqueta destacada (opcional)
                </label>
                <input
                  type="text"
                  value={editingDish.item.tag || ""}
                  onChange={(e) =>
                    setEditingDish({
                      ...editingDish,
                      item: { ...editingDish.item, tag: e.target.value },
                    })
                  }
                  placeholder="Ej: Más vendido, Recomendado, Especial..."
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs sm:text-sm focus:outline-none focus:border-amber-500/60"
                />
              </div>

              <ImagePicker
                value={editingDish.item.image || ""}
                onChange={(url) =>
                  setEditingDish({
                    ...editingDish,
                    item: { ...editingDish.item, image: url },
                  })
                }
                label="Foto del plato"
              />
            </div>

            <div className="px-5 py-3.5 border-t border-stone-800 bg-stone-950 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingDish(null)}
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  handleUpdateItem(
                    editingDish.section,
                    editingDish.item.id,
                    editingDish.item
                  );
                  setEditingDish(null);
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-black cursor-pointer"
              >
                Aplicar Cambios
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. MODAL DE AFICHE EN ESQUINA */}
      {aficheModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150">
          <div className="bg-stone-900 border border-stone-800 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-stone-800 flex items-center justify-between bg-stone-950">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-amber-500/15 text-amber-400">
                  <ImageIcon size={18} />
                </span>
                <h3 className="text-sm sm:text-base font-bold text-white">
                  Afiche o Foto de Pizarra (Opcional)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAficheModalOpen(false)}
                className="p-1.5 text-stone-400 hover:text-white rounded-lg hover:bg-stone-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <p className="text-xs text-stone-400">
                Si tienes un afiche diseñado en Canva o una foto de la pizarra de hoy, puedes subirla para que aparezca en el aviso flotante de los clientes.
              </p>

              {readOnly ? (
                menuData.image_url ? (
                  <div className="relative w-full rounded-2xl overflow-hidden border border-stone-800 bg-stone-950 flex items-center justify-center p-2">
                    <img
                      src={menuData.image_url}
                      alt="Afiche Menú del Día"
                      className="max-h-[350px] w-auto object-contain rounded-xl shadow-xl"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-stone-500 italic text-center py-6">
                    No se ha cargado ningún afiche para el menú de hoy.
                  </p>
                )
              ) : (
                <div className="space-y-3">
                  <ImagePicker
                    value={menuData.image_url}
                    onChange={(url) =>
                      updateMenuData((prev) => ({ ...prev, image_url: url }))
                    }
                    label="Imagen o Foto del Afiche"
                  />
                  {menuData.image_url && (
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() =>
                          updateMenuData((prev) => ({ ...prev, image_url: "" }))
                        }
                        className="text-xs text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 size={13} />
                        <span>Quitar afiche actual</span>
                      </button>
                      <a
                        href={menuData.image_url}
                        download="afiche-menu-del-dia"
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-amber-400 hover:underline flex items-center gap-1"
                      >
                        <Download size={13} />
                        <span>Abrir / Descargar</span>
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-stone-800 bg-stone-950 flex justify-end">
              <button
                type="button"
                onClick={() => setAficheModalOpen(false)}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. MODAL SELECTOR INTERACTIVO DE PLATOS */}
      {!readOnly && pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150">
          <div className="bg-stone-900 rounded-t-3xl sm:rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[85vh] border border-stone-800">
            <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-stone-800 flex items-center justify-between bg-stone-950">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <span>Añadir a: {sectionMeta[pickerSection].title}</span>
                </h2>
                <p className="text-[11px] sm:text-xs text-stone-400 mt-0.5">
                  Elige un producto de la carta o escribe un plato preparado hoy.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="p-2 text-stone-400 hover:text-white rounded-xl bg-stone-800/80 hover:bg-stone-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-3 sm:p-4 border-b border-stone-800 space-y-2.5 bg-stone-950/50">
              <div className="bg-stone-900 border border-stone-800 rounded-2xl p-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  value={customDishTitle}
                  onChange={(e) => setCustomDishTitle(e.target.value)}
                  placeholder={`Plato rápido de hoy (Ej: ${
                    pickerSection === "entradas" ? "Sopa Criolla" : "Seco de Pollo"
                  })...`}
                  className="flex-1 px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 h-10"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAddCustomDish();
                  }}
                />
                <input
                  type="text"
                  value={customDishNotes}
                  onChange={(e) => setCustomDishNotes(e.target.value)}
                  placeholder="Detalle corto (opcional)"
                  className="sm:w-44 px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500/30 h-10"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={customDishPortions}
                    onChange={(e) =>
                      setCustomDishPortions(Number(e.target.value) || 25)
                    }
                    placeholder="Porc."
                    title="Porciones preparadas"
                    className="w-16 px-2 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs text-center font-mono focus:outline-none h-10"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomDish}
                    disabled={!customDishTitle.trim()}
                    className="flex-1 sm:flex-initial px-3.5 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black text-xs font-bold rounded-xl transition-colors whitespace-nowrap cursor-pointer h-10"
                  >
                    + Añadir Plato
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-500" />
                <input
                  type="text"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Buscar en la carta por nombre o categoría..."
                  className="w-full pl-9 pr-4 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white placeholder-stone-500 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 h-10"
                />
              </div>
            </div>

            <div className="p-3 sm:p-4 overflow-y-auto max-h-[380px] sm:max-h-[420px]">
              {filteredCatalog.length === 0 ? (
                <div className="py-10 text-center text-stone-500">
                  <p className="text-xs sm:text-sm font-semibold">
                    No se encontraron productos coincidentes
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {filteredCatalog.map((p) => {
                    const alreadyAdded = menuData[pickerSection].some(
                      (item) =>
                        item.title?.toLowerCase() === p.title?.toLowerCase()
                    );

                    return (
                      <div
                        key={p.ventify_id || p.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 transition-all ${
                          alreadyAdded
                            ? "bg-amber-500/10 border-amber-500/30"
                            : "bg-stone-950/70 hover:bg-stone-800/70 border-stone-800/80"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-stone-900 shrink-0 border border-stone-800">
                            <Image
                              src={p.image || DEFAULT_IMAGE_PLACEHOLDER}
                              alt={p.title}
                              fill
                              className="object-cover"
                              unoptimized
                            />
                          </div>
                          <div className="min-w-0">
                            <p
                              className="text-xs font-bold text-white truncate"
                              title={p.title}
                            >
                              {p.title}
                            </p>
                            <p className="text-[10px] text-stone-500 font-mono">
                              S/ {Number(p.price || 0).toFixed(2)} •{" "}
                              {p.category_name || "General"}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleAddFromCatalog(p)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer h-8 flex items-center gap-1 ${
                            alreadyAdded
                              ? "bg-amber-500 text-black shadow-sm"
                              : "bg-stone-800 hover:bg-stone-700 text-stone-200"
                          }`}
                        >
                          {alreadyAdded ? (
                            <>
                              <Check size={12} />
                              <span>Añadido</span>
                            </>
                          ) : (
                            <span>+ Añadir</span>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="px-4 sm:px-6 py-3 border-t border-stone-800 bg-stone-950 flex items-center justify-between pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
              <span className="text-xs text-stone-400 font-semibold">
                {menuData[pickerSection].length} seleccionados
              </span>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Listo / Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
