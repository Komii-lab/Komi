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
  Eye,
  Check,
} from "lucide-react";
import ImagePicker from "@/components/shared/ImagePicker";

export interface DailyMenuItem {
  id: string;
  title: string;
  image?: string;
  price?: number;
  portions?: number;
  available?: boolean;
  notes?: string;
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

const DEFAULT_IMAGE_PLACEHOLDER =
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop&q=80";

// Sin productos inventados: la plantilla inicial siempre arranca limpia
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

export default function AdminDailyMenu({ hideHeader = false, readOnly = false }: DailyMenuSectionProps) {
  const [menuData, setMenuData] = useState<DailyMenuData>(INITIAL_DAILY_MENU);
  const [catalogProducts, setCatalogProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [activeTab, setActiveTab] = useState<SectionKey>("platos_fuertes");

  // Modal para agregar productos a una sección
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSection, setPickerSection] = useState<SectionKey>("platos_fuertes");
  const [pickerSearch, setPickerSearch] = useState("");
  const [customDishTitle, setCustomDishTitle] = useState("");
  const [customDishPortions, setCustomDishPortions] = useState(20);

  // Modal / Drawer de Afiche en esquina
  const [aficheModalOpen, setAficheModalOpen] = useState(false);

  const { user } = useAuthStore();
  const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || (user as any)?.accountId || '';
  const tenantQs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : "";
  const tenantHeaders: Record<string, string> = tenantTarget ? { "x-restaurant-id": tenantTarget } : {};
  const isFetchingRef = useRef(false);

  // Cargar configuración de menú del día y productos del catálogo
  useEffect(() => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    async function loadData() {
      const headers: Record<string, string> = tenantTarget ? { "x-restaurant-id": tenantTarget } : {};
      const qs = tenantTarget ? `&slug=${encodeURIComponent(tenantTarget)}` : '';
      try {
        const [settingsRes, productsRes] = await Promise.all([
          fetch(`/api/admin/settings?key=daily_menu${qs}`, { headers }),
          fetch(`/api/admin/product-mappings${tenantQs}`, { headers }),
        ]);

        const settingsJson = await settingsRes.json();
        const productsJson = await productsRes.json();

        if (productsJson.products) {
          setCatalogProducts(productsJson.products);
        }

        if (settingsJson.value) {
          const val = settingsJson.value;
          if (typeof val === "object") {
            setMenuData({
              active: val.active !== undefined ? val.active : true,
              date: val.date || new Date().toISOString().split("T")[0],
              price: val.price !== undefined ? Number(val.price) : 0,
              notes: val.notes || "",
              image_url: val.image_url || "",
              // Cargar únicamente los platos reales guardados en la BD (sin mocks)
              platos_fuertes: Array.isArray(val.platos_fuertes) ? val.platos_fuertes : [],
              entradas: Array.isArray(val.entradas) ? val.entradas : [],
              bebidas: Array.isArray(val.bebidas) ? val.bebidas : [],
              extras: Array.isArray(val.extras) ? val.extras : [],
            });
          }
        }
      } catch (e) {
        console.error("Error loading daily menu:", e);
      } finally {
        setLoading(false);
        isFetchingRef.current = false;
      }
    }
    loadData();
  }, [tenantTarget]);

