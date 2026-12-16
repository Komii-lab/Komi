"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Image from "next/image";
import {
  Search,
  Loader2,
  Plus,
  Pencil,
  Trash2,
  Upload,
  Star,
  Package,
  Globe,
  Folder,
  FileSpreadsheet,
  FileDown,
  UploadCloud,
  X,
  AlertCircle,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  List,
  CheckCircle2,
  Utensils,
  Archive,
  ImageIcon,
  Images,
  SlidersHorizontal,
  Home,
  Zap,
  UtensilsCrossed
} from "lucide-react";
import { createProduct, updateProduct, deleteProduct } from "@/lib/api/products";
import { useAuthStore } from "@/lib/stores/auth";
import { useProductStore } from "@/lib/stores/products";
import type { ExportImageMode, ExportProgress } from "@/lib/export/catalog-exporter";
import { komiAlert, komiConfirm } from "@/lib/stores/dialog";
import { uploadMediaFile } from "@/lib/image-compression";

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface TenantPlanInfo {
  planId: string;
  planName: string;
  planSlug: string;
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
}

interface ProductItem {
  id?: string;
  ventify_id: string;
  sku: string;
  title: string;
  price: number;
  cost_price?: number;
  suggested_price?: number;
  stock?: number | null;
  track_stock?: boolean;
  barcode?: string;
  barcode_extras?: string[];
  supplier?: string;
  presentations?: { name: string; quantity: number; price: number }[];
  volume_pricing?: { min_qty: number; price: number }[];
  image: string;
  description?: string;
  original_category?: string;
  category_id: string | null;
  category_name?: string | null;
  display_order: number;
  menu_types: string[];
  is_active: boolean;
  is_featured: boolean;
  send_to_kitchen?: boolean;
  is_addon?: boolean;
  available_for_delivery?: boolean;
}

const DEFAULT_IMAGE_PLACEHOLDER = "";

interface ProductsSectionProps {
  readOnly?: boolean;
}

