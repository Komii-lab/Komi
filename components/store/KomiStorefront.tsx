"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  X,
  MapPin,
  Phone,
  Store,
  Check,
  ExternalLink,
  ArrowRight,
  Clock,
  Utensils,
  AlertCircle,
  AlertTriangle,
  BadgeCheck,
  Share2,
  Copy,
  Receipt,
  Bike,
  Banknote,
  Smartphone,
  Star,
  ChevronLeft,
  ChevronRight,
  Info,
  CheckCircle2,
  QrCode,
  Download,
  ChevronDown,
  FlaskConical,
  Sparkles,
} from "lucide-react";
import { Product } from "@/types";
import { useCartStore } from "@/lib/stores/cart";
import { shouldPausePolling, IDLE_TIMEOUTS } from "@/lib/hooks/usePollingGuard";
import { fetchProducts } from "@/lib/api/products";
import { getTenantBySlug } from "@/lib/tenant";
import { getDistrictsForProvince } from "@/lib/constants/peru-locations";
import { komiAlert } from "@/lib/stores/dialog";
import { shouldOptimizeImage } from "@/lib/image-utils";

interface KomiStorefrontProps {
  slug?: string;
}

export default function KomiStorefront({ slug = "demo" }: KomiStorefrontProps) {
  const tenant = useMemo(() => getTenantBySlug(slug), [slug]);

  const isQueBravazo = slug === "quebravazo" || (!slug && tenant.slug === "quebravazo");

  // Configuración de la tienda (leída desde localStorage, base de datos o defaults)
  const [storeConfig, setStoreConfig] = useState({
    name: tenant.name || (isQueBravazo ? "Que Bravazo! Restobar" : "Mi Restaurante"),
    slug: slug || (isQueBravazo ? "quebravazo" : ""),
    whatsapp: tenant.phone || "",
    address: tenant.address || "",
    description: "Catálogo digital interactivo con pedidos directos a WhatsApp y entrega rápida.",
    deliveryCost: 5.0,
    allowDelivery: true,
    allowTakeaway: true,
    yapeNumber: "",
    yapeHolder: tenant.name || "",
    isOpen: true,
    logo_url: tenant.logo_url || (isQueBravazo ? "/logo_que_bravazo.png" : ""),
    banner_url: tenant.banner_url || "/menú.webp",
    department: "Ica",
    province: "Pisco",
    district: "San Andrés",
    deliveryZones: "Todo San Andrés, Pisco Centro y Paracas",
    allowedDeliveryLocation: "Todo San Andrés, Pisco Centro y Paracas",
    allowedDistricts: ["San Andrés", "Pisco Centro"] as string[],
    facebookUrl: "",
    instagramUrl: "",
    tiktokUrl: "",
  });

  const [isStoreModuleActive, setIsStoreModuleActive] = useState<boolean | null>(null);
  const [isTestMode, setIsTestMode] = useState<boolean>(() => {
    const s = (slug || "").toLowerCase();
    return s.includes("prueba") || s.startsWith("demo") || s.includes("test");
  });
  const [supportPhone, setSupportPhone] = useState<string>("983495868");

  const loadStoreSettings = useCallback(() => {
    // 1. Carga inmediata desde localStorage aislada por tienda
    try {
      const savedRest = slug
        ? localStorage.getItem(`restaurant_settings_${slug}`) || (isQueBravazo ? localStorage.getItem("restaurant_settings") : null)
        : (isQueBravazo ? localStorage.getItem("restaurant_settings") : null);
      const savedStore = slug
        ? localStorage.getItem(`komi_store_settings_${slug}`) || (isQueBravazo ? localStorage.getItem("komi_store_settings") : null)
        : (isQueBravazo ? localStorage.getItem("komi_store_settings") : null);
      if (savedRest) {
        const r = JSON.parse(savedRest);
        if (!slug || !r.slug || r.slug === slug) {
          const hasLogo = r.logo_url !== undefined;
          const rLogo = hasLogo ? (r.logo_url || "") : "";
          setStoreConfig((prev) => {
            const nextLogo = hasLogo ? rLogo : prev.logo_url;
            const sanitizedLogo = (!isQueBravazo && String(nextLogo).toLowerCase().includes("1790382184144")) ? "" : nextLogo;
            return {
              ...prev,
              name: r.name || prev.name,
              address: r.address || prev.address,
              whatsapp: r.phone || prev.whatsapp,
              logo_url: sanitizedLogo,
              banner_url: r.banner_url || prev.banner_url,
              description: r.description || prev.description,
              department: r.department || prev.department,
              province: r.province || prev.province,
              district: r.district || prev.district,
              deliveryZones: r.deliveryZones || prev.deliveryZones,
              allowedDistricts: (r.allowedDistricts && Array.isArray(r.allowedDistricts)) ? r.allowedDistricts : prev.allowedDistricts,
            };
          });
        }
      }
      if (savedStore) {
        const parsed = JSON.parse(savedStore);
        if (!slug || !parsed.slug || parsed.slug === slug) {
          if (parsed.deliveryCost !== undefined) parsed.deliveryCost = Number(parsed.deliveryCost) || 0;
          if (parsed.is_test_account !== undefined) setIsTestMode(Boolean(parsed.is_test_account));
          if (!isQueBravazo && parsed.logo_url && String(parsed.logo_url).toLowerCase().includes("1790382184144")) {
            parsed.logo_url = "";
          }
          setStoreConfig((prev) => ({
            ...prev,
            ...parsed,
            allowedDistricts: (parsed.allowedDistricts && Array.isArray(parsed.allowedDistricts)) ? parsed.allowedDistricts : prev.allowedDistricts,
          }));
        }
      }
    } catch (e) {
      console.warn("Could not read local store settings", e);
    }

    // 2. Sincronización en tiempo real desde Supabase sin caché obsoleto
    const slugQuery = slug ? `&slug=${encodeURIComponent(slug)}` : "";
    Promise.all([
      fetch(`/api/admin/settings?key=komi_store_settings${slugQuery}`, { cache: "default" }).then((r) => r.json()).catch(() => ({})),
      fetch(`/api/admin/settings?key=restaurant_settings${slugQuery}`, { cache: "default" }).then((r) => r.json()).catch(() => ({})),
      fetch(`/api/admin/media${slug ? `?slug=${encodeURIComponent(slug)}` : ""}`, { cache: "default" }).then((r) => r.json()).catch(() => ({})),
      fetch(`/api/admin/modules/status?slug=${encodeURIComponent(slug || "quebravazo")}`, { cache: "default" }).then((r) => r.json()).catch(() => ({})),
    ])
      .then(([storeRes, restRes, mediaRes, moduleRes]) => {
        if (moduleRes?.ok) {
          if (moduleRes.has_online_store !== undefined) {
            setIsStoreModuleActive(Boolean(moduleRes.has_online_store));
          } else {
            setIsStoreModuleActive(true);
          }
          if (moduleRes.is_test_account !== undefined) {
            setIsTestMode(Boolean(moduleRes.is_test_account));
          }
          if (moduleRes.supportPhone) {
            setSupportPhone(String(moduleRes.supportPhone).replace(/\D/g, ""));
          }
        } else {
          setIsStoreModuleActive(true);
        }

        if (storeRes?.value?.is_test_account !== undefined) {
          setIsTestMode(Boolean(storeRes.value.is_test_account));
        }

        let merged: any = {};
        if (restRes?.value) {
          const r = restRes.value;
          merged = {
            ...merged,
            name: r.name,
            address: r.address,
            whatsapp: r.phone,
            department: r.department,
            province: r.province,
            district: r.district,
            deliveryZones: r.deliveryZones,
            allowedDistricts: r.allowedDistricts,
            allowedDeliveryLocation: r.allowedDeliveryLocation,
            logo_url: r.logo_url !== undefined ? (r.logo_url || "") : undefined,
            banner_url: r.banner_url,
            description: r.description,
          };
        }
        if (storeRes?.value) {
          const s = storeRes.value;
          merged = {
            ...merged,
            ...s,
            department: s.department || merged.department,
            province: s.province || merged.province,
            district: s.district || merged.district,
            deliveryZones: s.deliveryZones || merged.deliveryZones,
            allowedDistricts: s.allowedDistricts || merged.allowedDistricts,
            allowedDeliveryLocation: s.allowedDeliveryLocation || merged.allowedDeliveryLocation,
            logo_url: s.logo_url !== undefined ? (s.logo_url || "") : merged.logo_url,
          };
        }

        // Sanitizar logo contaminado para no-QueBravazo
        if (!isQueBravazo && merged.logo_url) {
          const l = String(merged.logo_url).toLowerCase();
          if (l.includes("1790382184144") || l.includes("logo_que_bravazo") || l.includes("que-bravazo-logo")) {
            merged.logo_url = "";
          }
        }

        // Si aún no hay logo o banner explícito, buscar en la galería multimedia SOLO para Que Bravazo
        if (isQueBravazo && mediaRes?.data && Array.isArray(mediaRes.data)) {
          const mediaLogo = mediaRes.data.find((m: any) => m.section === "logo" && m.is_active);
          const mediaHero = mediaRes.data.find(
            (m: any) => (m.section === "hero" || m.section === "background") && m.is_active
          );
          if (!merged.logo_url && mediaLogo?.url) {
            merged.logo_url = mediaLogo.url;
          }
          if (!merged.banner_url && mediaHero?.url) {
            merged.banner_url = mediaHero.url;
          }
        }

        setStoreConfig((prev) => {
          const next = { ...prev, ...merged };
          if (next.deliveryCost !== undefined) {
            next.deliveryCost = Number(next.deliveryCost) || 0;
          }
          try {
            if (slug) {
              localStorage.setItem(`komi_store_settings_${slug}`, JSON.stringify(next));
            } else {
              localStorage.setItem("komi_store_settings", JSON.stringify(next));
            }
          } catch {}
          return next;
        });
      })
      .catch((e) => console.warn("Could not fetch remote store settings", e));
  }, [slug, isQueBravazo]);

  useEffect(() => {
    loadStoreSettings();

    const handleSync = () => loadStoreSettings();
    window.addEventListener("komi_store_settings_updated", handleSync);
    window.addEventListener("storage", (e) => {
      if (
        e.key === "komi_store_settings_updated" ||
        e.key === `komi_store_settings_${slug}` ||
        e.key === "komi_store_settings"
      ) {
        handleSync();
      }
    });
    window.addEventListener("focus", handleSync);

    // Polling ligero cada 45 segundos: pausado en 2.º plano o si el visitante
    // lleva más de 5 min sin interactuar (ahorro de datos/egress).
    // Los cambios propios llegan al instante por eventos + focus.
    const interval = setInterval(() => {
      if (shouldPausePolling(IDLE_TIMEOUTS.storefront)) return;
      loadStoreSettings();
    }, 45000);

    return () => {
      window.removeEventListener("komi_store_settings_updated", handleSync);
      window.removeEventListener("focus", handleSync);
      clearInterval(interval);
    };
  }, [loadStoreSettings, slug]);

  // Carga de categorías para configuración de orden, táperes (+S/ 1.00) y KDS
  const [storeCategories, setStoreCategories] = useState<
    Array<{ id: string; name: string; slug: string; display_order?: number }>
  >([]);
  const [categoriesMap, setCategoriesMap] = useState<
    Record<string, { charges_taper: boolean; send_to_kitchen: boolean; name?: string; slug?: string }>
  >({});

  useEffect(() => {
    const parseCatData = (data: any[]) => {
      const map: Record<
        string,
        { charges_taper: boolean; send_to_kitchen: boolean; name?: string; slug?: string }
      > = {};
      data.forEach((c: any) => {
        const val = {
          charges_taper: c.charges_taper !== false,
          send_to_kitchen: c.send_to_kitchen !== false,
          name: c.name,
          slug: c.slug,
        };
        if (c.id) map[c.id] = val;
        if (c.slug) map[c.slug.toLowerCase().trim()] = val;
        if (c.name) map[c.name.toLowerCase().trim()] = val;
      });
      setCategoriesMap(map);
    };

    fetch(`/api/categories?slug=${encodeURIComponent(slug)}`, { cache: "default" })
      .then((r) => r.json())
      .then((res) => {
        if (res?.data && Array.isArray(res.data)) {
          setStoreCategories(res.data);
          parseCatData(res.data);
        }
      })
      .catch((e) => console.warn("Could not fetch categories in storefront:", e));
  }, [slug]);

  // Carga de productos aislada por restaurante
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  useEffect(() => {
    let isCancelled = false;
    setLoadingProducts(true);
    setProducts([]);
    fetchProducts(slug)
      .then((data) => {
        if (!isCancelled) {
          setProducts(data || []);
          setLoadingProducts(false);
        }
      })
      .catch((e) => {
        console.warn("Could not fetch products for storefront slug:", slug, e);
        if (!isCancelled) {
          setLoadingProducts(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [slug]);

  // Carrito
  const {
    items: cartItems,
    addItem,
    updateQuantity,
    clearCart,
    getTotal,
    getItemCount,
  } = useCartStore();

  // Estados de vista
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("TODOS");
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [selectedProductDetail, setSelectedProductDetail] = useState<Product | null>(null);
  const [detailQuantity, setDetailQuantity] = useState(1);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isAddonsExpanded, setIsAddonsExpanded] = useState(false);

  useEffect(() => {
    if (isCheckoutOpen) {
      loadStoreSettings();
    }
  }, [isCheckoutOpen, loadStoreSettings]);

  // Estados para Código QR
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [copiedInstagram, setCopiedInstagram] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [qrState, setQrState] = useState<{ slug: string; url: string } | null>(null);
  const qrDataUrl = qrState?.slug === slug ? qrState.url : "";

  useEffect(() => {
    if (!isQrModalOpen || typeof window === "undefined") return;
    let cancelled = false;
    const targetUrl = window.location.href;

    (async () => {
      try {
        const QRCode = (await import("qrcode")).default;
        const url = await QRCode.toDataURL(targetUrl, {
          width: 360,
          margin: 2,
          color: {
            dark: "#000000",
            light: "#ffffff",
          },
          errorCorrectionLevel: "M",
        });
        if (!cancelled) {
          setQrState({ slug, url });
        }
      } catch (err) {
        console.error("Error al generar código QR:", err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isQrModalOpen, slug]);

  // Formulario de Checkout
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryType, setDeliveryType] = useState<"delivery" | "retiro">("delivery");
  const [address, setAddress] = useState("");
  const [reference, setReference] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"yape" | "plin" | "efectivo" | "transferencia">("yape");
  const [cashAmount, setCashAmount] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<{ id: string; total: number } | null>(null);
  const [showDistrictsModal, setShowDistrictsModal] = useState(false);

  // Lista normalizada de todos los distritos permitidos
  const allAllowedDistricts = useMemo(() => {
    if (storeConfig.allowedDistricts && Array.isArray(storeConfig.allowedDistricts) && storeConfig.allowedDistricts.length > 0) {
      return storeConfig.allowedDistricts;
    }
    const customZone = storeConfig.deliveryZones?.trim();
    if (customZone && customZone.split(',').length > 3) {
      return customZone.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return [];
  }, [storeConfig]);

  // Ubicación de delivery y titular compacto de cobertura
  const effectiveDeliveryLocation = useMemo(() => {
    const customZone = storeConfig.deliveryZones?.trim();
    const isCustomZoneDump = customZone && customZone.split(',').length > 3;

    // 1. Si el dueño configuró un titular breve y limpio (ej: "Todo Lima Metropolitana (39 distritos)" o "Lima y alrededores")
    if (customZone && !isCustomZoneDump && customZone.length <= 55) {
      return customZone;
    }

    // 2. Si hay lista de distritos en allowedDistricts
    const districts = allAllowedDistricts;
    if (districts.length > 0) {
      if (districts.length === 1) return districts[0];
      if (districts.length <= 3) return districts.join(', ');
      if (districts.length >= 15) {
        return `Todo ${storeConfig.province || 'Lima Metropolitana'} (${districts.length} distritos)`;
      }
      return `${districts.slice(0, 3).join(', ')} y ${districts.length - 3} distritos más`;
    }

    // 3. Si deliveryZones era un dump de distritos concatenados por coma
    if (customZone && isCustomZoneDump) {
      const parts = customZone.split(',').map((s) => s.trim()).filter(Boolean);
      if (parts.length >= 15) {
        return `Todo ${storeConfig.province || 'Lima Metropolitana'} (${parts.length} distritos)`;
      }
      return `${parts.slice(0, 3).join(', ')} y ${parts.length - 3} distritos más`;
    }

    return (
      customZone ||
      storeConfig.allowedDeliveryLocation?.trim() ||
      (storeConfig.district && storeConfig.province
        ? `${storeConfig.district}, ${storeConfig.province}`
        : 'San Andrés, Pisco y alrededores')
    );
  }, [storeConfig, allAllowedDistricts]);

  const [selectedProvince, setSelectedProvince] = useState(storeConfig.province || "Pisco");
  const [selectedDistrict, setSelectedDistrict] = useState(storeConfig.district || "San Andrés");
  const [customSector, setCustomSector] = useState("");

  const districtOptions = useMemo(() => {
    if (storeConfig.allowedDistricts && Array.isArray(storeConfig.allowedDistricts) && storeConfig.allowedDistricts.length > 0) {
      return storeConfig.allowedDistricts;
    }
    const prov = selectedProvince || storeConfig.province || "Pisco";
    const dept = storeConfig.department || "Ica";
    const baseList = getDistrictsForProvince(dept, prov);
    const storeDist = storeConfig.district?.trim();
    const list = storeDist && !baseList.includes(storeDist) ? [storeDist, ...baseList] : (baseList.length > 0 ? baseList : ["San Andrés", "Pisco Centro", "Paracas"]);
    return list;
  }, [storeConfig.allowedDistricts, selectedProvince, storeConfig.province, storeConfig.department, storeConfig.district]);

  useEffect(() => {
    if (storeConfig.province) {
      setSelectedProvince(storeConfig.province);
    }
    if (districtOptions.length > 0 && !districtOptions.includes(selectedDistrict)) {
      setSelectedDistrict(districtOptions[0]);
    } else if (storeConfig.district && districtOptions.includes(storeConfig.district)) {
      setSelectedDistrict(storeConfig.district);
    }
  }, [storeConfig.province, storeConfig.district, districtOptions]);

  // Determina si un producto / ítem de carrito debe cobrar táper (+S/ 1.00)
  const isProductChargingTaper = (item: {
    id?: string;
    category?: string;
    category_id?: string;
    category_slug?: string;
    charges_taper?: boolean;
    title?: string;
  }) => {
    // 1. Si el producto o ítem ya trae charges_taper explícito del backend
    if (item.charges_taper !== undefined && item.charges_taper !== null) {
      return Boolean(item.charges_taper);
    }

    // 2. Buscar producto en el catálogo para asegurar campos de categoría y flags
    const fullProd = products.find((p) => p.id === item.id);
    if (fullProd?.charges_taper !== undefined && fullProd?.charges_taper !== null) {
      return Boolean(fullProd.charges_taper);
    }

    const catId = item.category_id || fullProd?.category_id || "";
    const catSlug = (item.category_slug || fullProd?.category_slug || "").toLowerCase().trim();
    const catName = (item.category || fullProd?.category || "").toLowerCase().trim();

    // 3. Comprobar en el mapa de configuración de categorías por id, slug o nombre
    const config =
      (catId ? categoriesMap[catId] : undefined) ||
      (catSlug ? categoriesMap[catSlug] : undefined) ||
      (catName ? categoriesMap[catName] : undefined);

    if (config !== undefined && config.charges_taper !== undefined) {
      return Boolean(config.charges_taper);
    }

    // 4. Heurística de respaldo: bebidas, adicionales y salsas exentas; platos principales cobran táper
    const titleText = (item.title || fullProd?.title || "").toLowerCase();
    const checkText = `${catSlug} ${catName} ${titleText}`;
    const isBeverage = /bebida|gaseosa|refresco|cerveza|trago|coctel|jugo|agua|vino/i.test(checkText);
    const isAddonOrSauce = /adicional|salsa|extra|crema|topping|guarnici[oó]n/i.test(checkText);
    if (isBeverage || isAddonOrSauce) return false;
    return !isBeverage;
  };

  // Cálculo de Táperes / Envases según categorías
  const { taperCost, taperItemCount } = useMemo(() => {
    let count = 0;
    for (const item of cartItems) {
      if (isProductChargingTaper(item)) {
        count += item.quantity;
      }
    }
    return {
      taperItemCount: count,
      taperCost: count * 1.0, // S/ 1.00 por táper/envase
    };
  }, [cartItems, categoriesMap, products]);

  // Lista de adicionales y salsas disponibles para compra o selección con check
  const availableAddons = useMemo(() => {
    return products.filter((p) => {
      if (p.is_active === false) return false;
      if (p.is_addon !== undefined) return Boolean(p.is_addon);
      const cat = (p.category || "").toLowerCase().trim();
      const title = (p.title || "").toLowerCase().trim();
      return (
        cat === "adicionales" ||
        cat === "salsas adicionales" ||
        cat === "salsas" ||
        cat === "extras" ||
        title.startsWith("adicional ") ||
        title.startsWith("salsa adicional")
      );
    });
  }, [products]);

  // Total de unidades de adicionales actualmente en el carrito
  const selectedAddonsCount = useMemo(() => {
    return cartItems
      .filter((ci) => availableAddons.some((addon) => addon.id === ci.id))
      .reduce((acc, curr) => acc + curr.quantity, 0);
  }, [cartItems, availableAddons]);

  // Extracción de categorías ordenadas según la configuración del menú / administración
  const categories = useMemo(() => {
    // 1. Identificar las categorías reales presentes en los productos
    const productCategoryNames = new Set<string>();
    products.forEach((p) => {
      if (p.category) {
        productCategoryNames.add(p.category.trim());
      }
    });

    const orderedList: string[] = [];

    // 2. Si hay categorías configuradas en el sistema, respetar su display_order
    if (storeCategories.length > 0) {
      storeCategories.forEach((sc) => {
        const match = Array.from(productCategoryNames).find(
          (catName) => catName.toLowerCase() === (sc.name || "").toLowerCase().trim()
        );
        if (match && !orderedList.includes(match)) {
          orderedList.push(match);
        }
      });
    }

    // 3. Añadir categorías de productos que no estén explícitamente en storeCategories
    productCategoryNames.forEach((catName) => {
      if (!orderedList.includes(catName)) {
        orderedList.push(catName);
      }
    });

    return ["TODOS", ...orderedList];
  }, [products, storeCategories]);

  // Referencia y estados para el desplazamiento horizontal de categorías (Desktop, Tablet y Móvil)
  const categoryNavRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isDraggingCategory, setIsDraggingCategory] = useState(false);
  const [dragStartX, setDragStartX] = useState(0);
  const [dragStartScrollLeft, setDragStartScrollLeft] = useState(0);

  const checkCategoryScroll = useCallback(() => {
    const el = categoryNavRef.current;
    if (!el) return;
    const hasOverflow = el.scrollWidth > el.clientWidth + 2;
    setCanScrollLeft(el.scrollLeft > 6);
    setCanScrollRight(hasOverflow && el.scrollLeft < el.scrollWidth - el.clientWidth - 6);
  }, []);

  useEffect(() => {
    checkCategoryScroll();
    const el = categoryNavRef.current;
    if (!el) return;

    el.addEventListener("scroll", checkCategoryScroll, { passive: true });
    window.addEventListener("resize", checkCategoryScroll);

    const timer = setTimeout(checkCategoryScroll, 120);

    return () => {
      el.removeEventListener("scroll", checkCategoryScroll);
      window.removeEventListener("resize", checkCategoryScroll);
      clearTimeout(timer);
    };
  }, [checkCategoryScroll, categories]);

  const scrollCategories = (direction: "left" | "right") => {
    const el = categoryNavRef.current;
    if (!el) return;
    const offset = direction === "left" ? -280 : 280;
    el.scrollBy({ left: offset, behavior: "smooth" });
  };

  // Permite scroll horizontal con rueda vertical del mouse en computadoras
  const handleCategoryWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = categoryNavRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      el.scrollLeft += e.deltaY;
    }
  };

  // Arrastre con clic sostenido (Click & Drag) en Desktop y Tablet
  const handleCategoryMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = categoryNavRef.current;
    if (!el) return;
    setIsDraggingCategory(true);
    setDragStartX(e.pageX - el.offsetLeft);
    setDragStartScrollLeft(el.scrollLeft);
  };

  const handleCategoryMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDraggingCategory) return;
    const el = categoryNavRef.current;
    if (!el) return;
    e.preventDefault();
    const x = e.pageX - el.offsetLeft;
    const walk = (x - dragStartX) * 1.5;
    el.scrollLeft = dragStartScrollLeft - walk;
  };

  const handleCategoryMouseUpOrLeave = () => {
    setIsDraggingCategory(false);
  };

  // Auto-centrar categoría seleccionada
  const handleCategorySelect = (cat: string, e?: React.MouseEvent<HTMLButtonElement>) => {
    setSelectedCategory(cat);
    if (e?.currentTarget) {
      e.currentTarget.scrollIntoView({
        behavior: "smooth",
        inline: "center",
        block: "nearest",
      });
    }
  };

  // Filtrado de productos
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedCategory !== "TODOS" && p.category !== selectedCategory) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = (p.title || "").toLowerCase().includes(q);
        const matchDesc = (p.description || "").toLowerCase().includes(q);
        const matchCat = (p.category || "").toLowerCase().includes(q);
        return matchTitle || matchDesc || matchCat;
      }
      return true;
    });
  }, [products, selectedCategory, searchQuery]);

  // Agrupación por categorías cuando se selecciona TODOS (respetando el orden configurado)
  const groupedProducts = useMemo(() => {
    if (selectedCategory !== "TODOS" || searchQuery.trim()) {
      return null;
    }
    const catList = categories.filter((c) => c !== "TODOS");
    const groups: Record<string, Product[]> = {};

    catList.forEach((c) => {
      groups[c] = [];
    });

    products.forEach((p) => {
      const cat = p.category || "Otros";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(p);
    });

    // Devolver en el orden exacto de las categorías configuradas
    const orderedGroups: Record<string, Product[]> = {};
    catList.forEach((c) => {
      if (groups[c] && groups[c].length > 0) {
        orderedGroups[c] = groups[c];
      }
    });

    // Añadir cualquier categoría residual que no estuviera en la lista
    Object.keys(groups).forEach((c) => {
      if (!orderedGroups[c] && groups[c].length > 0) {
        orderedGroups[c] = groups[c];
      }
    });

    return orderedGroups;
  }, [products, selectedCategory, searchQuery, categories]);

  // Totales
  const subtotal = getTotal();
  const deliveryFee = deliveryType === "delivery" ? (Number(storeConfig.deliveryCost) || 0) : 0;
  const finalTotal = subtotal + deliveryFee + taperCost;

  // Productos no aptos para delivery a domicilio (Solo consumo en salón/local)
  const localOnlyItemsInCart = useMemo(() => {
    return cartItems.filter((i) => i.available_for_delivery === false);
  }, [cartItems]);

  // Copiar link de tienda
  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  useEffect(() => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      setCanNativeShare(true);
    }
  }, []);

  const normalizeSocialUrl = (raw: string, platform: "facebook" | "instagram" | "tiktok") => {
    const val = (raw || "").trim();
    if (!val) return "";
    if (/^https?:\/\//i.test(val)) return val;
    const clean = val.replace(/^@/, "").replace(/^\/+/, "");
    if (platform === "instagram") return `https://www.instagram.com/${clean}`;
    if (platform === "tiktok") return `https://www.tiktok.com/@${clean}`;
    return `https://www.facebook.com/${clean}`;
  };

  const whatsappSocialHref = useMemo(() => {
    const digits = (storeConfig.whatsapp || "").replace(/\D/g, "");
    if (!digits) return "";
    const normalized = digits.length === 9 && digits.startsWith("9") ? `51${digits}` : digits;
    const msg = `Hola ${storeConfig.name}, vengo de su tienda online y quisiera hacer una consulta.`;
    return `https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`;
  }, [storeConfig.whatsapp, storeConfig.name]);

  const facebookSocialHref = useMemo(
    () => normalizeSocialUrl(storeConfig.facebookUrl, "facebook"),
    [storeConfig.facebookUrl]
  );

  const instagramSocialHref = useMemo(
    () => normalizeSocialUrl(storeConfig.instagramUrl, "instagram"),
    [storeConfig.instagramUrl]
  );

  const tiktokSocialHref = useMemo(
    () => normalizeSocialUrl(storeConfig.tiktokUrl, "tiktok"),
    [storeConfig.tiktokUrl]
  );

  const handleNativeShare = async () => {
    if (typeof window === "undefined" || !navigator.share) return;
    try {
      await navigator.share({
        title: storeConfig.name,
        text: `¡Mira la carta digital de ${storeConfig.name}! Haz tu pedido aquí:`,
        url: window.location.href,
      });
    } catch {
      // Usuario canceló o no soportado
    }
  };

  const handleShareInstagram = () => {
    if (typeof window === "undefined") return;
    const shareText = `¡Mira la carta digital de ${storeConfig.name}! ${window.location.href}`;
    navigator.clipboard.writeText(shareText);
    setCopiedInstagram(true);
    setTimeout(() => setCopiedInstagram(false), 3000);
  };

  const getProductCartQty = (productId: string) => {
    const item = cartItems.find((i) => i.id === productId);
    return item ? item.quantity : 0;
  };

  // Enviar pedido a WhatsApp
  const handleSendWhatsAppOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeConfig.isOpen) {
      await komiAlert({
        title: "Establecimiento en pausa",
        message: "El establecimiento se encuentra en pausa temporal y no está aceptando pedidos online en este momento. Por favor comunícate directamente por teléfono o intenta más tarde.",
        type: "warning",
        badge: "TIENDA EN PAUSA",
      });
      return;
    }
    if (cartItems.length === 0) return;

    if (!customerName.trim()) {
      await komiAlert({
        title: "Nombre requerido",
        message: "Por favor ingresa tu nombre completo para identificar tu pedido al recibirlo.",
        type: "warning",
        badge: "CAMPO OBLIGATORIO",
        confirmText: "Completar nombre",
      });
      return;
    }

    if (deliveryType === "delivery" && !address.trim()) {
      await komiAlert({
        title: "Dirección requerida",
        message: "Por favor indícanos tu calle, número o punto de entrega para el motorizado de delivery.",
        type: "warning",
        badge: "MODALIDAD DELIVERY",
        confirmText: "Ingresar dirección",
      });
      return;
    }

    if (deliveryType === "delivery" && localOnlyItemsInCart.length > 0) {
      const titles = localOnlyItemsInCart.map((i) => `"${i.title}"`).join(", ");
      await komiAlert({
        title: "Solo disponible en local",
        message: `Tu orden incluye ${titles}, que solo está disponible para consumo presencial dentro del local o retiro en tienda y no se puede enviar por delivery a domicilio.\n\nPuedes cambiar la modalidad a "Retiro en Local" o retirar dichos productos para continuar con entrega a domicilio.`,
        type: "warning",
        badge: "SOLO CONSUMO LOCAL",
        confirmText: "Cambiar a Retiro en Local",
      });
      setDeliveryType("retiro");
      return;
    }

    const chosenDistrict = selectedDistrict === "Otro sector / Zona" && customSector.trim()
      ? customSector.trim()
      : (selectedDistrict || storeConfig.district || "San Andrés");
    const chosenProvince = selectedProvince || storeConfig.province || "Pisco";

    setIsSubmitting(true);

    try {
      // 1. Guardar en Base de Datos de Komi (aparece en POS, KDS y Pedidos)
      const orderPayload = {
        customer: {
          name: customerName.trim(),
          phone: customerPhone.trim(),
          address:
            deliveryType === "delivery"
              ? `${address.trim()} (${chosenDistrict}, ${chosenProvince})${reference ? ` - Ref: ${reference.trim()}` : ""}`
              : "Retiro en local",
        },
        type: deliveryType === "delivery" ? "DELIVERY" : "LLEVAR",
        tableNumber: deliveryType === "delivery" ? "Delivery Web" : "Retiro Web",
        items: cartItems.map((i) => ({
          id: i.id,
          title: i.title,
          price: i.price,
          quantity: i.quantity,
          notes: i.notes || "",
          charges_taper: isProductChargingTaper(i),
        })),
        subtotal,
        takeaway_charge: taperCost,
        taperCost,
        deliveryCost: deliveryFee,
        total: finalTotal,
        paymentMethod: paymentMethod.toUpperCase(),
        notes: [
          deliveryType === "delivery" ? `Zona: ${chosenDistrict}, ${chosenProvince}` : "",
          taperCost > 0 ? `Empaque/Táper: S/ ${taperCost.toFixed(2)} (${taperItemCount} un.)` : "",
          deliveryType === "delivery" && deliveryFee > 0 ? `Delivery ref: S/ ${deliveryFee.toFixed(2)}` : "",
          paymentMethod === "efectivo" && cashAmount ? `Paga con: S/ ${cashAmount}` : "",
          orderNotes ? `Notas: ${orderNotes}` : "",
        ]
          .filter(Boolean)
          .join(" | "),
      };

      const targetSlug = slug || storeConfig.slug || "quebravazo";
      const res = await fetch(`/api/orders?slug=${encodeURIComponent(targetSlug)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-restaurant-id": targetSlug,
        },
        body: JSON.stringify(orderPayload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.subscription_blocked) {
        await komiAlert({
          title: data?.subscription_blocked ? "Tienda temporalmente pausada" : "No se pudo registrar el pedido",
          message: data?.error || "El restaurante no puede recibir pedidos en este momento. Intenta nuevamente más tarde.",
          type: "danger",
          badge: data?.subscription_blocked ? "SUSCRIPCIÓN INACTIVA" : "ERROR",
        });
        return;
      }

      const orderId = data.orderId || `KM-${Date.now().toString().slice(-4)}`;

      // Notificar a pestañas abiertas del restaurante (Mesas / POS / Cocina)
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("komi_new_order_created", String(Date.now()));
          window.dispatchEvent(new Event("komi_new_order_created"));
        } catch {}
      }

      // 2. Formato de mensaje WhatsApp estructurado y profesional (Demo vs Real)
      let messageText = "";
      let targetWhatsAppPhone = "";

      if (isTestMode) {
        // Formato para TIENDA DEMO / PRUEBA enviado a Soporte de Komi
        const cleanSupport = (supportPhone || "983495868").replace(/\D/g, "") || "983495868";
        targetWhatsAppPhone = cleanSupport.startsWith("51") ? cleanSupport : `51${cleanSupport}`;

        const lines: string[] = [];
        lines.push(`*¡Hola Equipo Komi!*`);
        lines.push(`Acabo de probar la *Tienda Online Demo* de *"${storeConfig.name}"* y ¡me encantó la experiencia de compra! `);
        lines.push(``);
        lines.push(`*SIMULACIÓN DE PEDIDO (#KM-${orderId})*`);
        lines.push(`─────────────────────────────`);
        lines.push(`*PLATOS QUE SELECCIONÉ:*`);

        cartItems.forEach((item) => {
          const itemSub = (item.price * item.quantity).toFixed(2);
          const hasTaper = isProductChargingTaper(item);
          lines.push(`• *${item.quantity}x* ${item.title} — S/ ${itemSub}${hasTaper ? `_(+S/ 1.00 táper c/u)_` : ""}`);
          if (item.notes) {
            lines.push(`   ↳ _Nota: ${item.notes}_`);
          }
        });

        lines.push(`─────────────────────────────`);
        lines.push(`*Subtotal platos:* S/ ${subtotal.toFixed(2)}`);
        if (taperCost > 0) {
          lines.push(`*Envases / Táperes (${taperItemCount}):* S/ ${taperCost.toFixed(2)}`);
        }
        lines.push(`*Modalidad simulada:* ${deliveryType === "delivery" ? `Delivery (${chosenDistrict})` : "Retiro en Tienda"}`);
        lines.push(`*TOTAL SIMULADO: S/ ${finalTotal.toFixed(2)}*`);
        lines.push(``);

        lines.push(`*MIS DATOS DE CONTACTO:*`);
        lines.push(`• *Nombre:* ${customerName.trim()}`);
        if (customerPhone.trim()) lines.push(`• *Celular:* ${customerPhone.trim()}`);
        if (deliveryType === "delivery") {
          lines.push(`• *Ubicación:* ${chosenDistrict}, ${chosenProvince}`);
          if (address.trim()) lines.push(`• *Dirección:* ${address.trim()}`);
        }
        if (orderNotes.trim()) {
          lines.push(`• *Comentarios:* "${orderNotes.trim()}"`);
        }
        lines.push(``);

        lines.push(`*CONSULTA COMERCIAL:*`);
        lines.push(`Me gustaría que me asesoren para tener una *Tienda Online con Sistema Komi* para mi propio restaurante/negocio. ¿Podrían brindarme información y precios de los planes disponibles? `);
        lines.push(``);
        lines.push(`_Enviado desde la versión demo de Komi (${typeof window !== "undefined" ? window.location.host : "komi.app"}/t/${slug})_`);

        messageText = lines.join("\n");
      } else {
        // Formato MEJORADO Y PERSONALIZADO para TIENDA REAL
        const cleanPhone = (storeConfig.whatsapp || "").replace(/\D/g, "");
        targetWhatsAppPhone = cleanPhone.startsWith("51") ? cleanPhone : `51${cleanPhone}`;

        const paymentTitle =
          paymentMethod === "yape" ? `YAPE (${storeConfig.yapeNumber || cleanPhone})` :
          paymentMethod === "plin" ? "PLIN" :
          paymentMethod === "transferencia" ? "TRANSFERENCIA BANCARIA" : "EFECTIVO (CONTRA ENTREGA)";

        const now = new Date();
        const dateStr = now.toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" });
        const timeStr = now.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", hour12: true });

        const lines: string[] = [];
        lines.push(`*¡NUEVO PEDIDO RECIBIDO! — ${storeConfig.name.toUpperCase()}*`);
        lines.push(`─────────────────────────────`);
        lines.push(`*ORDEN #${orderId}*`);
        lines.push(`*Fecha:* ${dateStr} • ${timeStr}`);
        lines.push(`*Modalidad:* ${deliveryType === "delivery" ? "ENTREGA A DOMICILIO (Delivery)" : "RETIRO EN LOCAL / TIENDA"}`);
        lines.push(`─────────────────────────────`);
        lines.push(`*DETALLE DEL PEDIDO:*`);

        cartItems.forEach((item) => {
          const itemSub = (item.price * item.quantity).toFixed(2);
          const hasTaper = isProductChargingTaper(item);
          lines.push(`• *${item.quantity}x* ${item.title} — S/ ${itemSub}${hasTaper ? `_(+S/ 1.00 táper c/u)_` : ""}`);
          if (item.notes) {
            lines.push(`   ↳ _Nota: ${item.notes}_`);
          }
        });

        lines.push(`─────────────────────────────`);
        lines.push(`*RESUMEN DE LA CUENTA:*`);
        lines.push(`• Subtotal de platos: S/ ${subtotal.toFixed(2)}`);
        if (taperCost > 0) {
          lines.push(`• Empaques / Táperes (${taperItemCount}): S/ ${taperCost.toFixed(2)}`);
        }
        if (deliveryType === "delivery") {
          lines.push(`• Costo de envío: ${deliveryFee > 0 ? `S/ ${deliveryFee.toFixed(2)}` : "A coordinar / Gratis"}`);
        }
        lines.push(`*TOTAL A PAGAR: S/ ${finalTotal.toFixed(2)}*`);
        lines.push(``);

        lines.push(`*MÉTODO DE PAGO:* ${paymentTitle}`);
        if (paymentMethod === "efectivo" && cashAmount.trim()) {
          const cashVal = parseFloat(cashAmount) || 0;
          const changeVal = cashVal > finalTotal ? (cashVal - finalTotal).toFixed(2) : "0.00";
          lines.push(`*Paga con billete de:* S/ ${cashAmount.trim()} _(Llevar vuelto de S/ ${changeVal})_`);
        }
        lines.push(``);

        lines.push(`*DATOS DE ENTREGA DEL CLIENTE:*`);
        lines.push(`*Cliente:* ${customerName.trim()}`);
        if (customerPhone.trim()) lines.push(`*WhatsApp:* ${customerPhone.trim()}`);

        if (deliveryType === "delivery") {
          lines.push(`*Provincia:* ${chosenProvince}`);
          lines.push(`*Distrito / Sector:* ${chosenDistrict}`);
          lines.push(`*Dirección:* ${address.trim()}`);
          if (reference.trim()) lines.push(`*Referencia:* ${reference.trim()}`);
          lines.push(`_*Nota: El monto final de delivery se confirma según la distancia exacta._`);
        } else {
          lines.push(`*Punto de Retiro:* En local (${storeConfig.address || "Dirección principal"})`);
        }

        if (orderNotes.trim()) {
          lines.push(``);
          lines.push(`*INDICACIONES ESPECIALES:*`);
          lines.push(`"${orderNotes.trim()}"`);
        }

        lines.push(``);
        lines.push(`─────────────────────────────`);
        lines.push(`_Pedido generado automáticamente desde la Carta Digital de ${storeConfig.name}_`);

        messageText = lines.join("\n");
      }

      const waUrl = `https://wa.me/${targetWhatsAppPhone}?text=${encodeURIComponent(messageText)}`;

      // 3. Abrir WhatsApp
      window.open(waUrl, "_blank");

      // 4. Limpiar carrito y mostrar modal de éxito
      clearCart();
      setCompletedOrder({ id: orderId, total: finalTotal });
      setIsCheckoutOpen(false);
    } catch (err) {
      console.error("Error creating order:", err);
      await komiAlert({
        title: "Error al procesar pedido",
        message: "Hubo un inconveniente temporal de conexión al procesar el pedido. Por favor intenta de nuevo.",
        type: "danger",
        badge: "ERROR DE CONEXIÓN",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Si el módulo de tienda online está desactivado para este negocio
  if (isStoreModuleActive === false) {
    return (
      <div className="min-h-screen bg-stone-950 text-white flex flex-col items-center justify-center p-6 text-center select-none">
        <div className="max-w-md w-full bg-stone-900/80 border border-stone-800 rounded-3xl p-8 shadow-2xl space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
            <Store size={32} />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-black text-white">{storeConfig.name || "Restaurante"}</h1>
            <p className="text-sm font-bold text-amber-400">Tienda Online no disponible</p>
            <p className="text-xs text-stone-400 leading-relaxed">
              Este establecimiento no tiene habilitada la tienda online en este momento.
              Para consultar la carta o realizar pedidos, por favor comunícate directamente con el establecimiento.
            </p>
          </div>

          {(storeConfig.whatsapp || tenant.phone) && (
            <div className="pt-2">
              <a
                href={`https://wa.me/51${(storeConfig.whatsapp || tenant.phone || "").replace(/\D/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs transition shadow-lg shadow-emerald-600/30 cursor-pointer"
              >
                <Image
                  src="/Wspicono.png"
                  alt="WhatsApp"
                  width={20}
                  height={20}
                  className="w-5 h-5 object-contain shrink-0"
                />
                <span>Contactar por WhatsApp</span>
              </a>
            </div>
          )}

          {storeConfig.address && (
            <p className="text-[11px] text-stone-500 flex items-center justify-center gap-1.5 pt-1">
              <MapPin size={13} className="text-amber-500" />
              <span>{storeConfig.address}</span>
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex flex-col font-sans selection:bg-amber-500 selection:text-black antialiased">
      {/* 1. TOP BAR ULTRA LIMPIA (Branding Tienda + Buscador Compacto + Compartir + Carrito) */}
      <header className="sticky top-0 z-40 bg-stone-950/90 backdrop-blur-xl border-b border-stone-800/80 px-3 sm:px-4 py-2.5">
        <div className="w-full max-w-[1680px] mx-auto px-1 sm:px-3 lg:px-6 flex items-center justify-between gap-3">
          {/* Logo y Nombre Tienda */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl overflow-hidden bg-stone-900 border border-stone-800 flex items-center justify-center shrink-0 relative shadow-sm">
              {storeConfig.logo_url ? (
                <Image
                  src={storeConfig.logo_url}
                  alt={storeConfig.name}
                  fill
                  sizes="36px"
                  className="object-contain p-0.5"
                  unoptimized={!shouldOptimizeImage(storeConfig.logo_url)}
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-black font-black text-sm">
                  {storeConfig.name?.charAt(0) || "K"}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white tracking-tight truncate leading-tight">
                {storeConfig.name}
              </h2>
              <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium leading-none ${storeConfig.isOpen ? "text-emerald-400" : "text-amber-400"}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${storeConfig.isOpen ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
                {storeConfig.isOpen ? "Abierto • Pedidos por WhatsApp" : "Pausado temporalmente"}
              </span>
            </div>
          </div>

          {/* Buscador Compacto en Header (Desktop / Tablet) */}
          <div className="hidden md:block w-56 lg:w-72 xl:w-80 shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" size={14} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar platos, bebidas..."
                className="w-full pl-8 pr-7 py-1.5 bg-stone-900/90 border border-stone-800 focus:border-amber-500/70 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Limpiar búsqueda"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white p-0.5 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Acciones de Cabecera */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Botón Código QR */}
            <button
              type="button"
              onClick={() => setIsQrModalOpen(true)}
              title="Ver o descargar código QR de la tienda"
              className="p-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-800 transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
            >
              <QrCode size={14} className="text-amber-400" />
              <span className="hidden sm:inline text-[11px]">Código QR</span>
            </button>

            {/* Botón Compartir */}
            <button
              type="button"
              onClick={() => setIsShareModalOpen(true)}
              title="Compartir tienda en redes sociales"
              className="p-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-800 transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
            >
              <Share2 size={14} className="text-emerald-400" />
              <span className="hidden sm:inline text-[11px]">Compartir</span>
            </button>

            {/* Carrito Icono */}
            <button
              type="button"
              onClick={() => setIsCheckoutOpen(true)}
              className="relative p-2 rounded-xl bg-amber-500/15 hover:bg-amber-500 text-amber-400 hover:text-black border border-amber-500/30 transition-all cursor-pointer shadow-sm"
              title="Ver Carrito"
            >
              <ShoppingCart size={17} />
              {getItemCount() > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-emerald-500 text-white font-extrabold text-[10px] w-5 h-5 rounded-full flex items-center justify-center shadow-md animate-in zoom-in">
                  {getItemCount()}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Banner de Tienda de Demostración (Modo Prueba) */}
      {isTestMode && (
        <div className="bg-gradient-to-r from-purple-950 via-purple-900/60 to-purple-950 border-b border-purple-500/40 px-4 py-2.5 text-center text-xs text-purple-200 flex items-center justify-center gap-2 shadow-sm flex-wrap">
          <FlaskConical size={15} className="text-purple-400 shrink-0 animate-bounce" />
          <span>
            <strong className="text-white uppercase tracking-wide bg-purple-500/30 px-2 py-0.5 rounded text-[10px] mr-1.5 border border-purple-500/40 font-black">
              TIENDA DEMO
            </strong>
            Estás explorando una carta digital de demostración. Puedes probar el flujo de compra y tus pedidos de muestra se enviarán a nuestro WhatsApp de soporte para brindarte asesoría.
          </span>
        </div>
      )}

      {/* Banner de Aviso si la tienda está pausada */}
      {!storeConfig.isOpen && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2.5 text-center text-xs font-bold text-amber-300 flex items-center justify-center gap-2">
          <Clock size={15} className="text-amber-400 shrink-0" />
          <span>Tienda Pausada Temporalmente: En este momento el establecimiento no está recibiendo pedidos online.</span>
        </div>
      )}

      {/* 2. COVER / BRAND HERO SPLIT (Fondo completo + Datos en la mitad izquierda) */}
      <section className="relative overflow-hidden bg-stone-950 border-b border-stone-800/80">
        {/* Imagen de Portada cubriendo todo el fondo */}
        <div className="absolute inset-0 bg-stone-900">
          <Image
            src={storeConfig.banner_url || "/Fondo restaurante.png"}
            alt="Cover"
            fill
            sizes="100vw"
            className="object-cover object-center opacity-85"
            priority
            unoptimized={!shouldOptimizeImage(storeConfig.banner_url)}
          />
          {/* Gradiente lateral: oscuro a la izquierda para lectura, transparente a la derecha para lucir la foto */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0b0d14] via-[#0b0d14]/90 md:via-[#0b0d14]/75 to-[#0b0d14]/20" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0d14] via-transparent to-[#0b0d14]/35" />
        </div>

        {/* Contenido distribuido en todo el ancho en desktop y apilado limpio en móvil */}
        <div className="w-full max-w-[1680px] mx-auto px-3 sm:px-5 lg:px-8 py-5 sm:py-7 lg:py-9 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            {/* Logo + Nombre + Verificado + Descripción */}
            <div className="flex items-center gap-3.5 sm:gap-4 lg:max-w-2xl">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-stone-900/95 overflow-hidden flex items-center justify-center shadow-2xl border-2 border-white/15 shrink-0 relative">
                {storeConfig.logo_url ? (
                  <Image
                    src={storeConfig.logo_url}
                    alt={storeConfig.name}
                    fill
                    sizes="(max-width: 640px) 64px, 80px"
                    className="object-contain p-1.5 bg-black/40"
                    priority
                    unoptimized={!shouldOptimizeImage(storeConfig.logo_url)}
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-black font-black text-2xl sm:text-3xl">
                    {storeConfig.name?.charAt(0) || "K"}
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-white tracking-tight leading-tight">
                    {storeConfig.name}
                  </h1>
                  {isTestMode ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-purple-500/25 text-purple-300 border border-purple-500/40">
                      <FlaskConical size={12} className="text-purple-400 animate-pulse" />
                      Tienda Demo
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      <BadgeCheck size={12} />
                      Verificado
                    </span>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-stone-300/90 mt-1 line-clamp-2 leading-relaxed">
                  {storeConfig.description}
                </p>
              </div>
            </div>

            {/* Métricas / Dirección / Delivery / Redes */}
            <div className="flex items-center gap-2 sm:gap-2.5 text-xs text-stone-200 flex-wrap lg:justify-end lg:max-w-xl">
              <span className="inline-flex items-center gap-1.5 bg-stone-900/85 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-white/10 text-[11px] sm:text-xs">
                <Star size={12} className="text-amber-400 fill-amber-400" />
                <span className="font-bold text-white">4.9</span>
                <span className="text-stone-400">(120+ pedidos)</span>
              </span>

              <span className="inline-flex items-center gap-1.5 bg-stone-900/85 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-white/10 text-[11px] sm:text-xs">
                <Bike size={13} className="text-amber-400" />
                <span>Delivery S/ {(Number(storeConfig.deliveryCost) || 0).toFixed(2)}</span>
              </span>

              <span className="inline-flex items-center gap-1.5 bg-stone-900/85 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-white/10 text-[11px] sm:text-xs">
                <Clock size={12} className="text-stone-400" />
                <span>25 - 40 min</span>
              </span>

              <button
                type="button"
                onClick={() => allAllowedDistricts.length > 3 && setShowDistrictsModal(true)}
                className={`inline-flex items-center gap-1.5 bg-amber-500/15 backdrop-blur-md border border-amber-500/30 px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs text-amber-300 font-bold ${
                  allAllowedDistricts.length > 3 ? "cursor-pointer hover:bg-amber-500/25 transition-colors" : ""
                }`}
                title={allAllowedDistricts.length > 3 ? "Clic para ver todos los distritos cubiertos" : undefined}
              >
                <MapPin size={12} className="text-amber-400 shrink-0" />
                <span className="truncate max-w-[230px] sm:max-w-[320px]">Envíos a: {effectiveDeliveryLocation}</span>
                {allAllowedDistricts.length > 3 && (
                  <span className="text-[10px] text-amber-400/90 font-semibold underline underline-offset-2 ml-0.5 shrink-0">
                    (Ver todos)
                  </span>
                )}
              </button>

              {storeConfig.address && (
                <span className="inline-flex items-center gap-1.5 bg-stone-900/85 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-white/10 text-[11px] sm:text-xs text-stone-300">
                  <MapPin size={12} className="text-amber-400 shrink-0" />
                  <span className="truncate max-w-[260px] sm:max-w-[360px]">{storeConfig.address}</span>
                </span>
              )}

              {/* Iconos compactos de Redes Sociales (solo iconos para ahorrar espacio en móvil) */}
              {(whatsappSocialHref || instagramSocialHref || facebookSocialHref || tiktokSocialHref) && (
                <div className="inline-flex items-center gap-1.5">
                  {whatsappSocialHref && (
                    <a
                      href={whatsappSocialHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="WhatsApp"
                      aria-label="WhatsApp"
                      className="w-8 h-8 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/35 text-emerald-400 flex items-center justify-center transition-all hover:scale-105 active:scale-95"
                    >
                      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                        <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3.031-1.313-5-4.375-5.156-4.578-.156-.203-1.234-1.641-1.234-3.125s.781-2.219 1.063-2.516c.281-.297.609-.375.813-.375s.406 0 .578.016c.188.016.438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.016.547-.109.203-.156.344-.313.516-.156.188-.328.406-.469.547-.156.156-.313.328-.141.641.172.313.781 1.297 1.688 2.094 1.156 1.031 2.125 1.359 2.438 1.516.313.156.484.125.672-.078.188-.203.781-.906.984-1.219.203-.313.406-.266.688-.156.281.109 1.797.844 2.109 1 .313.156.516.234.594.359.078.125.078.734-.172 1.438z" />
                      </svg>
                    </a>
                  )}
                  {instagramSocialHref && (
                    <a
                      href={instagramSocialHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Instagram"
                      aria-label="Instagram"
                      className="w-8 h-8 rounded-xl bg-pink-500/15 hover:bg-pink-500/30 border border-pink-500/35 text-pink-400 flex items-center justify-center transition-all hover:scale-105 active:scale-95"
                    >
                      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                        <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5zm8.95 1.35a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z" />
                      </svg>
                    </a>
                  )}
                  {facebookSocialHref && (
                    <a
                      href={facebookSocialHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Facebook"
                      aria-label="Facebook"
                      className="w-8 h-8 rounded-xl bg-blue-500/15 hover:bg-blue-500/30 border border-blue-500/35 text-blue-400 flex items-center justify-center transition-all hover:scale-105 active:scale-95"
                    >
                      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                        <path d="M13.5 22v-8.25h2.77l.41-3.22H13.5V8.48c0-.93.26-1.57 1.6-1.57h1.71V4.03c-.3-.04-1.31-.13-2.49-.13-2.46 0-4.15 1.5-4.15 4.26v2.37H7.38v3.22h2.79V22h3.33z" />
                      </svg>
                    </a>
                  )}
                  {tiktokSocialHref && (
                    <a
                      href={tiktokSocialHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="TikTok"
                      aria-label="TikTok"
                      className="w-8 h-8 rounded-xl bg-stone-800/80 hover:bg-stone-700 border border-stone-600/60 text-white flex items-center justify-center transition-all hover:scale-105 active:scale-95"
                    >
                      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.87a8.27 8.27 0 0 0 4.76 1.5V6.92a4.84 4.84 0 0 1-1-.23z" />
                      </svg>
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. FILTROS DE CATEGORÍAS (Sticky) + Buscador compacto solo móvil */}
      <section className="sticky top-[57px] z-30 bg-stone-950/95 backdrop-blur-md border-b border-stone-800/80 py-2.5 shadow-md">
        <div className="w-full max-w-[1680px] mx-auto px-3 sm:px-5 lg:px-8 space-y-2">
          {/* Input Buscador solo en Móvil (en desktop está en el header) */}
          <div className="relative md:hidden">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" size={15} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar platos, bebidas, postres..."
              className="w-full pl-9 pr-8 py-2 bg-stone-900/90 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500/80 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white p-0.5 cursor-pointer"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Chips Horizontales de Categorías con Flechas y Scroll Universal */}
          <div className="relative group/cats">
            {/* Flecha Izquierda */}
            {canScrollLeft && (
              <div className="absolute left-0 top-0 bottom-0 z-20 flex items-center pr-4 bg-gradient-to-r from-stone-950 via-stone-950/90 to-transparent pointer-events-none">
                <button
                  type="button"
                  onClick={() => scrollCategories("left")}
                  className="w-7 h-7 rounded-full bg-stone-900 border border-stone-700/80 text-white hover:text-amber-400 hover:border-amber-500/50 shadow-lg flex items-center justify-center transition-all cursor-pointer pointer-events-auto active:scale-90"
                  aria-label="Desplazar categorías a la izquierda"
                >
                  <ChevronLeft size={16} />
                </button>
              </div>
            )}

            {/* Contenedor con Scroll Táctil, Rueda de Mouse y Arrastre */}
            <div
              ref={categoryNavRef}
              onWheel={handleCategoryWheel}
              onMouseDown={handleCategoryMouseDown}
              onMouseMove={handleCategoryMouseMove}
              onMouseUp={handleCategoryMouseUpOrLeave}
              onMouseLeave={handleCategoryMouseUpOrLeave}
              className={`overflow-x-auto no-scrollbar flex items-center gap-2 pt-0.5 scroll-smooth touch-pan-x overscroll-x-contain select-none w-full px-1 ${
                isDraggingCategory ? "cursor-grabbing" : "cursor-grab"
              }`}
              style={{
                WebkitOverflowScrolling: "touch",
                scrollbarWidth: "none",
              }}
            >
              {categories.map((cat) => {
                const count =
                  cat === "TODOS"
                    ? products.length
                    : products.filter((p) => p.category === cat).length;
                const isActive = selectedCategory === cat;

                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={(e) => handleCategorySelect(cat, e)}
                    className={`flex-shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 touch-pan-x select-none ${
                      isActive
                        ? "bg-amber-500 text-black shadow-md shadow-amber-500/25 font-bold"
                        : "bg-stone-900/80 text-stone-400 border border-stone-800 hover:border-stone-700 hover:text-white"
                    }`}
                  >
                    <span>{cat}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                        isActive ? "bg-black/20 text-black" : "bg-stone-800 text-stone-400"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Flecha Derecha */}
            {canScrollRight && (
              <div className="absolute right-0 top-0 bottom-0 z-20 flex items-center pl-4 bg-gradient-to-l from-stone-950 via-stone-950/90 to-transparent pointer-events-none">
                <button
                  type="button"
                  onClick={() => scrollCategories("right")}
                  className="w-7 h-7 rounded-full bg-stone-900 border border-stone-700/80 text-white hover:text-amber-400 hover:border-amber-500/50 shadow-lg flex items-center justify-center transition-all cursor-pointer pointer-events-auto active:scale-90"
                  aria-label="Desplazar categorías a la derecha"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 4. CATÁLOGO DE PRODUCTOS (Grid Ultra Visual & Clean) */}
      <main className="flex-1 w-full max-w-[1680px] mx-auto px-3 sm:px-5 lg:px-8 py-5 pb-32">
        {loadingProducts ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-stone-400 text-xs font-medium">Cargando menú en vivo...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-16 bg-stone-900/40 rounded-3xl border border-stone-800/80 p-8 max-w-md mx-auto">
            <AlertCircle size={36} className="text-stone-500 mx-auto mb-2" />
            <h3 className="text-base font-bold text-white">No hay productos en esta selección</h3>
            <p className="text-xs text-stone-400 mt-1">
              Prueba cambiando de categoría o borrando tu término de búsqueda.
            </p>
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="mt-4 px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-xs font-bold text-white transition-colors cursor-pointer"
              >
                Limpiar búsqueda
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {/* Si no hay búsqueda y está en "TODOS", agrupamos por categoría con encabezados elegantes */}
            {groupedProducts ? (
              Object.entries(groupedProducts).map(([categoryName, catProducts]) => (
                <div key={categoryName} className="space-y-3.5">
                  <div className="flex items-center gap-2 border-b border-stone-800/80 pb-2.5">
                    <h3 className="text-base sm:text-xl font-black text-white tracking-tight">
                      {categoryName}
                    </h3>
                    <span className="text-xs font-semibold text-stone-400">
                      ({catProducts.length})
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-3 sm:gap-4">
                    {catProducts.map((product) => renderProductCard(product))}
                  </div>
                </div>
              ))
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-3 sm:gap-4">
                {filteredProducts.map((product) => renderProductCard(product))}
              </div>
            )}
          </div>
        )}

        {/* Footer Enriquecido & Powered by Komi */}
        <footer className="mt-14 pt-8 pb-24 sm:pb-20 border-t border-stone-800/80">
          <div className="bg-stone-900/60 border border-stone-800/80 rounded-3xl p-5 sm:p-6 space-y-5">
            {/* Fila superior: Info de tienda + Acciones rápidas */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-800/70">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-stone-950 border border-stone-800 overflow-hidden flex items-center justify-center shrink-0 relative">
                  {storeConfig.logo_url ? (
                    <Image
                      src={storeConfig.logo_url}
                      alt={storeConfig.name}
                      fill
                      sizes="40px"
                      className="object-contain p-1"
                      unoptimized={!shouldOptimizeImage(storeConfig.logo_url)}
                    />
                  ) : (
                    <span className="text-amber-400 font-black text-sm">
                      {storeConfig.name?.charAt(0) || "K"}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-white truncate">{storeConfig.name}</h4>
                  <p className="text-[11px] text-stone-400 truncate">
                    {storeConfig.address || "Catálogo digital interactivo"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {whatsappSocialHref && (
                  <a
                    href={whatsappSocialHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="WhatsApp"
                    className="w-9 h-9 rounded-xl bg-stone-950 hover:bg-emerald-500/20 border border-stone-800 hover:border-emerald-500/40 text-emerald-400 flex items-center justify-center transition-colors"
                  >
                    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                      <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3.031-1.313-5-4.375-5.156-4.578-.156-.203-1.234-1.641-1.234-3.125s.781-2.219 1.063-2.516c.281-.297.609-.375.813-.375s.406 0 .578.016c.188.016.438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.016.547-.109.203-.156.344-.313.516-.156.188-.328.406-.469.547-.156.156-.313.328-.141.641.172.313.781 1.297 1.688 2.094 1.156 1.031 2.125 1.359 2.438 1.516.313.156.484.125.672-.078.188-.203.781-.906.984-1.219.203-.313.406-.266.688-.156.281.109 1.797.844 2.109 1 .313.156.516.234.594.359.078.125.078.734-.172 1.438z" />
                    </svg>
                  </a>
                )}
                {instagramSocialHref && (
                  <a
                    href={instagramSocialHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Instagram"
                    className="w-9 h-9 rounded-xl bg-stone-950 hover:bg-pink-500/20 border border-stone-800 hover:border-pink-500/40 text-pink-400 flex items-center justify-center transition-colors"
                  >
                    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                      <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5zm8.95 1.35a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z" />
                    </svg>
                  </a>
                )}
                {facebookSocialHref && (
                  <a
                    href={facebookSocialHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Facebook"
                    className="w-9 h-9 rounded-xl bg-stone-950 hover:bg-blue-500/20 border border-stone-800 hover:border-blue-500/40 text-blue-400 flex items-center justify-center transition-colors"
                  >
                    <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                      <path d="M13.5 22v-8.25h2.77l.41-3.22H13.5V8.48c0-.93.26-1.57 1.6-1.57h1.71V4.03c-.3-.04-1.31-.13-2.49-.13-2.46 0-4.15 1.5-4.15 4.26v2.37H7.38v3.22h2.79V22h3.33z" />
                    </svg>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setIsShareModalOpen(true)}
                  className="px-3 py-2 rounded-xl bg-stone-950 hover:bg-stone-800 border border-stone-800 text-stone-300 hover:text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Share2 size={13} className="text-emerald-400" />
                  <span>Compartir</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsQrModalOpen(true)}
                  className="px-3 py-2 rounded-xl bg-stone-950 hover:bg-stone-800 border border-stone-800 text-stone-300 hover:text-white text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <QrCode size={13} className="text-amber-400" />
                  <span>QR</span>
                </button>
              </div>
            </div>

            {/* Beneficios / Modalidades */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-[11px] text-stone-300">
              {storeConfig.allowDelivery && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-950/90 border border-stone-800">
                  <Bike size={12} className="text-amber-400" />
                  Delivery rápido
                </span>
              )}
              {storeConfig.allowTakeaway && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-950/90 border border-stone-800">
                  <Store size={12} className="text-emerald-400" />
                  Recojo en local
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-950/90 border border-stone-800">
                <CheckCircle2 size={12} className="text-emerald-400" />
                Pedidos directos por WhatsApp
              </span>
            </div>

            {/* Powered by Komi */}
            <div className="pt-2 flex flex-col items-center text-center gap-2">
              <Link
                href="/"
                target="_blank"
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-stone-950 border border-stone-800 hover:border-amber-500/40 transition-all shadow-sm group"
              >
                <span className="text-[11px] text-stone-400 font-medium">Tecnología provista por</span>
                <div className="relative w-5 h-5 rounded-full overflow-hidden bg-white shrink-0 border border-amber-500/30">
                  <Image
                    src="/logokomi.png"
                    alt="Komi"
                    fill
                    className="object-cover scale-[1.2] object-center"
                  />
                </div>
                <span className="text-xs font-black text-white group-hover:text-amber-400 transition-colors">
                  Komi
                </span>
              </Link>
              <p className="text-[11px] text-stone-400">
                Crea tu propia tienda online y digitaliza tu restaurante ·{" "}
                <Link href="/" target="_blank" className="text-amber-400 hover:text-amber-300 font-semibold underline underline-offset-2">
                  Conocer más
                </Link>
              </p>
              <p className="text-[10px] text-stone-600">
                © {new Date().getFullYear()} {storeConfig.name}
              </p>
            </div>
          </div>
        </footer>
      </main>

      {/* 5. FLOATING BOTTOM CART BAR (Aparece cuando hay productos) */}
      {getItemCount() > 0 && (
        <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] inset-x-3 sm:inset-x-auto sm:right-6 sm:w-[420px] z-40 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <button
            type="button"
            onClick={() => setIsCheckoutOpen(true)}
            className="w-full bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold p-3.5 rounded-2xl shadow-2xl shadow-emerald-500/30 flex items-center justify-between border border-emerald-400/40 cursor-pointer active:scale-[0.99] transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-black/25 flex items-center justify-center shrink-0">
                <ShoppingCart size={18} />
              </div>
              <div className="text-left leading-tight">
                <p className="text-[11px] font-semibold text-emerald-100">
                  {getItemCount()} {getItemCount() === 1 ? "producto añadido" : "productos añadidos"}
                </p>
                <p className="text-sm font-black tracking-tight">
                  Total: S/ {finalTotal.toFixed(2)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider bg-black/25 px-3.5 py-2 rounded-xl">
              <span>Ver Pedido</span>
              <ChevronRight size={16} />
            </div>
          </button>
        </div>
      )}

      {/* 6. MODAL DE DETALLE DE PRODUCTO (Al hacer clic en la foto o título) */}
      {selectedProductDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-150">
          <div
            className="w-full max-w-sm sm:max-w-md bg-stone-900 border border-stone-800 rounded-3xl overflow-hidden shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] relative animate-in zoom-in-95 duration-150 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Ambient Radial Top Glow */}
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-40 bg-gradient-to-b from-amber-500/15 via-transparent to-transparent rounded-full blur-2xl pointer-events-none" />

            {/* Botón Cerrar (X) Estilizado */}
            <button
              type="button"
              onClick={() => setSelectedProductDetail(null)}
              className="absolute top-3.5 right-3.5 z-20 w-9 h-9 rounded-full bg-stone-950/70 hover:bg-stone-900 text-stone-300 hover:text-white flex items-center justify-center backdrop-blur-md border border-white/10 transition-all shadow-lg active:scale-95 cursor-pointer"
            >
              <X size={17} />
            </button>

            {/* Imagen del Producto con Overlay Vignette */}
            <div className="relative aspect-[16/10] w-full bg-stone-950 overflow-hidden">
              <Image
                src={selectedProductDetail.image || "/menú.webp"}
                alt={selectedProductDetail.title}
                fill
                sizes="(max-width: 640px) 100vw, 420px"
                className="object-cover transition-transform duration-500 hover:scale-105"
                unoptimized={!shouldOptimizeImage(selectedProductDetail.image)}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-stone-900 via-transparent to-black/20" />
              <div className="absolute bottom-3 left-4 flex items-center gap-2 flex-wrap">
                <span className="text-[10px] px-2.5 py-1 rounded-full bg-amber-500/90 text-stone-950 font-black uppercase tracking-wider shadow-md">
                  {selectedProductDetail.category || "General"}
                </span>
                {isProductChargingTaper(selectedProductDetail) ? (
                  <span className="text-[10px] px-2.5 py-1 rounded-full bg-stone-950/80 text-amber-300 font-bold border border-amber-500/30 backdrop-blur-xs">
                    Envase +S/ 1.00
                  </span>
                ) : (
                  <span className="text-[10px] px-2.5 py-1 rounded-full bg-stone-950/80 text-stone-300 font-medium border border-stone-800 backdrop-blur-xs">
                    Exento de táper
                  </span>
                )}
                {selectedProductDetail.available_for_delivery === false && (
                  <span className="text-[10px] px-2.5 py-1 rounded-full bg-orange-600/90 text-white font-bold border border-orange-400/40 shadow-md flex items-center gap-1 backdrop-blur-xs">
                    Solo en Local
                  </span>
                )}
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="text-xl font-black text-white tracking-tight leading-snug">
                  {selectedProductDetail.title}
                </h3>
                <p className="text-xs sm:text-sm text-stone-300 mt-1.5 leading-relaxed">
                  {selectedProductDetail.description || "Delicioso plato preparado con ingredientes frescos y seleccionados bajo el estándar del chef."}
                </p>
                {selectedProductDetail.available_for_delivery === false && (
                  <div className="mt-3 p-2.5 rounded-xl bg-orange-500/15 border border-orange-500/35 text-orange-200 text-xs flex items-center gap-2">
                    <span className="leading-snug"><strong>Exclusivo para salón / retiro:</strong> Este producto no se despacha por delivery a domicilio.</span>
                  </div>
                )}
              </div>

              {/* Sugerencias de Adicionales y Salsas en el detalle */}
              {availableAddons.length > 0 &&
                !selectedProductDetail.title.toLowerCase().startsWith("adicional") &&
                !selectedProductDetail.title.toLowerCase().startsWith("salsa") && (
                  <div className="pt-3 border-t border-stone-800/80 space-y-2">
                    <span className="text-[11px] font-bold text-stone-300 flex items-center gap-1.5">
                      <Utensils size={13} className="text-amber-400" />
                      ¿Deseas agregar alguna salsa o adicional?
                    </span>
                    <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                      {availableAddons.slice(0, 8).map((addon) => {
                        const inCart = cartItems.find((ci) => ci.id === addon.id);
                        const cleanTitle = addon.title.replace(/^adicional\s+/i, "");
                        return (
                          <button
                            key={addon.id}
                            type="button"
                            onClick={() => addItem(addon)}
                            className="shrink-0 px-3 py-1.5 rounded-xl bg-stone-950 hover:bg-stone-800 text-stone-300 hover:text-white border border-stone-800 hover:border-amber-500/40 text-[11px] font-semibold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-xs"
                          >
                            <Plus size={11} className="text-amber-400" />
                            <span>{cleanTitle}</span>
                            <span className="text-amber-400 font-bold">
                              +S/ {(Number(addon.price) || 0).toFixed(2)}
                            </span>
                            {inCart && (
                              <span className="w-4 h-4 rounded-full bg-emerald-500/20 text-emerald-400 text-[9px] font-black flex items-center justify-center border border-emerald-500/30">
                                {inCart.quantity}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

              {/* Footer con Selector de Cantidad y Botón Añadir */}
              <div className="pt-4 border-t border-stone-800 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] text-stone-400 block uppercase font-bold tracking-wider">Precio Unitario</span>
                  <span className="text-xl font-black text-amber-400">
                    S/ {(Number(selectedProductDetail.price) || 0).toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Control de cantidad en modal */}
                  <div className="flex items-center bg-stone-950 border border-stone-800 rounded-xl p-0.5">
                    <button
                      type="button"
                      onClick={() => setDetailQuantity((q) => Math.max(1, q - 1))}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="w-7 text-center text-xs font-black text-white">
                      {detailQuantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDetailQuantity((q) => q + 1)}
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      for (let i = 0; i < detailQuantity; i++) {
                        addItem(selectedProductDetail);
                      }
                      setSelectedProductDetail(null);
                      setDetailQuantity(1);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-stone-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-lg shadow-amber-500/20 active:scale-95 cursor-pointer"
                  >
                    <ShoppingCart size={15} />
                    <span>Añadir ({detailQuantity})</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE COBERTURA COMPLETA DE DISTRITOS */}
      {showDistrictsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setShowDistrictsModal(false)}
        >
          <div
            className="w-full max-w-lg bg-stone-900 border border-stone-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-stone-800 flex items-center justify-between bg-stone-950/80">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <MapPin size={18} />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    Cobertura de Delivery
                  </h3>
                  <p className="text-[11px] text-stone-400">
                    {allAllowedDistricts.length} distritos habilitados para envíos a domicilio
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDistrictsModal(false)}
                className="w-8 h-8 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Content: List of districts */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-3">
              <p className="text-xs text-stone-300">
                Hacemos envíos directos a las siguientes zonas y distritos de <strong className="text-amber-400">{storeConfig.province || "la ciudad"}</strong>:
              </p>
              <div className="flex flex-wrap gap-1.5 max-h-[50vh] overflow-y-auto pr-1">
                {allAllowedDistricts.map((d) => (
                  <span
                    key={d}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-950 text-stone-200 border border-stone-800 text-xs font-medium"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                    {d}
                  </span>
                ))}
              </div>
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300 flex items-start gap-2">
                <Info size={14} className="shrink-0 mt-0.5 text-amber-400" />
                <span>
                  El costo final de delivery se calcula según la distancia exacta y se coordinará al confirmar tu pedido por WhatsApp.
                </span>
              </div>
            </div>

            {/* Footer */}
            <div className="p-3.5 border-t border-stone-800 bg-stone-950/80 flex justify-end">
              <button
                type="button"
                onClick={() => setShowDistrictsModal(false)}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. MODAL / DRAWER DE CHECKOUT VENTA A WHATSAPP */}
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-50 flex items-end lg:items-center justify-center p-0 sm:p-2 lg:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-150">
          <div
            className="w-full sm:max-w-xl lg:max-w-5xl xl:max-w-6xl bg-stone-900 border border-stone-800 rounded-t-3xl lg:rounded-3xl shadow-2xl max-h-[92dvh] lg:max-h-[88vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header del Carrito */}
            <div className="px-4 sm:px-6 py-3.5 border-b border-stone-800 flex items-center justify-between bg-stone-950/90 flex-shrink-0">
              <div className="flex items-center gap-2.5">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 p-1 border ${
                  isTestMode ? "bg-purple-500/15 border-purple-500/30" : "bg-emerald-500/15 border-emerald-500/30"
                }`}>
                  <Image
                    src="/Wspicono.png"
                    alt="WhatsApp"
                    width={20}
                    height={20}
                    className="w-5 h-5 object-contain"
                  />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <span>{isTestMode ? "Simular Pedido por WhatsApp" : "Completar Pedido por WhatsApp"}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border hidden sm:inline ${
                      isTestMode
                        ? "bg-purple-500/20 text-purple-300 border-purple-500/40"
                        : "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                    }`}>
                      {isTestMode ? "Modo Demo" : "Directo"}
                    </span>
                  </h3>
                  <p className="text-[11px] text-stone-400">
                    {isTestMode
                      ? "Simulación de compra • Se enviará al WhatsApp de soporte de Komi"
                      : "Sin pasarelas ni tarjetas obligatorias • Despacho directo"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsCheckoutOpen(false)}
                className="w-8 h-8 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Banner de Aviso si es Modo Prueba */}
            {isTestMode && (
              <div className="bg-purple-950/70 border-b border-purple-500/30 px-4 sm:px-6 py-2.5 flex items-center gap-2.5 text-xs text-purple-200">
                <FlaskConical size={16} className="text-purple-400 shrink-0 animate-pulse" />
                <span className="leading-relaxed">
                  <strong>Simulación en Tienda de Prueba:</strong> Al pulsar el botón, serás redirigido al WhatsApp oficial de Soporte Komi para contarnos cómo fue tu experiencia y ayudarte con la activación de tu restaurante.
                </span>
              </div>
            )}

            {/* Formulario de Checkout (2 Columnas en Pantallas Anchas: Laptop/Desktop/Tablet Horizontal) */}
            <form onSubmit={handleSendWhatsAppOrder} className="flex-1 flex flex-col min-h-0 overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 lg:p-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">

                  {/* ======================================================== */}
                  {/* COLUMNA IZQUIERDA (5 cols en desktop): RESUMEN Y PAGO */}
                  {/* ======================================================== */}
                  <div className="order-2 lg:order-1 lg:col-span-5 flex flex-col space-y-3">
                    {/* 1. Lista de Productos */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-stone-400 font-semibold px-1">
                        <span>Productos en el Carrito ({getItemCount()})</span>
                        <button
                          type="button"
                          onClick={clearCart}
                          className="text-rose-400 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 size={12} />
                          Vaciar
                        </button>
                      </div>

                      <div className="bg-stone-950/80 rounded-2xl border border-stone-800/80 divide-y divide-stone-800/60 overflow-hidden max-h-[140px] overflow-y-auto">
                        {cartItems.map((item) => {
                          const chargesTaper = isProductChargingTaper(item);
                          return (
                            <div key={item.id} className="p-2 sm:py-2 sm:px-2.5 flex items-center justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-xs font-bold text-white truncate">{item.title}</p>
                                {chargesTaper ? (
                                  <span
                                    className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-semibold border border-amber-500/30 shrink-0"
                                    title="Este plato incluye envase/táper (+S/ 1.00 c/u)"
                                  >
                                    +Táper S/ 1.00
                                  </span>
                                ) : (
                                  <span
                                    className="text-[9px] px-1.5 py-0.5 rounded bg-stone-800 text-stone-400 font-medium shrink-0"
                                    title="Exento de táper"
                                  >
                                    Sin táper
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-stone-400 mt-0.5">
                                S/ {(Number(item.price) || 0).toFixed(2)} x {item.quantity} ={" "}
                                <span className="font-bold text-amber-400">
                                  S/ {((Number(item.price) || 0) * item.quantity).toFixed(2)}
                                </span>
                              </p>
                            </div>

                            <div className="flex items-center gap-1 bg-stone-900 rounded-xl p-1 border border-stone-800 shrink-0">
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                className="w-6 h-6 rounded-lg bg-stone-800 hover:bg-stone-700 text-white flex items-center justify-center cursor-pointer"
                              >
                                <Minus size={12} />
                              </button>
                              <span className="text-xs font-bold text-white px-2">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                className="w-6 h-6 rounded-lg bg-stone-800 hover:bg-stone-700 text-white flex items-center justify-center cursor-pointer"
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 1.1 Desplegable Extensible de Adicionales y Salsas (Con Selección por Check - Ultracompacto) */}
                  {availableAddons.length > 0 && (
                    <div className="rounded-xl border border-stone-800/80 bg-stone-950/80 overflow-hidden transition-all duration-200">
                      <button
                        type="button"
                        onClick={() => setIsAddonsExpanded((prev) => !prev)}
                        className="w-full py-2 px-2.5 sm:px-3 flex items-center justify-between text-left hover:bg-stone-900/50 transition-colors cursor-pointer select-none"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-6 h-6 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                            <Utensils size={12} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-white">
                                ¿Deseas adicionales o salsas?
                              </span>
                              {selectedAddonsCount > 0 && (
                                <span className="text-[9px] font-black px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                  {selectedAddonsCount} en orden
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-stone-400 truncate">
                              {isAddonsExpanded
                                ? "Marca los checks de los que deseas"
                                : "Toca para elegir con check (extras, salsas...)"}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0 pl-1">
                          <span className="text-[10px] text-amber-400 font-semibold hidden xs:inline">
                            {isAddonsExpanded ? "Cerrar" : "Extender"}
                          </span>
                          <div
                            className={`w-5 h-5 rounded-md bg-stone-900 border border-stone-800 text-stone-400 flex items-center justify-center transition-transform duration-200 ${
                              isAddonsExpanded ? "rotate-180 text-amber-400" : ""
                            }`}
                          >
                            <ChevronDown size={12} />
                          </div>
                        </div>
                      </button>

                      {/* Lista desplegada compacta */}
                      {isAddonsExpanded && (
                        <div className="p-2 pt-0 border-t border-stone-800/80 animate-in fade-in duration-150">
                          <div className="max-h-36 overflow-y-auto space-y-1 pt-1.5 pr-1 divide-y divide-stone-900/40 scrollbar-thin scrollbar-thumb-stone-800">
                            {availableAddons.map((addon) => {
                              const cartItem = cartItems.find((ci) => ci.id === addon.id);
                              const isChecked = Boolean(cartItem && cartItem.quantity > 0);
                              const qty = cartItem?.quantity || 0;
                              const cleanTitle = addon.title.replace(/^adicional\s+/i, "");

                              return (
                                <div
                                  key={addon.id}
                                  onClick={() => {
                                    if (isChecked) {
                                      updateQuantity(addon.id, 0);
                                    } else {
                                      addItem(addon);
                                    }
                                  }}
                                  className={`first:pt-0 pt-1 py-1 px-2 rounded-lg flex items-center justify-between gap-2 transition-all cursor-pointer border ${
                                    isChecked
                                      ? "bg-amber-500/10 border-amber-500/40 text-white"
                                      : "bg-stone-900/40 hover:bg-stone-900 border-stone-800/60 text-stone-300"
                                  }`}
                                >
                                  {/* Checkbox y Nombre */}
                                  <div className="flex items-center gap-2 min-w-0">
                                    <div
                                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                        isChecked
                                          ? "bg-amber-500 border-amber-500 text-black font-black"
                                          : "bg-stone-950 border-stone-700 text-transparent"
                                      }`}
                                    >
                                      <Check size={11} strokeWidth={3} />
                                    </div>

                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold leading-tight truncate">
                                        {cleanTitle}
                                      </p>
                                    </div>
                                  </div>

                                  {/* Precio y Controles */}
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span className="text-[11px] font-bold text-amber-400">
                                      +S/ {(Number(addon.price) || 0).toFixed(2)}
                                    </span>

                                    {isChecked && (
                                      <div
                                        onClick={(e) => e.stopPropagation()}
                                        className="flex items-center gap-0.5 bg-stone-950 rounded-md p-0.5 border border-stone-800"
                                      >
                                        <button
                                          type="button"
                                          onClick={() => updateQuantity(addon.id, qty - 1)}
                                          className="w-4 h-4 rounded bg-stone-800 hover:bg-stone-700 text-white flex items-center justify-center cursor-pointer text-xs"
                                          title="Restar"
                                        >
                                          <Minus size={9} />
                                        </button>
                                        <span className="text-xs font-bold text-amber-400 px-1 min-w-[14px] text-center">
                                          {qty}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => updateQuantity(addon.id, qty + 1)}
                                          className="w-4 h-4 rounded bg-stone-800 hover:bg-stone-700 text-white flex items-center justify-center cursor-pointer text-xs"
                                          title="Sumar"
                                        >
                                          <Plus size={9} />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 2. Desglose de Totales */}
                  <div className="p-3 rounded-2xl bg-stone-950/90 border border-stone-800/80 space-y-1.5 text-xs">
                    <div className="flex justify-between text-stone-400">
                      <span>Subtotal productos:</span>
                      <span>S/ {subtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-stone-300">
                      <span className="flex items-center gap-1">
                        <span>Envases / Táperes ({taperItemCount}):</span>
                      </span>
                      <span className={taperCost > 0 ? "text-amber-400 font-bold" : "text-stone-500"}>
                        {taperCost > 0 ? `S/ ${taperCost.toFixed(2)}` : "S/ 0.00 (Exento)"}
                      </span>
                    </div>
                    <div className="flex justify-between text-stone-400">
                      <span>Costo de envío:</span>
                      <span className="font-semibold text-white">
                        {deliveryType === "delivery"
                          ? (deliveryFee > 0 ? `S/ ${deliveryFee.toFixed(2)}` : "Gratis")
                          : "Retiro en local (Gratis)"}
                      </span>
                    </div>
                    {deliveryType === "delivery" && (
                      <p className="text-[10px] text-amber-400/90 italic pt-0.5">
                        * El monto de envío puede variar según la distancia.
                      </p>
                    )}
                    <div className="pt-2 border-t border-stone-800 flex justify-between text-sm font-black text-white">
                      <span>TOTAL A PAGAR:</span>
                      <span className="text-emerald-400 text-base">S/ {finalTotal.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* 3. Forma de Pago (Debajo del TOTAL A PAGAR, Arriba de Pedir por WhatsApp) */}
                  <div className="p-3 rounded-2xl bg-stone-950/90 border border-stone-800/80 space-y-2">
                    <label className="text-xs font-bold text-stone-300 flex items-center gap-1.5">
                      <span>Forma de Pago</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {/* Yape Oficial */}
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("yape")}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                          paymentMethod === "yape"
                            ? "bg-purple-950/50 border-purple-500 text-purple-200 font-bold shadow-sm shadow-purple-500/20"
                            : "bg-stone-900/80 border-stone-800 text-stone-400 hover:border-stone-700"
                        }`}
                      >
                        <div className="w-5 h-5 rounded overflow-hidden shrink-0 flex items-center justify-center bg-[#742284]">
                          <Image
                            src="/icono-yape.png"
                            alt="Yape"
                            width={20}
                            height={20}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <span className="text-xs truncate">
                          Yape {storeConfig.yapeNumber ? `(${storeConfig.yapeNumber})` : ""}
                        </span>
                      </button>

                      {/* Plin Oficial */}
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("plin")}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                          paymentMethod === "plin"
                            ? "bg-sky-950/50 border-sky-500 text-sky-200 font-bold shadow-sm shadow-sky-500/20"
                            : "bg-stone-900/80 border-stone-800 text-stone-400 hover:border-stone-700"
                        }`}
                      >
                        <div className="w-5 h-5 rounded overflow-hidden shrink-0 flex items-center justify-center bg-[#00D4FF]">
                          <Image
                            src="/icono-plin.png"
                            alt="Plin"
                            width={20}
                            height={20}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <span className="text-xs">Plin</span>
                      </button>

                      {/* Efectivo contraentrega */}
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("efectivo")}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                          paymentMethod === "efectivo"
                            ? "bg-emerald-950/50 border-emerald-500 text-emerald-200 font-bold shadow-sm shadow-emerald-500/20"
                            : "bg-stone-900/80 border-stone-800 text-stone-400 hover:border-stone-700"
                        }`}
                      >
                        <Banknote size={17} className="text-emerald-400 shrink-0" />
                        <span className="text-xs truncate">Efectivo</span>
                      </button>

                      {/* Transferencia */}
                      <button
                        type="button"
                        onClick={() => setPaymentMethod("transferencia")}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                          paymentMethod === "transferencia"
                            ? "bg-amber-950/50 border-amber-500 text-amber-200 font-bold shadow-sm shadow-amber-500/20"
                            : "bg-stone-900/80 border-stone-800 text-stone-400 hover:border-stone-700"
                        }`}
                      >
                        <Receipt size={17} className="text-amber-400 shrink-0" />
                        <span className="text-xs truncate">Transferencia</span>
                      </button>
                    </div>

                    {paymentMethod === "efectivo" && (
                      <div className="mt-2 pt-1 border-t border-stone-800/70">
                        <label className="block text-[11px] font-semibold text-stone-400 mb-1">
                          ¿Con cuánto pagarás? (Para llevarte vuelto exacto)
                        </label>
                        <input
                          type="number"
                          value={cashAmount}
                          onChange={(e) => setCashAmount(e.target.value)}
                          placeholder="Ej. 50 o 100"
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    )}

                    {paymentMethod === "yape" && storeConfig.yapeHolder && (
                      <div className="mt-1 px-2.5 py-1.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-300 text-[11px] flex items-center justify-between">
                        <span>Titular Yape: <strong>{storeConfig.yapeHolder}</strong></span>
                        {storeConfig.yapeNumber && <span className="font-mono text-purple-200">{storeConfig.yapeNumber}</span>}
                      </div>
                    )}
                  </div>
                </div>

                {/* ======================================================== */}
                {/* COLUMNA DERECHA (7 cols en desktop): MODALIDAD & DIRECCIÓN */}
                {/* ======================================================== */}
                <div className="order-1 lg:order-2 lg:col-span-7 space-y-4">
                  {/* Aviso de Cobertura de Delivery */}
                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <span className="font-bold text-amber-300">Ubicación de delivery únicamente a:</span>{" "}
                      <span className="text-white font-bold">{effectiveDeliveryLocation}</span>
                      {allAllowedDistricts.length > 3 && (
                        <button
                          type="button"
                          onClick={() => setShowDistrictsModal(true)}
                          className="ml-1.5 text-[11px] text-amber-400 font-bold underline hover:text-white cursor-pointer"
                        >
                          (Ver los {allAllowedDistricts.length} distritos)
                        </button>
                      )}
                      <p className="text-[10px] text-amber-400/80 mt-0.5">
                        * Cobertura exclusiva en las zonas permitidas por el restaurante. El costo de delivery se confirma por WhatsApp.
                      </p>
                    </div>
                  </div>

                  {/* Modalidad de Entrega */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-stone-300">Modalidad de Entrega</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDeliveryType("delivery")}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 relative ${
                          deliveryType === "delivery"
                            ? localOnlyItemsInCart.length > 0
                              ? "bg-orange-500/15 border-orange-500/80 text-orange-400 font-bold"
                              : "bg-amber-500/15 border-amber-500 text-amber-400 font-bold"
                            : "bg-stone-950/60 border-stone-800 text-stone-400 hover:border-stone-700"
                        }`}
                      >
                        <Bike size={18} />
                        <div>
                          <p className="text-xs leading-none">Delivery</p>
                          <p className="text-[10px] opacity-75 mt-0.5">+ S/ {(Number(storeConfig.deliveryCost) || 0).toFixed(2)}</p>
                        </div>
                        {localOnlyItemsInCart.length > 0 && (
                          <span className="absolute top-1.5 right-1.5 text-[9px] font-bold px-1 py-0.2 rounded bg-orange-500/20 text-orange-400 border border-orange-500/40">
                            Incompatible
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeliveryType("retiro")}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                          deliveryType === "retiro"
                            ? "bg-amber-500/15 border-amber-500 text-amber-400 font-bold"
                            : "bg-stone-950/60 border-stone-800 text-stone-400 hover:border-stone-700"
                        }`}
                      >
                        <Store size={18} />
                        <div>
                          <p className="text-xs leading-none">Retiro en Local</p>
                          <p className="text-[10px] opacity-75 mt-0.5">Gratis</p>
                        </div>
                      </button>
                    </div>

                    {/* Aviso si hay productos exclusivos de local y se elige delivery */}
                    {localOnlyItemsInCart.length > 0 && deliveryType === "delivery" && (
                      <div className="mt-2.5 p-3 bg-orange-500/15 border border-orange-500/40 rounded-2xl text-xs text-orange-200 space-y-2 animate-in fade-in">
                        <div className="flex items-start gap-2">
                          <AlertTriangle size={17} className="text-orange-400 shrink-0 mt-0.5" />
                          <div className="flex-1">
                            <p className="font-bold text-orange-300">
                              {localOnlyItemsInCart.length === 1
                                ? "Producto no apto para delivery"
                                : "Productos no aptos para delivery"}
                            </p>
                            <p className="text-[11px] text-stone-300 mt-0.5 leading-snug">
                              {localOnlyItemsInCart.map((i) => `"${i.title}"`).join(", ")}{" "}
                              {localOnlyItemsInCart.length === 1
                                ? "solo está disponible para consumo en salón o retiro presencial."
                                : "solo están disponibles para consumo en salón o retiro presencial."}
                            </p>
                          </div>
                        </div>
                        <div className="pt-1.5 flex items-center justify-between gap-2 border-t border-orange-500/20">
                          <span className="text-[10px] text-orange-300/80">¿Deseas recogerlo en el local?</span>
                          <button
                            type="button"
                            onClick={() => setDeliveryType("retiro")}
                            className="px-2.5 py-1 rounded-lg bg-orange-500 hover:bg-orange-400 text-stone-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors shadow-sm"
                          >
                            <Store size={13} />
                            <span>Cambiar a Retiro en Local</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Datos del Cliente y Ubicación */}
                  <div className="space-y-3 bg-stone-950/80 p-3.5 rounded-2xl border border-stone-800/80">
                    <p className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Receipt size={14} className="text-amber-400" />
                      Datos de Entrega
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-stone-400 mb-1">
                          Nombre completo *
                        </label>
                        <input
                          type="text"
                          required
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Ej. Juan Pérez"
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div>
                        <label className="flex items-center gap-1.5 text-[11px] font-semibold text-stone-400 mb-1">
                          <Image
                            src="/Wspicono.png"
                            alt="WhatsApp"
                            width={13}
                            height={13}
                            className="w-3.5 h-3.5 object-contain shrink-0"
                          />
                          <span>WhatsApp / Celular *</span>
                        </label>
                        <input
                          type="tel"
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="Ej. 987654321"
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
                        />
                      </div>
                    </div>

                    {deliveryType === "delivery" && (
                      <div className="space-y-2.5 pt-1">
                        {/* Selector de Provincia y Distrito / Sector permitido */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold text-stone-400 mb-1">
                              Provincia de Cobertura *
                            </label>
                            <div className="px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs text-amber-400 font-bold flex items-center justify-between">
                              <span>{selectedProvince || storeConfig.province || "Pisco"}</span>
                              <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 font-medium">Permitida</span>
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-stone-400 mb-1">
                              Distrito o Sector *
                            </label>
                            <select
                              value={selectedDistrict}
                              onChange={(e) => setSelectedDistrict(e.target.value)}
                              className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                            >
                              {districtOptions.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        {selectedDistrict === "Otro sector / Zona" && (
                          <div>
                            <label className="block text-[11px] font-semibold text-amber-400 mb-1">
                              Especifica tu sector / barrio:
                            </label>
                            <input
                              type="text"
                              required
                              value={customSector}
                              onChange={(e) => setCustomSector(e.target.value)}
                              placeholder="Ej. San Andrés playa, Caserío El Carmen..."
                              className="w-full px-3 py-2 bg-stone-900 border border-amber-500/50 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
                            />
                          </div>
                        )}

                        <div>
                          <label className="block text-[11px] font-semibold text-stone-400 mb-1">
                            Dirección exacta de entrega (Calle, Av, Jr, Mz, Lt, Dpto) *
                          </label>
                          <input
                            type="text"
                            required
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder="Ej. Av. San Martín 340, Depto 201"
                            className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-stone-400 mb-1">
                            Referencia de ubicación
                          </label>
                          <input
                            type="text"
                            value={reference}
                            onChange={(e) => setReference(e.target.value)}
                            placeholder="Ej. Frente a la plaza, fachada blanca, reja negra"
                            className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
                          />
                        </div>

                        <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[10px] flex items-center gap-1.5">
                          <Info size={13} className="text-amber-400 shrink-0" />
                          <span>El monto de envío puede variar según la distancia exacta hasta tu ubicación.</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Observaciones */}
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-400 mb-1">
                      Observaciones / Notas adicionales
                    </label>
                    <input
                      type="text"
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="Ej. Enviar servilletas, sin picante, llamar al llegar..."
                      className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-xs text-white placeholder-stone-500 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>
            </div>

              {/* FOOTER FIJO (Sticky Bottom Bar): Total y Botón de WhatsApp Siempre Visible sin Scroll */}
              <div className="shrink-0 bg-stone-950/95 backdrop-blur-md border-t border-stone-800/90 px-4 py-3 sm:px-6 sm:py-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-[0_-10px_25px_-5px_rgba(0,0,0,0.5)]">
                <div className="flex items-center justify-between w-full sm:w-auto sm:justify-start gap-4">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider block">
                      Total a Pagar
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl sm:text-2xl font-black text-amber-400">
                        S/ {finalTotal.toFixed(2)}
                      </span>
                      {deliveryType === "delivery" && (
                        <span className="text-[10px] text-stone-400 font-medium">
                          (inc. envío S/ {(Number(storeConfig.deliveryCost) || 0).toFixed(2)})
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Detalle rápido de tápers si aplica */}
                  {taperCost > 0 && (
                    <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                      Incluye tápers (S/ {taperCost.toFixed(2)})
                    </span>
                  )}
                </div>

                <div className="w-full sm:w-auto min-w-[240px] sm:min-w-[280px]">
                  {storeConfig.isOpen ? (
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className={`w-full py-3 sm:py-3 px-5 rounded-2xl active:scale-[0.99] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2.5 shadow-xl transition-all cursor-pointer disabled:opacity-50 ${
                        isTestMode
                          ? "bg-gradient-to-r from-purple-600 via-emerald-600 to-purple-600 hover:from-purple-500 hover:to-emerald-500 shadow-purple-600/30"
                          : "bg-gradient-to-r from-emerald-600 via-emerald-500 to-emerald-600 hover:from-emerald-500 hover:to-emerald-400 shadow-emerald-600/30"
                      }`}
                    >
                      <Image
                        src="/Wspicono.png"
                        alt="WhatsApp"
                        width={22}
                        height={22}
                        className="w-5 h-5 object-contain shrink-0"
                      />
                      <span>
                        {isSubmitting
                          ? "Abriendo WhatsApp..."
                          : isTestMode
                          ? `Enviar Pedido Demo a Soporte • S/ ${finalTotal.toFixed(2)}`
                          : `Pedir por WhatsApp • S/ ${finalTotal.toFixed(2)}`}
                      </span>
                    </button>
                  ) : (
                    <div className="py-2 px-3 bg-stone-900 border border-amber-500/30 rounded-xl text-center">
                      <p className="text-xs font-bold text-amber-400 flex items-center justify-center gap-1">
                        <Clock size={13} />
                        <span>Tienda Pausada Temporalmente</span>
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 8. CONFIRMACIÓN DE PEDIDO ENVIADO */}
      {completedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-sm bg-stone-900 border border-stone-800 rounded-3xl p-6 sm:p-7 text-center space-y-4 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] relative overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Ambient Radial Top Glow */}
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-40 bg-gradient-to-b from-emerald-500/20 via-transparent to-transparent rounded-full blur-2xl pointer-events-none" />

            <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10 relative z-10 p-3">
              <Image
                src="/Wspicono.png"
                alt="WhatsApp"
                width={40}
                height={40}
                className="w-10 h-10 object-contain"
              />
            </div>

            <div className="relative z-10">
              <span className={`text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full border inline-block mb-1 ${
                isTestMode
                  ? "bg-purple-500/20 text-purple-300 border-purple-500/35"
                  : "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
              }`}>
                {isTestMode ? "SIMULACIÓN COMPLETADA" : "PEDIDO REGISTRADO"}
              </span>
              <h3 className="text-xl font-black text-white tracking-tight">
                {isTestMode ? "¡Mensaje enviado a Soporte Komi!" : "¡Pedido enviado a WhatsApp!"}
              </h3>
              <p className="text-xs text-stone-400 mt-1">
                {isTestMode
                  ? "Se abrió WhatsApp con tu simulación y consulta para el equipo de Komi"
                  : <>Orden registrada exitosamente con el código <span className="font-bold text-amber-400 font-mono">#{completedOrder.id}</span></>}
              </p>
            </div>

            <div className="p-3.5 bg-stone-950/80 rounded-2xl border border-stone-800 text-xs text-stone-300 text-left space-y-1.5 leading-relaxed">
              <p className="flex items-start gap-2">
                <span className="text-amber-400 font-bold">•</span>
                <span>{isTestMode ? "Se generó el mensaje de prueba y consulta comercial con el detalle de los platos." : "Se abrió WhatsApp con el detalle de tu orden generado automáticamente."}</span>
              </p>
              <p className="flex items-start gap-2">
                <span className="text-emerald-400 font-bold">•</span>
                <span>{isTestMode ? "Presiona \"Enviar\" en WhatsApp para que un asesor te responda de inmediato." : "Presiona \"Enviar\" en el chat para que el local empiece a preparar tu comida."}</span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => setCompletedOrder(null)}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-stone-950 font-black text-xs uppercase tracking-wider transition-all active:scale-95 cursor-pointer shadow-lg shadow-amber-500/20"
            >
              Seguir Explorando la Carta
            </button>
          </div>
        </div>
      )}

      {/* 9. MODAL DE CÓDIGO QR DE LA TIENDA */}
      {isQrModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setIsQrModalOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-stone-900 border border-stone-800 rounded-3xl p-6 sm:p-7 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] relative text-center space-y-4 animate-in zoom-in-95 duration-150 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Ambient Radial Top Glow */}
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-40 bg-gradient-to-b from-amber-500/20 via-transparent to-transparent rounded-full blur-2xl pointer-events-none" />

            {/* Botón Cerrar */}
            <button
              type="button"
              onClick={() => setIsQrModalOpen(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-800/90 hover:bg-stone-700 text-stone-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer border border-stone-700/60"
            >
              <X size={15} />
            </button>

            {/* Header del QR */}
            <div className="flex flex-col items-center gap-2 pt-1 relative z-10">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shadow-lg shadow-amber-500/10">
                <QrCode size={28} />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/25 inline-block mb-1">
                  Komi Carta Digital
                </span>
                <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
                  {storeConfig.name}
                </h3>
                <p className="text-xs text-stone-400 mt-0.5">
                  Escanea para entrar a la carta digital desde tu celular
                </p>
              </div>
            </div>

            {/* Contenedor del Código QR */}
            <div className="bg-white p-4 rounded-2xl shadow-2xl inline-block mx-auto border-4 border-stone-800/80">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`Código QR ${storeConfig.name}`}
                  className="w-52 h-52 object-contain block mx-auto"
                />
              ) : (
                <div className="w-52 h-52 flex items-center justify-center text-stone-400 text-xs">
                  Generando código QR...
                </div>
              )}
            </div>

            {/* Botones de Acción: Descargar y Copiar */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {qrDataUrl && (
                <a
                  href={qrDataUrl}
                  download={`qr_${(storeConfig.slug || storeConfig.name || "tienda").replace(/[^a-zA-Z0-9]/g, "_")}.png`}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-stone-950 font-black text-xs flex items-center justify-center gap-1.5 transition-all shadow-md shadow-amber-500/20 active:scale-95 cursor-pointer"
                >
                  <Download size={14} />
                  <span>Descargar QR</span>
                </a>
              )}
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-4 py-2.5 rounded-xl bg-stone-800/90 hover:bg-stone-700 text-stone-200 font-bold text-xs flex items-center justify-center gap-1.5 border border-stone-700 transition-all active:scale-95 cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check size={14} className="text-emerald-400" />
                    <span className="text-emerald-400">¡Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy size={14} />
                    <span>Copiar Enlace</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL COMPARTIR EN REDES SOCIALES */}
      {isShareModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setIsShareModalOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-stone-900 border border-stone-800 rounded-3xl overflow-hidden shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)] relative animate-in zoom-in-95 duration-150 p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsShareModalOpen(false)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-800/90 hover:bg-stone-700 text-stone-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer border border-stone-700/60"
            >
              <X size={15} />
            </button>

            <div className="flex items-center gap-3 pr-8">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                <Share2 size={20} />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-black text-white truncate">Compartir tienda</h3>
                <p className="text-xs text-stone-400 truncate">{storeConfig.name}</p>
              </div>
            </div>

            {copiedInstagram && (
              <div className="p-3 rounded-xl bg-pink-500/15 border border-pink-500/35 text-pink-200 text-xs flex items-center gap-2">
                <Check size={14} className="text-pink-400 shrink-0" />
                <span>¡Enlace copiado! Pégalo en tu historia, bio o mensaje de Instagram.</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              {/* WhatsApp */}
              <a
                href={
                  typeof window !== "undefined"
                    ? `https://wa.me/?text=${encodeURIComponent(`¡Mira la carta digital de ${storeConfig.name}! Haz tu pedido aquí: ${window.location.href}`)}`
                    : "#"
                }
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-3 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-bold text-xs flex items-center gap-2.5 transition-all active:scale-95"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current shrink-0" aria-hidden="true">
                  <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.172.109-1.891-.125-.438-.141-1-.328-1.719-.641-3.031-1.313-5-4.375-5.156-4.578-.156-.203-1.234-1.641-1.234-3.125s.781-2.219 1.063-2.516c.281-.297.609-.375.813-.375s.406 0 .578.016c.188.016.438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.016.547-.109.203-.156.344-.313.516-.156.188-.328.406-.469.547-.156.156-.313.328-.141.641.172.313.781 1.297 1.688 2.094 1.156 1.031 2.125 1.359 2.438 1.516.313.156.484.125.672-.078.188-.203.781-.906.984-1.219.203-.313.406-.266.688-.156.281.109 1.797.844 2.109 1 .313.156.516.234.594.359.078.125.078.734-.172 1.438z" />
                </svg>
                <span>WhatsApp</span>
              </a>

              {/* Facebook */}
              <a
                href={
                  typeof window !== "undefined"
                    ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`
                    : "#"
                }
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-3 rounded-2xl bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-blue-300 font-bold text-xs flex items-center gap-2.5 transition-all active:scale-95"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current shrink-0" aria-hidden="true">
                  <path d="M13.5 22v-8.25h2.77l.41-3.22H13.5V8.48c0-.93.26-1.57 1.6-1.57h1.71V4.03c-.3-.04-1.31-.13-2.49-.13-2.46 0-4.15 1.5-4.15 4.26v2.37H7.38v3.22h2.79V22h3.33z" />
                </svg>
                <span>Facebook</span>
              </a>

              {/* Instagram */}
              <button
                type="button"
                onClick={handleShareInstagram}
                className="px-3.5 py-3 rounded-2xl bg-pink-500/15 hover:bg-pink-500/25 border border-pink-500/30 text-pink-300 font-bold text-xs flex items-center gap-2.5 transition-all active:scale-95 cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current shrink-0" aria-hidden="true">
                  <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5zm8.95 1.35a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z" />
                </svg>
                <span>Instagram</span>
              </button>

              {/* Telegram */}
              <a
                href={
                  typeof window !== "undefined"
                    ? `https://t.me/share/url?url=${encodeURIComponent(window.location.href)}&text=${encodeURIComponent(`¡Mira la carta digital de ${storeConfig.name}!`)}`
                    : "#"
                }
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-3 rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 font-bold text-xs flex items-center gap-2.5 transition-all active:scale-95"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current shrink-0" aria-hidden="true">
                  <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
                </svg>
                <span>Telegram</span>
              </a>

              {/* X / Twitter */}
              <a
                href={
                  typeof window !== "undefined"
                    ? `https://twitter.com/intent/tweet?text=${encodeURIComponent(`¡Mira la carta digital de ${storeConfig.name}!`)}&url=${encodeURIComponent(window.location.href)}`
                    : "#"
                }
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-3 rounded-2xl bg-stone-800/80 hover:bg-stone-700 border border-stone-700 text-stone-200 font-bold text-xs flex items-center gap-2.5 transition-all active:scale-95"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current shrink-0" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
                <span>X / Twitter</span>
              </a>

              {/* Copiar Enlace */}
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3.5 py-3 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-bold text-xs flex items-center gap-2.5 transition-all active:scale-95 cursor-pointer"
              >
                {copiedLink ? <Check size={15} className="text-emerald-400 shrink-0" /> : <Copy size={15} className="shrink-0" />}
                <span>{copiedLink ? "¡Copiado!" : "Copiar link"}</span>
              </button>
            </div>

            {canNativeShare && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-stone-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all active:scale-[0.99] cursor-pointer"
              >
                <Share2 size={15} />
                <span>Compartir con más apps</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  // Helper para renderizar cada tarjeta de producto
  function renderProductCard(product: Product) {
    const qtyInCart = getProductCartQty(product.id);
    const hasStockVal = typeof product.stock === 'number';
    const isTracked = product.track_stock !== false && hasStockVal;
    const isOutOfStock = isTracked && (product.stock as number) <= 0;
    const isLowStock = isTracked && (product.stock as number) > 0 && (product.stock as number) <= 3;

    return (
      <div
        key={product.id}
        className={`group bg-stone-900/80 rounded-2xl border transition-all flex flex-col overflow-hidden relative ${
          isOutOfStock
            ? "border-stone-800/60 opacity-60"
            : "border-stone-800 hover:border-amber-500/40 hover:shadow-lg hover:shadow-amber-500/5"
        }`}
      >
        {/* Imagen del Producto */}
        <div
          onClick={() => setSelectedProductDetail(product)}
          className="relative aspect-square w-full bg-stone-950 overflow-hidden cursor-pointer"
        >
          <Image
            src={product.image || "/menú.webp"}
            alt={product.title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, (max-width: 1024px) 25vw, 20vw"
            className="object-cover group-hover:scale-105 transition-transform duration-300"
            unoptimized={!shouldOptimizeImage(product.image)}
          />

          {/* Badge Top / Destacado */}
          {product.featured && (
            <span className="absolute top-2 left-2 bg-amber-500 text-black text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shadow">
              Top
            </span>
          )}

          {/* Badge Solo Local (No disponible para delivery) */}
          {product.available_for_delivery === false && (
            <span className="absolute top-2 right-2 bg-stone-950/90 text-orange-400 border border-orange-500/40 text-[9px] font-black px-1.5 py-0.5 rounded-md shadow backdrop-blur-xs flex items-center gap-1 z-10">
              <span>Solo Local</span>
            </span>
          )}

          {/* Badge de Stock */}
          {isOutOfStock ? (
            <span className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex items-center justify-center text-white text-xs font-black uppercase tracking-wider">
              Agotado
            </span>
          ) : isLowStock ? (
            <span className="absolute bottom-2 left-2 bg-rose-500/95 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md shadow">
              ¡Últimas {product.stock}!
            </span>
          ) : null}
        </div>

        {/* Info y Botones */}
        <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between">
          <div onClick={() => setSelectedProductDetail(product)} className="cursor-pointer">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider line-clamp-1">
                {product.category || "General"}
              </span>
              {isProductChargingTaper(product) && (
                <span
                  className="text-[8px] font-bold text-amber-400/90 bg-amber-500/15 px-1 py-0.2 rounded border border-amber-500/25 shrink-0"
                  title="Requiere táper (+S/ 1.00)"
                >
                  +Táper
                </span>
              )}
            </div>
            <h4 className="text-xs sm:text-sm font-bold text-white line-clamp-2 mt-0.5 leading-snug">
              {product.title}
            </h4>
          </div>

          <div className="mt-3 pt-2 border-t border-stone-800/80 flex items-center justify-between gap-1.5">
            <span className="text-xs sm:text-sm font-black text-white">
              S/ {(Number(product.price) || 0).toFixed(2)}
            </span>

            {isOutOfStock ? (
              <span className="text-[10px] text-stone-500 font-bold py-1 px-2 rounded-lg bg-stone-800/50">
                Agotado
              </span>
            ) : qtyInCart > 0 ? (
              <div className="flex items-center bg-amber-500 text-black rounded-xl p-0.5 font-bold shadow-sm">
                <button
                  type="button"
                  onClick={() => updateQuantity(product.id, qtyInCart - 1)}
                  className="w-6 h-6 flex items-center justify-center hover:bg-black/10 rounded-lg transition-colors cursor-pointer"
                  title="Disminuir"
                >
                  <Minus size={13} strokeWidth={2.5} />
                </button>
                <span className="px-2 text-xs font-black min-w-[16px] text-center">
                  {qtyInCart}
                </span>
                <button
                  type="button"
                  onClick={() => updateQuantity(product.id, qtyInCart + 1)}
                  className="w-6 h-6 flex items-center justify-center hover:bg-black/10 rounded-lg transition-colors cursor-pointer"
                  title="Aumentar"
                >
                  <Plus size={13} strokeWidth={2.5} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => addItem(product)}
                className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500 text-amber-400 hover:text-black border border-amber-500/30 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer active:scale-95 shadow-sm"
              >
                <Plus size={14} />
                <span className="hidden xs:inline">Añadir</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