  // Guardar Menú del Día en Supabase
  async function handleSave() {
    if (readOnly) return;
    setSaving(true);
    setSaveSuccess(false);
    try {
      const res = await fetch(`/api/admin/settings${tenantQs}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...tenantHeaders },
        body: JSON.stringify({
          key: "daily_menu",
          value: menuData,
        }),
      });
      if (res.ok) {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (e) {
      console.error("Error saving daily menu:", e);
    } finally {
      setSaving(false);
    }
  }

  // Abrir selector para una sección
  function handleOpenPicker(section: SectionKey) {
    if (readOnly) return;
    setPickerSection(section);
    setPickerSearch("");
    setCustomDishTitle("");
    setCustomDishPortions(20);
    setPickerOpen(true);
  }

  // Añadir plato existente del catálogo
  function handleAddFromCatalog(p: any) {
    const newItem: DailyMenuItem = {
      id: `item-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title: p.title,
      image: p.image || DEFAULT_IMAGE_PLACEHOLDER,
      price: Number(p.price || menuData.price),
      portions: 25,
      available: true,
      notes: p.description || "",
    };

    setMenuData((prev) => ({
      ...prev,
      [pickerSection]: [...prev[pickerSection], newItem],
    }));
  }

  // Añadir plato personalizado (ej. preparado hoy en cocina)
  function handleAddCustomDish() {
    if (!customDishTitle.trim()) return;
    const newItem: DailyMenuItem = {
      id: `custom-${Date.now()}`,
      title: customDishTitle.trim(),
      image: DEFAULT_IMAGE_PLACEHOLDER,
      price: menuData.price,
      portions: customDishPortions > 0 ? customDishPortions : 20,
      available: true,
      notes: "Preparado hoy en cocina",
    };

    setMenuData((prev) => ({
      ...prev,
      [pickerSection]: [...prev[pickerSection], newItem],
    }));
    setCustomDishTitle("");
  }

  // Eliminar un plato de una sección
  function handleRemoveItem(section: SectionKey, id: string) {
    if (readOnly) return;
    setMenuData((prev) => ({
      ...prev,
      [section]: prev[section].filter((item) => item.id !== id),
    }));
  }

  // Actualizar porciones o disponibilidad
  function handleUpdateItem(section: SectionKey, id: string, updates: Partial<DailyMenuItem>) {
    if (readOnly) return;
    setMenuData((prev) => ({
      ...prev,
      [section]: prev[section].map((item) => (item.id === id ? { ...item, ...updates } : item)),
    }));
  }

  // Modificar porciones con botones +/-
  function handleDeltaPortions(section: SectionKey, id: string, delta: number) {
    if (readOnly) return;
    setMenuData((prev) => ({
      ...prev,
      [section]: prev[section].map((item) => {
        if (item.id === id) {
          const current = item.portions ?? 20;
          const next = Math.max(0, current + delta);
          return { ...item, portions: next, available: next > 0 };
        }
        return item;
      }),
    }));
  }

  // Filtrado de productos en el modal de selección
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
    extras: { title: "Platos Extras / Postres", icon: CakeSlice, singular: "Extra" },
  };

