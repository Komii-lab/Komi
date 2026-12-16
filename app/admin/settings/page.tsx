"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Building2,
  Palette,
  Receipt,
  Store,
  Save,
  Upload,
  Trash2,
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Copy,
  Printer,
  ChevronRight,
  ShieldCheck,
  Search,
  FileText,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  CreditCard,
  Plus,
  ChevronDown,
  ChevronUp,
  Coins,
  DollarSign,
  Smartphone,
  QrCode,
  Eye,
  EyeOff,
  Image as ImageIcon,
  MapPin,
  Info,
} from "lucide-react";
import { useDniRucLookup } from "@/hooks/useDniRucLookup";
import { useAuthStore } from "@/lib/stores/auth";
import { uploadMediaFile } from "@/lib/image-compression";
import {
  PaymentMethodConfig,
  PaymentGlobalSettings,
  DEFAULT_PAYMENT_CONFIG,
} from "@/types";
import {
  PERU_LOCATIONS,
  getProvincesForDepartment,
  getDistrictsForProvince,
} from "@/lib/constants/peru-locations";
import { DeviceHardwareSettingsCard } from "@/components/shared/DeviceHardwareModal";

export type { PaymentMethodConfig, PaymentGlobalSettings };
export { DEFAULT_PAYMENT_CONFIG };

