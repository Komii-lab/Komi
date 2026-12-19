"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Store,
  MessageCircle,
  Copy,
  Check,
  ExternalLink,
  Bike,
  Smartphone,
  Save,
  Globe,
  Palette,
  Loader2,
  Upload,
  ImageIcon,
  Star,
  Lock,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
} from "lucide-react";
import { useAuthStore } from "@/lib/stores/auth";
import { PresetBanner, DEFAULT_SYSTEM_BANNERS } from "@/app/api/superadmin/preset-banners/route";
import { uploadMediaFile } from "@/lib/image-compression";

export function StoreSettingsPanel({ embedded = false }: { embedded?: boolean }) {
  const { user } = useAuthStore();
  const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || '';

  // 1. ESTADOS DE CONFIGURACIÓN DE TIENDA
  const [slug, setSlug] = useState(user?.storeSlug || "");
  const [storeName, setStoreName] = useState(user?.restaurantName || "");
  const [whatsapp, setWhatsapp] = useState(user?.phone || "");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [deliveryCost, setDeliveryCost] = useState("5.00");
  const [allowDelivery, setAllowDelivery] = useState(true);
  const [allowTakeaway, setAllowTakeaway] = useState(true);
  const [yapeNumber, setYapeNumber] = useState(user?.phone?.replace(/\D/g, "") || "");
  const [yapeHolder, setYapeHolder] = useState(user?.restaurantName || "");
  const [isOpen, setIsOpen] = useState(true);
  const [department, setDepartment] = useState("Ica");
  const [province, setProvince] = useState("Pisco");
  const [district, setDistrict] = useState("San Andrés");
  const [deliveryZones, setDeliveryZones] = useState("Todo San Andrés, Pisco Centro y Paracas");
  const [allowedDistricts, setAllowedDistricts] = useState<string[]>(["San Andrés", "Pisco Centro"]);
  const [logoUrl, setLogoUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("/menú.webp");
  const [facebookUrl, setFacebookUrl] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [tiktokUrl, setTiktokUrl] = useState("");
  const [isBannerExpanded, setIsBannerExpanded] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  // Estados de Portadas Predeterminadas del Sistema
  const [presetBanners, setPresetBanners] = useState<PresetBanner[]>(DEFAULT_SYSTEM_BANNERS);
  const [loadingPresetBanners, setLoadingPresetBanners] = useState(true);

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [originUrl, setOriginUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Estado del permiso de módulo asignado por Super Admin
  const [storeModuleActive, setStoreModuleActive] = useState<boolean | null>(null);
  const [checkingModule, setCheckingModule] = useState(true);

  useEffect(() => {
    const checkModule = async () => {
      try {
        const querySlug = slug || tenantTarget || user?.storeSlug || "";
        const queryRestId = user?.restaurantId || user?.accountId || "";
        const res = await fetch(
          `/api/admin/modules/status?slug=${encodeURIComponent(querySlug)}&restaurantId=${encodeURIComponent(queryRestId)}`
        );
        const json = await res.json();
        if (json.ok && json.has_online_store !== undefined) {
          setStoreModuleActive(Boolean(json.has_online_store));
        }
      } catch (err) {
        console.warn("Could not check store module status", err);
      } finally {
        setCheckingModule(false);
      }
    };
    checkModule();
  }, [slug, tenantTarget, user?.storeSlug, user?.restaurantId, user?.accountId]);

  // Permiso de acceso a Tienda Online (otorgado por Super Admin a la empresa)
  const isSuperAdmin = user?.role === "superadmin";
  const hasStoreAccess =
    isSuperAdmin ||
    (storeModuleActive === true &&
      (user?.role === "owner" ||
        user?.role === "admin" ||
        (Array.isArray(user?.permissions) && user.permissions.includes("tab.store"))));

  // Estados para validación en tiempo real del identificador / slug
  const [slugCheckState, setSlugCheckState] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');
  const [slugCheckMsg, setSlugCheckMsg] = useState('');
  const checkSlugTimerRef = useRef<NodeJS.Timeout | null>(null);

  const checkSlugAvailability = (candidateSlug: string) => {
    if (checkSlugTimerRef.current) clearTimeout(checkSlugTimerRef.current);
    const clean = candidateSlug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, "");
    if (!clean) {
      setSlugCheckState('invalid');
      setSlugCheckMsg('Ingresa un nombre para tu enlace');
      return;
    }
    if (clean.length < 3) {
      setSlugCheckState('invalid');
      setSlugCheckMsg('El enlace debe tener al menos 3 caracteres');
      return;
    }

    setSlugCheckState('checking');
    checkSlugTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/store/check-slug?slug=${encodeURIComponent(clean)}&restaurantId=${encodeURIComponent(tenantTarget)}`);
        const json = await res.json();
        if (json.ok && json.available) {
          setSlugCheckState('available');
          setSlugCheckMsg(json.message || '¡Enlace disponible!');
        } else {
          setSlugCheckState('taken');
          setSlugCheckMsg(json.message || 'Este enlace ya está en uso por otro restaurante');
        }
      } catch {
        setSlugCheckState('idle');
      }
    }, 350);
  };

  const isQueBravazoLogo = (url?: string | null) => {
    if (!url || typeof url !== "string") return false;
    const l = url.toLowerCase();
    return (
      l.includes("1790382184144") ||
      l.includes("logo_que_bravazo") ||
      l.includes("que-bravazo-logo") ||
      l.includes("que_bravazo_logo")
    );
  };

  const applyConfig = (parsed: any, targetSlug?: string) => {
    if (!parsed) return;
    const isTargetQueBravazo = (targetSlug || slug || tenantTarget) === "quebravazo";
    if (parsed.name) setStoreName(parsed.name);
    if (parsed.slug) {
      setSlug(parsed.slug);
      setSlugCheckState('available');
      setSlugCheckMsg('Tu enlace actual');
    }
    if (parsed.whatsapp) setWhatsapp(parsed.whatsapp);
    if (parsed.address) setAddress(parsed.address);
    if (parsed.description) setDescription(parsed.description);
    if (parsed.deliveryCost !== undefined) setDeliveryCost(String(parsed.deliveryCost));
    if (parsed.allowDelivery !== undefined) setAllowDelivery(parsed.allowDelivery);
    if (parsed.allowTakeaway !== undefined) setAllowTakeaway(parsed.allowTakeaway);
    if (parsed.yapeNumber) setYapeNumber(parsed.yapeNumber);
    if (parsed.yapeHolder) setYapeHolder(parsed.yapeHolder);
    if (parsed.isOpen !== undefined) setIsOpen(parsed.isOpen);
    if (parsed.department) setDepartment(parsed.department);
    if (parsed.province) setProvince(parsed.province);
    if (parsed.district) setDistrict(parsed.district);
    if (parsed.deliveryZones) setDeliveryZones(parsed.deliveryZones);
    if (parsed.allowedDistricts && Array.isArray(parsed.allowedDistricts)) setAllowedDistricts(parsed.allowedDistricts);
    if (parsed.logo_url !== undefined) {
      const l = String(parsed.logo_url || "");
      if (isTargetQueBravazo || !isQueBravazoLogo(l)) {
        setLogoUrl(l);
      } else {
        setLogoUrl("");
      }
    }
    if (parsed.banner_url) setBannerUrl(parsed.banner_url);
    if (parsed.facebookUrl !== undefined) setFacebookUrl(parsed.facebookUrl || "");
    if (parsed.instagramUrl !== undefined) setInstagramUrl(parsed.instagramUrl || "");
    if (parsed.tiktokUrl !== undefined) setTiktokUrl(parsed.tiktokUrl || "");
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOriginUrl(window.location.origin);

      const targetSlug = slug || tenantTarget;
      const isTargetQueBravazo = targetSlug === "quebravazo";

      // Cargar localmente primero si existe de forma aislada
      try {
        const savedStore = targetSlug
          ? localStorage.getItem(`komi_store_settings_${targetSlug}`) || (isTargetQueBravazo ? localStorage.getItem("komi_store_settings") : null)
          : (isTargetQueBravazo ? localStorage.getItem("komi_store_settings") : null);
        const savedRest = targetSlug
          ? localStorage.getItem(`restaurant_settings_${targetSlug}`) || (isTargetQueBravazo ? localStorage.getItem("restaurant_settings") : null)
          : (isTargetQueBravazo ? localStorage.getItem("restaurant_settings") : null);
        if (savedStore) {
          const parsed = JSON.parse(savedStore);
          if (!targetSlug || !parsed.slug || parsed.slug === targetSlug) {
            applyConfig(parsed, targetSlug);
          }
        }
        if (savedRest) {
          const parsed = JSON.parse(savedRest);
          if (!targetSlug || !parsed.slug || parsed.slug === targetSlug) {
            applyConfig(parsed, targetSlug);
          }
        }
      } catch (e) {
        console.warn("Could not load local store settings", e);
      }

      // Cargar settings del tenant y banners predeterminados
      const tenantQuery = targetSlug ? `&slug=${encodeURIComponent(targetSlug)}` : "";
      Promise.all([
        fetch(`/api/admin/settings?key=komi_store_settings${tenantQuery}`).then((r) => r.json()).catch(() => ({})),
        fetch(`/api/admin/settings?key=restaurant_settings${tenantQuery}`).then((r) => r.json()).catch(() => ({})),
        fetch("/api/superadmin/preset-banners").then((r) => r.json()).catch(() => ({})),
      ])
        .then(([storeRes, restRes, bannersRes]) => {
          if (storeRes?.value) {
            applyConfig(storeRes.value);
            try {
              if (targetSlug) {
                localStorage.setItem(`komi_store_settings_${targetSlug}`, JSON.stringify(storeRes.value));
              } else {
                localStorage.setItem("komi_store_settings", JSON.stringify(storeRes.value));
              }
            } catch {}
          } else if (restRes?.value) {
            applyConfig(restRes.value);
          }

          if (bannersRes?.banners && Array.isArray(bannersRes.banners)) {
            setPresetBanners(bannersRes.banners);
            // Si el restaurante aún no tiene banner asignado, usar la predeterminada del sistema
            if (!storeRes?.value?.banner_url && !restRes?.value?.banner_url) {
              const defaultSystem = bannersRes.banners.find((b: PresetBanner) => b.isDefault);
              if (defaultSystem) setBannerUrl(defaultSystem.url);
            }
          }
        })
        .catch((e) => console.warn("Could not load remote store settings", e))
        .finally(() => {
          setIsLoading(false);
          setLoadingPresetBanners(false);
        });
    }
  }, [slug, tenantTarget]);

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingLogo(true);
    try {
      const url = await uploadMediaFile(file, { maxWidth: 800, maxHeight: 800 });
      setLogoUrl(url);
    } catch (err: any) {
      console.error("Error subiendo logo:", err);
      alert(err.message || "Error al subir el logo");
    } finally {
      setIsUploadingLogo(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  };

  const handleUploadBanner = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingBanner(true);
    try {
      const url = await uploadMediaFile(file, { maxWidth: 1280, maxHeight: 720 });
      setBannerUrl(url);
    } catch (err: any) {
      console.error("Error subiendo banner:", err);
      alert(err.message || "Error al subir la portada");
    } finally {
      setIsUploadingBanner(false);
      if (bannerInputRef.current) bannerInputRef.current.value = "";
    }
  };

  const storeUrl = `${originUrl}/t/${slug}`;

  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(storeUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, "") || tenantTarget || "mi-tienda";
    const isCleanQueBravazo = cleanSlug === "quebravazo";
    if (slugCheckState === 'taken') {
      setIsSaving(false);
      alert('El enlace URL elegido ya está en uso por otro negocio. Por favor cámbialo antes de guardar.');
      return;
    }

    const effectiveLogo = (!isCleanQueBravazo && isQueBravazoLogo(logoUrl)) ? "" : logoUrl.trim();

    const config = {
      name: storeName.trim(),
      slug: cleanSlug,
      whatsapp: whatsapp.trim(),
      address: address.trim(),
      description: description.trim(),
      department: department.trim(),
      province: province.trim(),
      district: district.trim(),
      deliveryZones: deliveryZones.trim(),
      allowedDistricts,
      allowedDeliveryLocation: deliveryZones.trim() || `${district.trim()}, ${province.trim()}`,
      deliveryCost: parseFloat(deliveryCost) || 0,
      allowDelivery,
      allowTakeaway,
      yapeNumber: yapeNumber.trim(),
      yapeHolder: yapeHolder.trim(),
      isOpen,
      logo_url: effectiveLogo,
      banner_url: bannerUrl.trim(),
      facebookUrl: facebookUrl.trim(),
      instagramUrl: instagramUrl.trim(),
      tiktokUrl: tiktokUrl.trim(),
      updated_at: new Date().toISOString(),
    };

    const reqHeaders: Record<string, string> = { "Content-Type": "application/json" };
    if (cleanSlug) {
      reqHeaders["x-restaurant-id"] = cleanSlug;
      reqHeaders["x-account-id"] = cleanSlug;
    }
    const tenantQuery = cleanSlug ? `?slug=${encodeURIComponent(cleanSlug)}` : "";

    try {
      await Promise.all([
        fetch(`/api/admin/settings${tenantQuery}`, {
          method: "PUT",
          headers: reqHeaders,
          body: JSON.stringify({
            key: "komi_store_settings",
            value: config,
          }),
        }),
        (async () => {
          try {
            const rRes = await fetch(`/api/admin/settings?key=restaurant_settings${cleanSlug ? `&slug=${encodeURIComponent(cleanSlug)}` : ""}`, {
              headers: reqHeaders,
            });
            const rJson = await rRes.json().catch(() => ({}));
            const currentRest = rJson?.value || {};
            const updatedRest = {
              ...currentRest,
              name: storeName.trim(),
              slug: cleanSlug,
              address: address.trim(),
              phone: whatsapp.trim(),
              department: department.trim(),
              province: province.trim(),
              district: district.trim(),
              deliveryZones: deliveryZones.trim(),
              allowedDistricts,
              allowedDeliveryLocation: deliveryZones.trim() || `${district.trim()}, ${province.trim()}`,
              logo_url: effectiveLogo,
              banner_url: bannerUrl.trim(),
              updated_at: new Date().toISOString(),
            };
            if (isCleanQueBravazo) {
              localStorage.setItem("restaurant_settings", JSON.stringify(updatedRest));
            }
            localStorage.setItem(`restaurant_settings_${cleanSlug}`, JSON.stringify(updatedRest));
            await fetch(`/api/admin/settings${tenantQuery}`, {
              method: "PUT",
              headers: reqHeaders,
              body: JSON.stringify({
                key: "restaurant_settings",
                value: updatedRest,
              }),
            });
          } catch (e) {
            console.warn("Could not sync restaurant_settings", e);
          }
        })(),
      ]);

      if (isCleanQueBravazo) {
        localStorage.setItem("komi_store_settings", JSON.stringify(config));
      }
      localStorage.setItem(`komi_store_settings_${cleanSlug}`, JSON.stringify(config));

      if (typeof window !== "undefined") {
        localStorage.setItem("komi_store_settings_updated", String(Date.now()));
        window.dispatchEvent(new Event("komi_store_settings_updated"));
        window.dispatchEvent(new CustomEvent("komi_store_settings_updated", { detail: config }));
      }

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3500);
    } catch (err) {
      console.error("Error saving settings:", err);
      if (isCleanQueBravazo) {
        localStorage.setItem("komi_store_settings", JSON.stringify(config));
      }
      localStorage.setItem(`komi_store_settings_${cleanSlug}`, JSON.stringify(config));
      if (typeof window !== "undefined") {
        localStorage.setItem("komi_store_settings_updated", String(Date.now()));
        window.dispatchEvent(new Event("komi_store_settings_updated"));
        window.dispatchEvent(new CustomEvent("komi_store_settings_updated", { detail: config }));
      }
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3500);
    } finally {
      setIsSaving(false);
    }
  };

  if (checkingModule || isLoading) {
    return (
      <div className="min-h-[500px] flex flex-col items-center justify-center gap-3">
        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-stone-500">Cargando configuración de tienda...</p>
      </div>
    );
  }

  if (!hasStoreAccess) {
    return (
      <div className="max-w-3xl mx-auto py-10 px-4 space-y-6 animate-in fade-in">
        <div className="bg-stone-900 border border-stone-800 rounded-3xl p-8 sm:p-10 text-center space-y-6 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />
          
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto shadow-inner">
            <Lock size={32} />
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            <span className="text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-stone-800 text-amber-400 border border-amber-500/20">
              Módulo Adicional • Plan Emprendedor
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Tienda Online & Carta Digital no habilitada
            </h2>
            <p className="text-xs sm:text-sm text-stone-400 leading-relaxed">
              El plan Emprendedor está enfocado en comandero móvil y control interno de mesas. 
              La Tienda Web interactiva con pedidos directos a WhatsApp está disponible como módulo adicional o en el Plan Pro Restobar.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left max-w-md mx-auto text-xs text-stone-300">
            <div className="p-3 bg-stone-950/70 border border-stone-800 rounded-xl flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
              <span>URL propia en komi.pe/t/[tu-nombre]</span>
            </div>
            <div className="p-3 bg-stone-950/70 border border-stone-800 rounded-xl flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
              <span>Pedidos directos a WhatsApp (0% comisión)</span>
            </div>
            <div className="p-3 bg-stone-950/70 border border-stone-800 rounded-xl flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
              <span>Cobro con QR Yape y Plin</span>
            </div>
            <div className="p-3 bg-stone-950/70 border border-stone-800 rounded-xl flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
              <span>Zonas y tarifas de delivery</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4 border-t border-stone-800">
            <a
              href={`https://wa.me/51983495868?text=Hola,%20deseo%20activar%20el%20módulo%20de%20Tienda%20Online%20en%20Komi%20para%20mi%20restaurante%20(${encodeURIComponent(user?.restaurantName || user?.name || "Mi Restaurante")})`}
              target="_blank"
              rel="noreferrer"
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 active:scale-95 transition-all cursor-pointer"
            >
              <Image src="/Wspicono.png" alt="WhatsApp" width={18} height={18} className="w-4 h-4 object-contain shrink-0" />
              <span>Solicitar Activación por WhatsApp</span>
            </a>
            <Link
              href="/admin/settings"
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white font-semibold text-xs transition-colors"
            >
              Volver a Configuración General
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`space-y-5 sm:space-y-6 w-full font-sans ${embedded ? "pb-4" : "pb-16"}`}>
      {/* Header Unificado de Tienda Online + Enlace Oficial + Copiar + Ver Tienda en una sola fila */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="min-w-0">
          {!embedded && (
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-500 mb-1">
              <span>Configuración</span>
              <span>/</span>
              <span className="text-amber-400 font-bold">Tienda Online</span>
            </div>
          )}
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Store className="w-5 h-5 text-amber-500 shrink-0" />
              Tienda Online & Catálogo Digital
            </h2>
            <span
              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                isOpen
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                  : "bg-stone-800 text-stone-400 border border-stone-700"
              }`}
            >
              {isOpen ? "En línea" : "Pausada"}
            </span>
          </div>
          <p className="text-xs text-stone-400 mt-0.5">
            Gestiona tu vitrina virtual, enlace, redes sociales, portada, delivery y cobros con Yape/Plin.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          <div className="flex items-center gap-2 bg-stone-950/90 px-3 py-2 rounded-xl border border-stone-800 text-xs font-mono text-amber-400 min-w-0 max-w-full sm:max-w-[290px]">
            <Globe size={14} className="text-stone-400 shrink-0" />
            <span className="truncate">{storeUrl}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex-1 sm:flex-initial justify-center px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-white font-bold text-xs flex items-center gap-1.5 transition-all border border-stone-700 cursor-pointer shrink-0"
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
            <Link
              href={`/t/${slug}`}
              target="_blank"
              className="flex-1 sm:flex-initial justify-center inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer shrink-0"
            >
              <ExternalLink size={14} />
              <span>Ver Tienda Online</span>
            </Link>
          </div>
        </div>
      </div>

      <form onSubmit={handleSaveStore} className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start animate-in fade-in duration-200">
          {/* Columna Izquierda: Información de la Tienda y WhatsApp */}
          <div className="lg:col-span-7 space-y-4">
            {/* Card: Datos Comerciales */}
            <div className="p-4 sm:p-5 rounded-2xl bg-stone-900 border border-stone-800 shadow-md space-y-3.5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-stone-800">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
                  <Store size={16} />
                </div>
                <h3 className="text-sm font-bold text-white">Identidad de la Tienda</h3>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Nombre Comercial de la Tienda *
                </label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-stone-300">
                      Identificador / Slug URL *
                    </label>
                    {slugCheckState === 'checking' && (
                      <span className="text-[10px] text-stone-400 flex items-center gap-1 font-medium">
                        <Loader2 size={10} className="animate-spin text-amber-400" />
                        Verificando...
                      </span>
                    )}
                    {slugCheckState === 'available' && (
                      <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                        <CheckCircle2 size={11} />
                        Disponible
                      </span>
                    )}
                    {slugCheckState === 'taken' && (
                      <span className="text-[10px] text-rose-400 font-bold flex items-center gap-1">
                        <AlertCircle size={11} />
                        Ocupado
                      </span>
                    )}
                  </div>
                  <div className={`flex items-center bg-stone-950 border rounded-xl px-3 py-2 text-xs transition-colors ${
                    slugCheckState === 'taken'
                      ? 'border-rose-500/80 ring-1 ring-rose-500/40 text-rose-300'
                      : slugCheckState === 'available'
                      ? 'border-emerald-500/80 ring-1 ring-emerald-500/30 text-emerald-300'
                      : 'border-stone-800 text-stone-400'
                  }`}>
                    <span className="font-mono select-none">/t/</span>
                    <input
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => {
                        const val = e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, "");
                        setSlug(val);
                        checkSlugAvailability(val);
                      }}
                      className="bg-transparent text-white font-mono focus:outline-none w-full ml-1"
                      placeholder="mi-restaurante"
                    />
                  </div>
                  {slugCheckMsg && (
                    <p className={`text-[10px] mt-1 font-medium ${
                      slugCheckState === 'taken'
                        ? 'text-rose-400'
                        : slugCheckState === 'available'
                        ? 'text-emerald-400'
                        : slugCheckState === 'invalid'
                        ? 'text-amber-400'
                        : 'text-stone-400'
                    }`}>
                      {slugCheckMsg}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    Número de WhatsApp para Pedidos *
                  </label>
                  <div className="flex items-center bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs">
                    <Image src="/Wspicono.png" alt="WhatsApp" width={16} height={16} className="w-4 h-4 object-contain mr-2 shrink-0" />
                    <input
                      type="tel"
                      required
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="Ej. 51987654321"
                      className="bg-transparent text-white font-mono focus:outline-none w-full"
                    />
                  </div>
                  <span className="text-[10px] text-stone-500 mt-1 block">
                    Incluye código de país (ej. 51 para Perú).
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Descripción o Eslogan del Catálogo
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Dirección Física o Punto de Retiro
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Ej. Urb. Los Jardines de San Andrés, Pisco"
                  className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Logo de la Tienda */}
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Logo de la Tienda (Top Bar, Portada y Perfil)
                </label>
                <div className="flex flex-col sm:flex-row items-center gap-4 bg-stone-950 p-3.5 rounded-xl border border-stone-800">
                  <div className="relative w-16 h-16 rounded-xl bg-stone-900 border border-stone-800 flex items-center justify-center overflow-hidden shrink-0">
                    {logoUrl ? (
                      <Image src={logoUrl} alt="Logo Preview" fill className="object-contain p-1.5" unoptimized />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-stone-600 gap-0.5">
                        <Store className="w-6 h-6" />
                        <span className="text-[8px] font-black uppercase tracking-wider text-stone-500">Sin Logo</span>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 w-full space-y-2">
                    <input
                      type="text"
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      placeholder="Sin logo asignado. Sube el logo oficial de tu restaurante"
                      className="w-full px-3 py-1.5 bg-stone-900 border border-stone-800 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500 font-mono"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleUploadLogo}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={isUploadingLogo}
                        onClick={() => logoInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-medium flex items-center gap-1.5 transition-colors border border-stone-700 cursor-pointer"
                      >
                        {isUploadingLogo ? (
                          <>
                            <Loader2 size={13} className="animate-spin text-amber-400" />
                            <span>Subiendo...</span>
                          </>
                        ) : (
                          <>
                            <Upload size={13} />
                            <span>Subir Logo Oficial</span>
                          </>
                        )}
                      </button>
                      {logoUrl && (
                        <button
                          type="button"
                          onClick={() => setLogoUrl("")}
                          className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-medium transition-colors border border-rose-500/20 cursor-pointer"
                        >
                          Remover Logo
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Portada / Banner de la Tienda (Colapsable con vista activa) */}
              <div className="rounded-2xl bg-stone-950 border border-stone-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setIsBannerExpanded((prev) => !prev)}
                  className="w-full p-3.5 flex items-center justify-between gap-3 hover:bg-stone-900/60 transition-colors cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-16 h-10 rounded-lg bg-stone-900 border border-stone-800 overflow-hidden shrink-0 flex items-center justify-center">
                      {bannerUrl ? (
                        <Image src={bannerUrl} alt="Banner activo" fill className="object-cover" unoptimized />
                      ) : (
                        <ImageIcon size={16} className="text-stone-600" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-stone-200 block">
                        Portada / Banner Principal
                      </span>
                      <span className="text-[11px] text-amber-400 font-medium truncate block">
                        {presetBanners.find((b) => b.url === bannerUrl)?.title
                          ? `Portada activa: ${presetBanners.find((b) => b.url === bannerUrl)?.title}`
                          : bannerUrl
                            ? "Portada personalizada activa"
                            : "Sin portada asignada"}
                      </span>
                    </div>
                  </div>
                  <ChevronDown
                    size={16}
                    className={`text-stone-400 shrink-0 transition-transform duration-200 ${isBannerExpanded ? "rotate-180" : ""}`}
                  />
                </button>

                {isBannerExpanded && (
                <div className="space-y-4 px-4 pb-4 pt-2 border-t border-stone-800/80">
                  {/* Vista Previa Panorámica */}
                  <div className="relative aspect-[3/1] w-full rounded-xl bg-stone-900 border border-stone-800 flex items-center justify-center overflow-hidden shadow-inner">
                    {bannerUrl ? (
                      <>
                        <Image src={bannerUrl} alt="Banner Preview" fill className="object-cover" unoptimized />
                        <div className="absolute inset-0 bg-gradient-to-t from-stone-950/80 via-transparent to-black/30" />
                        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs text-white">
                          <span className="font-semibold drop-shadow truncate">
                            {storeName || "Vista previa en tu tienda"}
                          </span>
                          <span className="text-[10px] bg-black/60 backdrop-blur px-2 py-0.5 rounded-full border border-white/20">
                            Previsualización en vivo
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex items-center gap-2 text-stone-600 text-xs">
                        <ImageIcon size={20} />
                        <span>Sin portada asignada</span>
                      </div>
                    )}
                  </div>

                  {/* Selector: Portadas Predeterminadas del Sistema */}
                  <div className="pt-2 border-t border-stone-800/80 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-stone-300 flex items-center gap-1.5">
                        <Palette size={14} className="text-amber-400" />
                        Elige una Portada Predeterminada del Sistema:
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const defaultOne = presetBanners.find((b) => b.isDefault) || presetBanners[0];
                          if (defaultOne) setBannerUrl(defaultOne.url);
                        }}
                        className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1 transition cursor-pointer"
                        title="Restablecer al fondo predeterminado del sistema"
                      >
                        <Star size={11} className="fill-amber-400" />
                        <span>Restablecer a Predeterminada</span>
                      </button>
                    </div>

                    {/* Grilla de Portadas Predeterminadas */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {presetBanners.map((preset) => {
                        const isSelected = bannerUrl === preset.url;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setBannerUrl(preset.url)}
                            className={`group relative rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                              isSelected
                                ? "border-amber-500 ring-2 ring-amber-500/30 scale-[1.02] shadow-lg shadow-amber-500/10"
                                : "border-stone-800 hover:border-stone-700 bg-stone-900/60"
                            }`}
                          >
                            <div className="relative aspect-[16/9] w-full bg-stone-900">
                              <Image
                                src={preset.url}
                                alt={preset.title}
                                fill
                                className="object-cover group-hover:scale-105 transition-transform duration-300"
                                unoptimized
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                              {isSelected && (
                                <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-amber-500 text-stone-950 flex items-center justify-center font-bold text-[10px] shadow">
                                  <Check size={12} strokeWidth={3} />
                                </div>
                              )}
                              {preset.isDefault && (
                                <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 backdrop-blur text-[9px] font-bold text-amber-400 border border-amber-500/30 flex items-center gap-0.5">
                                  <Star size={9} className="fill-amber-400" />
                                  <span>Default</span>
                                </div>
                              )}
                            </div>
                            <div className="p-2 bg-stone-900">
                              <p className="text-[11px] font-bold text-white truncate">
                                {preset.title}
                              </p>
                              <span className="text-[9px] text-stone-400 block truncate">
                                {preset.category || "General"}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Subir Portada Personalizada */}
                  <div className="pt-2 border-t border-stone-800/80 space-y-2">
                    <span className="text-[11px] font-semibold text-stone-400 block">
                      O si lo prefieres, sube una portada personalizada propia:
                    </span>
                    <div className="flex flex-col sm:flex-row items-center gap-2">
                      <input
                        type="text"
                        value={bannerUrl}
                        onChange={(e) => setBannerUrl(e.target.value)}
                        placeholder="URL del banner o sube un archivo"
                        className="w-full px-3 py-1.5 bg-stone-900 border border-stone-800 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500 font-mono"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          ref={bannerInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleUploadBanner}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={isUploadingBanner}
                          onClick={() => bannerInputRef.current?.click()}
                          className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-medium flex items-center gap-1.5 transition-colors border border-stone-700 cursor-pointer"
                        >
                          {isUploadingBanner ? (
                            <>
                              <Loader2 size={13} className="animate-spin text-amber-400" />
                              <span>Subiendo...</span>
                            </>
                          ) : (
                            <>
                              <Upload size={13} />
                              <span>Subir Portada</span>
                            </>
                          )}
                        </button>
                        {bannerUrl && (
                          <button
                            type="button"
                            onClick={() => setBannerUrl("")}
                            className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-medium transition-colors border border-rose-500/20 cursor-pointer"
                          >
                            Remover
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                )}
              </div>
            </div>
          </div>

          {/* Columna Derecha: Yape/Plin, Redes Sociales, Modalidades de Entrega, Estado y Guardado */}
          <div className="lg:col-span-5 space-y-4">
            {/* Card: Cobro por Yape / Plin + Redes Sociales */}
            <div className="p-4 sm:p-5 rounded-2xl bg-stone-900 border border-stone-800 shadow-md space-y-3.5">
              <div className="flex items-center gap-2.5 pb-2.5 border-b border-stone-800">
                <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center">
                  <Smartphone size={16} />
                </div>
                <h3 className="text-sm font-bold text-white">Cobro por Yape / Plin & Redes</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    Número de Yape / Plin
                  </label>
                  <input
                    type="text"
                    value={yapeNumber}
                    onChange={(e) => setYapeNumber(e.target.value)}
                    placeholder="Ej. 987654321"
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    Titular de la Cuenta
                  </label>
                  <input
                    type="text"
                    value={yapeHolder}
                    onChange={(e) => setYapeHolder(e.target.value)}
                    placeholder="Ej. Que Bravazo! Restobar"
                    className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Redes Sociales (Instagram, Facebook, TikTok) */}
              <div className="pt-2.5 border-t border-stone-800/80 space-y-2.5">
                <p className="text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                  Redes Sociales (visibles en tu tienda online)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                      Instagram
                    </label>
                    <input
                      type="text"
                      value={instagramUrl}
                      onChange={(e) => setInstagramUrl(e.target.value)}
                      placeholder="@tunegocio o URL"
                      className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                      Facebook
                    </label>
                    <input
                      type="text"
                      value={facebookUrl}
                      onChange={(e) => setFacebookUrl(e.target.value)}
                      placeholder="facebook.com/..."
                      className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                      TikTok
                    </label>
                    <input
                      type="text"
                      value={tiktokUrl}
                      onChange={(e) => setTiktokUrl(e.target.value)}
                      placeholder="@tunegocio o URL"
                      className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Card: Opciones de Entrega y Delivery (en columna derecha, debajo de Yape/Plin) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-stone-900 border border-stone-800 shadow-md space-y-3.5">
              <div className="flex items-center gap-2.5 pb-2.5 border-b border-stone-800">
                <div className="w-8 h-8 rounded-xl bg-orange-500/10 border border-orange-500/20 text-orange-400 flex items-center justify-center">
                  <Bike size={16} />
                </div>
                <h3 className="text-sm font-bold text-white">Modalidades de Entrega</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-stone-950 border border-stone-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">Delivery a domicilio</span>
                    <input
                      type="checkbox"
                      checked={allowDelivery}
                      onChange={(e) => setAllowDelivery(e.target.checked)}
                      className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-400 mb-1">Costo estándar (S/)</label>
                    <input
                      type="number"
                      step="0.5"
                      disabled={!allowDelivery}
                      value={deliveryCost}
                      onChange={(e) => setDeliveryCost(e.target.value)}
                      className="w-full px-3 py-1.5 bg-stone-900 border border-stone-800 rounded-lg text-xs text-white focus:outline-none focus:border-amber-500 disabled:opacity-40"
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-stone-950 border border-stone-800 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-white block">Retiro en local</span>
                    <span className="text-[11px] text-stone-400">Sin costo adicional</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={allowTakeaway}
                    onChange={(e) => setAllowTakeaway(e.target.checked)}
                    className="w-4 h-4 accent-amber-500 rounded cursor-pointer shrink-0"
                  />
                </div>
              </div>
            </div>

            {/* Card: Estado Operativo */}
            <div className="p-5 sm:p-6 rounded-2xl bg-stone-900 border border-stone-800 shadow-md space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-white">Estado de la Tienda</h4>
                  <p className="text-xs text-stone-400 mt-0.5">
                    {isOpen ? "Aceptando pedidos actualmente" : "Pausada temporalmente"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsOpen(!isOpen)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                    isOpen ? "bg-emerald-500" : "bg-stone-700"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      isOpen ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Botón Guardar Cambios */}
            <div className="space-y-3">
              <button
                type="submit"
                disabled={isSaving || slugCheckState === 'taken' || slugCheckState === 'invalid' || slugCheckState === 'checking'}
                className="w-full py-3.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] disabled:opacity-50 text-black font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all cursor-pointer"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Guardando en el Sistema...</span>
                  </>
                ) : (
                  <>
                    <Save size={17} />
                    <span>Guardar Configuración de Tienda</span>
                  </>
                )}
              </button>

              {savedSuccess && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-center text-xs text-emerald-400 font-bold animate-in fade-in">
                  ✓ ¡Configuración guardada exitosamente! Los cambios ya están activos en tu catálogo web.
                </div>
              )}
            </div>
          </div>
        </form>


    </div>
  );
}

export default StoreSettingsPanel;