  const totalDishesConfigured =
    menuData.platos_fuertes.length +
    menuData.entradas.length +
    menuData.bebidas.length +
    menuData.extras.length;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-stone-400">
        <Loader2 className="w-10 h-10 text-amber-500 animate-spin mb-3" />
        <p className="text-sm font-semibold tracking-wide">Cargando Menú del Día...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 max-w-7xl mx-auto">
      {/* 1. Header con Información y Acciones Táctiles en Esquina */}
      {!hideHeader && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-stone-900/60 border border-stone-800/80 rounded-2xl p-3.5 sm:p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="p-2 sm:p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 shrink-0">
              <Flame size={22} />
            </span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-2xl font-black text-white tracking-tight">
                  {readOnly ? "Menú del Día - Carta de Hoy" : "Menú del Día (Porciones)"}
                </h1>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-stone-800 border border-stone-700 text-stone-300">
                  {totalDishesConfigured} {totalDishesConfigured === 1 ? "plato" : "platos"}
                </span>
              </div>
              <p className="text-stone-400 text-xs sm:text-sm mt-0.5 line-clamp-1">
                {readOnly
                  ? "Consulta los platos disponibles y porciones restantes para informar a sala"
                  : "Configura platos, controla porciones preparadas y marca agotados en tiempo real"}
              </p>
            </div>
          </div>

          {/* Botones de acción táctiles en la esquina superior */}
          <div className="flex items-center gap-2 self-end sm:self-auto w-full sm:w-auto">
            {/* Botón compacto de Afiche / Pizarra (Esquina) */}
            <button
              type="button"
              onClick={() => setAficheModalOpen(true)}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer h-11 ${
                menuData.image_url
                  ? "bg-stone-800 hover:bg-stone-750 text-amber-400 border-amber-500/40"
                  : "bg-stone-900 hover:bg-stone-800 text-stone-300 border-stone-700/80"
              }`}
              title="Afiche o foto de pizarra del menú"
            >
              <ImageIcon size={16} />
              <span>Afiche {menuData.image_url ? "✓" : ""}</span>
            </button>

            {/* Botón Guardar (Solo Cocinero / Admin) */}
            {!readOnly && (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black text-xs sm:text-sm font-black shadow-lg shadow-amber-500/20 transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 cursor-pointer h-11"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                <span>{saving ? "Guardando..." : "Guardar Menú"}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Banner de Éxito al Guardar */}
      {saveSuccess && (
        <div className="p-3.5 bg-emerald-500/15 border border-emerald-500/30 rounded-xl flex items-center gap-2.5 text-emerald-400 text-xs sm:text-sm font-bold animate-in fade-in">
          <CheckCircle2 size={18} className="shrink-0" />
          <span>¡Menú del Día y porciones actualizados correctamente en tiempo real!</span>
        </div>
      )}

      {/* 2. Barra Compacta de Configuración (Precio y Detalle de Inclusiones) */}
      <div className="bg-stone-900 border border-stone-800 rounded-2xl p-3 sm:p-4 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Precio del Menú Ejecutivo */}
        <div>
          <label className="text-[10px] sm:text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
            Precio del Menú
          </label>
          {readOnly ? (
            <p className="text-xl sm:text-2xl font-black text-amber-400 font-mono py-1">
              S/ {menuData.price > 0 ? menuData.price.toFixed(2) : "0.00"}
            </p>
          ) : (
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 font-bold text-sm">
                S/
              </span>
              <input
                type="number"
                step="0.5"
                inputMode="decimal"
                value={menuData.price || ""}
                onChange={(e) => setMenuData({ ...menuData, price: Number(e.target.value) || 0 })}
                placeholder="15.00"
                className="w-full pl-9 pr-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono font-bold text-base focus:outline-none focus:ring-2 focus:ring-amber-500/30 h-10"
              />
            </div>
          )}
        </div>

        {/* Nota / Lo que incluye */}
        <div className="sm:col-span-2">
          <label className="text-[10px] sm:text-[11px] font-bold text-stone-400 uppercase tracking-wider block mb-1">
            Detalle / Lo que incluye
          </label>
          {readOnly ? (
            <p className="text-stone-300 text-xs sm:text-sm font-medium py-1.5">
              {menuData.notes || "Entrada + Plato Fuerte + Bebida"}
            </p>
          ) : (
            <input
              type="text"
              value={menuData.notes}
              onChange={(e) => setMenuData({ ...menuData, notes: e.target.value })}
              placeholder="Ej: Incluye Entrada + Plato Fuerte + Vaso de Chicha"
              className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 h-10"
            />
          )}
        </div>
      </div>

      {/* 3. Navegación por Pestañas / Categorías (Táctil con Scroll Horizontal) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1.5 no-scrollbar border-b border-stone-800/80 -mx-1 px-1">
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
              className={`flex items-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all cursor-pointer h-11 shrink-0 ${
                isActive
                  ? "bg-amber-500 text-black shadow-md shadow-amber-500/20"
                  : "bg-stone-900 hover:bg-stone-800 text-stone-300 border border-stone-800/90"
              }`}
            >
              <Icon size={16} className={isActive ? "text-black" : "text-amber-400"} />
              <span>{meta.title}</span>
              <span
                className={`text-[10px] sm:text-[11px] font-mono font-bold px-2 py-0.5 rounded-full ${
                  isActive ? "bg-black/20 text-black font-black" : "bg-stone-800 text-stone-400 border border-stone-700/60"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 4. Contenido de la Sección Activa */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-base sm:text-lg font-black text-white truncate">
              {sectionMeta[activeTab].title}
            </h2>
            <span className="text-xs text-stone-400 font-semibold shrink-0">
              ({menuData[activeTab].length})
            </span>
          </div>

          {!readOnly && (
            <button
              type="button"
              onClick={() => handleOpenPicker(activeTab)}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 border border-amber-500/30 text-xs sm:text-sm font-bold transition-all active:scale-95 cursor-pointer shrink-0 h-10"
            >
              <Plus size={16} />
              <span>+ Añadir a {sectionMeta[activeTab].singular}</span>
            </button>
          )}
        </div>

        {/* Listado de Platos en la Sección */}
        {menuData[activeTab].length === 0 ? (
          <div className="bg-stone-900/40 border border-dashed border-stone-800 rounded-2xl p-8 sm:p-12 text-center text-stone-400 flex flex-col items-center justify-center">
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
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-black text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-all hover:scale-102 active:scale-98 shadow-md cursor-pointer"
              >
                <Plus size={16} />
                <span>Elegir productos de la carta</span>
              </button>
            )}
          </div>
        ) : (
          /* Grilla responsiva para tablets (vertical 2 cols, horizontal 3 cols, celular 1 col) */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-3.5">
            {menuData[activeTab].map((item) => {
              const isAvailable = item.available !== false;
              const portions = item.portions ?? 20;

              return (
                <div
                  key={item.id}
                  className={`bg-stone-900 border rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between transition-all ${
                    isAvailable
                      ? "border-stone-800 shadow-sm hover:border-stone-700"
                      : "border-rose-900/30 opacity-75 bg-stone-950/70"
                  }`}
                >
                  <div>
                    {/* Fila superior: Título y Botón Quitar */}
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {/* Mini foto si existe */}
                        {item.image && (
                          <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-stone-950 shrink-0 border border-stone-800">
                            <Image
                              src={item.image}
                              alt={item.title}
                              fill
                              className="object-cover"
                              unoptimized
                            />
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3
                            className="font-bold text-white text-xs sm:text-sm leading-snug line-clamp-2"
                            title={item.title}
                          >
                            {item.title}
                          </h3>
                          {item.notes && (
                            <p className="text-[10px] text-stone-500 line-clamp-1 mt-0.5">
                              {item.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(activeTab, item.id)}
                          className="p-1.5 text-stone-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors shrink-0"
                          title="Quitar del menú"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>

                    {/* Botón de Estado Táctil (Disponible / Agotado) */}
                    <div className="mt-2.5">
                      {readOnly ? (
                        <span
                          className={`inline-flex items-center justify-center w-full py-1.5 rounded-xl text-xs font-bold ${
                            isAvailable
                              ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                              : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                          }`}
                        >
                          {isAvailable ? "✓ DISPONIBLE" : "✗ AGOTADO"}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateItem(activeTab, item.id, { available: !isAvailable })
                          }
                          className={`w-full py-2 px-3 rounded-xl border text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-98 ${
                            isAvailable
                              ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25 shadow-sm"
                              : "bg-rose-500/15 text-rose-400 border-rose-500/30 hover:bg-rose-500/25"
                          }`}
                        >
                          {isAvailable ? "✓ DISPONIBLE" : "✗ MARCAR AGOTADO"}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Contador de Porciones Táctil (Ergonomía para Cocina en Tablet y Móvil) */}
                  <div className="mt-3 pt-2.5 border-t border-stone-800/80 flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[9px] font-bold text-stone-500 uppercase tracking-wider block">
                        Porciones
                      </span>
                      <span className="text-xs font-mono font-bold text-stone-300">
                        {portions} {portions === 1 ? "porción" : "porciones"}
                      </span>
                    </div>

                    {!readOnly && (
                      <div className="flex items-center gap-1 bg-stone-950 border border-stone-800 rounded-xl p-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDeltaPortions(activeTab, item.id, -5)}
                          className="h-8 px-2 text-xs font-bold text-stone-400 hover:text-white hover:bg-stone-850 rounded-lg font-mono transition-colors active:scale-95"
                          title="Restar 5"
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeltaPortions(activeTab, item.id, -1)}
                          className="h-8 w-7 text-xs font-black text-stone-400 hover:text-white hover:bg-stone-850 rounded-lg transition-colors active:scale-95"
                          title="Restar 1"
                        >
                          -
                        </button>
                        <span className="px-1.5 min-w-[28px] text-center text-xs font-black font-mono text-amber-400">
                          {portions}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeltaPortions(activeTab, item.id, 1)}
                          className="h-8 w-7 text-xs font-black text-stone-400 hover:text-white hover:bg-stone-850 rounded-lg transition-colors active:scale-95"
                          title="Sumar 1"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeltaPortions(activeTab, item.id, 5)}
                          className="h-8 px-2 text-xs font-bold text-stone-400 hover:text-white hover:bg-stone-850 rounded-lg font-mono transition-colors active:scale-95"
                          title="Sumar 5"
                        >
                          +5
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. MODAL DE AFICHE EN ESQUINA (NO OCUPA ESPACIO EN LA PANTALLA PRINCIPAL) */}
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
                    onChange={(url) => setMenuData({ ...menuData, image_url: url })}
                    label="Imagen o Foto del Afiche"
                  />
                  {menuData.image_url && (
                    <button
                      type="button"
                      onClick={() => setMenuData({ ...menuData, image_url: "" })}
                      className="text-xs text-rose-400 hover:underline flex items-center gap-1"
                    >
                      <Trash2 size={13} />
                      <span>Quitar afiche actual</span>
                    </button>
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

      {/* 6. MODAL SELECTOR INTERACTIVO DE PLATOS (OPTIMIZADO TABLET Y MÓVIL) */}
      {!readOnly && pickerOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150">
          <div className="bg-stone-900 rounded-t-3xl sm:rounded-3xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[85vh] border border-stone-800">
            {/* Cabecera */}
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
                className="p-2 text-stone-400 hover:text-white rounded-xl bg-stone-850 hover:bg-stone-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Creación Rápida y Buscador */}
            <div className="p-3 sm:p-4 border-b border-stone-800 space-y-2.5 bg-stone-950/50">
              {/* Formulario rápido para plato del día */}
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
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <input
                      type="number"
                      value={customDishPortions}
                      onChange={(e) => setCustomDishPortions(Number(e.target.value) || 20)}
                      placeholder="Porc."
                      title="Porciones preparadas"
                      className="w-20 px-2 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs text-center font-mono focus:outline-none h-10"
                    />
                  </div>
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

              {/* Buscador en la carta */}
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

            {/* Grilla de Selección de la Carta */}
            <div className="p-3 sm:p-4 overflow-y-auto max-h-[380px] sm:max-h-[420px]">
              {filteredCatalog.length === 0 ? (
                <div className="py-10 text-center text-stone-500">
                  <p className="text-xs sm:text-sm font-semibold">No se encontraron productos coincidentes</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {filteredCatalog.map((p) => {
                    const alreadyAdded = menuData[pickerSection].some(
                      (item) => item.title?.toLowerCase() === p.title?.toLowerCase()
                    );

                    return (
                      <div
                        key={p.ventify_id || p.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 transition-all ${
                          alreadyAdded
                            ? "bg-amber-500/10 border-amber-500/30"
                            : "bg-stone-950/70 hover:bg-stone-850 border-stone-800/80"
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
                            <p className="text-xs font-bold text-white truncate" title={p.title}>
                              {p.title}
                            </p>
                            <p className="text-[10px] text-stone-500 font-mono">
                              S/ {Number(p.price || 0).toFixed(2)} • {p.category_name || "General"}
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

            {/* Pie del Modal */}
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