export default function BusinessSettingsPage() {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<"negocio" | "apariencia" | "comprobantes" | "tienda" | "pagos">("negocio");
  const [hasOnlineStore, setHasOnlineStore] = useState<boolean>(true);

  // 1. Datos del Negocio
  const [businessName, setBusinessName] = useState(user?.restaurantName || "");
  const [rucNit, setRucNit] = useState(user?.dni || "");
  const [shortDescription, setShortDescription] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState(user?.phone || "");
  const [email, setEmail] = useState(user?.email || "");
  const [website, setWebsite] = useState("");

  // Ubicación Geográfica & Delimitación de Delivery (Perú)
  const [department, setDepartment] = useState("Ica");
  const [province, setProvince] = useState("Pisco");
  const [district, setDistrict] = useState("San Andrés");
  const [deliveryZones, setDeliveryZones] = useState("Todo San Andrés, Pisco Centro y Paracas");
  const [allowedDistricts, setAllowedDistricts] = useState<string[]>(["San Andrés", "Pisco Centro"]);

  const availableProvinces = useMemo(() => {
    return getProvincesForDepartment(department);
  }, [department]);

  const availableDistricts = useMemo(() => {
    return getDistrictsForProvince(department, province);
  }, [department, province]);

  // 2. Apariencia & Localización
  const [primaryColor, setPrimaryColor] = useState("#f59e0b");
  const [logoUrl, setLogoUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("/menú.webp");
  const [currency, setCurrency] = useState("PEN (S/) — Sol Peruano");
  const [language, setLanguage] = useState("Español");
  const [timeZone, setTimeZone] = useState("America/Lima (UTC-5, Perú)");
  const [dateFormat, setDateFormat] = useState("Dia/Mes/Año (dd/MM/yyyy)");

  // 3. Comprobantes / Facturación SUNAT
  const [electronicBillingEnabled, setElectronicBillingEnabled] = useState(false);
  const [ticketFooter, setTicketFooter] = useState("¡GRACIAS POR SU PREFERENCIA! VUELVA PRONTO.");
  const [ticketLegal, setTicketLegal] = useState("Representación Impresa de la Boleta / Factura Electrónica");
  const [sunatRuc, setSunatRuc] = useState("");
  const [sunatRazonSocial, setSunatRazonSocial] = useState("");
  const [sunatNombreComercial, setSunatNombreComercial] = useState("");
  const [sunatDireccion, setSunatDireccion] = useState("");
  const [serieBoleta, setSerieBoleta] = useState("B001");
  const [serieFactura, setSerieFactura] = useState("F001");
  const [serieNotaVenta, setSerieNotaVenta] = useState("NV01");
  const [billingMode, setBillingMode] = useState<"mock" | "production">("mock");
  const [pseProvider, setPseProvider] = useState<string>("nubefact");
  const [pseApiUrl, setPseApiUrl] = useState("https://api.nubefact.com/api/v1/");
  const [pseApiToken, setPseApiToken] = useState("");
  const [showPseToken, setShowPseToken] = useState(false);
  const [isTestingPse, setIsTestingPse] = useState(false);
  const [pseTestResult, setPseTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // Bloque 2: Datos Fiscales del Establecimiento
  const [sunatAnexo, setSunatAnexo] = useState("0000");
  const [sunatUbigeo, setSunatUbigeo] = useState("110301");
  const [sunatRegimen, setSunatRegimen] = useState<string>("mype");

  // Bloque 3: Impuestos y Formato de Impresión
  const [sunatAfectacionIgv, setSunatAfectacionIgv] = useState<string>("10");
  const [ticketPaperWidth, setTicketPaperWidth] = useState<"80mm" | "58mm">("80mm");
  const [ticketLogoUrl, setTicketLogoUrl] = useState("");
  const [isUploadingTicketLogo, setIsUploadingTicketLogo] = useState(false);
  const ticketLogoInputRef = useRef<HTMLInputElement>(null);

  const { lookup: lookupSunatSettings, loading: isLookingUpSunat } = useDniRucLookup();

  // 4. Tienda Online
  const [storeSlug, setStoreSlug] = useState(user?.storeSlug || "");
  const [deliveryCost, setDeliveryCost] = useState("5.00");
  const [allowDelivery, setAllowDelivery] = useState(true);
  const [allowTakeaway, setAllowTakeaway] = useState(true);
  const [yapeNumber, setYapeNumber] = useState(user?.phone?.replace(/\D/g, "") || "");
  const [yapeHolder, setYapeHolder] = useState(user?.restaurantName || "");
  const [isOpen, setIsOpen] = useState(true);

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

  const getInitialSlug = () => {
    if (typeof window !== "undefined") {
      try {
        const activeSlug = localStorage.getItem("active_store_slug");
        if (activeSlug && activeSlug.trim()) return activeSlug.trim().toLowerCase();

        const authData = localStorage.getItem("ventify-auth");
        if (authData) {
          const parsed = JSON.parse(authData);
          const u = parsed?.state?.user;
          if (u?.storeSlug) return u.storeSlug.trim().toLowerCase();
          if (u?.restaurantId && u.restaurantId !== "acc_que_bravazo") return u.restaurantId.trim().toLowerCase();
        }
      } catch {}
    }
    return "";
  };

  const effectiveStoreSlug = (
    storeSlug ||
    user?.storeSlug ||
    (user as any)?.restaurantId ||
    getInitialSlug() ||
    ""
  ).trim().toLowerCase().replace(/[^a-z0-9-_]/g, "");
  const cleanSlug = effectiveStoreSlug;
  const isQueBravazo = cleanSlug === "quebravazo";

  // 5. Métodos de Pago
  const [paymentSettings, setPaymentSettings] = useState<PaymentGlobalSettings>(() => {
    if (typeof window !== "undefined") {
      try {
        const targetSlug = getInitialSlug();
        const stored = targetSlug
          ? localStorage.getItem(`komi_payment_methods_settings_${targetSlug}`) || (targetSlug === "quebravazo" ? localStorage.getItem("komi_payment_methods_settings") : null)
          : localStorage.getItem("komi_payment_methods_settings");
        if (stored) return JSON.parse(stored);
      } catch {}
    }
    return DEFAULT_PAYMENT_CONFIG;
  });
  const [isSavingPayments, setIsSavingPayments] = useState(false);
  const [savedPaymentsSuccess, setSavedPaymentsSuccess] = useState(false);
  const [isMethodsAccordionOpen, setIsMethodsAccordionOpen] = useState(true);

  // Estados UI
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [showSetupGuide, setShowSetupGuide] = useState(true);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [originUrl, setOriginUrl] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const qrInputRef = useRef<HTMLInputElement>(null);
  const [activeUploadingMethodId, setActiveUploadingMethodId] = useState<string | null>(null);

  // Carga inicial de datos desde Supabase y localStorage
  useEffect(() => {
    if (typeof window !== "undefined") {
      setOriginUrl(window.location.origin);
      const targetSlug = effectiveStoreSlug || getInitialSlug();
      const isTargetQueBravazo = targetSlug === "quebravazo";

      // 1. Carga inmediata de localStorage protegida por slug
      try {
        const localRest = targetSlug
          ? localStorage.getItem(`restaurant_settings_${targetSlug}`) || (isTargetQueBravazo ? localStorage.getItem("restaurant_settings") : null)
          : (isTargetQueBravazo ? localStorage.getItem("restaurant_settings") : null);
        const localStore = targetSlug
          ? localStorage.getItem(`komi_store_settings_${targetSlug}`) || (isTargetQueBravazo ? localStorage.getItem("komi_store_settings") : null)
          : (isTargetQueBravazo ? localStorage.getItem("komi_store_settings") : null);
        const localSunat = targetSlug
          ? localStorage.getItem(`restaurant_sunat_settings_${targetSlug}`) || (isTargetQueBravazo ? localStorage.getItem("restaurant_sunat_settings") : null)
          : (isTargetQueBravazo ? localStorage.getItem("restaurant_sunat_settings") : null);
        const localPay = targetSlug
          ? localStorage.getItem(`komi_payment_methods_settings_${targetSlug}`) || (isTargetQueBravazo ? localStorage.getItem("komi_payment_methods_settings") : null)
          : (isTargetQueBravazo ? localStorage.getItem("komi_payment_methods_settings") : null);

        if (localPay) {
          try {
            setPaymentSettings(JSON.parse(localPay));
          } catch {}
        }

        let storeLogoCandidate = "";
        if (localStore) {
          try {
            const s = JSON.parse(localStore);
            if (!targetSlug || !s.slug || s.slug === targetSlug) {
              if (s.slug) setStoreSlug(s.slug);
              if (s.name) setBusinessName(s.name);
              if (s.address) setAddress(s.address);
              if (s.whatsapp) setPhone(s.whatsapp);
              if (s.deliveryCost !== undefined) setDeliveryCost(String(s.deliveryCost));
              if (s.allowDelivery !== undefined) setAllowDelivery(s.allowDelivery);
              if (s.allowTakeaway !== undefined) setAllowTakeaway(s.allowTakeaway);
              if (s.yapeNumber) setYapeNumber(s.yapeNumber);
              if (s.yapeHolder) setYapeHolder(s.yapeHolder);
              if (s.isOpen !== undefined) setIsOpen(s.isOpen);
              if (s.department) setDepartment(s.department);
              if (s.province) setProvince(s.province);
              if (s.district) setDistrict(s.district);
              if (s.deliveryZones) setDeliveryZones(s.deliveryZones);
              if (s.allowedDistricts && Array.isArray(s.allowedDistricts)) setAllowedDistricts(s.allowedDistricts);
              if (s.logo_url) {
                const sL = String(s.logo_url);
                if (isTargetQueBravazo || !isQueBravazoLogo(sL)) {
                  storeLogoCandidate = sL;
                  setLogoUrl(sL);
                }
              }
              if (s.banner_url) setBannerUrl(s.banner_url);
            }
          } catch {}
        }

        if (localRest) {
          try {
            const p = JSON.parse(localRest);
            if (!targetSlug || !p.slug || p.slug === targetSlug) {
              if (p.name) setBusinessName(p.name);
              if (p.ruc) setRucNit(p.ruc);
              if (p.description) setShortDescription(p.description);
              if (p.address && !storeLogoCandidate) setAddress(p.address);
              if (p.phone && !storeLogoCandidate) setPhone(p.phone);
              if (p.email) setEmail(p.email);
              if (p.website) setWebsite(p.website);
              if (p.department) setDepartment(p.department);
              if (p.province) setProvince(p.province);
              if (p.district) setDistrict(p.district);
              if (p.deliveryZones) setDeliveryZones(p.deliveryZones);
              if (p.allowedDistricts && Array.isArray(p.allowedDistricts)) setAllowedDistricts(p.allowedDistricts);
              if (p.logo_url) {
                const pL = String(p.logo_url);
                if (isTargetQueBravazo || !isQueBravazoLogo(pL)) {
                  if (!storeLogoCandidate) setLogoUrl(pL);
                } else if (storeLogoCandidate) {
                  setLogoUrl(storeLogoCandidate);
                } else {
                  setLogoUrl("");
                }
              }
              if (p.banner_url && !bannerUrl) setBannerUrl(p.banner_url);
              if (p.primary_color) setPrimaryColor(p.primary_color);
              if (p.ticket_footer) setTicketFooter(p.ticket_footer);
              if (p.ticket_legal) setTicketLegal(p.ticket_legal);
              if (p.currency) setCurrency(p.currency);
              if (p.language) setLanguage(p.language);
              if (p.timeZone) setTimeZone(p.timeZone);
              if (p.dateFormat) setDateFormat(p.dateFormat);
            }
          } catch {}
        }

        if (localSunat) {
          try {
            const su = JSON.parse(localSunat);
            if (isTargetQueBravazo) {
              if (su.ruc) setSunatRuc(su.ruc);
              if (su.razonSocial) setSunatRazonSocial(su.razonSocial);
              if (su.nombreComercial) setSunatNombreComercial(su.nombreComercial);
              if (su.direccion) setSunatDireccion(su.direccion);
            } else {
              const isPollutedComercial = !su.nombreComercial || su.nombreComercial === "Que Bravazo! Restobar" || su.nombreComercial === "QUEBRAVAZO!";
              const isPollutedRazon = !su.razonSocial || su.razonSocial === "QUE BRAVAZO RESTOBAR S.A.C." || su.razonSocial === "QUE BRAVAZO RESTOBAR";
              const isPollutedRuc = !su.ruc || su.ruc === "20608945123" || su.ruc === "10410018531";
              const isPollutedDir = !su.direccion || su.direccion === "Urb. Los Jardines de San Andrés, Pisco, Ica" || su.direccion === "URB. LOS JARDINES DE SAN ANDRÉS MZ C-A LT 5";

              if (!isPollutedComercial) setSunatNombreComercial(su.nombreComercial);
              if (!isPollutedRazon) setSunatRazonSocial(su.razonSocial);
              if (!isPollutedRuc) setSunatRuc(su.ruc);
              if (!isPollutedDir) setSunatDireccion(su.direccion);
            }
            if (su.serieBoleta) setSerieBoleta(su.serieBoleta);
            if (su.serieFactura) setSerieFactura(su.serieFactura);
            if (su.serieNotaVenta) setSerieNotaVenta(su.serieNotaVenta);
            if (su.billingMode) setBillingMode(su.billingMode);
            if (su.pseProvider) setPseProvider(su.pseProvider);
            if (su.pseApiUrl && (isTargetQueBravazo || !su.pseApiUrl.includes("20608945123"))) setPseApiUrl(su.pseApiUrl);
            if (su.pseApiToken) setPseApiToken(su.pseApiToken);
            if (su.sunatAnexo) setSunatAnexo(su.sunatAnexo);
            if (su.sunatUbigeo) setSunatUbigeo(su.sunatUbigeo);
            if (su.sunatRegimen) setSunatRegimen(su.sunatRegimen);
            if (su.sunatAfectacionIgv) setSunatAfectacionIgv(su.sunatAfectacionIgv);
            if (su.ticketPaperWidth) setTicketPaperWidth(su.ticketPaperWidth);
            if (su.ticketLogoUrl) setTicketLogoUrl(su.ticketLogoUrl);
            if (su.electronicBillingEnabled !== undefined) setElectronicBillingEnabled(Boolean(su.electronicBillingEnabled));
          } catch {}
        }
      } catch (e) {
        console.warn("Could not parse local settings", e);
      }

      // 2. Sincronizar desde base de datos con headers y slug explícito
      const tenantHeaders: Record<string, string> = {};
      if (targetSlug) {
        tenantHeaders["x-restaurant-id"] = targetSlug;
        tenantHeaders["x-account-id"] = targetSlug;
      }
      const tenantQuery = targetSlug ? `&slug=${encodeURIComponent(targetSlug)}` : "";

      Promise.all([
        fetch(`/api/admin/settings?key=komi_store_settings${tenantQuery}`, { headers: tenantHeaders }).then((r) => r.json()).catch(() => ({})),
        fetch(`/api/admin/settings?key=restaurant_settings${tenantQuery}`, { headers: tenantHeaders }).then((r) => r.json()).catch(() => ({})),
        fetch(`/api/admin/settings?key=restaurant_sunat_settings${tenantQuery}`, { headers: tenantHeaders }).then((r) => r.json()).catch(() => ({})),
        fetch(`/api/admin/settings?key=komi_payment_methods_settings${tenantQuery}`, { headers: tenantHeaders }).then((r) => r.json()).catch(() => ({})),
        fetch(`/api/admin/media${targetSlug ? `?slug=${encodeURIComponent(targetSlug)}` : ""}`, { headers: tenantHeaders }).then((r) => r.json()).catch(() => ({})),
      ]).then(([storeRes, restRes, sunatRes, payRes, mediaRes]) => {
        if (payRes?.value) {
          setPaymentSettings(payRes.value);
        }

        let resolvedLogo = "";

        if (storeRes?.value) {
          const s = storeRes.value;
          if (s.slug) setStoreSlug(s.slug);
          if (s.name) setBusinessName(s.name);
          if (s.address) setAddress(s.address);
          if (s.whatsapp) setPhone(s.whatsapp);
          if (s.deliveryCost !== undefined) setDeliveryCost(String(s.deliveryCost));
          if (s.allowDelivery !== undefined) setAllowDelivery(s.allowDelivery);
          if (s.allowTakeaway !== undefined) setAllowTakeaway(s.allowTakeaway);
          if (s.yapeNumber) setYapeNumber(s.yapeNumber);
          if (s.yapeHolder) setYapeHolder(s.yapeHolder);
          if (s.isOpen !== undefined) setIsOpen(s.isOpen);
          if (s.department) setDepartment(s.department);
          if (s.province) setProvince(s.province);
          if (s.district) setDistrict(s.district);
          if (s.deliveryZones) setDeliveryZones(s.deliveryZones);
          if (s.allowedDistricts && Array.isArray(s.allowedDistricts)) setAllowedDistricts(s.allowedDistricts);
          if (s.banner_url) setBannerUrl(s.banner_url);
          if (s.logo_url) {
            const sl = String(s.logo_url);
            if (isTargetQueBravazo || !isQueBravazoLogo(sl)) {
              resolvedLogo = sl;
            }
          }
        }

        if (restRes?.value) {
          const p = restRes.value;
          if (p.name && !storeRes?.value?.name) setBusinessName(p.name);
          if (p.ruc) setRucNit(p.ruc);
          if (p.description) setShortDescription(p.description);
          if (p.address && !storeRes?.value?.address) setAddress(p.address);
          if (p.department && !storeRes?.value?.department) setDepartment(p.department);
          if (p.province && !storeRes?.value?.province) setProvince(p.province);
          if (p.district && !storeRes?.value?.district) setDistrict(p.district);
          if (p.deliveryZones && !storeRes?.value?.deliveryZones) setDeliveryZones(p.deliveryZones);
          if (p.allowedDistricts && Array.isArray(p.allowedDistricts) && !storeRes?.value?.allowedDistricts) setAllowedDistricts(p.allowedDistricts);
          if (p.phone && !storeRes?.value?.whatsapp) setPhone(p.phone);
          if (p.email) setEmail(p.email);
          if (p.website) setWebsite(p.website);
          if (p.banner_url && !storeRes?.value?.banner_url) setBannerUrl(p.banner_url);
          if (p.primary_color) setPrimaryColor(p.primary_color);
          if (p.ticket_footer) setTicketFooter(p.ticket_footer);
          if (p.ticket_legal) setTicketLegal(p.ticket_legal);
          if (p.currency) setCurrency(p.currency);
          if (p.language) setLanguage(p.language);
          if (p.timeZone) setTimeZone(p.timeZone);
          if (p.dateFormat) setDateFormat(p.dateFormat);
          if (p.logo_url) {
            const pl = String(p.logo_url);
            if (isTargetQueBravazo || !isQueBravazoLogo(pl)) {
              if (!resolvedLogo) resolvedLogo = pl;
            }
          }
        }

        // Si es Que Bravazo y aún no hay logo, fallback a media
        if (isTargetQueBravazo && !resolvedLogo && mediaRes?.data && Array.isArray(mediaRes.data)) {
          const mediaLogo = mediaRes.data.find((m: any) => m.section === "logo" && m.is_active);
          if (mediaLogo) resolvedLogo = mediaLogo.url;
        }

        setLogoUrl(resolvedLogo);

        if (sunatRes?.value) {
          const su = sunatRes.value;
          if (su.electronicBillingEnabled !== undefined) setElectronicBillingEnabled(Boolean(su.electronicBillingEnabled));
          if (isTargetQueBravazo) {
            if (su.ruc) setSunatRuc(su.ruc);
            if (su.razonSocial) setSunatRazonSocial(su.razonSocial);
            if (su.nombreComercial) setSunatNombreComercial(su.nombreComercial);
            if (su.direccion) setSunatDireccion(su.direccion);
          } else {
            const isPollutedComercial = !su.nombreComercial || su.nombreComercial === "Que Bravazo! Restobar" || su.nombreComercial === "QUEBRAVAZO!";
            const isPollutedRazon = !su.razonSocial || su.razonSocial === "QUE BRAVAZO RESTOBAR S.A.C." || su.razonSocial === "QUE BRAVAZO RESTOBAR";
            const isPollutedRuc = !su.ruc || su.ruc === "20608945123" || su.ruc === "10410018531";
            const isPollutedDir = !su.direccion || su.direccion === "Urb. Los Jardines de San Andrés, Pisco, Ica" || su.direccion === "URB. LOS JARDINES DE SAN ANDRÉS MZ C-A LT 5";

            if (!isPollutedComercial) setSunatNombreComercial(su.nombreComercial);
            if (!isPollutedRazon) setSunatRazonSocial(su.razonSocial);
            if (!isPollutedRuc) setSunatRuc(su.ruc);
            if (!isPollutedDir) setSunatDireccion(su.direccion);
          }
          if (su.serieBoleta) setSerieBoleta(su.serieBoleta);
          if (su.serieFactura) setSerieFactura(su.serieFactura);
          if (su.serieNotaVenta) setSerieNotaVenta(su.serieNotaVenta);
          if (su.billingMode) setBillingMode(su.billingMode);
          if (su.pseProvider) setPseProvider(su.pseProvider);
          if (su.pseApiUrl && (isTargetQueBravazo || !su.pseApiUrl.includes("20608945123"))) setPseApiUrl(su.pseApiUrl);
          if (su.pseApiToken) setPseApiToken(su.pseApiToken);
          if (su.sunatAnexo) setSunatAnexo(su.sunatAnexo);
          if (su.sunatUbigeo) setSunatUbigeo(su.sunatUbigeo);
          if (su.sunatRegimen) setSunatRegimen(su.sunatRegimen);
          if (su.sunatAfectacionIgv) setSunatAfectacionIgv(su.sunatAfectacionIgv);
          if (su.ticketPaperWidth) setTicketPaperWidth(su.ticketPaperWidth);
          if (su.ticketLogoUrl) setTicketLogoUrl(su.ticketLogoUrl);
        }
      });
    }
  }, [user?.storeSlug, (user as any)?.restaurantId, storeSlug]);

  // Sincronización del estado del módulo de Tienda Online (Super Admin & Plan)
  useEffect(() => {
    const checkModuleStatus = async () => {
      try {
        const effectiveSlug = (storeSlug || user?.storeSlug || (user as any)?.restaurantId || getInitialSlug() || "").trim().toLowerCase();
        const effectiveRestId = user?.restaurantId || (user as any)?.accountId || "";
        const res = await fetch(`/api/admin/modules/status?slug=${encodeURIComponent(effectiveSlug)}&restaurantId=${encodeURIComponent(effectiveRestId)}`);
        const json = await res.json();
        if (json.ok && json.has_online_store !== undefined) {
          const isStoreActive = Boolean(json.has_online_store);
          setHasOnlineStore(isStoreActive);
          if (!isStoreActive && activeTab === "tienda") {
            setActiveTab("negocio");
          }
        }
      } catch (e) {
        console.warn("Could not check module status:", e);
      }
    };
    checkModuleStatus();

    const handleSync = () => checkModuleStatus();
    window.addEventListener("komi_store_settings_updated", handleSync);
    window.addEventListener("storage", (e) => {
      if (e.key === "komi_store_settings_updated" || e.key === "komi_modules_updated_at") {
        handleSync();
      }
    });

    return () => {
      window.removeEventListener("komi_store_settings_updated", handleSync);
    };
  }, [user?.storeSlug, (user as any)?.restaurantId, (user as any)?.accountId, storeSlug, activeTab]);

  // Consultar RUC emisor directamente a SUNAT con autocompletado de Razón Social, Dirección y Ubigeo
  const handleLookupSunat = async () => {
    const clean = sunatRuc.replace(/\D/g, "");
    if (clean.length !== 11) {
      alert("Por favor ingrese un RUC de 11 dígitos para consultar en SUNAT.");
      return;
    }
    const result = await lookupSunatSettings("ruc", clean);
    if (result) {
      if (result.name) {
        setSunatRazonSocial(result.name);
        if (!sunatNombreComercial) {
          setSunatNombreComercial(result.name);
        }
      }
      if (result.address) setSunatDireccion(result.address);
      if (result.ubigeo) setSunatUbigeo(result.ubigeo);
    }
  };

  // Sincronización automática de datos del negocio al comprobante/ticket si no han sido personalizados
  useEffect(() => {
    if (businessName && !isQueBravazo) {
      if (!sunatNombreComercial || sunatNombreComercial === "Que Bravazo! Restobar" || sunatNombreComercial === "QUEBRAVAZO!") {
        setSunatNombreComercial(businessName);
      }
      if (!sunatRazonSocial || sunatRazonSocial === "QUE BRAVAZO RESTOBAR S.A.C." || sunatRazonSocial === "QUE BRAVAZO RESTOBAR") {
        setSunatRazonSocial(businessName);
      }
    }
  }, [businessName, isQueBravazo]);

  useEffect(() => {
    if (address && !isQueBravazo) {
      if (!sunatDireccion || sunatDireccion === "Urb. Los Jardines de San Andrés, Pisco, Ica" || sunatDireccion === "URB. LOS JARDINES DE SAN ANDRÉS MZ C-A LT 5") {
        setSunatDireccion(address);
      }
    }
  }, [address, isQueBravazo]);

  useEffect(() => {
    if (rucNit && !isQueBravazo) {
      if (!sunatRuc || sunatRuc === "20608945123" || sunatRuc === "10410018531") {
        setSunatRuc(rucNit);
      }
    }
  }, [rucNit, isQueBravazo]);

  // Cambio dinámico de proveedor PSE y prellenado de URL sugerida
  const handlePseProviderChange = (newProvider: string) => {
    setPseProvider(newProvider);
    setPseTestResult(null);
    const cleanRuc = sunatRuc.replace(/\D/g, "") || rucNit.replace(/\D/g, "") || (isQueBravazo ? "20608945123" : "");
    if (
      !pseApiUrl ||
      pseApiUrl.includes("nubefact.com") ||
      pseApiUrl.includes("apisperu.com") ||
      pseApiUrl.includes("facturactiva.pe") ||
      pseApiUrl.includes("teburu.pe") ||
      pseApiUrl.includes("tudominio.com")
    ) {
      if (newProvider === "nubefact") {
        setPseApiUrl(`https://api.nubefact.com/api/v1/${cleanRuc}`);
      } else if (newProvider === "apisperu") {
        setPseApiUrl("https://facturacion.apisperu.com/api/v1/invoice/send");
      } else if (newProvider === "facturactiva") {
        setPseApiUrl(`https://api.facturactiva.pe/v1/${cleanRuc}`);
      } else if (newProvider === "teburu") {
        setPseApiUrl("https://api.teburu.pe/v1/comprobantes");
      } else {
        setPseApiUrl("https://api.tudominio.com/v1/invoicing");
      }
    }
  };

  // Probar conexión interactiva con el PSE
  const handleTestPseConnection = async () => {
    if (!pseApiUrl.trim()) {
      alert("Por favor ingrese la Ruta / URL del API del PSE.");
      return;
    }
    if (!pseApiToken.trim()) {
      alert("Por favor ingrese el Token de Autenticación / API Key.");
      return;
    }

    setIsTestingPse(true);
    setPseTestResult(null);

    try {
      const res = await fetch("/api/admin/billing/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: pseProvider,
          apiUrl: pseApiUrl.trim(),
          apiToken: pseApiToken.trim(),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setPseTestResult({ success: true, message: data.message });
      } else {
        setPseTestResult({
          success: false,
          message: data.error || "Fallo en la prueba de conexión con el PSE.",
        });
      }
    } catch (err: any) {
      setPseTestResult({
        success: false,
        message: err.message || "Error al conectar con el servidor PSE.",
      });
    } finally {
      setIsTestingPse(false);
    }
  };

  // Subir logo específico para el Ticket Térmico
  const handleUploadTicketLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingTicketLogo(true);
    try {
      const url = await uploadMediaFile(file, { maxWidth: 600, maxHeight: 600 });
      setTicketLogoUrl(url);
    } catch (err: any) {
      console.error("Error subiendo logo de ticket:", err);
      alert(err.message || "Error al subir el logo para el ticket");
    } finally {
      setIsUploadingTicketLogo(false);
      if (ticketLogoInputRef.current) ticketLogoInputRef.current.value = "";
    }
  };

  // Subir archivo de logo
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

  // Subir archivo de banner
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

  // Guardar configuración completa
  const handleSaveAll = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);

    const effectiveLogo = (!isQueBravazo && isQueBravazoLogo(logoUrl)) ? "" : logoUrl.trim();

    const restaurantPayload = {
      name: businessName.trim(),
      ruc: rucNit.trim(),
      description: shortDescription.trim(),
      address: address.trim(),
      phone: phone.trim(),
      email: email.trim(),
      website: website.trim(),
      department: department.trim(),
      province: province.trim(),
      district: district.trim(),
      deliveryZones: deliveryZones.trim(),
      allowedDistricts,
      allowedDeliveryLocation: (deliveryZones.trim() || `${district.trim()}, ${province.trim()}`),
      logo_url: effectiveLogo,
      banner_url: bannerUrl.trim(),
      primary_color: primaryColor.trim(),
      ticket_footer: ticketFooter.trim(),
      ticket_legal: ticketLegal.trim(),
      currency,
      language,
      timeZone,
      dateFormat,
      slug: cleanSlug,
      updated_at: new Date().toISOString(),
    };

    const storePayload = {
      name: businessName.trim(),
      slug: cleanSlug,
      whatsapp: phone.replace(/\D/g, "") || "51946826535",
      address: address.trim(),
      description: shortDescription.trim(),
      department: department.trim(),
      province: province.trim(),
      district: district.trim(),
      deliveryZones: deliveryZones.trim(),
      allowedDistricts,
      allowedDeliveryLocation: (deliveryZones.trim() || `${district.trim()}, ${province.trim()}`),
      deliveryCost: parseFloat(deliveryCost) || 0,
      allowDelivery,
      allowTakeaway,
      yapeNumber: yapeNumber.trim(),
      yapeHolder: yapeHolder.trim(),
      isOpen,
      logo_url: effectiveLogo,
      banner_url: bannerUrl.trim(),
      primary_color: primaryColor.trim(),
      updated_at: new Date().toISOString(),
    };

    const finalNombreComercial = !isQueBravazo && (!sunatNombreComercial.trim() || sunatNombreComercial === "Que Bravazo! Restobar" || sunatNombreComercial === "QUEBRAVAZO!")
      ? (businessName.trim() || user?.restaurantName || "Mi Restaurante")
      : sunatNombreComercial.trim();

    const finalRazonSocial = !isQueBravazo && (!sunatRazonSocial.trim() || sunatRazonSocial === "QUE BRAVAZO RESTOBAR S.A.C." || sunatRazonSocial === "QUE BRAVAZO RESTOBAR")
      ? (businessName.trim() || user?.restaurantName || "Mi Restaurante")
      : sunatRazonSocial.trim();

    const finalRuc = !isQueBravazo && (sunatRuc === "20608945123" || sunatRuc === "10410018531")
      ? (rucNit.trim() || "")
      : sunatRuc.trim();

    const finalDireccion = !isQueBravazo && (!sunatDireccion.trim() || sunatDireccion === "Urb. Los Jardines de San Andrés, Pisco, Ica" || sunatDireccion === "URB. LOS JARDINES DE SAN ANDRÉS MZ C-A LT 5")
      ? (address.trim() || "")
      : sunatDireccion.trim();

    const sunatPayload = {
      electronicBillingEnabled,
      ruc: finalRuc,
      razonSocial: finalRazonSocial,
      nombreComercial: finalNombreComercial,
      direccion: finalDireccion,
      serieBoleta: serieBoleta.trim(),
      serieFactura: serieFactura.trim(),
      serieNotaVenta: serieNotaVenta.trim(),
      billingMode,
      pseProvider,
      pseApiUrl: pseApiUrl.trim(),
      pseApiToken: pseApiToken.trim(),
      sunatAnexo: sunatAnexo.trim() || "0000",
      sunatUbigeo: sunatUbigeo.trim() || "110301",
      sunatRegimen,
      sunatAfectacionIgv,
      ticketPaperWidth,
      ticketLogoUrl: ticketLogoUrl.trim(),
      ticket_footer: ticketFooter.trim(),
      ticket_legal: ticketLegal.trim(),
      updated_at: new Date().toISOString(),
    };

    const reqHeaders: Record<string, string> = { "Content-Type": "application/json" };
    if (cleanSlug) {
      reqHeaders["x-restaurant-id"] = cleanSlug;
      reqHeaders["x-account-id"] = cleanSlug;
    }
    const tenantQuery = cleanSlug ? `?slug=${encodeURIComponent(cleanSlug)}` : "";

    try {
      // 1. Guardar en Supabase site_settings
      await Promise.all([
        fetch(`/api/admin/settings${tenantQuery}`, {
          method: "PUT",
          headers: reqHeaders,
          body: JSON.stringify({ key: "restaurant_settings", value: restaurantPayload }),
        }),
        fetch(`/api/admin/settings${tenantQuery}`, {
          method: "PUT",
          headers: reqHeaders,
          body: JSON.stringify({ key: "komi_store_settings", value: storePayload }),
        }),
        fetch(`/api/admin/settings${tenantQuery}`, {
          method: "PUT",
          headers: reqHeaders,
          body: JSON.stringify({ key: "restaurant_sunat_settings", value: sunatPayload }),
        }),
        fetch(`/api/admin/settings${tenantQuery}`, {
          method: "PUT",
          headers: reqHeaders,
          body: JSON.stringify({ key: "komi_payment_methods_settings", value: paymentSettings }),
        }),
      ]);

      // 2. Guardar en localStorage para disponibilidad inmediata en toda la app
      if (cleanSlug) {
        localStorage.setItem(`restaurant_settings_${cleanSlug}`, JSON.stringify(restaurantPayload));
        localStorage.setItem(`komi_store_settings_${cleanSlug}`, JSON.stringify(storePayload));
        localStorage.setItem(`restaurant_sunat_settings_${cleanSlug}`, JSON.stringify(sunatPayload));
        localStorage.setItem(`komi_payment_methods_settings_${cleanSlug}`, JSON.stringify(paymentSettings));
      }
      if (isQueBravazo) {
        localStorage.setItem("restaurant_settings", JSON.stringify(restaurantPayload));
        localStorage.setItem("komi_store_settings", JSON.stringify(storePayload));
        localStorage.setItem("restaurant_sunat_settings", JSON.stringify(sunatPayload));
        localStorage.setItem("komi_payment_methods_settings", JSON.stringify(paymentSettings));
      }

      // 3. Notificar a componentes en escucha (como el Sidebar, POS o Tienda Online en otra pestaña)
      if (typeof window !== "undefined") {
        localStorage.setItem("komi_store_settings_updated", String(Date.now()));
        window.dispatchEvent(new Event("komi_store_settings_updated"));
        window.dispatchEvent(new Event("komi_sunat_settings_updated"));
        window.dispatchEvent(new Event("komi_payment_methods_updated"));
      }

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3500);
    } catch (err) {
      console.error("Error guardando ajustes:", err);
      // Fallback local
      if (cleanSlug) {
        localStorage.setItem(`restaurant_settings_${cleanSlug}`, JSON.stringify(restaurantPayload));
        localStorage.setItem(`komi_store_settings_${cleanSlug}`, JSON.stringify(storePayload));
        localStorage.setItem(`restaurant_sunat_settings_${cleanSlug}`, JSON.stringify(sunatPayload));
        localStorage.setItem(`komi_payment_methods_settings_${cleanSlug}`, JSON.stringify(paymentSettings));
      }
      if (isQueBravazo) {
        localStorage.setItem("restaurant_settings", JSON.stringify(restaurantPayload));
        localStorage.setItem("komi_store_settings", JSON.stringify(storePayload));
        localStorage.setItem("restaurant_sunat_settings", JSON.stringify(sunatPayload));
        localStorage.setItem("komi_payment_methods_settings", JSON.stringify(paymentSettings));
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("komi_payment_methods_updated"));
      }
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3500);
    } finally {
      setIsSaving(false);
    }
  };

  // Guardar exclusivamente configuración de métodos de pago
  const handleSavePaymentSettings = async () => {
    setIsSavingPayments(true);
    try {
      await fetch(`/api/admin/settings?slug=${encodeURIComponent(cleanSlug)}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-restaurant-id": cleanSlug,
        },
        body: JSON.stringify({ key: "komi_payment_methods_settings", value: paymentSettings }),
      });
      localStorage.setItem("komi_payment_methods_settings", JSON.stringify(paymentSettings));
      localStorage.setItem(`komi_payment_methods_settings_${cleanSlug}`, JSON.stringify(paymentSettings));
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("komi_payment_methods_updated"));
      }
      setSavedPaymentsSuccess(true);
      setTimeout(() => setSavedPaymentsSuccess(false), 3000);
    } catch (err) {
      console.error("Error guardando métodos de pago:", err);
      localStorage.setItem("komi_payment_methods_settings", JSON.stringify(paymentSettings));
      localStorage.setItem(`komi_payment_methods_settings_${cleanSlug}`, JSON.stringify(paymentSettings));
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("komi_payment_methods_updated"));
      }
      setSavedPaymentsSuccess(true);
      setTimeout(() => setSavedPaymentsSuccess(false), 3000);
    } finally {
      setIsSavingPayments(false);
    }
  };

  const updatePaymentMethod = (id: string, updates: Partial<PaymentMethodConfig>) => {
    setPaymentSettings((prev) => ({
      ...prev,
      methods: prev.methods.map((m) => (m.id === id ? { ...m, ...updates } : m)),
    }));
  };

  const removePaymentMethod = (id: string) => {
    if (confirm("¿Estás seguro de eliminar este método de pago?")) {
      setPaymentSettings((prev) => ({
        ...prev,
        methods: prev.methods.filter((m) => m.id !== id),
      }));
    }
  };

  const handleAddTerminalPOS = () => {
    const newId = `pos_${Date.now()}`;
    setPaymentSettings((prev) => ({
      ...prev,
      methods: [
        ...prev.methods,
        {
          id: newId,
          name: "Nuevo POS",
          type: "terminal_pos",
          enabled: true,
          commission: 3.5,
          commissionRule: "negocio",
          reportCategory: "tarjeta",
          provider: "Niubiz / Izipay",
          terminalName: "POS Inalámbrico",
        },
      ],
    }));
  };

  const handleAddDigital = () => {
    const newId = `dig_${Date.now()}`;
    setPaymentSettings((prev) => ({
      ...prev,
      methods: [
        ...prev.methods,
        {
          id: newId,
          name: "Billetera Digital",
          type: "digital",
          enabled: true,
          commission: 0,
          commissionRule: "negocio",
          reportCategory: "digital",
          phoneOrHolder: "",
        },
      ],
    }));
  };

  const handleTriggerUploadQr = (methodId: string) => {
    setActiveUploadingMethodId(methodId);
    if (qrInputRef.current) qrInputRef.current.click();
  };

  const handleUploadQrFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeUploadingMethodId) return;
    try {
      const url = await uploadMediaFile(file, { maxWidth: 1000, maxHeight: 1000 });
      updatePaymentMethod(activeUploadingMethodId, { qrUrl: url });
    } catch (err: any) {
      console.error("Error subiendo imagen QR:", err);
      alert(err.message || "Error al subir el código QR");
    } finally {
      if (qrInputRef.current) qrInputRef.current.value = "";
      setActiveUploadingMethodId(null);
    }
  };

  const storeUrl = `${originUrl}/t/${effectiveStoreSlug}`;

  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(storeUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };


  return (
    <div className="space-y-4 sm:space-y-6 w-full pb-24 sm:pb-16 font-sans">
      {/* Header Superior */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5 sm:gap-3">
            <Building2 className="w-6 h-6 sm:w-7 sm:h-7 text-amber-500 shrink-0" />
            <span>Configuración del Negocio</span>
          </h1>
          <p className="text-stone-400 text-xs sm:text-sm mt-1">
            Gestiona la información de tu establecimiento, logo, apariencia{hasOnlineStore ? ", tienda online" : ""} y comprobantes de venta.
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
          {hasOnlineStore && (
            <Link
              href={`/t/${effectiveStoreSlug}`}
              target="_blank"
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white text-xs font-bold transition-all border border-stone-700 active:scale-95 cursor-pointer shadow-sm text-center"
            >
              <ExternalLink size={14} />
              <span>Ver Tienda</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => handleSaveAll()}
            disabled={isSaving}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 active:scale-95 text-black font-extrabold text-xs shadow-lg shadow-amber-500/25 transition-all cursor-pointer disabled:opacity-50 text-center"
          >
            {isSaving ? <Loader2 size={15} className="animate-spin text-black" /> : <Save size={15} className="text-black" />}
            <span>{isSaving ? "Guardando..." : "Guardar Cambios"}</span>
          </button>
        </div>
      </div>

      {/* Alerta de Éxito al Guardar */}
      {savedSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs sm:text-sm flex items-center justify-between animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5 font-bold">
            <Check size={18} className="text-emerald-400" />
            <span>¡Configuración guardada exitosamente! Se ha sincronizado en todo el sistema.</span>
          </div>
          <span className="text-[11px] text-emerald-300 font-mono hidden sm:inline">Listo</span>
        </div>
      )}

      {/* Guía Rápida de Inicio (Deducible para dueños sin experiencia técnica) */}
      {(() => {
        const step1Done = Boolean(businessName.trim() && phone.trim() && address.trim());
        const step2Done = Boolean(paymentSettings?.methods?.some((m) => m.enabled));
        const step3Done = Boolean(ticketFooter.trim());
        const step4Done = hasOnlineStore ? Boolean(effectiveStoreSlug) : Boolean(logoUrl);

        const guideSteps = [
          {
            id: "negocio" as const,
            num: 1,
            title: "Datos de tu Local",
            desc: step1Done ? `${businessName} • Listo` : "Falta nombre, teléfono o dirección",
            done: step1Done,
          },
          {
            id: "pagos" as const,
            num: 2,
            title: "Cómo Cobras",
            desc: step2Done
              ? `${paymentSettings.methods.filter((m) => m.enabled).length} métodos activos`
              : "Activa Efectivo, Yape o Tarjeta",
            done: step2Done,
          },
          {
            id: "comprobantes" as const,
            num: 3,
            title: "Tickets e Impresora",
            desc: step3Done ? `Formato ${ticketPaperWidth} configurado` : "Personaliza tu recibo",
            done: step3Done,
          },
          {
            id: (hasOnlineStore ? "tienda" : "apariencia") as "tienda" | "apariencia",
            num: 4,
            title: hasOnlineStore ? "Tienda Online" : "Logo y Colores",
            desc: step4Done
              ? hasOnlineStore
                ? `Link /t/${effectiveStoreSlug}`
                : "Logo cargado"
              : hasOnlineStore
              ? "Define tu enlace corto"
              : "Sube el logo de tu negocio",
            done: step4Done,
          },
        ];
        const doneCount = guideSteps.filter((s) => s.done).length;

        return (
          <div className="bg-stone-900/70 border border-stone-800 rounded-2xl overflow-hidden shadow-sm">
            <button
              type="button"
              onClick={() => setShowSetupGuide((prev) => !prev)}
              className="w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-stone-800/40 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7 h-7 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                  <CheckCircle2 size={15} />
                </span>
                <div className="text-left min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-white truncate">
                    {doneCount === guideSteps.length
                      ? "¡Tu negocio está listo para funcionar!"
                      : "Guía rápida: ¿Qué necesito configurar para empezar?"}
                  </p>
                  <p className="text-[11px] text-stone-400">
                    {doneCount} de {guideSteps.length} pasos básicos completados
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-bold">
                  {Math.round((doneCount / guideSteps.length) * 100)}%
                </span>
                <ChevronDown
                  size={16}
                  className={`text-stone-400 transition-transform duration-200 ${showSetupGuide ? "rotate-180" : ""}`}
                />
              </div>
            </button>

            {showSetupGuide && (
              <div className="px-4 sm:px-5 pb-4 pt-1 space-y-3 border-t border-stone-800/70">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5 pt-2">
                  {guideSteps.map((step) => (
                    <button
                      key={step.num}
                      type="button"
                      onClick={() => setActiveTab(step.id)}
                      className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                        activeTab === step.id
                          ? "bg-amber-500/10 border-amber-500/50"
                          : step.done
                          ? "bg-emerald-500/5 border-emerald-500/25 hover:border-emerald-500/40"
                          : "bg-stone-950/60 border-stone-800 hover:border-stone-700"
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5 ${
                          step.done
                            ? "bg-emerald-500 text-black"
                            : "bg-stone-800 text-stone-300 border border-stone-700"
                        }`}
                      >
                        {step.done ? <Check size={13} /> : step.num}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{step.title}</p>
                        <p className="text-[11px] text-stone-400 truncate mt-0.5">{step.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                  <span className="text-stone-400 font-semibold">También puedes ir directo a:</span>
                  <Link
                    href="/admin/products"
                    className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 font-semibold transition-colors"
                  >
                    Carta / Productos →
                  </Link>
                  <Link
                    href="/admin/tables"
                    className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 font-semibold transition-colors"
                  >
                    Mesas del Salón →
                  </Link>
                  <Link
                    href="/admin/staff"
                    className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 font-semibold transition-colors"
                  >
                    Personal y Roles →
                  </Link>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Pestañas de Navegación Superiores (Legibles en móvil y centradas en Desktop) */}
      <div className="flex items-center justify-start md:justify-center mx-auto max-w-full md:max-w-fit gap-1.5 p-1.5 bg-stone-900/90 border border-stone-800 rounded-2xl overflow-x-auto no-scrollbar text-[11px] sm:text-xs font-semibold shadow-sm">
        {[
          { id: "negocio", label: "1. Mi Negocio", icon: Building2 },
          { id: "pagos", label: "2. Cómo Cobras", icon: CreditCard },
          { id: "comprobantes", label: "3. Tickets", icon: Printer },
          { id: "apariencia", label: "4. Logo y Colores", icon: Palette },
          ...(hasOnlineStore ? [{ id: "tienda", label: "5. Tienda", icon: Store }] : []),
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              title={tab.label}
              aria-label={tab.label}
              className={`flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? "bg-amber-500 text-black shadow-md shadow-amber-500/20 font-bold"
                  : "text-stone-300 hover:text-white hover:bg-stone-800/60"
              }`}
            >
              <Icon size={14} className="shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* CONTENIDO DE PESTAÑAS */}

      {/* 1. PESTAÑA: NEGOCIO (Idéntica estructura a imagen 3) */}
      {activeTab === "negocio" && (
        <div className="bg-stone-900/60 border border-stone-800/80 rounded-2xl sm:rounded-3xl p-4 sm:p-8 space-y-4 sm:space-y-6 animate-in fade-in duration-200">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-amber-500" />
              Información del Negocio
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Configura los datos básicos y fiscales de tu establecimiento gastronómico.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div>
              <label className="block text-stone-300 font-semibold mb-1.5">
                Nombre del Negocio *
              </label>
              <input
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Ej. Que Bravazo! Restobar"
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-stone-300 font-semibold mb-1.5">
                RUC / NIT *
              </label>
              <input
                type="text"
                value={rucNit}
                onChange={(e) => setRucNit(e.target.value)}
                placeholder="Ej. 20608945123"
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-stone-300 font-semibold mb-1.5">
                Descripción corta (opcional)
              </label>
              <input
                type="text"
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="Ej. Hamburguesas artesanales, broaster, alitas y la mejor barra de tragos."
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-stone-300 font-semibold mb-1.5">
                Dirección Física (Ubicación Exacta) *
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Ej. Urb. Los Jardines de San Andrés Mz C-A Lt 05"
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
              />
            </div>

            {/* Formulario Territorial (Ubigeo) & Delimitación de Delivery */}
            <div className="md:col-span-2 p-4 sm:p-5 rounded-2xl bg-stone-950/90 border border-stone-800/90 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                  <MapPin size={17} />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-white">Delimitación Territorial y Cobertura de Delivery (Perú)</h3>
                  <p className="text-[11px] text-stone-400">
                    Configura departamento, provincia y distrito para calcular y delimitar a qué lugares está permitido el delivery en tu tienda online.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Departamento */}
                <div>
                  <label className="block text-stone-300 font-semibold mb-1 text-[11px]">
                    Departamento *
                  </label>
                  <select
                    value={department}
                    onChange={(e) => {
                      const newDept = e.target.value;
                      setDepartment(newDept);
                      const provs = getProvincesForDepartment(newDept);
                      const defaultProv = provs[0] || "";
                      setProvince(defaultProv);
                      const dists = getDistrictsForProvince(newDept, defaultProv);
                      const defaultDist = dists[0] || "";
                      setDistrict(defaultDist);
                      setAllowedDistricts(dists.length > 0 ? [defaultDist] : []);
                      setDeliveryZones(defaultDist);
                    }}
                    className="w-full px-3.5 py-2.5 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 cursor-pointer"
                  >
                    {PERU_LOCATIONS.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Provincia */}
                <div>
                  <label className="block text-stone-300 font-semibold mb-1 text-[11px]">
                    Provincia *
                  </label>
                  <select
                    value={province}
                    onChange={(e) => {
                      const newProv = e.target.value;
                      setProvince(newProv);
                      const dists = getDistrictsForProvince(department, newProv);
                      const defaultDist = dists[0] || "";
                      setDistrict(defaultDist);
                      setAllowedDistricts(dists.length > 0 ? [defaultDist] : []);
                      setDeliveryZones(defaultDist);
                    }}
                    className="w-full px-3.5 py-2.5 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 cursor-pointer"
                  >
                    {availableProvinces.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Distrito del Local */}
                <div>
                  <label className="block text-stone-300 font-semibold mb-1 text-[11px]">
                    Distrito del Local *
                  </label>
                  <select
                    value={district}
                    onChange={(e) => {
                      const newDist = e.target.value;
                      setDistrict(newDist);
                      if (!allowedDistricts.includes(newDist)) {
                        const next = [...allowedDistricts, newDist];
                        setAllowedDistricts(next);
                        setDeliveryZones(next.join(", "));
                      }
                    }}
                    className="w-full px-3.5 py-2.5 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 cursor-pointer"
                  >
                    {availableDistricts.map((di) => (
                      <option key={di} value={di}>
                        {di}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Selección de Distritos con Delivery Permitido (Checkboxes) */}
              <div className="space-y-2 pt-1 border-t border-stone-800/80">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <label className="block text-stone-200 font-bold text-xs">
                      Distritos con Delivery Permitido en Tienda Online *
                    </label>
                    <p className="text-[11px] text-stone-400">
                      Marca con un check los distritos a donde sí realizas envíos. Solo los distritos seleccionados estarán disponibles para que el cliente los elija al completar su pedido.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setAllowedDistricts([...availableDistricts]);
                        setDeliveryZones(
                          availableDistricts.length >= 10
                            ? `Todo ${province || "la ciudad"} (${availableDistricts.length} distritos)`
                            : availableDistricts.join(", ")
                        );
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 rounded-lg transition-colors cursor-pointer"
                    >
                      Seleccionar todos
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const onlyLocal = district ? [district] : [];
                        setAllowedDistricts(onlyLocal);
                        setDeliveryZones(onlyLocal.join(", "));
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold text-stone-300 bg-stone-800 hover:bg-stone-700 border border-stone-700 rounded-lg transition-colors cursor-pointer"
                    >
                      Solo {district || "Local"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAllowedDistricts([]);
                        setDeliveryZones("");
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold text-stone-400 hover:text-red-400 bg-stone-900 border border-stone-800 rounded-lg transition-colors cursor-pointer"
                    >
                      Limpiar
                    </button>
                  </div>
                </div>

                {/* Grid de Distritos con Checkbox interactivo */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1">
                  {availableDistricts.map((dName) => {
                    const isChecked = allowedDistricts.includes(dName);
                    return (
                      <button
                        key={dName}
                        type="button"
                        onClick={() => {
                          let next: string[];
                          if (isChecked) {
                            next = allowedDistricts.filter((x) => x !== dName);
                          } else {
                            next = [...allowedDistricts, dName];
                          }
                          setAllowedDistricts(next);
                          if (next.length === availableDistricts.length && next.length >= 10) {
                            setDeliveryZones(`Todo ${province || "la ciudad"} (${next.length} distritos)`);
                          } else if (next.length > 3) {
                            setDeliveryZones(`${next.slice(0, 3).join(", ")} y ${next.length - 3} distritos más`);
                          } else {
                            setDeliveryZones(next.join(", "));
                          }
                        }}
                        className={`px-3 py-2.5 rounded-xl border text-left text-xs transition-all flex items-center justify-between gap-2 cursor-pointer ${
                          isChecked
                            ? "bg-amber-500/15 border-amber-500 text-amber-300 font-bold shadow-sm shadow-amber-500/10"
                            : "bg-stone-900/80 border-stone-800 text-stone-400 hover:border-stone-700 hover:text-stone-300"
                        }`}
                      >
                        <span className="truncate">{dName}</span>
                        <div
                          className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            isChecked
                              ? "bg-amber-500 border-amber-500 text-stone-950"
                              : "border-stone-700 bg-stone-950/80"
                          }`}
                        >
                          {isChecked && <Check size={12} strokeWidth={3} />}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Resumen y Personalización */}
                <div className="pt-2 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-stone-400 font-medium">
                      Distritos seleccionados ({allowedDistricts.length} de {availableDistricts.length}):
                    </span>
                    {allowedDistricts.length === 0 ? (
                      <span className="text-amber-400 font-medium">No has marcado distritos (debes elegir al menos uno)</span>
                    ) : (
                      <span className="text-emerald-400 font-medium">{allowedDistricts.length} activos</span>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-300 mb-1">
                      Titular comercial de cobertura (lo que verá el cliente en tienda online):
                    </label>
                    <input
                      type="text"
                      value={deliveryZones}
                      onChange={(e) => setDeliveryZones(e.target.value)}
                      placeholder="Ej. Todo Lima Metropolitana (39 distritos)"
                      className="w-full px-3.5 py-2.5 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs placeholder-stone-600 focus:outline-none focus:border-amber-500"
                    />
                    <p className="text-[10px] text-stone-500 mt-1">
                      Puedes personalizar este titular o dejarlo automático. Los clientes siempre podrán ver y elegir entre los {allowedDistricts.length} distritos marcados al hacer su pedido.
                    </p>
                  </div>

                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] flex items-center gap-2">
                    <Info size={14} className="shrink-0 text-amber-400" />
                    <span className="truncate">
                      En la tienda online se anunciará:{" "}
                      <strong className="text-white">
                        "Ubicación de delivery únicamente a todo {deliveryZones.trim() || (allowedDistricts.length > 3 ? `Todo ${province || 'la ciudad'} (${allowedDistricts.length} distritos)` : allowedDistricts.join(', ')) || `${district}, ${province}`}"
                      </strong>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-stone-300 font-semibold mb-1.5">
                Teléfono / WhatsApp *
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ej. +51 946 826 535"
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-stone-300 font-semibold mb-1.5">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contacto@minegocio.com"
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-stone-300 font-semibold mb-1.5">
                Sitio Web (Opcional)
              </label>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://www.minegocio.com"
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>
        </div>
      )}

      {/* 2. PESTAÑA: APARIENCIA (Idéntica estructura a imagen 4 con logo, color y localización) */}
      {activeTab === "apariencia" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Card: Personalización de Apariencia */}
          <div className="bg-stone-900/60 border border-stone-800/80 rounded-2xl sm:rounded-3xl p-4 sm:p-8 space-y-4 sm:space-y-6">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Palette className="w-5 h-5 text-amber-500" />
                Personalización de Apariencia
              </h2>
              <p className="text-xs text-stone-400 mt-0.5">
                Personaliza la identidad visual, colores y logos oficiales de tu negocio y tienda online.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
              {/* Color Principal */}
              <div>
                <label className="block text-stone-300 font-semibold mb-1.5">
                  Color Principal
                </label>
                <div className="flex items-center gap-2 bg-stone-950/80 border border-stone-800 rounded-xl px-3 py-2">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="w-8 h-8 rounded-lg border-0 bg-transparent cursor-pointer"
                  />
                  <input
                    type="text"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    placeholder="#f59e0b"
                    className="flex-1 bg-transparent text-white font-mono text-xs focus:outline-none"
                  />
                </div>
              </div>

              {/* URL del Logo con Botón Subir y Remover */}
              <div>
                <label className="block text-stone-300 font-semibold mb-1.5">
                  URL del Logo (Opcional)
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="https://... o /logo.png"
                    className="flex-1 min-w-0 px-3 py-2.5 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-amber-500 text-xs"
                  />
                  <input
                    type="file"
                    ref={logoInputRef}
                    onChange={handleUploadLogo}
                    accept="image/*"
                    className="hidden"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      disabled={isUploadingLogo}
                      className="flex-1 sm:flex-initial justify-center px-3 py-2.5 bg-stone-800 hover:bg-stone-700 text-white rounded-xl font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      {isUploadingLogo ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                      <span>Subir</span>
                    </button>
                    {logoUrl && (
                      <button
                        type="button"
                        onClick={() => setLogoUrl("")}
                        className="flex-1 sm:flex-initial justify-center px-3 py-2.5 bg-rose-600/90 hover:bg-rose-500 text-white rounded-xl font-bold transition-colors cursor-pointer shrink-0"
                      >
                        Remover
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Recuadro de Vista previa del Logo (Igual a la imagen 4) */}
            <div>
              <p className="text-[11px] font-semibold text-stone-400 mb-2">Vista previa del logo</p>
              <div className="w-full h-36 bg-stone-950/70 border border-dashed border-stone-800 rounded-2xl flex items-center justify-center p-4 relative overflow-hidden">
                {logoUrl ? (
                  <div className="relative w-28 h-28 flex items-center justify-center">
                    <Image
                      src={logoUrl}
                      alt="Logo Preview"
                      width={112}
                      height={112}
                      className="max-h-28 max-w-28 object-contain rounded-xl"
                      unoptimized
                    />
                  </div>
                ) : (
                  <div className="text-center text-stone-600 space-y-1">
                    <Building2 className="w-8 h-8 mx-auto opacity-40" />
                    <p className="text-[11px]">No hay logo seleccionado</p>
                  </div>
                )}
              </div>
            </div>

            {/* URL y Vista previa de Portada / Banner de la Tienda (solo si el negocio tiene activo el módulo) */}
            {hasOnlineStore && (
              <div className="pt-2 border-t border-stone-800/80">
                <label className="block text-stone-300 font-semibold mb-1.5 text-xs">
                  Banner / Portada de la Tienda Online
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mb-3 text-xs">
                  <input
                    type="text"
                    value={bannerUrl}
                    onChange={(e) => setBannerUrl(e.target.value)}
                    placeholder="https://... o /Fondo restaurante.png"
                    className="flex-1 min-w-0 px-3 py-2.5 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-amber-500 text-xs"
                  />
                  <input
                    type="file"
                    ref={bannerInputRef}
                    onChange={handleUploadBanner}
                    accept="image/*"
                    className="hidden"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => bannerInputRef.current?.click()}
                      disabled={isUploadingBanner}
                      className="flex-1 sm:flex-initial justify-center px-3 py-2.5 bg-stone-800 hover:bg-stone-700 text-white rounded-xl font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      {isUploadingBanner ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                      <span>Subir Portada</span>
                    </button>
                    {bannerUrl && (
                      <button
                        type="button"
                        onClick={() => setBannerUrl("")}
                        className="flex-1 sm:flex-initial justify-center px-3 py-2.5 bg-rose-600/90 hover:bg-rose-500 text-white rounded-xl font-bold transition-colors cursor-pointer shrink-0"
                      >
                        Remover
                      </button>
                    )}
                  </div>
                </div>

                {/* Vista previa de Portada */}
                <div className="relative h-32 sm:h-40 w-full bg-stone-950/70 border border-dashed border-stone-800 rounded-2xl overflow-hidden flex items-center justify-center">
                  {bannerUrl ? (
                    <Image
                      src={bannerUrl}
                      alt="Banner Preview"
                      fill
                      className="object-cover opacity-80"
                      unoptimized
                    />
                  ) : (
                    <span className="text-xs text-stone-500">Sin imagen de portada</span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Card: Configuración Regional y Localización (Idéntica a imagen 4) */}
          <div className="bg-stone-900/60 border border-stone-800/80 rounded-2xl sm:rounded-3xl p-4 sm:p-8 space-y-4 sm:space-y-6">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Globe className="w-5 h-5 text-amber-500" />
                Configuración Regional y Localización
              </h2>
              <p className="text-xs text-stone-400 mt-0.5">
                Configura la moneda base, idioma, zona horaria y formato de fechas de tu negocio.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
              <div>
                <label className="block text-stone-300 font-semibold mb-1.5">Moneda Base</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  <option value="PEN (S/) — Sol Peruano">PEN (S/) — Sol Peruano</option>
                  <option value="USD ($) — Dólar Americano">USD ($) — Dólar Americano</option>
                  <option value="EUR (€) — Euro">EUR (€) — Euro</option>
                </select>
              </div>

              <div>
                <label className="block text-stone-300 font-semibold mb-1.5">Idioma del Sistema</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  <option value="Español">Español</option>
                  <option value="English">English</option>
                </select>
              </div>

              <div>
                <label className="block text-stone-300 font-semibold mb-1.5">Zona Horaria</label>
                <select
                  value={timeZone}
                  onChange={(e) => setTimeZone(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  <option value="America/Lima (UTC-5, Perú)">America/Lima (UTC-5, Perú)</option>
                  <option value="America/Bogota (UTC-5, Colombia)">America/Bogota (UTC-5, Colombia)</option>
                  <option value="America/Mexico_City (UTC-6, México)">America/Mexico_City (UTC-6, México)</option>
                  <option value="America/Santiago (UTC-4, Chile)">America/Santiago (UTC-4, Chile)</option>
                </select>
              </div>

              <div>
                <label className="block text-stone-300 font-semibold mb-1.5">Formato de Fecha</label>
                <select
                  value={dateFormat}
                  onChange={(e) => setDateFormat(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  <option value="Dia/Mes/Año (dd/MM/yyyy)">Dia/Mes/Año (dd/MM/yyyy)</option>
                  <option value="Año/Mes/Día (yyyy-MM-dd)">Año/Mes/Día (yyyy-MM-dd)</option>
                  <option value="Mes/Día/Año (MM/dd/yyyy)">Mes/Día/Año (MM/dd/yyyy)</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. PESTAÑA: COMPROBANTES / FACTURACIÓN SUNAT */}
      {activeTab === "comprobantes" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in duration-200">
          <div className="lg:col-span-7 space-y-6">
            {/* Consejo simple para dueños sin tiquetera */}
            <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/25 text-sky-200 text-xs flex items-start gap-2.5">
              <Info size={16} className="text-sky-400 shrink-0 mt-0.5" />
              <p>
                <strong>¿No tienes impresora térmica?</strong> No te preocupes: puedes usar el sistema normalmente imprimiendo en cualquier impresora o enviando los recibos por <strong>WhatsApp / PNG</strong>.
              </p>
            </div>

            {/* SECCIÓN HARDWARE: TIQUETERA BLUETOOTH & ALERTAS */}
            <DeviceHardwareSettingsCard />

            {/* Cabecera */}
            <div className="bg-stone-900/60 border border-stone-800/80 rounded-2xl sm:rounded-3xl p-4 sm:p-8 space-y-2">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
                  <Receipt className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                    Formato de Tickets e Impresión
                  </h2>
                  <p className="text-xs text-stone-400">
                    Ancho de papel térmico (80mm/58mm), logo del ticket y mensaje de pie de página.
                  </p>
                </div>
              </div>
            </div>

            {/* ESTADO FISCAL SUNAT CONTROLADO POR SUPERADMIN */}
            {electronicBillingEnabled ? (
              <div className="bg-gradient-to-br from-emerald-950/40 to-stone-900/80 border border-emerald-500/30 rounded-2xl sm:rounded-3xl p-4 sm:p-7 space-y-3.5 sm:space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-500/20 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/30 shrink-0">
                      <ShieldCheck size={22} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-white">Facturación Electrónica SUNAT Habilitada</h3>
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          {billingMode === "production" ? "Producción Legal" : "Simulador Oficial"}
                        </span>
                      </div>
                      <p className="text-xs text-stone-400 mt-0.5">
                        Tu cuenta está autorizada para emitir Boletas y Facturas electrónicas oficiales.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Parámetros fiscales en modo lectura */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-2xl bg-stone-950/70 border border-stone-800">
                    <span className="text-[10px] text-stone-400 uppercase font-semibold block mb-0.5">RUC Emisor</span>
                    <span className="font-mono font-bold text-white text-sm">{sunatRuc || (rucNit || (isQueBravazo ? "20608945123" : "—"))}</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-stone-950/70 border border-stone-800">
                    <span className="text-[10px] text-stone-400 uppercase font-semibold block mb-0.5">Razón Social</span>
                    <span className="font-semibold text-white text-xs truncate block" title={sunatRazonSocial}>{sunatRazonSocial || businessName || user?.restaurantName || "—"}</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-stone-950/70 border border-stone-800">
                    <span className="text-[10px] text-stone-400 uppercase font-semibold block mb-0.5">Serie Boletas</span>
                    <span className="font-mono font-bold text-amber-400 text-sm">{serieBoleta || "B001"}</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-stone-950/70 border border-stone-800">
                    <span className="text-[10px] text-stone-400 uppercase font-semibold block mb-0.5">Serie Facturas</span>
                    <span className="font-mono font-bold text-emerald-400 text-sm">{serieFactura || "F001"}</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-stone-950/50 border border-stone-800/80 text-[11px] text-stone-400 flex items-start gap-2">
                  <p>
                    <strong className="text-stone-300">Gestión Centralizada:</strong> Las credenciales PSE, certificados digitales y series oficiales son configuradas exclusivamente por el Super Administrador para asegurar la validez legal ante SUNAT.
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-gradient-to-br from-amber-950/30 via-stone-900/80 to-stone-950 border border-amber-500/30 rounded-2xl sm:rounded-3xl p-4 sm:p-7 space-y-3.5 sm:space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30 shrink-0 mt-0.5">
                      <AlertTriangle size={22} />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        Facturación Electrónica SUNAT No Habilitada
                      </h3>
                      <p className="text-xs text-stone-300 leading-relaxed">
                        Tu plan contratado no incluye la emisión de Facturas y Boletas electrónicas hacia SUNAT, o aún no ha sido activada por el Super Administrador.
                      </p>
                      <p className="text-xs text-stone-400 leading-relaxed">
                        Tu restaurante puede emitir <strong className="text-white">Notas de Venta</strong> (tickets internos de consumo para control de caja, mesas y cocina). Para emitir Boletas y Facturas electrónicas oficiales con validez fiscal SUNAT, comunícate con la central.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <a
                    href="https://wa.me/51983495868?text=Hola,%20deseo%20solicitar%20la%20activaci%C3%B3n%20de%20Facturaci%C3%B3n%20Electr%C3%B3nica%20SUNAT%20para%20mi%20restaurante"
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-xs flex items-center gap-2 transition cursor-pointer shadow-md shadow-emerald-500/10"
                  >
                    <span>Solicitar Activación SUNAT con Soporte</span>
                  </a>
                </div>
              </div>
            )}










            {/* BLOQUE 3: Configuración de Impuestos y Formato de Impresión */}
            <div className="bg-stone-900/60 border border-stone-800/80 rounded-2xl sm:rounded-3xl p-4 sm:p-8 space-y-4 sm:space-y-5 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Printer className="w-4 h-4 text-amber-400" />
                    Configuración de Impuestos y Formato de Impresión
                  </h3>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Afectación tributaria para la carta, ancho de bobina térmica y logotipo para tickets.
                  </p>
                </div>
              </div>

              {/* Selector de Afectación de IGV */}
              <div>
                <label className="block text-stone-300 font-semibold mb-1.5">
                  Afectación de IGV Predeterminada *
                </label>
                <select
                  value={sunatAfectacionIgv}
                  onChange={(e) => setSunatAfectacionIgv(e.target.value)}
                  className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white font-medium text-xs focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  <option value="10">Gravado - Operación Onerosa (IGV 18%) (Estándar Restobar)</option>
                  <option value="20">Exonerado - Operación Onerosa (Ley 27037 Amazonía / Selva)</option>
                  <option value="30">Inafecto - Operación Onerosa</option>
                </select>
                <p className="text-[11px] text-stone-500 mt-1">
                  {sunatAfectacionIgv === "20"
                    ? "Los comprobantes se emitirán con IGV S/ 0.00 amparados por la Ley de Amazonía."
                    : sunatAfectacionIgv === "30"
                    ? "Operaciones inafectas de tributo al valor agregado."
                    : "Los platos y bebidas desglosan automáticamente la Base Imponible y el 18% de IGV oficial."}
                </p>
              </div>

              {/* Selector del Ancho de Papel */}
              <div>
                <label className="block text-stone-300 font-semibold mb-2">
                  Configuración del Ancho de Papel Térmico *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setTicketPaperWidth("80mm")}
                    className={`p-3.5 rounded-2xl border text-left transition flex items-center justify-between cursor-pointer ${
                      ticketPaperWidth === "80mm"
                        ? "bg-amber-500/15 border-amber-500 text-white"
                        : "bg-stone-950/60 border-stone-800 text-stone-400 hover:border-stone-700"
                    }`}
                  >
                    <div>
                      <span className="font-bold text-xs text-white block">80mm (Estándar Restobar)</span>
                      <span className="text-[10px] text-stone-400">Impresoras térmicas de caja y cocina</span>
                    </div>
                    {ticketPaperWidth === "80mm" && <Check size={16} className="text-amber-400" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setTicketPaperWidth("58mm")}
                    className={`p-3.5 rounded-2xl border text-left transition flex items-center justify-between cursor-pointer ${
                      ticketPaperWidth === "58mm"
                        ? "bg-amber-500/15 border-amber-500 text-white"
                        : "bg-stone-950/60 border-stone-800 text-stone-400 hover:border-stone-700"
                    }`}
                  >
                    <div>
                      <span className="font-bold text-xs text-white block">58mm (Portátil / Pequeña)</span>
                      <span className="text-[10px] text-stone-400">Impresoras móviles bluetooth o compactas</span>
                    </div>
                    {ticketPaperWidth === "58mm" && <Check size={16} className="text-amber-400" />}
                  </button>
                </div>
                <p className="text-[11px] text-stone-500 mt-1.5">
                  La previsualización en vivo a la derecha adapta automáticamente su ancho al formato seleccionado.
                </p>
              </div>

              {/* Subir Logo para el Ticket (Térmico B&N) */}
              <div className="pt-2 border-t border-stone-800/80">
                <input
                  type="file"
                  ref={ticketLogoInputRef}
                  onChange={handleUploadTicketLogo}
                  accept="image/*"
                  className="hidden"
                />
                <label className="block text-stone-300 font-semibold mb-1.5">
                  Logo para el Ticket Térmico (Monocromático / Alto Contraste)
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="w-16 h-16 rounded-xl bg-white border border-stone-300 flex items-center justify-center p-1 overflow-hidden shrink-0 shadow-sm">
                    {ticketLogoUrl ? (
                      <Image
                        src={ticketLogoUrl}
                        alt="Logo Ticket"
                        width={60}
                        height={60}
                        className="object-contain max-h-full"
                        unoptimized
                      />
                    ) : logoUrl ? (
                      <Image
                        src={logoUrl}
                        alt="Logo General"
                        width={60}
                        height={60}
                        className="object-contain max-h-full opacity-80"
                        unoptimized
                      />
                    ) : (
                      <Receipt className="w-8 h-8 text-stone-400" />
                    )}
                  </div>

                  <div className="flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => ticketLogoInputRef.current?.click()}
                        disabled={isUploadingTicketLogo}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 active:scale-95 text-white font-medium text-xs border border-stone-700 transition cursor-pointer"
                      >
                        {isUploadingTicketLogo ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Upload size={13} />
                        )}
                        <span>{ticketLogoUrl ? "Cambiar Logo Ticket" : "Subir Logo Ticket (B&N)"}</span>
                      </button>

                      {ticketLogoUrl && (
                        <button
                          type="button"
                          onClick={() => setTicketLogoUrl("")}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-medium text-xs border border-rose-500/20 transition cursor-pointer"
                        >
                          <Trash2 size={13} />
                          <span>Usar Logo General</span>
                        </button>
                      )}
                    </div>
                    <p className="text-[10px] text-stone-500 leading-tight">
                      Recomendado: Imagen en blanco y negro (PNG/JPG) sin degradados ni fondos oscuros para impresión nítida en impresoras térmicas ESC/POS.
                    </p>
                  </div>
                </div>
              </div>

              {/* Personalización de Textos */}
              <div className="pt-2 border-t border-stone-800/80 space-y-4">
                <div>
                  <label className="block text-stone-300 font-semibold mb-1.5">
                    Pie de página / Mensaje de agradecimiento *
                  </label>
                  <textarea
                    rows={2}
                    value={ticketFooter}
                    onChange={(e) => setTicketFooter(e.target.value)}
                    placeholder="¡GRACIAS POR SU PREFERENCIA! VUELVA PRONTO."
                    className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-stone-300 font-semibold mb-1.5">
                    Leyenda legal o aviso adicional
                  </label>
                  <input
                    type="text"
                    value={ticketLegal}
                    onChange={(e) => setTicketLegal(e.target.value)}
                    placeholder="Representación Impresa de la Boleta / Factura Electrónica"
                    className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Vista previa en Vivo del Ticket Térmico (Adaptativa 80mm / 58mm) */}
          <div className="lg:col-span-5 bg-stone-900/60 border border-stone-800/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 flex flex-col items-center lg:sticky lg:top-6 h-fit">
            <div className="w-full flex items-center justify-between text-stone-400 font-semibold text-xs mb-3">
              <div className="flex items-center gap-1.5">
                <Printer size={14} className="text-amber-400" />
                <span>Simulación de Ticket ({ticketPaperWidth})</span>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  billingMode === "production"
                    ? "bg-emerald-500/20 text-emerald-400"
                    : "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                }`}
              >
                {billingMode === "production" ? "SUNAT PROD" : "SIMULADOR"}
              </span>
            </div>

            {/* Contenedor adaptativo según ancho de papel 80mm vs 58mm */}
            <div
              className={`w-full ${
                ticketPaperWidth === "58mm" ? "max-w-[215px] p-3 text-[10px]" : "max-w-[290px] p-5 text-[11px]"
              } transition-all duration-300 bg-white text-black rounded-2xl font-mono shadow-2xl space-y-2 select-none border border-stone-300`}
            >
              {/* Encabezado con Logo Térmico */}
              <div className="text-center space-y-0.5">
                {(ticketLogoUrl || logoUrl) && (
                  <div className="w-12 h-12 mx-auto relative mb-1">
                    <Image
                      src={ticketLogoUrl || logoUrl}
                      alt="Logo Ticket"
                      fill
                      className="object-contain"
                      unoptimized
                    />
                  </div>
                )}
                <p className="font-extrabold text-xs uppercase leading-tight">
                  {sunatNombreComercial || businessName || user?.restaurantName || "MI RESTAURANTE"}
                </p>
                <p className="text-[10px] text-gray-700 font-semibold leading-tight">
                  {sunatRazonSocial || businessName || user?.restaurantName || "MI RESTAURANTE"}
                </p>
                <p className="text-[10px] text-gray-600 font-bold">
                  {sunatRuc || rucNit ? `RUC / DOC: ${sunatRuc || rucNit}` : (isQueBravazo ? "RUC: 20608945123" : "TICKET DE VENTA")}
                </p>
                <p className="text-[9px] text-gray-500 leading-tight">
                  {sunatDireccion || address || ""}
                </p>
                <p className="text-[8px] text-gray-400 leading-none pt-0.5 font-mono">
                  Establecimiento: {sunatAnexo || "0000"} | Ubigeo: {sunatUbigeo || (isQueBravazo ? "110301" : "—")}
                </p>
              </div>

              <div className="border-t border-dashed border-gray-400 my-2" />

              <div className="text-center space-y-0.5">
                <p className="font-bold text-[10px] sm:text-[11px]">BOLETA DE VENTA ELECTRÓNICA</p>
                <p className="font-extrabold text-xs">{serieBoleta || "B001"}-00000124</p>
              </div>

              <div className="border-t border-dashed border-gray-400 my-2" />

              <div className="space-y-0.5 text-[9px] sm:text-[10px]">
                <p>
                  <span className="text-gray-500">FECHA:</span> 25/09/2026 13:45
                </p>
                <p>
                  <span className="text-gray-500">CLIENTE:</span> CLIENTE VARIOS
                </p>
                <p>
                  <span className="text-gray-500">DOC:</span> 00000000
                </p>
                <p>
                  <span className="text-gray-500">PAGO:</span> EFECTIVO
                </p>
              </div>

              <div className="border-t border-dashed border-gray-400 my-2" />

              <div className="space-y-1 text-[9px] sm:text-[10px]">
                <div className="flex justify-between font-bold border-b border-gray-200 pb-0.5">
                  <span>CANT / DESCRIPCIÓN</span>
                  <span>TOTAL</span>
                </div>
                <div className="flex justify-between">
                  <span>1x Lomo Saltado Criollo</span>
                  <span className="font-semibold">S/ 28.00</span>
                </div>
                {sunatAfectacionIgv === "10" && (
                  <div className="flex justify-between text-gray-600 text-[8px] sm:text-[9px] pl-2">
                    <span>(Base S/ 23.73 + IGV S/ 4.27)</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>1x Chicha Morada 1L</span>
                  <span className="font-semibold">S/ 12.00</span>
                </div>
                <div className="flex justify-between">
                  <span>1x Envase Biodegradable</span>
                  <span className="font-semibold">S/ 1.00</span>
                </div>
              </div>

              <div className="border-t border-dashed border-gray-400 my-2" />

              {/* Totales según Afectación de IGV */}
              <div className="space-y-0.5 text-[9px] sm:text-[10px]">
                {sunatAfectacionIgv === "20" ? (
                  <>
                    <div className="flex justify-between text-gray-600">
                      <span>OP. EXONERADA:</span>
                      <span>S/ 41.00</span>
                    </div>
                    <div className="flex justify-between text-gray-600">
                      <span>IGV (0% Ley Selva):</span>
                      <span>S/ 0.00</span>
                    </div>
                  </>
                ) : sunatAfectacionIgv === "30" ? (
                  <>
                    <div className="flex justify-between text-gray-600">
                      <span>OP. INAFECTA:</span>
                      <span>S/ 41.00</span>
                    </div>
                    <div className="flex justify-between text-gray-600">
                      <span>IGV (0%):</span>
                      <span>S/ 0.00</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between text-gray-600">
                      <span>OP. GRAVADA:</span>
                      <span>S/ 34.75</span>
                    </div>
                    <div className="flex justify-between text-gray-600">
                      <span>IGV (18%):</span>
                      <span>S/ 6.25</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between font-bold text-xs pt-1 border-t border-gray-200">
                  <span>TOTAL A PAGAR:</span>
                  <span>S/ 41.00</span>
                </div>
              </div>

              <div className="border-t border-dashed border-gray-400 my-2" />

              {/* Simulación QR SUNAT */}
              <div className="flex flex-col items-center py-1">
                <div className="w-16 h-16 sm:w-20 sm:h-20 bg-gray-100 border border-gray-300 rounded flex flex-col items-center justify-center p-1 text-[8px] text-gray-500">
                  <div className="w-12 h-12 sm:w-16 sm:h-16 bg-black/10 rounded flex items-center justify-center font-mono text-[9px] text-black font-bold">
                    [QR SUNAT]
                  </div>
                </div>
                <span className="text-[8px] text-gray-400 font-mono mt-0.5">Hash: dGhpcyBpcyBhIHRlc3Q</span>
              </div>

              <div className="text-center text-[8px] sm:text-[9px] space-y-0.5 pt-1 text-gray-700">
                <p className="font-bold uppercase leading-tight">{ticketFooter}</p>
                <p className="text-[8px] text-gray-500 leading-tight">{ticketLegal}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. PESTAÑA: TIENDA ONLINE & SLUG */}
      {activeTab === "tienda" && hasOnlineStore && (
        <div className="bg-stone-900/60 border border-stone-800/80 rounded-2xl sm:rounded-3xl p-4 sm:p-8 space-y-4 sm:space-y-6 animate-in fade-in duration-200">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Store className="w-5 h-5 text-amber-500" />
              Tienda Digital & Enlace de Venta
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">
              Personaliza el link único de tu catálogo digital para tus redes sociales y WhatsApp.
            </p>
          </div>

          {/* Banner enlace a la página completa de Tienda Online */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30">
            <div className="flex items-center gap-3">
              <Store className="w-5 h-5 text-amber-400 shrink-0" />
              <div>
                <p className="text-xs font-bold text-white">Panel Integral de Tienda Online</p>
                <p className="text-[11px] text-stone-400">Gestiona banners, portadas, catálogo digital, galería multimedia y pedidos en la página unificada.</p>
              </div>
            </div>
            <Link
              href="/admin/settings/store"
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold flex items-center justify-center gap-1.5 transition-all shrink-0 cursor-pointer shadow"
            >
              <span>Abrir Panel de Tienda Online</span>
              <ExternalLink size={13} />
            </Link>
          </div>

          {/* Enlace destacado */}
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-amber-300 font-bold">Enlace de tu tienda en vivo:</p>
              <p className="text-xs sm:text-sm font-mono text-white font-black mt-0.5 break-all">{storeUrl}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow"
              >
                {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedLink ? "¡Copiado!" : "Copiar Enlace"}</span>
              </button>
              <Link
                href={`/t/${effectiveStoreSlug}`}
                target="_blank"
                className="p-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white border border-stone-700 transition-colors"
                title="Abrir tienda en nueva pestaña"
              >
                <ExternalLink size={16} />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div>
              <label className="block text-stone-300 font-semibold mb-1.5">
                Enlace corto de tu tienda *
              </label>
              <div className="flex items-center bg-stone-950/80 border border-stone-800 rounded-xl px-3 py-2.5">
                <span className="text-stone-500 font-mono text-xs select-none">/t/</span>
                <input
                  type="text"
                  value={storeSlug}
                  onChange={(e) =>
                    setStoreSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, ""))
                  }
                  placeholder="quebravazo"
                  className="w-full bg-transparent text-white font-mono text-xs focus:outline-none ml-1"
                />
              </div>
              <p className="text-[10px] text-stone-500 mt-1">Solo letras minúsculas, números y guiones (ej: mi-restaurante).</p>
            </div>

            <div>
              <label className="block text-stone-300 font-semibold mb-1.5">
                Costo de Envío Estándar (S/) *
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={deliveryCost}
                onChange={(e) => setDeliveryCost(e.target.value)}
                placeholder="5.00"
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-stone-300 font-semibold mb-1.5">Número de Yape / Plin</label>
              <input
                type="text"
                value={yapeNumber}
                onChange={(e) => setYapeNumber(e.target.value)}
                placeholder="946826535"
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-stone-300 font-semibold mb-1.5">Titular de la Cuenta Yape / Plin</label>
              <input
                type="text"
                value={yapeHolder}
                onChange={(e) => setYapeHolder(e.target.value)}
                placeholder="Que Bravazo! Restobar"
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-amber-500"
              />
            </div>

            {/* Cobertura territorial de delivery configurada */}
            <div className="md:col-span-2 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
              <MapPin size={18} className="text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <span className="font-bold text-amber-300">Cobertura Territorial de Delivery Configurada:</span>
                <p className="text-white font-medium">
                  {deliveryZones || `${district}, ${province} (${department})`}
                </p>
                <p className="text-[11px] text-stone-400">
                  En la tienda online y checkout se anuncia: <em>"Ubicación de delivery únicamente a todo {deliveryZones || `${district}, ${province}`}"</em>. Se especifica que el costo de envío puede variar según distancia. Puedes cambiar la zona en la pestaña <strong>Negocio</strong>.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 md:col-span-2 pt-2">
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={isOpen}
                  onChange={(e) => setIsOpen(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
              </label>
              <span className="text-xs font-semibold text-stone-300">
                {isOpen ? "Tienda Abierta (Aceptando pedidos)" : "Tienda Pausada temporalmente"}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 4. PESTAÑA: MÉTODOS DE PAGO Y TERMINALES (Exacto a las imágenes enviadas) */}
      {activeTab === "pagos" && (
        <div className="bg-stone-900/60 border border-stone-800/80 rounded-2xl sm:rounded-3xl p-4 sm:p-8 space-y-4 sm:space-y-6 animate-in fade-in duration-200">
          {/* Header Superior del Tab */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-amber-500" />
                Métodos de Pago y Terminales
              </h2>
              <p className="text-xs text-stone-400 mt-0.5">
                Configura los métodos de pago del Punto de Venta, terminales POS con comisión operativa y códigos QR.
              </p>
            </div>

            <div className="flex flex-col sm:items-end gap-1">
              <button
                type="button"
                onClick={handleSavePaymentSettings}
                disabled={isSavingPayments}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 active:scale-95 text-black font-extrabold text-xs shadow-lg shadow-amber-500/25 transition-all cursor-pointer disabled:opacity-50"
              >
                {isSavingPayments ? <Loader2 size={16} className="animate-spin text-black" /> : <Save size={16} className="text-black" />}
                <span>{isSavingPayments ? "Guardando..." : "Guardar Métodos de Pago"}</span>
              </button>
              <span className="text-[11px] text-stone-500 flex items-center gap-1">
                <CheckCircle2 size={12} className="text-stone-400" />
                Los cambios se reflejan de inmediato en el Punto de Venta.
              </span>
            </div>
          </div>

          {/* Alerta de éxito específica */}
          {savedPaymentsSuccess && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2.5 animate-in fade-in font-bold">
              <Check size={16} className="text-emerald-400 shrink-0" />
              <span>¡Métodos de pago guardados exitosamente y sincronizados en tiempo real con el POS!</span>
            </div>
          )}

          {/* Opciones Globales (Pagos mixtos, Venta rápida, Método por defecto) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 p-4 rounded-2xl bg-stone-950/70 border border-stone-800 text-xs">
            {/* Switch: Pagos Mixtos */}
            <div className="flex items-center justify-between gap-3 pr-2">
              <div>
                <p className="font-bold text-white text-xs">Pagos mixtos</p>
                <p className="text-[11px] text-stone-400 mt-0.5">Permitir dividir el pago en varios métodos</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={paymentSettings.allowMixed}
                  onChange={(e) => setPaymentSettings((prev) => ({ ...prev, allowMixed: e.target.checked }))}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
              </label>
            </div>

            {/* Switch: Venta Rápida */}
            <div className="flex items-center justify-between gap-3 pr-2 md:border-l md:border-stone-800/80 md:pl-5">
              <div>
                <p className="font-bold text-white text-xs">Venta Rápida</p>
                <p className="text-[11px] text-stone-400 mt-0.5">Botón que procesa la venta sin abrir la nota de pedido</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={paymentSettings.allowFastSale}
                  onChange={(e) => setPaymentSettings((prev) => ({ ...prev, allowFastSale: e.target.checked }))}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
              </label>
            </div>

            {/* Dropdown: Método por defecto */}
            <div className="md:border-l md:border-stone-800/80 md:pl-5">
              <label className="block text-stone-300 font-bold mb-1.5 text-xs">Método por defecto</label>
              <select
                value={paymentSettings.defaultMethod}
                onChange={(e) => setPaymentSettings((prev) => ({ ...prev, defaultMethod: e.target.value }))}
                className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs font-semibold focus:outline-none focus:border-amber-500 cursor-pointer"
              >
                {paymentSettings.methods.filter((m) => m.enabled).map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Input oculto para subir QR */}
          <input
            type="file"
            ref={qrInputRef}
            onChange={handleUploadQrFile}
            accept="image/*"
            className="hidden"
          />

          {/* Acordeón de Métodos disponibles */}
          <div className="space-y-4">
            <div
              onClick={() => setIsMethodsAccordionOpen((prev) => !prev)}
              className="w-full p-3.5 bg-stone-950/80 border border-stone-800 rounded-2xl flex items-center justify-between cursor-pointer hover:border-stone-700 transition"
            >
              <span className="text-xs font-bold text-stone-200">Métodos disponibles</span>
              {isMethodsAccordionOpen ? (
                <ChevronUp size={16} className="text-stone-400" />
              ) : (
                <ChevronDown size={16} className="text-stone-400" />
              )}
            </div>

            {isMethodsAccordionOpen && (
              <div className="space-y-4 animate-in fade-in duration-150">
                {/* Botones de Agregar Nuevos Métodos */}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleAddTerminalPOS}
                    className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-200 hover:text-white text-xs font-bold flex items-center gap-1.5 transition border border-stone-800 cursor-pointer"
                  >
                    <Plus size={14} className="text-amber-400" />
                    <span>+ Terminal POS</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAddDigital}
                    className="px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-200 hover:text-white text-xs font-bold flex items-center gap-1.5 transition border border-stone-800 cursor-pointer"
                  >
                    <Plus size={14} className="text-purple-400" />
                    <span>+ Digital</span>
                  </button>
                </div>

                {/* Grid de Cards de Métodos */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {paymentSettings.methods.map((method) => {
                    const isTerminal = method.type === "terminal_pos";
                    const isDigital = method.type === "digital";
                    const isCash = method.type === "efectivo";
                    const isMixed = method.type === "mixto";
                    const isCredit = method.type === "creditos";

                    return (
                      <div
                        key={method.id}
                        className={`bg-stone-950/80 border rounded-2xl p-4 sm:p-5 flex flex-col justify-between space-y-4 transition-all ${
                          method.enabled
                            ? "border-stone-800 shadow-sm"
                            : "border-stone-800/40 opacity-60 bg-stone-950/40"
                        }`}
                      >
                        {/* Cabecera de la Card: Badge tipo + Nombre + Switch Habilitado */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            {/* Badge de Tipo */}
                            {isCash && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold shrink-0">
                                Efectivo
                              </span>
                            )}
                            {isDigital && (
                              <span className="px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-400 border border-purple-500/20 text-[10px] font-bold shrink-0">
                                Digital
                              </span>
                            )}
                            {isTerminal && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-bold shrink-0">
                                Terminal POS
                              </span>
                            )}
                            {isMixed && (
                              <span className="px-2 py-0.5 rounded-md bg-stone-500/20 text-stone-300 border border-stone-500/30 text-[10px] font-bold shrink-0">
                                Mixto
                              </span>
                            )}
                            {isCredit && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-bold shrink-0">
                                Créditos
                              </span>
                            )}

                            {/* Nombre del Método */}
                            <input
                              type="text"
                              value={method.name}
                              onChange={(e) => updatePaymentMethod(method.id, { name: e.target.value })}
                              className="w-full bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1 text-xs font-bold text-white focus:outline-none focus:border-amber-500 truncate"
                            />
                          </div>

                          {/* Switch Habilitado + Eliminar */}
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[11px] font-medium text-stone-400">Habilitado</span>
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                checked={method.enabled}
                                onChange={(e) => updatePaymentMethod(method.id, { enabled: e.target.checked })}
                                className="sr-only peer"
                              />
                              <div className="w-9 h-5 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500"></div>
                            </label>
                            {!isCash && (
                              <button
                                type="button"
                                onClick={() => removePaymentMethod(method.id)}
                                className="p-1 text-stone-600 hover:text-rose-400 transition cursor-pointer"
                                title="Eliminar método"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Campos Específicos por Tipo */}
                        <div className="space-y-3 text-xs">
                          {/* 1. EFECTIVO */}
                          {isCash && (
                            <div>
                              <label className="block text-stone-400 text-[11px] font-medium mb-1">
                                Cuadre en reportes
                              </label>
                              <select
                                value={method.reportCategory}
                                onChange={(e) => updatePaymentMethod(method.id, { reportCategory: e.target.value as any })}
                                className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 cursor-pointer"
                              >
                                <option value="efectivo">Suma a Efectivo</option>
                                <option value="digital">Suma a Digital</option>
                                <option value="tarjeta">Suma a Tarjeta</option>
                                <option value="creditos">Suma a Créditos</option>
                              </select>
                            </div>
                          )}

                          {/* 2. DIGITAL (Yape, Plin, Transferencia) */}
                          {isDigital && (
                            <>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-stone-400 text-[11px] font-medium mb-1">
                                    Comisión operativa (%)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    value={method.commission}
                                    onChange={(e) =>
                                      updatePaymentMethod(method.id, { commission: parseFloat(e.target.value) || 0 })
                                    }
                                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-amber-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-stone-400 text-[11px] font-medium mb-1">
                                    Cuadre en reportes
                                  </label>
                                  <select
                                    value={method.reportCategory}
                                    onChange={(e) =>
                                      updatePaymentMethod(method.id, { reportCategory: e.target.value as any })
                                    }
                                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 cursor-pointer"
                                  >
                                    <option value="digital">Suma a Digital</option>
                                    <option value="efectivo">Suma a Efectivo</option>
                                    <option value="tarjeta">Suma a Tarjeta</option>
                                    <option value="creditos">Suma a Créditos</option>
                                  </select>
                                </div>
                              </div>

                              {/* Código QR + Número / Titular */}
                              <div>
                                <label className="block text-stone-400 text-[11px] font-medium mb-1">
                                  Código QR
                                </label>
                                <div className="flex items-center gap-2">
                                  <div className="w-10 h-10 rounded-xl bg-stone-900 border border-stone-800 flex items-center justify-center shrink-0 overflow-hidden">
                                    {method.qrUrl ? (
                                      <Image
                                        src={method.qrUrl}
                                        alt="QR"
                                        width={40}
                                        height={40}
                                        className="object-cover w-full h-full"
                                      />
                                    ) : (
                                      <QrCode size={18} className="text-stone-500" />
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleTriggerUploadQr(method.id)}
                                    className="px-3 py-2 bg-stone-900 hover:bg-stone-800 border border-stone-800 text-stone-200 text-xs font-bold rounded-xl flex items-center gap-1.5 shrink-0 transition cursor-pointer"
                                  >
                                    <Upload size={13} />
                                    <span>Subir QR</span>
                                  </button>
                                  <input
                                    type="text"
                                    value={method.phoneOrHolder || ""}
                                    onChange={(e) =>
                                      updatePaymentMethod(method.id, { phoneOrHolder: e.target.value })
                                    }
                                    placeholder="Número / titular (opcional)"
                                    className="flex-1 min-w-0 px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs placeholder-stone-600 focus:outline-none focus:border-amber-500"
                                  />
                                </div>
                              </div>

                              {/* Regla de cobro */}
                              <div className="space-y-1">
                                <label className="block text-stone-400 text-[11px] font-medium">
                                  Regla de cobro
                                </label>
                                <div className="grid grid-cols-2 gap-1.5 p-1 bg-stone-900 rounded-xl border border-stone-800">
                                  <button
                                    type="button"
                                    onClick={() => updatePaymentMethod(method.id, { commissionRule: "negocio" })}
                                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition text-center cursor-pointer ${
                                      method.commissionRule === "negocio"
                                        ? "bg-amber-500 text-black shadow-xs font-bold"
                                        : "text-stone-400 hover:text-white"
                                    }`}
                                  >
                                    Asumida por negocio
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => updatePaymentMethod(method.id, { commissionRule: "cliente" })}
                                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition text-center cursor-pointer ${
                                      method.commissionRule === "cliente"
                                        ? "bg-amber-500 text-black shadow-xs font-bold"
                                        : "text-stone-400 hover:text-white"
                                    }`}
                                  >
                                    Recargada al cliente
                                  </button>
                                </div>
                                <p className="text-[10px] text-stone-500 pt-0.5">
                                  {method.commissionRule === "negocio"
                                    ? "El cliente paga el total; el negocio asume la comisión."
                                    : "El cliente paga el total + recargo; el negocio recibe el total."}
                                </p>
                              </div>
                            </>
                          )}

                          {/* 3. TERMINAL POS (Culqi, Niubiz, etc.) */}
                          {isTerminal && (
                            <>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-stone-400 text-[11px] font-medium mb-1">
                                    Proveedor
                                  </label>
                                  <input
                                    type="text"
                                    value={method.provider || ""}
                                    onChange={(e) =>
                                      updatePaymentMethod(method.id, { provider: e.target.value })
                                    }
                                    placeholder="Culqi"
                                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-stone-400 text-[11px] font-medium mb-1">
                                    Nombre del terminal
                                  </label>
                                  <input
                                    type="text"
                                    value={method.terminalName || ""}
                                    onChange={(e) =>
                                      updatePaymentMethod(method.id, { terminalName: e.target.value })
                                    }
                                    placeholder="CULQI"
                                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="block text-stone-400 text-[11px] font-medium mb-1">
                                    Comisión operativa (%)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.1"
                                    min="0"
                                    value={method.commission}
                                    onChange={(e) =>
                                      updatePaymentMethod(method.id, { commission: parseFloat(e.target.value) || 0 })
                                    }
                                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-amber-500"
                                  />
                                </div>
                                <div>
                                  <label className="block text-stone-400 text-[11px] font-medium mb-1">
                                    Cuadre en reportes
                                  </label>
                                  <select
                                    value={method.reportCategory}
                                    onChange={(e) =>
                                      updatePaymentMethod(method.id, { reportCategory: e.target.value as any })
                                    }
                                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 cursor-pointer"
                                  >
                                    <option value="tarjeta">Suma a Tarjeta</option>
                                    <option value="digital">Suma a Digital</option>
                                    <option value="efectivo">Suma a Efectivo</option>
                                    <option value="creditos">Suma a Créditos</option>
                                  </select>
                                </div>
                              </div>

                              {/* Regla de cobro */}
                              <div className="space-y-1">
                                <label className="block text-stone-400 text-[11px] font-medium">
                                  Regla de cobro
                                </label>
                                <div className="grid grid-cols-2 gap-1.5 p-1 bg-stone-900 rounded-xl border border-stone-800">
                                  <button
                                    type="button"
                                    onClick={() => updatePaymentMethod(method.id, { commissionRule: "negocio" })}
                                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition text-center cursor-pointer ${
                                      method.commissionRule === "negocio"
                                        ? "bg-amber-500 text-black shadow-xs font-bold"
                                        : "text-stone-400 hover:text-white"
                                    }`}
                                  >
                                    Asumida por negocio
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => updatePaymentMethod(method.id, { commissionRule: "cliente" })}
                                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition text-center cursor-pointer ${
                                      method.commissionRule === "cliente"
                                        ? "bg-amber-500 text-black shadow-xs font-bold"
                                        : "text-stone-400 hover:text-white"
                                    }`}
                                  >
                                    Recargada al cliente
                                  </button>
                                </div>
                                <p className="text-[10px] text-stone-500 pt-0.5">
                                  {method.commissionRule === "negocio"
                                    ? "El cliente paga el total; el negocio asume la comisión."
                                    : "El cliente paga el total + recargo; el negocio recibe el total."}
                                </p>
                              </div>
                            </>
                          )}

                          {/* 4. MIXTO */}
                          {isMixed && (
                            <div>
                              <label className="block text-stone-400 text-[11px] font-medium mb-1">
                                Cuadre en reportes
                              </label>
                              <select
                                value={method.reportCategory}
                                onChange={(e) =>
                                  updatePaymentMethod(method.id, { reportCategory: e.target.value as any })
                                }
                                className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 cursor-pointer"
                              >
                                <option value="tarjeta">Suma a Tarjeta</option>
                                <option value="digital">Suma a Digital</option>
                                <option value="efectivo">Suma a Efectivo</option>
                              </select>
                            </div>
                          )}

                          {/* 5. CRÉDITOS */}
                          {isCredit && (
                            <div>
                              <label className="block text-stone-400 text-[11px] font-medium mb-1">
                                Cuadre en reportes
                              </label>
                              <select
                                value={method.reportCategory}
                                onChange={(e) =>
                                  updatePaymentMethod(method.id, { reportCategory: e.target.value as any })
                                }
                                className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 cursor-pointer"
                              >
                                <option value="creditos">Suma a Créditos</option>
                                <option value="efectivo">Suma a Efectivo</option>
                              </select>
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
        </div>
      )}


      {/* BOTÓN INFERIOR DE GUARDADO (Fijo en móvil para guardar desde cualquier punto) */}
      <div className="fixed bottom-3 left-3 right-3 z-40 md:static md:flex md:justify-end md:pt-4">
        <button
          type="button"
          onClick={() => handleSaveAll()}
          disabled={isSaving}
          className="w-full md:w-auto justify-center px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 active:scale-[0.99] text-black font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-xl shadow-amber-500/25 transition-all cursor-pointer disabled:opacity-50"
        >
          {isSaving ? <Loader2 size={16} className="animate-spin text-black" /> : <Save size={16} className="text-black" />}
          <span>{isSaving ? "Guardando..." : "Guardar Configuración"}</span>
        </button>
      </div>
    </div>
  );
}