export default function AdminProducts({ readOnly = false }: ProductsSectionProps = {}) {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);

  // Filtros y Vista
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [filterStatus, setFilterStatus] = useState<"active" | "inactive">("active");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [reorderMode, setReorderMode] = useState<boolean>(false);
  const [showKpis, setShowKpis] = useState<boolean>(false);
  const categoryMenuRef = useRef<HTMLDivElement>(null);
  const [actionsMenuOpen, setActionsMenuOpen] = useState(false);
  const actionsMenuRef = useRef<HTMLDivElement>(null);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"general" | "landing">("general");
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [extractingImage, setExtractingImage] = useState(false);
  const [imageError, setImageError] = useState(false);
  const imageFileInputRef = useRef<HTMLInputElement>(null);

  // Expandir escalas en modal
  const [showScales, setShowScales] = useState(false);

  // Estado de Importación de Excel
  const [importStatus, setImportStatus] = useState<{
    open: boolean;
    loading: boolean;
    progress: number;
    total: number;
    successCount: number;
    errorCount: number;
    createdCategoriesCount: number;
    errorMessage: string;
    completed: boolean;
  }>({
    open: false,
    loading: false,
    progress: 0,
    total: 0,
    successCount: 0,
    errorCount: 0,
    createdCategoriesCount: 0,
    errorMessage: "",
    completed: false,
  });

  // Estado del Modal de Exportación Avanzada
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportMode, setExportMode] = useState<ExportImageMode>('url_only');
  const [exportOnlyActive, setExportOnlyActive] = useState(false);
  const [exportOnlySelectedCategory, setExportOnlySelectedCategory] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);

  // Horarios configurados en la Base de Datos (SIN horarios inventados)
  const [availableSchedules, setAvailableSchedules] = useState<{ id: string; menu_type: string; label: string; start_time?: string; end_time?: string }[]>([]);
  const [scheduleDropdownOpen, setScheduleDropdownOpen] = useState(false);
  const scheduleDropdownRef = useRef<HTMLDivElement>(null);

  // Form Fields
  const [formData, setFormData] = useState({
    title: "",
    sku: "",
    barcode: "",
    barcodeInput: "",
    barcode_extras: [] as string[],
    suggested_price: "",
    cost_price: "",
    price: "",
    track_stock: false,
    stock: "25",
    category_id: "",
    supplier: "General",
    image: "",
    description: "",
    menu_types: [] as string[],
    is_active: true,
    is_featured: false,
    send_to_kitchen: true,
    is_addon: false,
    available_for_delivery: true,
    volumeMinQty: "",
    volumePrice: "",
    volume_pricing: [] as { min_qty: number; price: number }[],
    presName: "",
    presQty: "",
    presPrice: "",
    presentations: [] as { name: string; quantity: number; price: number }[],
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuthStore();
  const resolvedTenantTarget = useMemo(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const urlSlug = sp.get('slug') || sp.get('restaurantId');
      if (urlSlug) return urlSlug;
      const ls = localStorage.getItem('active_store_slug');
      if (ls) return ls;
    }
    return user?.storeSlug || (user as any)?.restaurantId || '';
  }, [user]);
  const tenantTarget = resolvedTenantTarget;
  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tenantTarget || '');
  const tenantHeaders: Record<string, string> = {};
  if (tenantTarget) tenantHeaders['x-restaurant-id'] = tenantTarget;
  const tenantQs = tenantTarget
    ? (isUUID ? `?restaurantId=${encodeURIComponent(tenantTarget)}&slug=${encodeURIComponent(tenantTarget)}` : `?slug=${encodeURIComponent(tenantTarget)}`)
    : '';

  const [planInfo, setPlanInfo] = useState<TenantPlanInfo | null>(null);

  const isUnlimitedProducts = !planInfo || planInfo.limits.maxProducts === -1 || planInfo.limits.productsLimitType === 'unlimited';
  const maxProducts = planInfo?.limits?.maxProducts ?? -1;
  const maxProductsLabel = isUnlimitedProducts ? '∞' : maxProducts;
  const isProductLimitReached = !isUnlimitedProducts && products.length >= maxProducts && planInfo?.limits?.productsLimitType === 'hard';

  const [showNewCategoryModal, setShowNewCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCategoryError, setNewCategoryError] = useState("");

  const barcodeDuplicateProduct = useMemo(() => {
    const clean = formData.barcode.trim().toLowerCase();
    if (!clean) return null;
    return products.find((p) => {
      if (editingProduct && (p.ventify_id === editingProduct.ventify_id || p.id === editingProduct.id)) {
        return false;
      }
      const mainBc = p.barcode?.trim().toLowerCase();
      const extras: string[] = Array.isArray(p.barcode_extras) ? p.barcode_extras : [];
      return mainBc === clean || extras.some((e) => e && e.trim().toLowerCase() === clean);
    }) || null;
  }, [formData.barcode, products, editingProduct]);

  async function handleCreateCategoryInline(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!newCategoryName.trim()) {
      setNewCategoryError("Ingresa el nombre de la categoría");
      return;
    }
    setCreatingCategory(true);
    setNewCategoryError("");
    try {
      const res = await fetch(`/api/admin/categories${tenantQs}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...tenantHeaders,
        },
        body: JSON.stringify({
          name: newCategoryName.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Error al crear la categoría");
      }

      const createdCat: Category = {
        id: data.data?.id || data.id,
        name: data.data?.name || newCategoryName.trim(),
        slug: data.data?.slug || newCategoryName.trim().toLowerCase().replace(/\s+/g, "-"),
      };

      setCategories((prev) => [...prev, createdCat]);
      setFormData((prev) => ({ ...prev, category_id: createdCat.id }));
      setNewCategoryName("");
      setShowNewCategoryModal(false);
      useProductStore.getState().refresh(tenantTarget);
    } catch (err: any) {
      setNewCategoryError(err.message || "Error al crear categoría");
    } finally {
      setCreatingCategory(false);
    }
  }

  const isFetchingRef = useRef(false);

  const fetchData = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      const [res, schedRes] = await Promise.all([
        fetch(`/api/admin/product-mappings${tenantQs}`, { headers: tenantHeaders, cache: 'no-store' }),
        fetch(`/api/admin/schedules${tenantQs}`, { headers: tenantHeaders, cache: 'no-store' }).catch(() => null),
      ]);
      const json = await res.json();
      setProducts(json.products || []);
      setCategories(json.categories || []);
      if (json.plan) {
        setPlanInfo(json.plan);
      }

      if (schedRes && schedRes.ok) {
        const schedJson = await schedRes.json();
        if (schedJson.data && Array.isArray(schedJson.data)) {
          setAvailableSchedules(schedJson.data);
        }
      }
    } catch (e) {
      console.error("Error fetching products:", e);
    } finally {
      setLoading(false);
      isFetchingRef.current = false;
    }
  }, [tenantTarget]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Cerrar menús al hacer clic fuera
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (categoryMenuRef.current && !categoryMenuRef.current.contains(event.target as Node)) {
        setCategoryMenuOpen(false);
      }
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(event.target as Node)) {
        setActionsMenuOpen(false);
      }
      if (scheduleDropdownRef.current && !scheduleDropdownRef.current.contains(event.target as Node)) {
        setScheduleDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Cálculos para la barra de estadísticas
  const stats = useMemo(() => {
    const total = products.length;
    const activos = products.filter((p) => p.is_active).length;
    const totalPrice = products.reduce((acc, p) => acc + (p.price || 0), 0);
    const avg = total > 0 ? (totalPrice / total).toFixed(2) : "0.00";
    const totalCategories = categories.length;
    return { total, activos, avg, totalCategories };
  }, [products, categories]);

  // Abrir Modal para Crear
  async function handleOpenCreate() {
    if (readOnly) return;
    if (isProductLimitReached) {
      await komiAlert({
        title: "Límite de carta alcanzado",
        message: `Has alcanzado el límite de ${maxProducts} productos en carta permitido por tu plan actual (${planInfo?.planName || 'Starter'}).\n\nPara agregar más platos, actualiza tu plan a Pro o Enterprise.`,
        type: "warning",
        badge: "LÍMITE DE PLAN",
      });
      return;
    }
    setEditingProduct(null);
    setActiveTab("general");
    setShowScales(false);
    setFormData({
      title: "",
      sku: `SKU-${Math.floor(100 + Math.random() * 900)}`,
      barcode: "",
      barcodeInput: "",
      barcode_extras: [],
      suggested_price: "",
      cost_price: "",
      price: "",
      track_stock: false,
      stock: "25",
      category_id: categories.length > 0 ? categories[0].id : "",
      supplier: "General",
      image: "",
      description: "",
      menu_types: [],
      is_active: true,
      is_featured: false,
      send_to_kitchen: true,
      is_addon: false,
      available_for_delivery: true,
      volumeMinQty: "",
      volumePrice: "",
      volume_pricing: [],
      presName: "",
      presQty: "",
      presPrice: "",
      presentations: [],
    });
    setFormError("");
    setModalOpen(true);
  }

  // Abrir Modal para Editar
  function handleOpenEdit(product: ProductItem) {
    if (readOnly) return;
    setEditingProduct(product);
    setActiveTab("general");
    setShowScales(false);

    const isBeverageOrSnack = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino|snack|papas?|papitas|cuates|chifle|galleta|cigarro|golosina/i.test(
      `${product.title || ''} ${product.category_name || ''}`
    );
    const resolvedSendToKitchen = product.send_to_kitchen !== undefined
      ? Boolean(product.send_to_kitchen)
      : !isBeverageOrSnack;

    const resolvedTrackStock = product.track_stock !== undefined
      ? Boolean(product.track_stock)
      : (product.stock !== null && product.stock !== undefined && isBeverageOrSnack);

    const resolvedIsAddon = product.is_addon !== undefined
      ? Boolean(product.is_addon)
      : Boolean(
          (product.category_name || '').toLowerCase().includes('adicional') ||
          (product.category_name || '').toLowerCase().includes('salsa') ||
          (product.category_name || '').toLowerCase().includes('extra') ||
          (product.title || '').toLowerCase().startsWith('adicional') ||
          (product.title || '').toLowerCase().startsWith('salsa adicional')
        );

    const resolvedAvailableForDelivery = product.available_for_delivery !== undefined
      ? Boolean(product.available_for_delivery)
      : true;

    setFormData({
      title: product.title || "",
      sku: product.sku || "",
      barcode: product.barcode || "",
      barcodeInput: "",
      barcode_extras: product.barcode_extras || [],
      suggested_price: product.suggested_price ? product.suggested_price.toString() : "",
      cost_price: product.cost_price ? product.cost_price.toString() : "",
      price: product.price ? product.price.toString() : "0.00",
      track_stock: resolvedTrackStock,
      stock: (product.stock !== undefined && product.stock !== null ? product.stock : 25).toString(),
      category_id: product.category_id || "",
      supplier: product.supplier || "General",
      image: product.image || "",
      description: product.description || "",
      menu_types: product.menu_types || [],
      is_active: product.is_active,
      is_featured: product.is_featured,
      send_to_kitchen: resolvedSendToKitchen,
      is_addon: resolvedIsAddon,
      available_for_delivery: resolvedAvailableForDelivery,
      volumeMinQty: "",
      volumePrice: "",
      volume_pricing: product.volume_pricing || [],
      presName: "",
      presQty: "",
      presPrice: "",
      presentations: product.presentations || [],
    });
    setFormError("");
    setImageError(false);
    setModalOpen(true);
  }

  // Carga de imagen con subida a Supabase Storage y fallback seguro
  async function handleImageFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    setImageError(false);

    try {
      const url = await uploadMediaFile(file, { maxWidth: 800, maxHeight: 800, quality: 0.78 });
      setFormData((prev) => ({ ...prev, image: url }));
    } catch (err: any) {
      console.warn("Upload al servidor falló:", err);
      await komiAlert({
        title: "Error al subir imagen",
        message: err.message || "No se pudo subir la imagen. Intenta con otra imagen o de menor resolución.",
        type: "danger",
      });
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  }

  // Extraer automáticamente imagen real de páginas web (OpenGraph / Metadata)
  async function handleExtractImageUrl(urlToExtract?: string) {
    const targetUrl = (urlToExtract || formData.image || "").trim();
    if (!targetUrl) return;

    if (!targetUrl.startsWith("http://") && !targetUrl.startsWith("https://")) {
      setImageError(true);
      return;
    }

    // Si ya termina en extensión de archivo de imagen común, no requiere scraping
    if (/\.(jpe?g|png|webp|gif|svg|avif)(\?.*)?$/i.test(targetUrl)) {
      setImageError(false);
      return;
    }

    setExtractingImage(true);
    setImageError(false);
    try {
      const res = await fetch("/api/admin/media/extract-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: targetUrl }),
      });
      const data = await res.json();
      if (res.ok && data.imageUrl) {
        setFormData((prev) => ({ ...prev, image: data.imageUrl }));
        setImageError(false);
      } else {
        setImageError(true);
      }
    } catch {
      setImageError(true);
    } finally {
      setExtractingImage(false);
    }
  }

  // Guardar Producto (Crear o Actualizar)
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    if (!formData.title.trim()) {
      setFormError("El nombre del producto es obligatorio.");
      return;
    }

    if (!editingProduct && isProductLimitReached) {
      setFormError(`Has alcanzado el límite máximo de ${maxProducts} productos en carta de tu plan (${planInfo?.planName || 'Starter'}). Actualiza tu plan a Pro para continuar agregando platos.`);
      return;
    }

    const numPrice = parseFloat(formData.price || formData.suggested_price || "0");
    if (isNaN(numPrice) || numPrice < 0) {
      setFormError("Ingresa un precio de venta válido.");
      return;
    }

    const numCost = parseFloat(formData.cost_price || "0");
    const numSuggested = parseFloat(formData.suggested_price || formData.price || "0");
    const numStock = parseInt(formData.stock || "0", 10);

    const cleanBarcode = formData.barcode.trim();
    if (cleanBarcode) {
      const duplicateProduct = products.find((p) => {
        if (editingProduct && (p.ventify_id === editingProduct.ventify_id || p.id === editingProduct.id)) {
          return false;
        }
        const mainMatch = p.barcode && p.barcode.trim().toLowerCase() === cleanBarcode.toLowerCase();
        const extrasMatch = Array.isArray(p.barcode_extras) && p.barcode_extras.some(
          (extra) => extra && extra.trim().toLowerCase() === cleanBarcode.toLowerCase()
        );
        return mainMatch || extrasMatch;
      });

      if (duplicateProduct) {
        setFormError(`El código de barras "${cleanBarcode}" ya pertenece a otro producto ("${duplicateProduct.title}"). No se permiten códigos repetidos.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        title: formData.title.trim(),
        sku: formData.sku.trim(),
        barcode: formData.barcode.trim(),
        barcode_extras: formData.barcode_extras,
        price: numPrice,
        cost_price: numCost,
        suggested_price: numSuggested,
        track_stock: formData.track_stock,
        stock: formData.track_stock ? (isNaN(numStock) ? 0 : numStock) : null,
        category_id: formData.category_id || null,
        supplier: formData.supplier,
        image: formData.image.trim(),
        description: formData.description.trim(),
        menu_types: formData.menu_types,
        is_active: formData.is_active,
        is_featured: formData.is_featured,
        send_to_kitchen: formData.send_to_kitchen,
        is_addon: formData.is_addon,
        available_for_delivery: formData.available_for_delivery !== false,
        volume_pricing: formData.volume_pricing,
        presentations: formData.presentations,
      };

      if (editingProduct) {
        await updateProduct(editingProduct.id || editingProduct.ventify_id, payload, tenantTarget);
      } else {
        await createProduct(payload as any, tenantTarget);
      }

      setModalOpen(false);
      await fetchData();
      useProductStore.getState().refresh(tenantTarget);
    } catch (err: any) {
      setFormError(err.message || "Error al guardar el producto");
    } finally {
      setSubmitting(false);
    }
  }

  // Eliminar producto
  async function handleDelete(product: ProductItem) {
    const confirmed = await komiConfirm({
      title: "¿Eliminar platillo?",
      message: `¿Estás seguro de que deseas eliminar "${product.title}" de tu carta digital? Esta acción no se puede deshacer.`,
      type: "danger",
      confirmText: "Sí, Eliminar",
      cancelText: "Conservar",
      badge: "ELIMINAR PRODUCTO",
    });
    if (!confirmed) return;

    setSavingId(product.ventify_id);
    try {
      await deleteProduct(product.id || product.ventify_id, tenantTarget);
      await fetchData();
      useProductStore.getState().refresh(tenantTarget);
    } catch (err: any) {
      await komiAlert({
        title: "Error al eliminar",
        message: err.message || "Ocurrió un error al intentar eliminar el producto.",
        type: "danger",
        badge: "ERROR DEL SERVIDOR",
      });
    } finally {
      setSavingId(null);
    }
  }

  // Abrir Modal de Exportación Avanzada
  async function handleExportExcel() {
    if (products.length === 0) {
      await komiAlert({
        title: "Carta vacía",
        message: "No hay productos en la carta para exportar en este momento.",
        type: "info",
        badge: "CATÁLOGO VACÍO",
      });
      return;
    }
    setExportProgress(null);
    setIsExporting(false);
    setExportModalOpen(true);
  }

  // Reordenar productos dentro de su categoría
  async function moveProduct(product: ProductItem, dir: -1 | 1) {
    const catId = product.category_id;
    const peers = products.filter((p) => p.category_id === catId);
    const idx = peers.findIndex((p) => p.ventify_id === product.ventify_id);
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= peers.length) return;

    const reorderedPeers = [...peers];
    [reorderedPeers[idx], reorderedPeers[swapIdx]] = [reorderedPeers[swapIdx], reorderedPeers[idx]];

    const orderMap = new Map(reorderedPeers.map((p, i) => [p.ventify_id, i * 10]));
    const newProducts = products.map((p) =>
      p.category_id === catId ? { ...p, display_order: orderMap.get(p.ventify_id) ?? p.display_order } : p
    );

    const sortedProducts = [...newProducts].sort((a, b) => {
      const ao = a.display_order ?? 0;
      const bo = b.display_order ?? 0;
      if (ao !== bo) return ao - bo;
      return 0;
    });

    setProducts(sortedProducts);

    const items = reorderedPeers.map((p, i) => ({
      ventify_id: p.ventify_id,
      display_order: i * 10,
    }));

    try {
      const qs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : "";
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        ...(tenantTarget ? { "x-restaurant-id": tenantTarget } : {}),
      };
      await fetch(`/api/admin/product-mappings/reorder${qs}`, {
        method: "POST",
        headers,
        body: JSON.stringify({ items }),
      });
      useProductStore.getState().refresh(tenantTarget);
    } catch (err) {
      console.error(err);
    }
  }

  // Ejecutar Exportación según el Modo Elegido
  async function handleExecuteExport() {
    let listToExport = [...products];
    if (exportOnlyActive) {
      listToExport = listToExport.filter((p) => p.is_active !== false);
    }
    if (exportOnlySelectedCategory && filterCategory !== "all") {
      listToExport = listToExport.filter((p) => p.category_id === filterCategory);
    }

    if (listToExport.length === 0) {
      await komiAlert({
        title: "Sin productos coincidentes",
        message: "No hay productos que coincidan con los filtros seleccionados para exportar.",
        type: "info",
        badge: "FILTRO VACÍO",
      });
      return;
    }

    setIsExporting(true);
    setExportProgress({ current: 0, total: listToExport.length, statusText: "Iniciando exportación..." });

    const dateStr = new Date().toISOString().slice(0, 10);
    const tenantSlugClean = (tenantTarget || "komi").replace(/[^a-zA-Z0-9]/g, "_");
    const baseFilename = `catalogo_${tenantSlugClean}_${dateStr}`;

    try {
      const {
        exportCatalogWithUrls,
        exportCatalogWithEmbeddedImages,
        exportCatalogZipPackage,
      } = await import("@/lib/export/catalog-exporter");

      if (exportMode === 'url_only') {
        await exportCatalogWithUrls(listToExport, baseFilename);
      } else if (exportMode === 'embedded') {
        await exportCatalogWithEmbeddedImages(listToExport, `${baseFilename}_visual`, (prog) => {
          setExportProgress(prog);
        });
      } else if (exportMode === 'zip_package') {
        await exportCatalogZipPackage(listToExport, `${baseFilename}_fotos`, (prog) => {
          setExportProgress(prog);
        });
      }
      setExportModalOpen(false);
    } catch (err: any) {
      console.error("Error al exportar catálogo:", err);
      await komiAlert({
        title: "Error al exportar",
        message: `Ocurrió un error al generar la exportación: ${err.message || "Error desconocido"}`,
        type: "danger",
        badge: "ERROR DE EXPORTACIÓN",
      });
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  }

  // Importar Excel (.xlsx, .xls, .csv)
  async function handleImportFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset value so user can re-import same file if wanted
    e.target.value = "";

    setImportStatus({
      open: true,
      loading: true,
      progress: 0,
      total: 0,
      successCount: 0,
      errorCount: 0,
      createdCategoriesCount: 0,
      errorMessage: "",
      completed: false,
    });

    try {
      let data: ArrayBuffer;
      const isZip = file.name.toLowerCase().endsWith(".zip") || file.type.includes("zip");
      const zipImageMap = new Map<string, string>();

      if (isZip) {
        const JSZip = (await import("jszip")).default;
        const zip = await JSZip.loadAsync(file);

        // Buscar el archivo Excel dentro del ZIP
        const excelFileEntry = Object.values(zip.files).find(
          (f) => !f.dir && (f.name.toLowerCase().endsWith(".xlsx") || f.name.toLowerCase().endsWith(".xls"))
        );

        if (!excelFileEntry) {
          throw new Error("El archivo comprimido (.zip) no contiene ninguna hoja Excel (.xlsx) para importar.");
        }

        data = await excelFileEntry.async("arraybuffer");

        // Extraer fotos locales dentro del paquete ZIP para asociarlas a los productos
        for (const [filename, fileObj] of Object.entries(zip.files)) {
          if (
            !fileObj.dir &&
            (filename.endsWith(".jpg") ||
              filename.endsWith(".jpeg") ||
              filename.endsWith(".png") ||
              filename.endsWith(".webp") ||
              filename.endsWith(".gif") ||
              filename.endsWith(".avif"))
          ) {
            try {
              const base64 = await fileObj.async("base64");
              const ext = filename.split(".").pop()?.toLowerCase() || "jpeg";
              const mime =
                ext === "png"
                  ? "image/png"
                  : ext === "webp"
                  ? "image/webp"
                  : ext === "gif"
                  ? "image/gif"
                  : "image/jpeg";
              const dataUrl = `data:${mime};base64,${base64}`;

              zipImageMap.set(filename.toLowerCase(), dataUrl);
              const baseName = filename.split("/").pop()?.toLowerCase();
              if (baseName) {
                zipImageMap.set(baseName, dataUrl);
              }
            } catch (err) {
              console.warn("No se pudo procesar la foto dentro del ZIP:", filename, err);
            }
          }
        }
      } else {
        data = await file.arrayBuffer();
      }

      const XLSX = await import("xlsx");
      const workbook = XLSX.read(data, { type: "array" });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        throw new Error("El archivo no contiene ninguna hoja válida.");
      }
      const worksheet = workbook.Sheets[firstSheetName];
      const rawRows: Record<string, any>[] = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

      if (rawRows.length === 0) {
        throw new Error("El archivo no contiene filas o datos de productos para importar.");
      }

      setImportStatus((prev) => ({ ...prev, total: rawRows.length }));

      // Sincronizar catálogo actualizado de categorías para evitar duplicados
      let currentCats = [...categories];
      try {
        const catListRes = await fetch(`/api/admin/categories${tenantQs}`, {
          headers: tenantHeaders,
        });
        if (catListRes.ok) {
          const catListData = await catListRes.json();
          if (Array.isArray(catListData.data)) {
            currentCats = catListData.data;
            setCategories(currentCats);
          }
        }
      } catch (e) {
        console.warn("Could not prefetch categories:", e);
      }

      // Mapa local de categorías (nombre en minúsculas -> Category)
      const categoryMap = new Map<string, Category>();
      currentCats.forEach((c) => {
        categoryMap.set(c.name.trim().toLowerCase(), c);
      });

      let successCount = 0;
      let errorCount = 0;
      let newCatsCount = 0;

      for (let i = 0; i < rawRows.length; i++) {
        const row = rawRows[i];

        // Buscar título con soporte multi-columna
        const title = (
          row["Nombre"] ||
          row["nombre"] ||
          row["Producto"] ||
          row["producto"] ||
          row["Title"] ||
          row["title"] ||
          row["Name"] ||
          row["name"] ||
          ""
        ).toString().trim();

        if (!title) {
          errorCount++;
          setImportStatus((prev) => ({
            ...prev,
            progress: i + 1,
            errorCount,
          }));
          continue;
        }

        // Parsear precio con soporte completo a 'Precio (S/)', 'Precio', etc.
        let rawPrice =
          row["Precio (S/)"] ||
          row["precio (s/)"] ||
          row["Precio(S/)"] ||
          row["Precio (S/.)"] ||
          row["Precio (PEN)"] ||
          row["Precio Venta (S/)"] ||
          row["Precio Venta"] ||
          row["precio venta"] ||
          row["Precio"] ||
          row["precio"] ||
          row["Price (S/)"] ||
          row["Price"] ||
          row["price"] ||
          row["Sale Price"] ||
          "";

        // Si no se encontró por clave exacta, buscar columna que contenga precio
        if (rawPrice === "" || rawPrice === undefined || rawPrice === null) {
          for (const [k, v] of Object.entries(row)) {
            const kLower = k.toLowerCase();
            if ((kLower.includes("precio") || kLower.includes("price")) && !kLower.includes("cost") && !kLower.includes("costo")) {
              rawPrice = v;
              break;
            }
          }
        }
        const cleanPrice = parseFloat(String(rawPrice || "0").replace(/[^0-9.-]/g, "")) || 0;

        // Parsear costo con soporte completo a 'Precio Costo (S/)', etc.
        let rawCost =
          row["Precio Costo (S/)"] ||
          row["precio costo (s/)"] ||
          row["Precio Costo"] ||
          row["precio costo"] ||
          row["Costo (S/)"] ||
          row["Costo"] ||
          row["costo"] ||
          row["Cost Price"] ||
          row["cost_price"] ||
          "";

        if (rawCost === "" || rawCost === undefined || rawCost === null) {
          for (const [k, v] of Object.entries(row)) {
            const kLower = k.toLowerCase();
            if (kLower.includes("cost") || kLower.includes("costo")) {
              rawCost = v;
              break;
            }
          }
        }
        const cleanCost = parseFloat(String(rawCost || "0").replace(/[^0-9.-]/g, "")) || 0;

        // Parsear stock
        const rawStock = row["Stock"] || row["stock"] || "25";
        const cleanStock = parseInt(String(rawStock).replace(/[^0-9]/g, ""), 10) || 25;

        // Parsear SKU
        const rawSku = (row["SKU"] || row["sku"] || "").toString().trim();
        const sku = rawSku || `SKU-${Math.floor(1000 + Math.random() * 9000)}`;

        // Parsear Estado
        const rawStatus = (row["Estado"] || row["estado"] || row["is_active"] || "Activo").toString().toLowerCase();
        const isActive = !rawStatus.includes("inactiv") && !rawStatus.includes("false") && !rawStatus.includes("0");

        // Parsear Enviar a Cocina
        const rawKitchen = (row["Enviar a Cocina"] || row["Cocina"] || row["send_to_kitchen"] || "Sí").toString().toLowerCase();
        const sendToKitchen = !rawKitchen.includes("no") && !rawKitchen.includes("false");

        // Parsear Apto para Delivery
        const rawDelivery = (
          row["Apto Delivery"] ||
          row["Apto delivery"] ||
          row["Delivery"] ||
          row["delivery"] ||
          row["available_for_delivery"] ||
          "Sí"
        ).toString().toLowerCase();
        const availableForDelivery =
          !rawDelivery.includes("no") &&
          !rawDelivery.includes("false") &&
          !rawDelivery.includes("solo local");

        // Parsear Es Adicional
        const rawAddon = (
          row["Es Adicional"] ||
          row["es adicional"] ||
          row["Adicional"] ||
          row["adicional"] ||
          row["is_addon"] ||
          "No"
        ).toString().toLowerCase();
        const isAddon =
          rawAddon.includes("sí") ||
          rawAddon.includes("si") ||
          rawAddon.includes("true") ||
          rawAddon.includes("1");

        // Parsear Descripción
        const description = (row["Descripción"] || row["Descripcion"] || row["description"] || "").toString().trim();

        // Parsear Imagen con soporte exhaustivo de nombres de columna
        let image = (
          row["Imagen"] ||
          row["imagen"] ||
          row["Imagen (URL)"] ||
          row["imagen (url)"] ||
          row["Enlace Web Original"] ||
          row["enlace web original"] ||
          row["Enlace Original"] ||
          row["enlace original"] ||
          row["Enlace Imagen"] ||
          row["enlace imagen"] ||
          row["Enlace de Imagen"] ||
          row["Foto"] ||
          row["foto"] ||
          row["Image"] ||
          row["image"] ||
          row["Image URL"] ||
          row["image_url"] ||
          row["URL Imagen"] ||
          row["url imagen"] ||
          row["Imagen URL"] ||
          row["Foto URL"] ||
          row["URL"] ||
          row["url"] ||
          ""
        ).toString().trim();

        // Si viene de un paquete ZIP con fotos locales, vincular foto del ZIP
        const localPhotoKey = (
          row["Archivo Foto en Carpeta"] ||
          row["archivo foto en carpeta"] ||
          row["Archivo Foto"] ||
          row["archivo foto"] ||
          row["Foto Local"] ||
          ""
        ).toString().trim().toLowerCase();

        if (localPhotoKey && zipImageMap.has(localPhotoKey)) {
          image = zipImageMap.get(localPhotoKey) || image;
        } else if (localPhotoKey) {
          const justName = localPhotoKey.split("/").pop()?.toLowerCase();
          if (justName && zipImageMap.has(justName)) {
            image = zipImageMap.get(justName) || image;
          }
        }

        // Si aún no se encontró imagen, buscar por SKU o nombre en el mapa del ZIP
        if (!image && zipImageMap.size > 0) {
          const cleanTitleSimple = title.toLowerCase().replace(/[^a-z0-9]/g, "");
          for (const [zKey, zVal] of zipImageMap.entries()) {
            const zKeySimple = zKey.replace(/[^a-z0-9]/g, "");
            if ((rawSku && zKey.includes(rawSku.toLowerCase())) || zKeySimple.includes(cleanTitleSimple) || cleanTitleSimple.includes(zKeySimple)) {
              image = zVal;
              break;
            }
          }
        }

        // Si no se encontró por nombre de columna exacto, buscar en cualquier columna que contenga una URL de imagen
        if (!image) {
          for (const [key, val] of Object.entries(row)) {
            const valStr = String(val || "").trim();
            if (valStr.startsWith("http://") || valStr.startsWith("https://") || valStr.startsWith("data:image/")) {
              const keyLower = key.toLowerCase();
              if (
                keyLower.includes("img") ||
                keyLower.includes("foto") ||
                keyLower.includes("imag") ||
                keyLower.includes("url") ||
                keyLower.includes("link") ||
                keyLower.includes("original") ||
                valStr.includes(".jpg") ||
                valStr.includes(".jpeg") ||
                valStr.includes(".png") ||
                valStr.includes(".webp") ||
                valStr.includes("supabase") ||
                valStr.includes("firebasestorage") ||
                valStr.includes("unsplash") ||
                valStr.includes("cloudinary") ||
                valStr.includes("wixstatic")
              ) {
                image = valStr;
                break;
              }
            }
          }
        }

        // Categoría: si no existe en la cuenta destino, ¡se crea automáticamente!
        const rawCatName = (
          row["Categoría"] ||
          row["Categoria"] ||
          row["categoría"] ||
          row["categoria"] ||
          row["Category"] ||
          row["category"] ||
          "General"
        ).toString().trim() || "General";

        const catKey = rawCatName.toLowerCase();
        let catId: string | null = null;

        if (categoryMap.has(catKey)) {
          catId = categoryMap.get(catKey)!.id;
        } else {
          // Crear categoría automáticamente en la cuenta actual
          try {
            const catRes = await fetch(`/api/admin/categories${tenantQs}`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...tenantHeaders,
              },
              body: JSON.stringify({ name: rawCatName }),
            });
            const catJson = await catRes.json();
            const createdCatData = catJson.data || catJson;
            if (catRes.ok && (createdCatData?.id)) {
              const newCat: Category = {
                id: createdCatData.id,
                name: createdCatData.name || rawCatName,
                slug: createdCatData.slug || rawCatName.toLowerCase().replace(/\s+/g, "-"),
              };
              categoryMap.set(catKey, newCat);
              catId = newCat.id;
              newCatsCount++;
              setCategories((prev) => [...prev.filter((c) => c.id !== newCat.id), newCat]);
            }
          } catch (e) {
            console.warn("Could not auto-create category:", rawCatName, e);
          }
        }

        // Buscar si el producto ya existe en la cuenta actual (por SKU o por título)
        const existingProd = products.find(
          (p) =>
            (rawSku && p.sku && p.sku.toLowerCase() === rawSku.toLowerCase()) ||
            p.title.trim().toLowerCase() === title.trim().toLowerCase()
        );

        // Crear o actualizar producto en la cuenta destino
        try {
          if (existingProd && existingProd.id) {
            await updateProduct(
              existingProd.id,
              {
                title,
                sku: rawSku || existingProd.sku,
                price: cleanPrice,
                cost_price: cleanCost,
                suggested_price: cleanPrice,
                stock: cleanStock,
                category_id: catId || existingProd.category_id || undefined,
                is_active: isActive,
                send_to_kitchen: sendToKitchen,
                available_for_delivery: availableForDelivery,
                is_addon: isAddon,
                description: description || existingProd.description,
                image: image || existingProd.image,
              },
              tenantTarget
            );
          } else {
            await createProduct(
              {
                title,
                sku,
                price: cleanPrice,
                cost_price: cleanCost,
                suggested_price: cleanPrice,
                stock: cleanStock,
                category_id: catId || undefined,
                is_active: isActive,
                send_to_kitchen: sendToKitchen,
                available_for_delivery: availableForDelivery,
                is_addon: isAddon,
                description,
                image,
              } as any,
              tenantTarget
            );
          }
          successCount++;
        } catch (e) {
          console.error("Error creating/updating imported product:", title, e);
          errorCount++;
        }

        setImportStatus((prev) => ({
          ...prev,
          progress: i + 1,
          successCount,
          errorCount,
          createdCategoriesCount: newCatsCount,
        }));
      }

      setImportStatus((prev) => ({
        ...prev,
        loading: false,
        completed: true,
      }));

      // Refrescar catálogo local
      await fetchData();
      useProductStore.getState().refresh(tenantTarget);
    } catch (err: any) {
      setImportStatus((prev) => ({
        ...prev,
        loading: false,
        errorMessage: err.message || "Error al procesar el archivo Excel",
      }));
    }
  }

  // Descargar PDF
  function handleDownloadPDF() {
    window.print();
  }

  // Filtrado reactivo
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchSearch = search
        ? p.title.toLowerCase().includes(search.toLowerCase()) ||
          p.sku.toLowerCase().includes(search.toLowerCase()) ||
          (p.barcode && p.barcode.toLowerCase().includes(search.toLowerCase())) ||
          (p.category_name && p.category_name.toLowerCase().includes(search.toLowerCase()))
        : true;

      const matchCat = filterCategory === "all" || p.category_id === filterCategory;

      const matchStatus = filterStatus === "active" ? p.is_active : !p.is_active;

      return matchSearch && matchCat && matchStatus;
    });
  }, [products, search, filterCategory, filterStatus]);

  // Agrupación de productos por categoría para distribución en secciones
  const productsByCategory = useMemo(() => {
    if (filteredProducts.length === 0) return [];

    const catMap = new Map<string, { id: string; name: string; slug: string; products: ProductItem[] }>();

    categories.forEach((cat) => {
      catMap.set(cat.id, { id: cat.id, name: cat.name, slug: cat.slug, products: [] });
    });

    const uncategorized: ProductItem[] = [];

    filteredProducts.forEach((p) => {
      if (p.category_id && catMap.has(p.category_id)) {
        catMap.get(p.category_id)!.products.push(p);
      } else {
        uncategorized.push(p);
      }
    });

    const groups: { id: string; name: string; slug?: string; products: ProductItem[] }[] = [];

    catMap.forEach((entry) => {
      if (entry.products.length > 0) {
        groups.push(entry);
      }
    });

    if (uncategorized.length > 0) {
      groups.push({
        id: "uncategorized",
        name: "Otras Delicias & Bebidas",
        products: uncategorized,
      });
    }

    return groups;
  }, [filteredProducts, categories]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-28 text-stone-400">
        <Loader2 className="w-9 h-9 text-amber-500 animate-spin mb-3" />
        <p className="text-sm font-medium">Cargando catálogo de productos...</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* 1. Header con Título y Botones de Acción */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-3xl font-extrabold text-white tracking-tight">
            {readOnly ? "Consultar Carta" : "Productos"}
          </h1>
          <p className="text-stone-400 text-xs sm:text-sm mt-0.5">
            {readOnly
              ? "Consulta rápida de precios, descripción y disponibilidad de productos"
              : "Gestiona tu catálogo de productos y precios"}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-2.5 w-full sm:w-auto shrink-0">
          {/* Selector Unificado de Exportar / Importar */}
          <div className="relative min-w-0 sm:shrink-0" ref={actionsMenuRef}>
            <button
              type="button"
              onClick={() => setActionsMenuOpen((prev) => !prev)}
              className="w-full sm:w-auto flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-800 text-[11px] sm:text-sm font-semibold transition-colors shadow-sm cursor-pointer whitespace-nowrap"
            >
              <FileDown size={15} className="text-amber-400 shrink-0" />
              <span className="sm:hidden">Exportar</span>
              <span className="hidden sm:inline">Exportar / Importar</span>
              <ChevronDown
                size={14}
                className={`text-stone-400 transition-transform duration-200 ${actionsMenuOpen ? "rotate-180" : ""}`}
              />
            </button>

            {actionsMenuOpen && (
              <div className="absolute left-0 sm:left-auto sm:right-0 top-full mt-1.5 z-40 w-56 bg-stone-900 border border-stone-700/80 rounded-2xl p-1.5 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setActionsMenuOpen(false);
                    handleDownloadPDF();
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold hover:bg-stone-800 text-stone-300 hover:text-white transition-colors flex items-center gap-2.5 cursor-pointer"
                >
                  <FileDown size={15} className="text-amber-400 shrink-0" />
                  <span>Descargar PDF</span>
                </button>

                {!readOnly && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setActionsMenuOpen(false);
                        handleExportExcel();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold hover:bg-stone-800 text-stone-300 hover:text-white transition-colors flex items-center gap-2.5 cursor-pointer"
                    >
                      <FileSpreadsheet size={15} className="text-emerald-400 shrink-0" />
                      <span>Exportar Excel</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActionsMenuOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold hover:bg-stone-800 text-stone-300 hover:text-white transition-colors flex items-center gap-2.5 cursor-pointer"
                    >
                      <UploadCloud size={15} className="text-sky-400 shrink-0" />
                      <span>Importar Excel / ZIP</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {!readOnly && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className={`w-full sm:w-auto sm:shrink-0 flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2.5 rounded-xl text-[11px] sm:text-sm font-bold shadow-lg transition-all cursor-pointer whitespace-nowrap ${
                isProductLimitReached
                  ? "bg-stone-850 hover:bg-stone-800 text-stone-300 border border-red-500/40 shadow-red-500/10"
                  : "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black shadow-amber-500/20 hover:scale-[1.02] active:scale-[0.98]"
              }`}
            >
              <Plus size={16} className="shrink-0" />
              <span className="sm:hidden">Agregar</span>
              <span className="hidden sm:inline">Agregar Producto</span>
              {isProductLimitReached && (
                <span className="hidden sm:inline text-[10px] bg-red-500/20 text-red-400 border border-red-500/40 px-1.5 py-0.5 rounded-md font-bold ml-1">
                  Límite ({stats.total}/{maxProducts})
                </span>
              )}
            </button>
          )}
        </div>
      </div>

      {/* 2. Barra Superior de Estadísticas (Colapsable con flecha para ahorrar espacio) */}
      {showKpis && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 animate-in fade-in duration-150">
        {/* TOTAL */}
        <div className="min-w-0 bg-stone-900/90 rounded-2xl p-3 sm:p-5 border border-stone-800 shadow-md flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">TOTAL</p>
              {planInfo && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  {planInfo.planName}
                </span>
              )}
            </div>
            <p className="text-xl min-[380px]:text-2xl sm:text-3xl font-extrabold text-white mt-1">
              {stats.total}{" "}
              <span className={`text-xs font-normal ${isProductLimitReached ? 'text-red-400 font-bold' : 'text-stone-500'}`}>
                / {maxProductsLabel}
              </span>
            </p>
            {!isUnlimitedProducts && (
              <p className="text-[10px] text-stone-400 mt-0.5">
                {isProductLimitReached
                  ? "Capacidad máxima alcanzada"
                  : `${Math.max(0, maxProducts - stats.total)} disponibles`}
              </p>
            )}
          </div>
          <div className="hidden sm:flex w-12 h-12 rounded-2xl bg-orange-500/10 border border-orange-500/20 text-orange-400 items-center justify-center">
            <Package size={22} />
          </div>
        </div>

        {/* ACTIVOS */}
        <div className="min-w-0 bg-stone-900/90 rounded-2xl p-3 sm:p-5 border border-stone-800 shadow-md flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">ACTIVOS</p>
            <p className="text-xl min-[380px]:text-2xl sm:text-3xl font-extrabold text-emerald-400 mt-1">
              {stats.activos}
            </p>
          </div>
          <div className="hidden sm:flex w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 items-center justify-center">
            <Package size={22} />
          </div>
        </div>

        {/* PROMEDIO */}
        <div className="min-w-0 bg-stone-900/90 rounded-2xl p-3 sm:p-5 border border-stone-800 shadow-md flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">PROMEDIO</p>
            <p className="text-xl min-[380px]:text-2xl sm:text-3xl font-extrabold text-amber-400 mt-1">
              S/{stats.avg}
            </p>
          </div>
          <div className="hidden sm:flex w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 items-center justify-center font-bold text-sm">
            S/
          </div>
        </div>

        {/* CATEGORÍAS */}
        <div className="min-w-0 bg-stone-900/90 rounded-2xl p-3 sm:p-5 border border-stone-800 shadow-md flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">CATEGORÍAS</p>
            <p className="text-xl min-[380px]:text-2xl sm:text-3xl font-extrabold text-sky-400 mt-1">
              {stats.totalCategories}
            </p>
          </div>
          <div className="hidden sm:flex w-12 h-12 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-sky-400 items-center justify-center">
            <Folder size={22} />
          </div>
        </div>
      </div>
      )}

      {/* 3. Buscador, Ordenar, Vista y Filtros */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 sm:gap-3">
        {/* Fila 1: Buscador + Ordenar + Vista Cuadrícula + Flecha KPIs */}
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto o SKU..."
              className="w-full h-10 pl-10 pr-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-xs sm:text-sm shadow-sm"
            />
          </div>

          {/* Botón Ordenar al lado del buscador */}
          <button
            type="button"
            onClick={() => setReorderMode((prev) => !prev)}
            className={`h-10 shrink-0 flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border transition-all cursor-pointer text-[11px] sm:text-sm font-semibold shadow-sm whitespace-nowrap ${
              reorderMode
                ? "bg-amber-500 text-black border-amber-400 font-bold shadow-md shadow-amber-500/20"
                : "bg-stone-900 text-stone-300 border-stone-800 hover:bg-stone-850 hover:text-white"
            }`}
            title="Ordenar productos por categoría"
          >
            <SlidersHorizontal size={14} />
            <span className="hidden sm:inline">{reorderMode ? "Listo" : "Ordenar"}</span>
          </button>

          {/* Toggle Vista Grid / Tabla al lado del buscador */}
          <div className="flex items-center justify-center bg-stone-900 border border-stone-800 rounded-xl p-1 shadow-sm h-10 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === "grid" ? "bg-amber-500 text-black font-bold" : "text-stone-400 hover:text-white"
              }`}
              title="Vista de cuadrícula"
            >
              <LayoutGrid size={15} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === "table" ? "bg-amber-500 text-black font-bold" : "text-stone-400 hover:text-white"
              }`}
              title="Vista de tabla"
            >
              <List size={15} />
            </button>
          </div>

          {/* Flecha para abrir/ocultar Total, Activos, Promedio y Categorías */}
          <button
            type="button"
            onClick={() => setShowKpis((prev) => !prev)}
            title={showKpis ? "Ocultar resumen (Total, Activos, Promedio)" : "Mostrar resumen (Total, Activos, Promedio)"}
            className={`h-10 w-10 shrink-0 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
              showKpis
                ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                : "bg-stone-900 border-stone-800 text-stone-400 hover:text-white"
            }`}
          >
            <ChevronDown
              size={16}
              className={`transition-transform duration-200 ${showKpis ? "rotate-180" : ""}`}
            />
          </button>
        </div>

        {/* Fila 2 en móvil / Inline en desktop: Categorías + Activos */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full lg:w-auto shrink-0">
          {/* Filtro Categorías */}
          <div className="relative min-w-0 sm:shrink-0" ref={categoryMenuRef}>
            <button
              type="button"
              onClick={() => setCategoryMenuOpen((prev) => !prev)}
              className={`w-full sm:w-auto flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-2.5 bg-stone-900 hover:bg-stone-800 border rounded-xl text-[11px] sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer whitespace-nowrap ${
                filterCategory !== "all"
                  ? "border-amber-500/50 text-amber-300 bg-amber-500/10"
                  : "border-stone-800 text-stone-300"
              }`}
            >
              <Folder size={14} className={filterCategory !== "all" ? "text-amber-400" : "text-amber-400/80"} />
              <span className="truncate max-w-[110px] sm:max-w-[160px]">
                {filterCategory === "all"
                  ? "Categorías"
                  : categories.find((c) => c.id === filterCategory)?.name || "Categorías"}
              </span>
              <ChevronDown
                size={14}
                className={`text-stone-400 shrink-0 transition-transform duration-200 ${
                  categoryMenuOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {/* Menú Desplegable con Categorías */}
            {categoryMenuOpen && (
              <div className="absolute left-0 top-full mt-2 z-40 w-[calc(100vw-1.5rem)] max-w-[360px] bg-stone-900 border border-stone-700/80 rounded-2xl p-3 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-stone-800">
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                    Categorías de la Carta
                  </span>
                  <span className="text-[11px] text-stone-500 font-mono">
                    {categories.length} categorías
                  </span>
                </div>

                {/* Botón Todas las Categorías */}
                <button
                  type="button"
                  onClick={() => {
                    setFilterCategory("all");
                    setCategoryMenuOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-between mb-2.5 border cursor-pointer ${
                    filterCategory === "all"
                      ? "bg-amber-500 text-black border-amber-400 shadow-md shadow-amber-500/20"
                      : "bg-stone-950/70 hover:bg-stone-800 border-stone-800 text-stone-200"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Folder size={14} />
                    Todas las categorías
                  </span>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                      filterCategory === "all"
                        ? "bg-black/20 text-black font-black"
                        : "bg-stone-800 text-stone-400"
                    }`}
                  >
                    {products.length} platos
                  </span>
                </button>

                {/* Cuadrícula de Categorías */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-[260px] overflow-y-auto pr-1">
                  {categories.map((c) => {
                    const isSelected = filterCategory === c.id;
                    const count = products.filter((p) => p.category_id === c.id).length;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setFilterCategory(c.id);
                          setCategoryMenuOpen(false);
                        }}
                        className={`p-2 rounded-xl text-left transition-all border flex flex-col justify-between h-[52px] cursor-pointer ${
                          isSelected
                            ? "bg-amber-500 text-black border-amber-400 font-bold shadow-md shadow-amber-500/20"
                            : "bg-stone-950/60 hover:bg-stone-800/90 border-stone-800/80 text-stone-300 hover:text-white"
                        }`}
                      >
                        <span className="text-xs font-semibold truncate w-full block" title={c.name}>
                          {c.name}
                        </span>
                        <span
                          className={`text-[10px] font-mono ${
                            isSelected ? "text-black/80 font-bold" : "text-stone-500"
                          }`}
                        >
                          {count} {count === 1 ? "plato" : "platos"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Filtro Estado */}
          <div className="relative min-w-0 sm:shrink-0">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as "active" | "inactive")}
              className="w-full sm:w-auto h-10 px-2.5 sm:px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-stone-300 text-[11px] sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 shadow-sm cursor-pointer font-semibold"
            >
              <option value="active">Activos</option>
              <option value="inactive">Inactivos</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4. Grid de Tarjetas de Productos (Agrupados por Categoría y Tamaño Compacto) */}
      {reorderMode && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200">
          <SlidersHorizontal size={16} className="text-amber-400 shrink-0" />
          <div className="text-xs sm:text-sm">
            <span className="font-bold text-amber-300">Modo ordenar:</span> usa las flechas{" "}
            <span className="font-mono font-bold">Subir</span> / <span className="font-mono font-bold">Bajar</span> de
            cada producto para acomodarlos. El orden se guarda dentro de su categoría y es el mismo que verá el cliente
            en la carta online.
          </div>
        </div>
      )}
      {viewMode === "grid" ? (
        filteredProducts.length === 0 ? (
          <div className="bg-stone-900/60 border border-stone-800 rounded-2xl p-12 text-center text-stone-500 shadow-sm">
            <Package className="w-12 h-12 mx-auto mb-3 text-stone-600" />
            <p className="text-base font-bold text-stone-300">No se encontraron productos</p>
            <p className="text-xs text-stone-500 mt-1">
              {readOnly ? "No hay productos disponibles para este filtro." : 'Haz clic en "+ Agregar Producto" para crear tu primer plato.'}
            </p>
          </div>
        ) : (
          <div className="space-y-8 sm:space-y-10">
            {productsByCategory.map((group) => (
              <section key={group.id} className="space-y-3 sm:space-y-4">
                {/* Cabecera de Categoría */}
                <div className="flex items-center gap-2.5 pb-2.5 border-b border-stone-800/80">
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-sm shadow-amber-500/50" />
                  <h2 className="text-sm sm:text-base font-black tracking-wider text-white uppercase">
                    {group.name}
                  </h2>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-stone-800/90 text-stone-400 font-mono">
                    {group.products.length} {group.products.length === 1 ? "producto" : "productos"}
                  </span>
                </div>

                {/* Grid Compacto (Caben más productos por fila: 2 en móvil, hasta 5 o 6 en desktop) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3.5">
                  {group.products.map((p) => {
                    const isTracked = p.track_stock !== false && p.stock !== null;
                    const stockVal = p.stock !== undefined && p.stock !== null ? p.stock : 25;
                    const isStockLow = isTracked && stockVal <= 0;

                    return (
                      <div
                        key={p.ventify_id}
                        className="bg-stone-900 border border-stone-800/90 rounded-xl overflow-hidden shadow hover:border-stone-700 hover:shadow-xl transition-all duration-200 flex flex-col justify-between group"
                      >
                        {/* Imagen Superior Cuadrada Compacta */}
                        <div className="relative w-full aspect-square bg-stone-950 overflow-hidden">
                          {p.image ? (
                            <Image
                              src={p.image}
                              alt={p.title}
                              fill
                              className="object-cover group-hover:scale-105 transition-transform duration-300"
                              unoptimized
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-stone-950 text-stone-600">
                              <Utensils size={24} className="opacity-30 text-amber-500" />
                              <span className="text-[9px] text-stone-500 font-medium mt-1">Sin foto</span>
                            </div>
                          )}
                          {p.is_featured && (
                            <span className="absolute top-1.5 left-1.5 bg-amber-500 text-black text-[9px] font-bold px-1.5 py-0.5 rounded shadow flex items-center gap-0.5">
                              <Star size={9} className="fill-black" />
                              Top
                            </span>
                          )}
                          <div className="absolute top-1.5 right-1.5 flex flex-col items-end gap-1 z-10">
                            {!p.is_active && (
                              <span className="bg-stone-950/90 text-stone-400 text-[9px] font-bold px-1.5 py-0.5 rounded border border-stone-800">
                                Inactivo
                              </span>
                            )}
                            {p.available_for_delivery === false && (
                              <span className="bg-orange-600/95 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow backdrop-blur-sm flex items-center gap-1">
                                <Home size={10} />
                                <span>Solo Local</span>
                              </span>
                            )}
                          </div>
                          {p.send_to_kitchen === false && (
                            <span className="absolute bottom-1.5 left-1.5 bg-stone-900/90 text-amber-300/90 text-[9px] font-semibold px-1.5 py-0.5 rounded border border-amber-500/30 backdrop-blur-sm flex items-center gap-1">
                              <Zap size={10} />
                              <span>Sin cocina</span>
                            </span>
                          )}
                          {p.is_addon && (
                            <span className="absolute bottom-1.5 right-1.5 bg-amber-500/20 text-amber-300 text-[9px] font-bold px-1.5 py-0.5 rounded border border-amber-500/40 backdrop-blur-sm">
                              + Adicional
                            </span>
                          )}
                        </div>

                        {/* Cuerpo de la Tarjeta Compacto */}
                        <div className="p-2 sm:p-2.5 flex-1 flex flex-col justify-between">
                          <div>
                            <h3
                              className="font-bold text-white text-xs sm:text-[13px] leading-snug line-clamp-2 group-hover:text-amber-400 transition-colors"
                              title={p.title}
                            >
                              {p.title}
                            </h3>
                            <p className="text-[10px] text-stone-500 font-mono truncate mt-1">
                              SKU: {p.sku || "N/A"}
                            </p>
                          </div>

                          <div className="mt-2 pt-2 border-t border-stone-800/80 flex items-end justify-between gap-1">
                            <div>
                              <p className="text-[8px] font-bold text-stone-500 uppercase tracking-wider">
                                PRECIO
                              </p>
                              <p className="text-sm sm:text-base font-black text-amber-400 font-mono tracking-tight leading-none mt-0.5">
                                S/{p.price.toFixed(2)}
                              </p>
                            </div>

                            {isTracked ? (
                              <span
                                className={`text-[9px] font-bold px-1.5 py-0.5 rounded font-mono ${
                                  isStockLow
                                    ? "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                                    : "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                }`}
                              >
                                {stockVal} {isStockLow ? "Agotado" : "OK"}
                              </span>
                            ) : (
                              <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded font-mono bg-amber-500/10 text-amber-300 border border-amber-500/25">
                                Cocina
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Botones Inferiores: Editar y Eliminar (Solo Administrador) */}
                        {reorderMode ? (
                          <div className="p-1.5 bg-amber-500/10 border-t border-amber-500/30 grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => moveProduct(p, -1)}
                              className="flex items-center justify-center gap-1 py-1 px-1.5 rounded-lg border border-amber-500/40 bg-stone-950/60 hover:bg-amber-500/20 text-amber-300 text-[11px] font-semibold transition-colors cursor-pointer"
                              title="Mover antes"
                            >
                              <ChevronUp size={13} />
                              <span>Subir</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => moveProduct(p, 1)}
                              className="flex items-center justify-center gap-1 py-1 px-1.5 rounded-lg border border-amber-500/40 bg-stone-950/60 hover:bg-amber-500/20 text-amber-300 text-[11px] font-semibold transition-colors cursor-pointer"
                              title="Mover después"
                            >
                              <ChevronDown size={13} />
                              <span>Bajar</span>
                            </button>
                          </div>
                        ) : !readOnly ? (
                          <div className="p-1.5 bg-stone-950/60 border-t border-stone-800/80 grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(p)}
                              className="flex items-center justify-center gap-1 py-1 px-1.5 rounded-lg border border-stone-700 bg-stone-800/80 hover:bg-stone-700 text-stone-200 text-[11px] font-semibold transition-colors cursor-pointer"
                            >
                              <Pencil size={11} />
                              <span>Editar</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDelete(p)}
                              className="flex items-center justify-center gap-1 py-1 px-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-[11px] font-semibold transition-colors cursor-pointer"
                            >
                              <Trash2 size={11} />
                              <span>Borrar</span>
                            </button>
                          </div>
                        ) : p.description ? (
                          <div className="px-2 py-1 bg-stone-950/40 border-t border-stone-800/60">
                            <p className="text-[10px] text-stone-400 line-clamp-1 leading-tight" title={p.description}>
                              {p.description}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )
      ) : (
        /* Vista de Tabla Alternativa en Oscuro */
        <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden shadow-lg">
          {/* Vista Desktop (Tabla) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-stone-950/80 border-b border-stone-800 text-stone-400 text-xs uppercase tracking-wider font-semibold">
                <tr>
                  <th className="px-4 py-3.5 text-left">Foto</th>
                  <th className="px-4 py-3.5 text-left">Producto</th>
                  <th className="px-4 py-3.5 text-left">Precio Venta</th>
                  <th className="px-4 py-3.5 text-left">Stock</th>
                  <th className="px-4 py-3.5 text-left">Categoría</th>
                  <th className="px-4 py-3.5 text-center">Estado</th>
                  {!readOnly && <th className="px-4 py-3.5 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800/60">
                {filteredProducts.map((p) => (
                  <tr key={p.ventify_id} className="hover:bg-stone-800/40 transition-colors">
                    <td className="px-4 py-3">
                      <div className="w-10 h-10 rounded-xl overflow-hidden bg-stone-800 relative">
                        <Image src={p.image} alt={p.title} fill className="object-cover" unoptimized />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-white text-sm">{p.title}</p>
                      <p className="text-xs text-stone-500 font-mono">SKU: {p.sku}</p>
                    </td>
                    <td className="px-4 py-3 font-bold text-amber-400 text-sm font-mono">
                      S/{p.price.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-stone-300 font-semibold font-mono">
                      {p.track_stock === false || p.stock === null ? (
                        <span className="text-xs text-amber-300/90 font-medium">Cocina (Sin límite)</span>
                      ) : (
                        <span>{p.stock ?? 25} unid.</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-stone-400 text-xs">
                      <div>{p.category_name || "Sin categoría"}</div>
                      {p.send_to_kitchen === false ? (
                        <span className="inline-flex items-center gap-1 mt-0.5 text-[9px] px-1.5 py-0.5 text-stone-400 bg-stone-800 rounded border border-stone-750 font-medium">
                          <Zap size={10} />
                          <span>Barra / Sin cocina</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 mt-0.5 text-[9px] px-1.5 py-0.5 text-orange-400/80 bg-orange-500/10 rounded font-medium">
                          <UtensilsCrossed size={10} />
                          <span>Cocina</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        p.is_active ? "bg-emerald-500/15 text-emerald-400" : "bg-stone-800 text-stone-500"
                      }`}>
                        {p.is_active ? "Activo" : "Inactivo"}
                      </span>
                    </td>
                    {!readOnly && (
                      <td className="px-4 py-3 text-right space-x-1.5">
                        {reorderMode && (
                          <>
                            <button
                              onClick={() => moveProduct(p, -1)}
                              className="p-1.5 rounded-lg border border-amber-500/40 text-amber-300 hover:bg-amber-500/20"
                              title="Mover antes"
                            >
                              <ChevronUp size={14} />
                            </button>
                            <button
                              onClick={() => moveProduct(p, 1)}
                              className="p-1.5 rounded-lg border border-amber-500/40 text-amber-300 hover:bg-amber-500/20"
                              title="Mover después"
                            >
                              <ChevronDown size={14} />
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => handleOpenEdit(p)}
                          className="p-1.5 rounded-lg border border-stone-700 text-stone-300 hover:bg-stone-800"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(p)}
                          className="p-1.5 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Vista Movil (Tarjetas táctiles sin scroll lateral) */}
          <div className="block md:hidden p-3 space-y-3">
            {filteredProducts.map((p) => (
              <div
                key={p.ventify_id}
                className="bg-stone-950/70 border border-stone-800/80 rounded-xl p-3.5 space-y-3 transition-colors hover:border-stone-700"
              >
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-stone-800 relative shrink-0 border border-stone-800 flex items-center justify-center">
                    {p.image ? (
                      <Image src={p.image} alt={p.title} fill className="object-cover" unoptimized />
                    ) : (
                      <Utensils size={16} className="text-amber-500/50" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <h4 className="font-bold text-white text-sm truncate">{p.title}</h4>
                      <span className="font-mono font-bold text-amber-400 text-sm shrink-0">
                        S/{p.price.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-stone-400 mt-0.5">
                      <span className="font-mono text-[11px] text-stone-500">SKU: {p.sku}</span>
                      <span>•</span>
                      <span className="text-[11px] font-mono text-stone-300">
                        {p.track_stock === false || p.stock === null ? "Cocina" : `Stock: ${p.stock ?? 25}`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 flex-wrap text-xs pt-1 border-t border-stone-800/60">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full bg-stone-850 bg-stone-800 text-stone-300 text-[10px] border border-stone-750">
                      {p.category_name || "Sin categoría"}
                    </span>
                    {p.send_to_kitchen === false ? (
                      <span className="inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 text-stone-400 bg-stone-800 rounded border border-stone-700 font-medium">
                        <Zap size={10} />
                        <span>Barra</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 text-orange-400/90 bg-orange-500/10 rounded border border-orange-500/20 font-medium">
                        <UtensilsCrossed size={10} />
                        <span>Cocina</span>
                      </span>
                    )}
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      p.is_active ? "bg-emerald-500/15 text-emerald-400" : "bg-stone-800 text-stone-500"
                    }`}>
                      {p.is_active ? "Activo" : "Inactivo"}
                    </span>
                  </div>

                  {!readOnly && (
                    <div className="flex items-center gap-1.5 ml-auto">
                      <button
                        onClick={() => handleOpenEdit(p)}
                        className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white text-xs font-medium flex items-center gap-1 transition-colors"
                      >
                        <Pencil size={12} />
                        <span>Editar</span>
                      </button>
                      <button
                        onClick={() => handleDelete(p)}
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. MODAL AGREGAR / EDITAR PRODUCTO (Diseño Ancho 2 Columnas para Desktop/Laptop/Tablet Horizontal) */}
      {!readOnly && modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-150">
          <div className="bg-stone-900 rounded-t-3xl sm:rounded-3xl w-full max-w-lg md:max-w-4xl lg:max-w-5xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col max-h-[94dvh] sm:max-h-[94vh] border border-stone-800 relative animate-in zoom-in-95 duration-200">
            {/* Ambient Radial Top Glow */}
            <div className="absolute -top-28 left-1/2 -translate-x-1/2 w-[32rem] h-44 bg-gradient-to-b from-amber-500/15 via-transparent to-transparent rounded-full blur-3xl pointer-events-none" />

            {/* Cabecera del Modal */}
            <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-stone-800 flex items-center justify-between gap-3 bg-stone-950/90 backdrop-blur-md shrink-0 relative z-10">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <div className="hidden sm:flex w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 items-center justify-center shadow-lg shadow-amber-500/10 shrink-0">
                  <Utensils size={22} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/25">
                      {editingProduct ? "EDICIÓN DE CARTA" : "NUEVO REGISTRO"}
                    </span>
                  </div>
                  <h2 className="text-base sm:text-xl font-black text-white tracking-tight mt-0.5 truncate">
                    {editingProduct ? `Editar "${editingProduct.title}"` : "Nuevo Plato o Producto"}
                  </h2>
                  <p className="text-xs text-stone-400 mt-0.5 line-clamp-2 sm:line-clamp-none">
                    {editingProduct
                      ? "Modifica los datos del producto en la carta digital."
                      : "Completa los datos para publicarlo de inmediato en tu carta."}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 shrink-0 rounded-full bg-stone-800/80 hover:bg-stone-700 text-stone-400 hover:text-white flex items-center justify-center transition-colors border border-stone-700/60 cursor-pointer"
              >
                <X size={17} />
              </button>
            </div>

            {/* Formulario en 2 Columnas */}
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 min-h-0">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-5 items-start">
                {/* COLUMNA IZQUIERDA (6 cols): Foto, Descripción, Disponibilidad */}
                <div className="md:col-span-6 space-y-3">
                  {/* Imagen del Producto con Controles al lado */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-stone-200">
                        Foto del Producto
                      </label>
                      {formData.image && (
                        <button
                          type="button"
                          onClick={() => {
                            setFormData((prev) => ({ ...prev, image: "" }));
                            setImageError(false);
                          }}
                          className="text-[11px] text-rose-400 hover:text-rose-300 font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Trash2 size={12} />
                          <span>Quitar foto</span>
                        </button>
                      )}
                    </div>

                    {/* Input de archivo oculto */}
                    <input
                      ref={imageFileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageFileChange}
                    />

                    {/* Contenedor lado a lado: Foto a la izquierda, botones y URL a la derecha */}
                    <div className="flex flex-col sm:flex-row items-center sm:items-stretch gap-3 p-2.5 rounded-2xl bg-stone-900/40 border border-stone-800/80">
                      {/* Cuadrado de Vista Previa */}
                      <div className="relative w-32 h-32 sm:w-36 sm:h-36 aspect-square shrink-0 rounded-xl overflow-hidden border border-stone-800 bg-stone-950 flex flex-col items-center justify-center shadow-inner">
                        {uploadingImage ? (
                          <div className="flex flex-col items-center justify-center gap-1.5 p-2 text-center">
                            <Loader2 size={22} className="animate-spin text-amber-500" />
                            <p className="text-[11px] font-bold text-stone-200">Subiendo...</p>
                            <p className="text-[9px] text-stone-400">Guardando</p>
                          </div>
                        ) : extractingImage ? (
                          <div className="flex flex-col items-center justify-center gap-1.5 p-2 text-center">
                            <Loader2 size={22} className="animate-spin text-amber-500" />
                            <p className="text-[11px] font-bold text-stone-200">Extrayendo...</p>
                            <p className="text-[9px] text-stone-400">Analizando</p>
                          </div>
                        ) : formData.image ? (
                          <div className="relative w-full h-full group">
                            <img
                              src={formData.image}
                              alt="Vista previa"
                              className="w-full h-full object-cover"
                              onError={() => setImageError(true)}
                              onLoad={() => setImageError(false)}
                            />

                            {/* Overlay con acciones rápidas al hacer hover */}
                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => imageFileInputRef.current?.click()}
                                className="p-2 rounded-xl bg-stone-900/95 text-white hover:bg-amber-500 hover:text-black transition-all cursor-pointer text-xs font-bold shadow-lg border border-stone-700"
                                title="Cambiar foto"
                              >
                                <Upload size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setFormData((prev) => ({ ...prev, image: "" }));
                                  setImageError(false);
                                }}
                                className="p-2 rounded-xl bg-rose-600/90 text-white hover:bg-rose-500 transition-all text-xs font-bold shadow-lg"
                                title="Eliminar foto"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            onClick={() => imageFileInputRef.current?.click()}
                            className="w-full h-full flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:bg-stone-900/50 transition-colors p-2 text-center"
                          >
                            <div className="w-9 h-9 rounded-xl bg-stone-900 border border-stone-800 flex items-center justify-center text-amber-400 shadow-md">
                              <Upload size={16} />
                            </div>
                            <div>
                              <p className="text-[11px] font-bold text-stone-200">Subir foto</p>
                              <p className="text-[9px] text-stone-500">JPG, PNG o WebP</p>
                            </div>
                          </div>
                        )}

                        {/* Alerta si la imagen falla al cargar */}
                        {imageError && !uploadingImage && !extractingImage && (
                          <div className="absolute inset-1 p-1.5 rounded-lg bg-rose-950/95 border border-rose-500/50 text-rose-200 text-[10px] backdrop-blur-md flex flex-col items-center justify-center text-center gap-1 shadow-lg animate-in fade-in duration-200">
                            <AlertCircle size={14} className="text-rose-400 shrink-0" />
                            <span className="leading-tight">Error al cargar foto</span>
                            {formData.image.startsWith("http") && !extractingImage && (
                              <button
                                type="button"
                                onClick={() => handleExtractImageUrl()}
                                className="bg-amber-500 hover:bg-amber-400 text-stone-950 px-2 py-0.5 rounded text-[9px] font-bold transition-colors cursor-pointer"
                              >
                                Reintentar
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Controles al lado derecho de la foto */}
                      <div className="flex-1 w-full flex flex-col justify-between space-y-2 py-0.5">
                        {/* 1. Botón de Subir / Adjuntar Imagen */}
                        <div>
                          <label className="text-[11px] font-bold text-stone-300 block mb-1">
                            Desde tu equipo / celular
                          </label>
                          <button
                            type="button"
                            onClick={() => imageFileInputRef.current?.click()}
                            disabled={uploadingImage}
                            className="w-full py-2 px-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white border border-stone-700/80 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm active:scale-95 disabled:opacity-50"
                          >
                            <Upload size={14} className="text-amber-400 shrink-0" />
                            <span>{uploadingImage ? "Subiendo..." : "Adjuntar / Subir foto"}</span>
                          </button>
                        </div>

                        {/* 2. Input de URL / Link con Extractor */}
                        <div>
                          <label className="text-[11px] font-bold text-stone-300 block mb-1">
                            O pegar link de imagen
                          </label>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="url"
                              placeholder="https://..."
                              value={formData.image.startsWith("data:") ? "" : formData.image}
                              onChange={(e) => {
                                setFormData((prev) => ({ ...prev, image: e.target.value }));
                                setImageError(false);
                              }}
                              onBlur={(e) => {
                                const val = e.target.value.trim();
                                if (val && !/\.(jpe?g|png|webp|gif|svg|avif)(\?.*)?$/i.test(val)) {
                                  handleExtractImageUrl(val);
                                }
                              }}
                              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-stone-950 border border-stone-800 rounded-xl text-stone-300 placeholder-stone-600 focus:outline-none focus:ring-1 focus:ring-amber-500 font-mono text-[11px]"
                            />
                            {formData.image && !formData.image.startsWith("data:") && (
                              <button
                                type="button"
                                onClick={() => handleExtractImageUrl()}
                                disabled={extractingImage}
                                className="px-2.5 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-300 hover:text-white text-xs font-semibold shrink-0 transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1"
                                title="Extraer foto si el enlace es de una página web"
                              >
                                {extractingImage ? (
                                  <Loader2 size={12} className="animate-spin text-amber-400" />
                                ) : (
                                  <Globe size={12} className="text-amber-400" />
                                )}
                                <span className="text-[10px]">Extraer</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Estado si hay imagen */}
                        {formData.image && (
                          <div className="flex items-center justify-between text-[11px] pt-0.5 border-t border-stone-800/60">
                            <span className="text-emerald-400 font-medium">Foto asignada</span>
                            <button
                              type="button"
                              onClick={() => {
                                setFormData((prev) => ({ ...prev, image: "" }));
                                setImageError(false);
                              }}
                              className="text-rose-400 hover:text-rose-300 font-semibold flex items-center gap-1 cursor-pointer text-[10px]"
                            >
                              <Trash2 size={11} />
                              <span>Quitar</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Descripción para la Carta / Delivery */}
                  <div>
                    <label className="text-xs font-bold text-stone-200 block mb-1">
                      Descripción para la Carta
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Ingredientes, guarnición o modo de preparación..."
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      className="w-full px-3 py-1.5 text-xs bg-stone-950 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 resize-none"
                    />
                  </div>

                  {/* Visibilidad & Configuración de Carta (Filas de 2 en 2) */}
                  <div className="bg-stone-950/70 border border-stone-800 rounded-2xl p-2.5 sm:p-3 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {/* 1. Visible en Carta QR */}
                      <label className="flex items-center justify-between p-2.5 rounded-xl bg-stone-900/90 border border-stone-800/80 hover:border-stone-700 transition-colors cursor-pointer group">
                        <div className="min-w-0 pr-2">
                          <p className="text-xs font-bold text-white group-hover:text-amber-400 transition-colors truncate">
                            Visible en Carta QR
                          </p>
                          <p className="text-[10px] text-stone-500 truncate">
                            Mesas y delivery
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={formData.is_active}
                          onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                          className="w-4 h-4 rounded accent-emerald-500 cursor-pointer shrink-0"
                        />
                      </label>

                      {/* 2. Destacar en Inicio */}
                      <label className="flex items-center justify-between p-2.5 rounded-xl bg-stone-900/90 border border-stone-800/80 hover:border-stone-700 transition-colors cursor-pointer group">
                        <div className="min-w-0 pr-2">
                          <p className="text-xs font-bold text-white group-hover:text-amber-400 transition-colors truncate">
                            Destacar en Inicio
                          </p>
                          <p className="text-[10px] text-stone-500 truncate">
                            Recomendados de la casa
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={formData.is_featured}
                          onChange={(e) => setFormData({ ...formData, is_featured: e.target.checked })}
                          className="w-4 h-4 rounded accent-amber-500 cursor-pointer shrink-0"
                        />
                      </label>

                      {/* 3. ¿Enviar a Cocina (KDS)? */}
                      <label className="flex items-center justify-between p-2.5 rounded-xl bg-stone-900/90 border border-stone-800/80 hover:border-stone-700 transition-colors cursor-pointer group">
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold text-white group-hover:text-amber-400 transition-colors truncate">
                              Enviar a Cocina
                            </p>
                            <span className={`text-[9px] px-1.5 py-0.2 rounded font-semibold shrink-0 ${
                              formData.send_to_kitchen
                                ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30'
                                : 'bg-stone-800 text-stone-400 border border-stone-750'
                            }`}>
                              {formData.send_to_kitchen ? 'Cocina' : 'Directo'}
                            </span>
                          </div>
                          <p className="text-[10px] text-stone-500 truncate">
                            Desmarcar si no se cocina
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={formData.send_to_kitchen}
                          onChange={(e) => setFormData({ ...formData, send_to_kitchen: e.target.checked })}
                          className="w-4 h-4 rounded accent-orange-500 cursor-pointer shrink-0"
                        />
                      </label>

                      {/* 4. ¿Es Adicional / Salsa / Extra? */}
                      <label className="flex items-center justify-between p-2.5 rounded-xl bg-stone-900/90 border border-stone-800/80 hover:border-stone-700 transition-colors cursor-pointer group">
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold text-white group-hover:text-amber-400 transition-colors truncate">
                              Es Adicional / Extra
                            </p>
                            <span className={`text-[9px] px-1.5 py-0.2 rounded font-semibold shrink-0 ${
                              formData.is_addon
                                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                : 'bg-stone-800 text-stone-400 border border-stone-750'
                            }`}>
                              {formData.is_addon ? 'Extra' : 'Plato'}
                            </span>
                          </div>
                          <p className="text-[10px] text-stone-500 truncate">
                            Salsas, guarniciones, etc.
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={formData.is_addon}
                          onChange={(e) => setFormData({ ...formData, is_addon: e.target.checked })}
                          className="w-4 h-4 rounded accent-amber-500 cursor-pointer shrink-0"
                        />
                      </label>

                      {/* 5. ¿Disponible para Delivery? */}
                      <label className="flex items-center justify-between p-2.5 rounded-xl bg-stone-900/90 border border-stone-800/80 hover:border-stone-700 transition-colors cursor-pointer group sm:col-span-2">
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-xs font-bold text-white group-hover:text-amber-400 transition-colors truncate">
                              Disponible para Delivery
                            </p>
                            <span className={`text-[9px] px-1.5 py-0.2 rounded font-semibold shrink-0 ${
                              formData.available_for_delivery !== false
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                : 'bg-orange-500/20 text-orange-400 border border-orange-500/30'
                            }`}>
                              {formData.available_for_delivery !== false ? 'Delivery y Salón' : 'Solo en Salón'}
                            </span>
                          </div>
                          <p className="text-[10px] text-stone-500 truncate">
                            Habilitado para pedidos a domicilio
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={formData.available_for_delivery !== false}
                          onChange={(e) => setFormData({ ...formData, available_for_delivery: e.target.checked })}
                          className="w-4 h-4 rounded accent-emerald-500 cursor-pointer shrink-0"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* COLUMNA DERECHA (6 cols): Nombre, Categoría+Proveedor, Precios+Stock, SKU+Código, Horarios, Avanzado */}
                <div className="md:col-span-6 space-y-3">
                  {/* Nombre */}
                  <div>
                    <label className="text-xs font-bold text-stone-200 block mb-1">
                      Nombre del Producto o Plato *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej: Carapulcra con Sopa Seca"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                  </div>

                  {/* Categoría y Proveedor en la misma fila */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-stone-200">
                          Categoría *
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setShowNewCategoryModal(!showNewCategoryModal);
                            setNewCategoryError("");
                          }}
                          className="text-[11px] font-semibold text-amber-400 hover:text-amber-300 flex items-center gap-1 transition-colors"
                        >
                          <Plus size={12} />
                          Nueva categoría
                        </button>
                      </div>

                      {showNewCategoryModal ? (
                        <div className="p-2.5 bg-stone-900 border border-amber-500/40 rounded-xl space-y-2 mb-2 animate-in fade-in duration-150">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-amber-400">Crear Nueva Categoría</span>
                            <button
                              type="button"
                              onClick={() => {
                                setShowNewCategoryModal(false);
                                setNewCategoryName("");
                                setNewCategoryError("");
                              }}
                              className="text-stone-400 hover:text-white text-xs"
                            >
                              ✕
                            </button>
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              placeholder="Nombre (ej: Criollos)"
                              value={newCategoryName}
                              onChange={(e) => setNewCategoryName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleCreateCategoryInline();
                                }
                              }}
                              className="flex-1 px-2.5 py-1.5 bg-stone-950 border border-stone-700 rounded-lg text-white text-xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                              autoFocus
                            />
                            <button
                              type="button"
                              disabled={creatingCategory || !newCategoryName.trim()}
                              onClick={() => handleCreateCategoryInline()}
                              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 font-bold text-xs rounded-lg transition-colors shrink-0"
                            >
                              {creatingCategory ? "..." : "Guardar"}
                            </button>
                          </div>
                          {newCategoryError && (
                            <p className="text-[10px] text-red-400 font-medium">{newCategoryError}</p>
                          )}
                        </div>
                      ) : null}

                      <select
                        value={formData.category_id}
                        onChange={(e) => {
                          if (e.target.value === "__new__") {
                            setShowNewCategoryModal(true);
                            setNewCategoryError("");
                          } else {
                            setFormData({ ...formData, category_id: e.target.value });
                          }
                        }}
                        className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 cursor-pointer h-10"
                      >
                        <option value="">Seleccionar categoría</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                        <option value="__new__" className="text-amber-400 font-bold">
                          + Crear nueva categoría...
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-stone-200 block mb-1">
                        Proveedor <span className="text-stone-500 font-normal">(Opcional)</span>
                      </label>
                      <select
                        value={formData.supplier}
                        onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                        className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 cursor-pointer h-10"
                      >
                        <option value="General">General / Cocina</option>
                        <option value="Distribuidora San Jorge">Distribuidora San Jorge</option>
                        <option value="Avícola El Corral">Avícola El Corral</option>
                        <option value="Backus Cervecería">Backus Cervecería</option>
                        <option value="Ajeper Bebidas">Ajeper Bebidas</option>
                      </select>
                    </div>
                  </div>

                  {/* Precios de Venta y Costo */}
                  <div className="grid grid-cols-2 gap-3 bg-stone-950/70 border border-stone-800 rounded-2xl p-3">
                    <div>
                      <label className="text-[11px] font-bold text-amber-400 block mb-1">
                        Precio Venta *
                      </label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400 text-xs font-bold">
                          S/
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          required
                          placeholder="0.00"
                          value={formData.price}
                          onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                          className="w-full pl-7 pr-2 py-2 bg-stone-900 border border-stone-700/80 rounded-xl text-amber-400 font-mono font-black text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-amber-500/40 h-10"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-stone-400 block mb-1">
                        Costo (Opcional)
                      </label>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-500 text-xs font-bold">
                          S/
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="0.00"
                          value={formData.cost_price}
                          onChange={(e) => setFormData({ ...formData, cost_price: e.target.value })}
                          className="w-full pl-7 pr-2 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white font-mono text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 h-10"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Control de Stock e Inventario */}
                  <div className="bg-stone-950/70 border border-stone-800 rounded-2xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-stone-200 flex items-center gap-1.5">
                        <Package size={14} className="text-amber-400" />
                        <span>Tipo de Inventario / Stock</span>
                      </label>
                      <span className="text-[10px] text-stone-400">
                        {formData.track_stock ? "Controla unidades físicas" : "Plato de cocina (disponibilidad ilimitada)"}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, track_stock: false })}
                        className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          !formData.track_stock
                            ? "bg-amber-500/20 border-amber-500/50 text-amber-300 shadow-sm"
                            : "bg-stone-900/60 border-stone-800 text-stone-400 hover:text-stone-300"
                        }`}
                      >
                        <Utensils size={13} className={!formData.track_stock ? "text-amber-400" : "text-stone-500"} />
                        <span>Comida / Cocina (Sin límite)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, track_stock: true, stock: formData.stock || "25" })}
                        className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          formData.track_stock
                            ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300 shadow-sm"
                            : "bg-stone-900/60 border-stone-800 text-stone-400 hover:text-stone-300"
                        }`}
                      >
                        <Package size={13} className={formData.track_stock ? "text-emerald-400" : "text-stone-500"} />
                        <span>Bebida / Envasado (Con stock)</span>
                      </button>
                    </div>

                    {formData.track_stock ? (
                      <div className="pt-2 border-t border-stone-800/80 flex items-center gap-2.5">
                        <label className="text-[11px] font-semibold text-stone-300 shrink-0">
                          Stock en vitrina / almacén:
                        </label>
                        <input
                          type="number"
                          placeholder="25"
                          value={formData.stock}
                          onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                          className="w-24 px-2.5 py-1.5 bg-stone-900 border border-emerald-500/40 rounded-xl text-emerald-400 font-mono font-bold text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40 text-center"
                        />
                        <span className="text-[11px] text-stone-400">unid. disponibles</span>
                      </div>
                    ) : (
                      <div className="pt-1.5 border-t border-stone-800/60 flex items-center gap-1.5 text-[11px] text-stone-400">
                        <span className="text-amber-400"><Utensils size={13} /></span>
                        <span>Plato preparado en cocina: nunca se marcará como &quot;Agotado&quot; y no descuenta inventario por unidad.</span>
                      </div>
                    )}
                  </div>

                  {/* SKU y Código de Barras en la misma fila */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-stone-200 block mb-1">
                        SKU
                      </label>
                      <input
                        type="text"
                        placeholder="Ej: Criollo-015"
                        value={formData.sku}
                        onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                        className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-500/40 h-10"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-stone-200 block mb-1">
                        Código de Barras <span className="text-stone-500 font-normal">(Opcional)</span>
                      </label>
                      <input
                        type="text"
                        placeholder="Opcional"
                        value={formData.barcode}
                        onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                        className={`w-full px-3 py-2 bg-stone-950 border rounded-xl text-white text-xs sm:text-sm font-mono focus:outline-none focus:ring-2 h-10 ${
                          barcodeDuplicateProduct
                            ? "border-red-500/70 focus:ring-red-500/40 text-red-300"
                            : "border-stone-800 focus:ring-amber-500/40"
                        }`}
                      />
                      {barcodeDuplicateProduct && (
                        <p className="text-[11px] text-red-400 font-semibold mt-1 flex items-center gap-1">
                          <AlertCircle size={12} className="shrink-0" />
                          <span>Ya registrado en: <strong>{barcodeDuplicateProduct.title}</strong></span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Horarios / Turnos de Disponibilidad (Expandible al hacer clic - Solo configurados en el sistema) */}
                  <div className="relative" ref={scheduleDropdownRef}>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-stone-200">
                        Horarios / Turnos de Disponibilidad
                      </label>
                      <span className="text-[10px] text-stone-500 font-mono">
                        {formData.menu_types.length === 0
                          ? "Todos los turnos"
                          : `${formData.menu_types.length} seleccionado(s)`}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setScheduleDropdownOpen(!scheduleDropdownOpen)}
                      className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 hover:border-stone-700 rounded-xl text-left text-xs sm:text-sm flex items-center justify-between cursor-pointer transition-colors h-10"
                    >
                      <span className="truncate text-stone-300 font-medium">
                        {formData.menu_types.length === 0
                          ? "Todos los horarios (Sin restricción)"
                          : availableSchedules
                              .filter((s) => formData.menu_types.includes(s.menu_type || s.id))
                              .map((s) => s.label || s.menu_type)
                              .join(", ") || `${formData.menu_types.length} turnos seleccionados`}
                      </span>
                      <ChevronDown
                        size={16}
                        className={`text-stone-400 transition-transform duration-200 shrink-0 ml-2 ${
                          scheduleDropdownOpen ? "rotate-180 text-amber-400" : ""
                        }`}
                      />
                    </button>

                    {scheduleDropdownOpen && (
                      <div className="absolute top-full left-0 right-0 mt-1.5 z-40 bg-stone-900 border border-stone-700/80 rounded-2xl shadow-2xl p-2 space-y-1 max-h-56 overflow-y-auto animate-in fade-in duration-100">
                        <button
                          type="button"
                          onClick={() => {
                            setFormData({ ...formData, menu_types: [] });
                            setScheduleDropdownOpen(false);
                          }}
                          className={`w-full px-3 py-2 rounded-xl text-xs font-bold text-left flex items-center justify-between transition-colors cursor-pointer ${
                            formData.menu_types.length === 0
                              ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                              : "text-stone-300 hover:bg-stone-800"
                          }`}
                        >
                          <span>Todos los horarios (Sin restricción)</span>
                          {formData.menu_types.length === 0 && (
                            <span className="text-amber-400 font-black">✓</span>
                          )}
                        </button>

                        {availableSchedules.length === 0 ? (
                          <p className="text-[11px] text-stone-500 px-3 py-2 italic text-center">
                            No hay horarios adicionales configurados en el sistema.
                          </p>
                        ) : (
                          availableSchedules.map((s) => {
                            const key = s.menu_type || s.id;
                            const isSelected = formData.menu_types.includes(key);

                            return (
                              <button
                                key={s.id || s.menu_type}
                                type="button"
                                onClick={() => {
                                  const next = isSelected
                                    ? formData.menu_types.filter((t) => t !== key)
                                    : [...formData.menu_types, key];
                                  setFormData({ ...formData, menu_types: next });
                                }}
                                className={`w-full px-3 py-2 rounded-xl text-xs text-left flex items-center justify-between transition-colors cursor-pointer ${
                                  isSelected
                                    ? "bg-amber-500/15 text-amber-400 font-bold border border-amber-500/30"
                                    : "text-stone-300 hover:bg-stone-800"
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="truncate">{s.label || s.menu_type}</span>
                                  {s.start_time && s.end_time && (
                                    <span className="text-[10px] text-stone-500 font-mono">
                                      ({s.start_time.slice(0, 5)} - {s.end_time.slice(0, 5)})
                                    </span>
                                  )}
                                </div>
                                <span className={`text-xs ${isSelected ? "text-amber-400 font-bold" : "text-stone-600"}`}>
                                  {isSelected ? "✓" : "○"}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>

                  {/* Desplegable discreto de Opciones Avanzadas */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowScales(!showScales)}
                      className="text-xs font-semibold text-stone-400 hover:text-amber-400 flex items-center gap-2 transition-colors cursor-pointer py-1.5"
                    >
                      <ChevronRight
                        size={14}
                        className={`transition-transform duration-200 ${showScales ? "rotate-90 text-amber-400" : ""}`}
                      />
                      <SlidersHorizontal size={13} className="text-stone-400" />
                      <span>
                        {showScales
                          ? "Ocultar opciones avanzadas"
                          : "Opciones avanzadas (Códigos extras, escalas y presentaciones)"}
                      </span>
                    </button>

                    {showScales && (
                      <div className="mt-2.5 p-3.5 bg-stone-950/70 border border-stone-800 rounded-2xl space-y-4 animate-in fade-in">
                        {/* Códigos de barras adicionales */}
                        <div className="space-y-1.5">
                          <label className="text-[11px] font-bold text-stone-300">
                            Códigos de barras adicionales
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              placeholder="Separados por coma o espacio"
                              value={formData.barcodeInput}
                              onChange={(e) => setFormData({ ...formData, barcodeInput: e.target.value })}
                              className="flex-1 min-w-0 px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs font-mono text-white placeholder-stone-500"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!formData.barcodeInput.trim()) return;
                                const codes = formData.barcodeInput.split(/[,\s]+/).filter(Boolean);
                                setFormData({
                                  ...formData,
                                  barcode_extras: [...formData.barcode_extras, ...codes],
                                  barcodeInput: "",
                                });
                              }}
                              className="px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold shrink-0 cursor-pointer transition-colors"
                            >
                              Agregar
                            </button>
                          </div>
                          {formData.barcode_extras.length > 0 && (
                            <div className="flex gap-1.5 flex-wrap pt-1">
                              {formData.barcode_extras.map((c, i) => (
                                <span
                                  key={i}
                                  className="inline-flex items-center gap-1 bg-stone-900 text-stone-300 text-[10px] font-mono px-2 py-0.5 rounded-md border border-stone-800"
                                >
                                  {c}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = formData.barcode_extras.filter((_, idx) => idx !== i);
                                      setFormData({ ...formData, barcode_extras: next });
                                    }}
                                    className="text-stone-500 hover:text-rose-400"
                                  >
                                    &times;
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Escala por volumen */}
                        <div className="space-y-2 pt-2 border-t border-stone-800">
                          <div>
                            <h4 className="text-xs font-bold text-stone-300">Precio por volumen (Escala)</h4>
                            <p className="text-[10px] text-stone-500">Descuento a partir de cantidad mínima</p>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <div className="sm:col-span-4">
                              <input
                                type="number"
                                placeholder="Cant. mín."
                                value={formData.volumeMinQty}
                                onChange={(e) => setFormData({ ...formData, volumeMinQty: e.target.value })}
                                className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs font-mono text-white placeholder-stone-500"
                              />
                            </div>
                            <div className="sm:col-span-5">
                              <input
                                type="number"
                                step="0.01"
                                placeholder="Precio c/u (S/)"
                                value={formData.volumePrice}
                                onChange={(e) => setFormData({ ...formData, volumePrice: e.target.value })}
                                className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs font-mono text-white placeholder-stone-500"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <button
                                type="button"
                                onClick={() => {
                                  const qty = parseInt(formData.volumeMinQty);
                                  const pr = parseFloat(formData.volumePrice);
                                  if (isNaN(qty) || isNaN(pr)) return;
                                  setFormData({
                                    ...formData,
                                    volume_pricing: [...formData.volume_pricing, { min_qty: qty, price: pr }],
                                    volumeMinQty: "",
                                    volumePrice: "",
                                  });
                                }}
                                className="w-full py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold cursor-pointer transition-colors"
                              >
                                Agregar
                              </button>
                            </div>
                          </div>
                          {formData.volume_pricing.length > 0 && (
                            <div className="space-y-1 pt-1">
                              {formData.volume_pricing.map((v, idx) => (
                                <div key={idx} className="flex items-center justify-between text-xs bg-stone-900 p-2 rounded-lg border border-stone-800 text-stone-300">
                                  <span>Desde {v.min_qty} unids: <strong className="text-amber-400">S/{v.price.toFixed(2)}</strong> c/u</span>
                                  <button
                                    type="button"
                                    onClick={() => setFormData({ ...formData, volume_pricing: formData.volume_pricing.filter((_, i) => i !== idx) })}
                                    className="text-rose-400 font-bold"
                                  >
                                    &times;
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Presentaciones de venta */}
                        <div className="space-y-2 pt-2 border-t border-stone-800">
                          <div>
                            <h4 className="text-xs font-bold text-stone-300">Presentaciones de venta</h4>
                            <p className="text-[10px] text-stone-500">Ej: Porción Grande, Familiar, Caja x20</p>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <div className="sm:col-span-5">
                              <input
                                type="text"
                                placeholder="Nombre (ej: Familiar)"
                                value={formData.presName}
                                onChange={(e) => setFormData({ ...formData, presName: e.target.value })}
                                className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2 sm:col-span-4">
                              <input
                                type="number"
                                placeholder="Unids."
                                value={formData.presQty}
                                onChange={(e) => setFormData({ ...formData, presQty: e.target.value })}
                                className="w-full px-2.5 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs font-mono text-white placeholder-stone-500"
                              />
                              <input
                                type="number"
                                step="0.01"
                                placeholder="Precio S/"
                                value={formData.presPrice}
                                onChange={(e) => setFormData({ ...formData, presPrice: e.target.value })}
                                className="w-full px-2.5 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs font-mono text-white placeholder-stone-500"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <button
                                type="button"
                                onClick={() => {
                                  const qty = parseInt(formData.presQty);
                                  const pr = parseFloat(formData.presPrice);
                                  if (!formData.presName.trim() || isNaN(qty) || isNaN(pr)) return;
                                  setFormData({
                                    ...formData,
                                    presentations: [...formData.presentations, { name: formData.presName.trim(), quantity: qty, price: pr }],
                                    presName: "",
                                    presQty: "",
                                    presPrice: "",
                                  });
                                }}
                                className="w-full py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold cursor-pointer transition-colors"
                              >
                                Agregar
                              </button>
                            </div>
                          </div>
                          {formData.presentations.length > 0 && (
                            <div className="space-y-1 pt-1">
                              {formData.presentations.map((item, idx) => (
                                <div key={idx} className="flex items-center justify-between text-xs bg-stone-900 p-2 rounded-lg border border-stone-800 text-stone-300">
                                  <span><strong>{item.name}</strong> ({item.quantity} unids) &rarr; <span className="text-amber-400">S/{item.price.toFixed(2)}</span></span>
                                  <button
                                    type="button"
                                    onClick={() => setFormData({ ...formData, presentations: formData.presentations.filter((_, i) => i !== idx) })}
                                    className="text-rose-400 font-bold"
                                  >
                                    &times;
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Botones del Modal: Cancelar y Guardar Producto (Fijo al pie del modal, sin solaparse) */}
            <div className="px-4 py-3 sm:px-6 sm:py-4 border-t border-stone-800 bg-stone-950/95 shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-stone-700/80 bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white text-xs sm:text-sm font-bold uppercase tracking-wider transition-all active:scale-95 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-stone-950 text-xs sm:text-sm font-black uppercase tracking-wider shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 active:scale-95"
              >
                {submitting && <Loader2 size={16} className="animate-spin" />}
                <span>{editingProduct ? "Guardar Cambios" : "Publicar Producto"}</span>
              </button>
            </div>
          </form>
          </div>
        </div>
      )}

      {/* Modal de Opciones de Exportación de Catálogo e Imágenes */}
      {exportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-stone-900 border border-stone-800 rounded-t-3xl sm:rounded-3xl p-4 sm:p-7 max-h-[92dvh] overflow-y-auto shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] space-y-4 relative animate-in zoom-in-95 duration-150">
            {/* Ambient Radial Top Glow */}
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-40 bg-gradient-to-b from-amber-500/15 via-transparent to-transparent rounded-full blur-2xl pointer-events-none" />

            {/* Cabecera */}
            <div className="flex items-center justify-between pb-3.5 border-b border-stone-800 relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shadow-lg shadow-amber-500/10">
                  <FileDown size={22} />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/25 inline-block mb-1">
                    EXPORTACIÓN AVANZADA
                  </span>
                  <h3 className="text-base sm:text-lg font-black text-white tracking-tight">Exportar Catálogo de Productos</h3>
                  <p className="text-xs text-stone-400">Elige el formato de archivo y el tratamiento de fotos</p>
                </div>
              </div>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => setExportModalOpen(false)}
                className="w-9 h-9 rounded-full bg-stone-800/80 hover:bg-stone-700 text-stone-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors disabled:opacity-40 border border-stone-700/60"
              >
                <X size={16} />
              </button>
            </div>

            {/* Opciones de exportación */}
            <div className="space-y-2.5">
              <label className="text-xs font-semibold text-stone-300 uppercase tracking-wider block">
                Formato y Tratamiento de Fotos
              </label>

              {/* Opción 1: Excel con URLs */}
              <div
                onClick={() => !isExporting && setExportMode('url_only')}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                  exportMode === 'url_only'
                    ? 'border-amber-500/60 bg-amber-500/10 shadow-sm shadow-amber-500/5'
                    : 'border-stone-800 bg-stone-950/60 hover:border-stone-700'
                }`}
              >
                <input
                  type="radio"
                  name="export_mode"
                  checked={exportMode === 'url_only'}
                  onChange={() => setExportMode('url_only')}
                  disabled={isExporting}
                  className="mt-1 accent-amber-500 cursor-pointer"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                      <FileSpreadsheet size={15} className="text-amber-400" />
                      Excel con Enlaces URL (Estándar & Rápido)
                    </span>
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      Rápido
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 mt-1 leading-relaxed">
                    Descarga instantánea en <span className="text-stone-300 font-mono">.xlsx</span>. Las imágenes van como enlaces web (URL). Formato 100% compatible para volver a importar en cualquier cuenta Komi.
                  </p>
                </div>
              </div>

              {/* Opción 2: Excel Completo con Fotos Incrustadas + URLs */}
              <div
                onClick={() => !isExporting && setExportMode('embedded')}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                  exportMode === 'embedded'
                    ? 'border-amber-500/60 bg-amber-500/10 shadow-sm shadow-amber-500/5'
                    : 'border-stone-800 bg-stone-950/60 hover:border-stone-700'
                }`}
              >
                <input
                  type="radio"
                  name="export_mode"
                  checked={exportMode === 'embedded'}
                  onChange={() => setExportMode('embedded')}
                  disabled={isExporting}
                  className="mt-1 accent-amber-500 cursor-pointer"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                      <ImageIcon size={15} className="text-amber-400" />
                      Excel Completo (Fotos en Celdas + Enlaces URL)
                    </span>
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
                      Completo
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 mt-1 leading-relaxed">
                    <strong>Incluye ambos:</strong> Coloca la foto visible dentro de cada fila del Excel y además incluye la columna con el enlace web para que puedas volver a importarlo sin problemas en cualquier otra cuenta.
                  </p>
                </div>
              </div>

              {/* Opción 3: Paquete ZIP Completo */}
              <div
                onClick={() => !isExporting && setExportMode('zip_package')}
                className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                  exportMode === 'zip_package'
                    ? 'border-amber-500/60 bg-amber-500/10 shadow-sm shadow-amber-500/5'
                    : 'border-stone-800 bg-stone-950/60 hover:border-stone-700'
                }`}
              >
                <input
                  type="radio"
                  name="export_mode"
                  checked={exportMode === 'zip_package'}
                  onChange={() => setExportMode('zip_package')}
                  disabled={isExporting}
                  className="mt-1 accent-amber-500 cursor-pointer"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                      <Archive size={15} className="text-amber-400" />
                      Paquete ZIP Completo (Excel + Carpeta de Fotos)
                    </span>
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-400 border border-purple-500/30">
                      ZIP
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 mt-1 leading-relaxed">
                    Descarga un archivo <span className="text-stone-300 font-mono">.zip</span> que incluye el archivo Excel y una carpeta con todos los archivos de fotos organizados con el SKU y nombre de cada producto.
                  </p>
                </div>
              </div>
            </div>

            {/* Filtros opcionales */}
            <div className="pt-2 border-t border-stone-800/80 space-y-2">
              <label className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider block">
                Filtros de Exportación
              </label>

              <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-4">
                <label className="flex items-center gap-2 text-xs text-stone-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={exportOnlyActive}
                    onChange={(e) => setExportOnlyActive(e.target.checked)}
                    disabled={isExporting}
                    className="accent-amber-500 rounded cursor-pointer"
                  />
                  <span>Solo productos activos ({products.filter(p => p.is_active !== false).length})</span>
                </label>

                {filterCategory !== "all" && (
                  <label className="flex items-center gap-2 text-xs text-stone-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={exportOnlySelectedCategory}
                      onChange={(e) => setExportOnlySelectedCategory(e.target.checked)}
                      disabled={isExporting}
                      className="accent-amber-500 rounded cursor-pointer"
                    />
                    <span className="truncate max-w-[200px]">
                      Solo categoría actual ({categories.find(c => c.id === filterCategory)?.name || "Filtrada"})
                    </span>
                  </label>
                )}
              </div>
            </div>

            {/* Barra de progreso si está descargando/empaquetando */}
            {isExporting && exportProgress && (
              <div className="p-3.5 rounded-xl bg-stone-950 border border-stone-800 space-y-2 animate-in fade-in">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-amber-400 font-semibold flex items-center gap-1.5">
                    <Loader2 size={13} className="animate-spin text-amber-500" />
                    {exportProgress.statusText}
                  </span>
                  <span className="text-stone-400 font-mono text-[11px]">
                    {exportProgress.current} / {exportProgress.total}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-stone-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-200"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((exportProgress.current / (exportProgress.total || 1)) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Botones de acción */}
            <div className="pt-3 border-t border-stone-800 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => setExportModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-stone-700 bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-40"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={handleExecuteExport}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black text-xs sm:text-sm font-black shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isExporting ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Procesando...</span>
                  </>
                ) : (
                  <>
                    <FileDown size={15} />
                    <span>
                      {exportMode === 'url_only' && "Descargar Excel (.xlsx)"}
                      {exportMode === 'embedded' && "Descargar Excel con Fotos"}
                      {exportMode === 'zip_package' && "Descargar Paquete ZIP"}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Input oculto para importación de catálogo (Excel o paquete ZIP con fotos) */}
      <input
        type="file"
        ref={fileInputRef}
        accept=".zip, .xlsx, .xls, .csv, application/zip, application/x-zip-compressed, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
        className="hidden"
        onChange={handleImportFileChange}
      />

      {/* Modal de Progreso y Resultado de Importación */}
      {importStatus.open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-stone-900 border border-stone-800 rounded-t-3xl sm:rounded-3xl p-4 sm:p-7 max-h-[92dvh] overflow-y-auto shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] space-y-4 relative animate-in zoom-in-95 duration-150">
            {/* Ambient Radial Top Glow */}
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-40 bg-gradient-to-b from-amber-500/15 via-transparent to-transparent rounded-full blur-2xl pointer-events-none" />

            <div className="flex items-center justify-between pb-3.5 border-b border-stone-800 relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shadow-lg shadow-amber-500/10">
                  <FileSpreadsheet size={22} />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/25 inline-block mb-1">
                    IMPORTACIÓN EXCEL
                  </span>
                  <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">Importar Catálogo de Productos</h3>
                  <p className="text-[11px] text-stone-400">Migración y carga masiva de productos</p>
                </div>
              </div>
              {!importStatus.loading && (
                <button
                  type="button"
                  onClick={() => setImportStatus((prev) => ({ ...prev, open: false }))}
                  className="w-9 h-9 rounded-full bg-stone-800/80 hover:bg-stone-700 text-stone-400 hover:text-white flex items-center justify-center cursor-pointer transition-colors border border-stone-700/60"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {importStatus.loading && (
              <div className="py-6 flex flex-col items-center justify-center text-center space-y-3">
                <Loader2 size={32} className="text-amber-500 animate-spin" />
                <div className="space-y-1">
                  <p className="text-xs font-bold text-white">
                    Importando productos ({importStatus.progress} de {importStatus.total})...
                  </p>
                  <p className="text-[11px] text-stone-400">
                    Procesando platos, precios y creando categorías faltantes...
                  </p>
                </div>
                {/* Barra de progreso */}
                <div className="w-full bg-stone-800 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-amber-500 h-2 rounded-full transition-all duration-200"
                    style={{
                      width: `${importStatus.total > 0 ? (importStatus.progress / importStatus.total) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {!importStatus.loading && importStatus.completed && (
              <div className="py-2 space-y-3">
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-start gap-2.5">
                  <CheckCircle2 size={18} className="text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-white font-bold mb-0.5">
                      ¡Importación completada con éxito!
                    </strong>
                    <span>
                      Se importaron correctamente <strong>{importStatus.successCount}</strong> productos a tu catálogo.
                    </span>
                    {importStatus.createdCategoriesCount > 0 && (
                      <span className="block mt-1 text-[11px] text-emerald-400/90">
                        Se detectaron y crearon automáticamente <strong>{importStatus.createdCategoriesCount}</strong> nuevas categorías en esta cuenta.
                      </span>
                    )}
                    {importStatus.errorCount > 0 && (
                      <span className="block mt-1 text-[11px] text-amber-400">
                        {importStatus.errorCount} filas fueron omitidas por no tener nombre válido o datos requeridos.
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setImportStatus((prev) => ({ ...prev, open: false }))}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs transition-colors cursor-pointer"
                  >
                    Entendido, ver productos
                  </button>
                </div>
              </div>
            )}

            {!importStatus.loading && importStatus.errorMessage && (
              <div className="py-2 space-y-3">
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-start gap-2.5">
                  <AlertCircle size={18} className="text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-white font-bold mb-0.5">
                      No se pudo completar la importación
                    </strong>
                    <span>{importStatus.errorMessage}</span>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setImportStatus((prev) => ({ ...prev, open: false }))}
                    className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
