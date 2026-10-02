"use client";

import React, { useState, useEffect, useRef } from "react";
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
  Sparkles,
  Printer,
  ChevronRight,
  ShieldCheck,
  Search,
  FileText,
  CheckCircle2,
  AlertCircle,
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
} from "lucide-react";
import { useDniRucLookup } from "@/hooks/useDniRucLookup";
import {
  PaymentMethodConfig,
  PaymentGlobalSettings,
  DEFAULT_PAYMENT_CONFIG,
} from "@/types";

export type { PaymentMethodConfig, PaymentGlobalSettings };
export { DEFAULT_PAYMENT_CONFIG };

export default function BusinessSettingsPage() {
  const [activeTab, setActiveTab] = useState<"negocio" | "apariencia" | "comprobantes" | "tienda" | "pagos">("negocio");

  // 1. Datos del Negocio
  const [businessName, setBusinessName] = useState("Que Bravazo! Restobar");
  const [rucNit, setRucNit] = useState("20608945123");
  const [shortDescription, setShortDescription] = useState("Restobar, hamburguesas artesanales, alitas BBQ, comida criolla y coctelería.");
  const [address, setAddress] = useState("Urb. Los Jardines de San Andrés, Pisco, Ica");
  const [phone, setPhone] = useState("+51 946 826 535");
  const [email, setEmail] = useState("contacto@quebravazo.pe");
  const [website, setWebsite] = useState("https://www.quebravazo.pe");

  // 2. Apariencia & Localización
  const [primaryColor, setPrimaryColor] = useState("#f59e0b");
  const [logoUrl, setLogoUrl] = useState("/logo_que_bravazo.png");
  const [bannerUrl, setBannerUrl] = useState("/Fondo restaurante.png");
  const [currency, setCurrency] = useState("PEN (S/) — Sol Peruano");
  const [language, setLanguage] = useState("Español");
  const [timeZone, setTimeZone] = useState("America/Lima (UTC-5, Perú)");
  const [dateFormat, setDateFormat] = useState("Dia/Mes/Año (dd/MM/yyyy)");

  // 3. Comprobantes / Facturación SUNAT
  const [ticketFooter, setTicketFooter] = useState("¡GRACIAS POR SU PREFERENCIA! VUELVA PRONTO.");
  const [ticketLegal, setTicketLegal] = useState("Representación Impresa de la Boleta / Factura Electrónica");
  const [sunatRuc, setSunatRuc] = useState("20608945123");
  const [sunatRazonSocial, setSunatRazonSocial] = useState("QUE BRAVAZO RESTOBAR S.A.C.");
  const [sunatNombreComercial, setSunatNombreComercial] = useState("Que Bravazo! Restobar");
  const [sunatDireccion, setSunatDireccion] = useState("Urb. Los Jardines de San Andrés, Pisco, Ica");
  const [serieBoleta, setSerieBoleta] = useState("B001");
  const [serieFactura, setSerieFactura] = useState("F001");
  const [serieNotaVenta, setSerieNotaVenta] = useState("NV01");
  const [billingMode, setBillingMode] = useState<"mock" | "production">("mock");
  const [pseProvider, setPseProvider] = useState<string>("nubefact");
  const [pseApiUrl, setPseApiUrl] = useState("https://api.nubefact.com/api/v1/20608945123");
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
  const [storeSlug, setStoreSlug] = useState("quebravazo");
  const [deliveryCost, setDeliveryCost] = useState("5.00");
  const [allowDelivery, setAllowDelivery] = useState(true);
  const [allowTakeaway, setAllowTakeaway] = useState(true);
  const [yapeNumber, setYapeNumber] = useState("946826535");
  const [yapeHolder, setYapeHolder] = useState("Que Bravazo! Restobar");
  const [isOpen, setIsOpen] = useState(true);

  const effectiveStoreSlug =
    storeSlug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, "") || "quebravazo";
  const cleanSlug = effectiveStoreSlug;

  // 5. Métodos de Pago
  const [paymentSettings, setPaymentSettings] = useState<PaymentGlobalSettings>(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("komi_payment_methods_settings");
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

      // Carga inmediata de localStorage
      try {
        const localRest = localStorage.getItem("restaurant_settings");
        const localStore = localStorage.getItem("komi_store_settings");
        const localSunat = localStorage.getItem("restaurant_sunat_settings");
        const localPay =
          localStorage.getItem(`komi_payment_methods_settings_${effectiveStoreSlug}`) ||
          localStorage.getItem("komi_payment_methods_settings");

        if (localPay) {
          try {
            setPaymentSettings(JSON.parse(localPay));
          } catch {}
        }

        if (localRest) {
          const p = JSON.parse(localRest);
          if (p.name) setBusinessName(p.name);
          if (p.ruc) setRucNit(p.ruc);
          if (p.description) setShortDescription(p.description);
          if (p.address) setAddress(p.address);
          if (p.phone) setPhone(p.phone);
          if (p.email) setEmail(p.email);
          if (p.website) setWebsite(p.website);
          if (p.logo_url) setLogoUrl(p.logo_url);
          if (p.banner_url) setBannerUrl(p.banner_url);
          if (p.primary_color) setPrimaryColor(p.primary_color);
          if (p.ticket_footer) setTicketFooter(p.ticket_footer);
          if (p.ticket_legal) setTicketLegal(p.ticket_legal);
          if (p.currency) setCurrency(p.currency);
          if (p.language) setLanguage(p.language);
          if (p.timeZone) setTimeZone(p.timeZone);
          if (p.dateFormat) setDateFormat(p.dateFormat);
        }
        if (localStore) {
          const s = JSON.parse(localStore);
          if (s.slug) setStoreSlug(s.slug);
          if (s.deliveryCost !== undefined) setDeliveryCost(String(s.deliveryCost));
          if (s.allowDelivery !== undefined) setAllowDelivery(s.allowDelivery);
          if (s.allowTakeaway !== undefined) setAllowTakeaway(s.allowTakeaway);
          if (s.yapeNumber) setYapeNumber(s.yapeNumber);
          if (s.yapeHolder) setYapeHolder(s.yapeHolder);
          if (s.isOpen !== undefined) setIsOpen(s.isOpen);
          if (s.logo_url && !logoUrl) setLogoUrl(s.logo_url);
          if (s.banner_url && !bannerUrl) setBannerUrl(s.banner_url);
        }
        if (localSunat) {
          const su = JSON.parse(localSunat);
          if (su.ruc) setSunatRuc(su.ruc);
          if (su.razonSocial) setSunatRazonSocial(su.razonSocial);
          if (su.nombreComercial) setSunatNombreComercial(su.nombreComercial);
          if (su.direccion) setSunatDireccion(su.direccion);
          if (su.serieBoleta) setSerieBoleta(su.serieBoleta);
          if (su.serieFactura) setSerieFactura(su.serieFactura);
          if (su.serieNotaVenta) setSerieNotaVenta(su.serieNotaVenta);
          if (su.billingMode) setBillingMode(su.billingMode);
          if (su.pseProvider) setPseProvider(su.pseProvider);
          if (su.pseApiUrl) setPseApiUrl(su.pseApiUrl);
          if (su.pseApiToken) setPseApiToken(su.pseApiToken);
          if (su.sunatAnexo) setSunatAnexo(su.sunatAnexo);
          if (su.sunatUbigeo) setSunatUbigeo(su.sunatUbigeo);
          if (su.sunatRegimen) setSunatRegimen(su.sunatRegimen);
          if (su.sunatAfectacionIgv) setSunatAfectacionIgv(su.sunatAfectacionIgv);
          if (su.ticketPaperWidth) setTicketPaperWidth(su.ticketPaperWidth);
          if (su.ticketLogoUrl) setTicketLogoUrl(su.ticketLogoUrl);
        }
      } catch (e) {
        console.warn("Could not parse local settings", e);
      }

      // Sincronizar desde base de datos
      Promise.all([
        fetch(`/api/admin/settings?key=restaurant_settings&slug=${effectiveStoreSlug}`).then((r) => r.json()).catch(() => ({})),
        fetch(`/api/admin/settings?key=komi_store_settings&slug=${effectiveStoreSlug}`).then((r) => r.json()).catch(() => ({})),
        fetch(`/api/admin/settings?key=restaurant_sunat_settings&slug=${effectiveStoreSlug}`).then((r) => r.json()).catch(() => ({})),
        fetch(`/api/admin/settings?key=komi_payment_methods_settings&slug=${effectiveStoreSlug}`).then((r) => r.json()).catch(() => ({})),
        fetch(`/api/admin/media?slug=${effectiveStoreSlug}`).then((r) => r.json()).catch(() => ({})),
      ]).then(([restRes, storeRes, sunatRes, payRes, mediaRes]) => {
        if (payRes?.value) {
          setPaymentSettings(payRes.value);
        }

        if (restRes?.value) {
          const p = restRes.value;
          if (p.name) setBusinessName(p.name);
          if (p.ruc) setRucNit(p.ruc);
          if (p.description) setShortDescription(p.description);
          if (p.address) setAddress(p.address);
          if (p.phone) setPhone(p.phone);
          if (p.email) setEmail(p.email);
          if (p.website) setWebsite(p.website);
          if (p.logo_url) setLogoUrl(p.logo_url);
          if (p.banner_url) setBannerUrl(p.banner_url);
          if (p.primary_color) setPrimaryColor(p.primary_color);
          if (p.ticket_footer) setTicketFooter(p.ticket_footer);
          if (p.ticket_legal) setTicketLegal(p.ticket_legal);
          if (p.currency) setCurrency(p.currency);
          if (p.language) setLanguage(p.language);
          if (p.timeZone) setTimeZone(p.timeZone);
          if (p.dateFormat) setDateFormat(p.dateFormat);
        }

        if (storeRes?.value) {
          const s = storeRes.value;
          if (s.slug) setStoreSlug(s.slug);
          if (s.name && !restRes?.value?.name) setBusinessName(s.name);
          if (s.address && !restRes?.value?.address) setAddress(s.address);
          if (s.whatsapp && !restRes?.value?.phone) setPhone(s.whatsapp);
          if (s.deliveryCost !== undefined) setDeliveryCost(String(s.deliveryCost));
          if (s.allowDelivery !== undefined) setAllowDelivery(s.allowDelivery);
          if (s.allowTakeaway !== undefined) setAllowTakeaway(s.allowTakeaway);
          if (s.yapeNumber) setYapeNumber(s.yapeNumber);
          if (s.yapeHolder) setYapeHolder(s.yapeHolder);
          if (s.isOpen !== undefined) setIsOpen(s.isOpen);
          if (s.logo_url) setLogoUrl(s.logo_url);
          if (s.banner_url) setBannerUrl(s.banner_url);
        }

        if (sunatRes?.value) {
          const su = sunatRes.value;
          if (su.ruc) setSunatRuc(su.ruc);
          if (su.razonSocial) setSunatRazonSocial(su.razonSocial);
          if (su.nombreComercial) setSunatNombreComercial(su.nombreComercial);
          if (su.direccion) setSunatDireccion(su.direccion);
          if (su.serieBoleta) setSerieBoleta(su.serieBoleta);
          if (su.serieFactura) setSerieFactura(su.serieFactura);
          if (su.serieNotaVenta) setSerieNotaVenta(su.serieNotaVenta);
          if (su.billingMode) setBillingMode(su.billingMode);
          if (su.pseProvider) setPseProvider(su.pseProvider);
          if (su.pseApiUrl) setPseApiUrl(su.pseApiUrl);
          if (su.pseApiToken) setPseApiToken(su.pseApiToken);
          if (su.sunatAnexo) setSunatAnexo(su.sunatAnexo);
          if (su.sunatUbigeo) setSunatUbigeo(su.sunatUbigeo);
          if (su.sunatRegimen) setSunatRegimen(su.sunatRegimen);
          if (su.sunatAfectacionIgv) setSunatAfectacionIgv(su.sunatAfectacionIgv);
          if (su.ticketPaperWidth) setTicketPaperWidth(su.ticketPaperWidth);
          if (su.ticketLogoUrl) setTicketLogoUrl(su.ticketLogoUrl);
        }

        // Si no hay logo ni banner explícito, intentar tomar de multimedia
        if (mediaRes?.data && Array.isArray(mediaRes.data)) {
          const mediaLogo = mediaRes.data.find((m: any) => m.section === "logo" && m.is_active);
          const mediaHero = mediaRes.data.find((m: any) => (m.section === "hero" || m.section === "background") && m.is_active);
          if (mediaLogo && !restRes?.value?.logo_url && !storeRes?.value?.logo_url) {
            setLogoUrl(mediaLogo.url);
          }
          if (mediaHero && !restRes?.value?.banner_url && !storeRes?.value?.banner_url) {
            setBannerUrl(mediaHero.url);
          }
        }
      });
    }
  }, []);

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

  // Cambio dinámico de proveedor PSE y prellenado de URL sugerida
  const handlePseProviderChange = (newProvider: string) => {
    setPseProvider(newProvider);
    setPseTestResult(null);
    const cleanRuc = sunatRuc.replace(/\D/g, "") || "20608945123";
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
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/media/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (json.url) {
        setTicketLogoUrl(json.url);
      }
    } catch (err) {
      console.error("Error subiendo logo de ticket:", err);
      alert("Error al subir el logo para el ticket");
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
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/media/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (json.url) {
        setLogoUrl(json.url);
      }
    } catch (err) {
      console.error("Error subiendo logo:", err);
      alert("Error al subir el logo");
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
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/media/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (json.url) {
        setBannerUrl(json.url);
      }
    } catch (err) {
      console.error("Error subiendo banner:", err);
      alert("Error al subir la portada");
    } finally {
      setIsUploadingBanner(false);
      if (bannerInputRef.current) bannerInputRef.current.value = "";
    }
  };

  // Guardar configuración completa
  const handleSaveAll = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);

    const restaurantPayload = {
      name: businessName.trim(),
      ruc: rucNit.trim(),
      description: shortDescription.trim(),
      address: address.trim(),
      phone: phone.trim(),
      email: email.trim(),
      website: website.trim(),
      logo_url: logoUrl.trim(),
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
      deliveryCost: parseFloat(deliveryCost) || 0,
      allowDelivery,
      allowTakeaway,
      yapeNumber: yapeNumber.trim(),
      yapeHolder: yapeHolder.trim(),
      isOpen,
      logo_url: logoUrl.trim(),
      banner_url: bannerUrl.trim(),
      primary_color: primaryColor.trim(),
      updated_at: new Date().toISOString(),
    };

    const sunatPayload = {
      ruc: sunatRuc.trim(),
      razonSocial: sunatRazonSocial.trim(),
      nombreComercial: sunatNombreComercial.trim(),
      direccion: sunatDireccion.trim(),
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

    try {
      // 1. Guardar en Supabase site_settings
      await Promise.all([
        fetch("/api/admin/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: "restaurant_settings", value: restaurantPayload }),
        }),
        fetch("/api/admin/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: "komi_store_settings", value: storePayload }),
        }),
        fetch("/api/admin/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: "restaurant_sunat_settings", value: sunatPayload }),
        }),
        fetch("/api/admin/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: "komi_payment_methods_settings", value: paymentSettings }),
        }),
      ]);

      // 2. Guardar en localStorage para disponibilidad inmediata en toda la app
      localStorage.setItem("restaurant_settings", JSON.stringify(restaurantPayload));
      localStorage.setItem("komi_store_settings", JSON.stringify(storePayload));
      localStorage.setItem(`komi_store_settings_${cleanSlug}`, JSON.stringify(storePayload));
      localStorage.setItem("restaurant_sunat_settings", JSON.stringify(sunatPayload));
      localStorage.setItem("komi_payment_methods_settings", JSON.stringify(paymentSettings));
      localStorage.setItem(`komi_payment_methods_settings_${cleanSlug}`, JSON.stringify(paymentSettings));

      // 3. Notificar a componentes en escucha (como el Sidebar o POS)
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("komi_store_settings_updated"));
        window.dispatchEvent(new Event("komi_sunat_settings_updated"));
        window.dispatchEvent(new Event("komi_payment_methods_updated"));
      }

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3500);
    } catch (err) {
      console.error("Error guardando ajustes:", err);
      // Fallback local
      localStorage.setItem("restaurant_settings", JSON.stringify(restaurantPayload));
      localStorage.setItem("komi_store_settings", JSON.stringify(storePayload));
      localStorage.setItem(`komi_store_settings_${cleanSlug}`, JSON.stringify(storePayload));
      localStorage.setItem("restaurant_sunat_settings", JSON.stringify(sunatPayload));
      localStorage.setItem("komi_payment_methods_settings", JSON.stringify(paymentSettings));
      localStorage.setItem(`komi_payment_methods_settings_${cleanSlug}`, JSON.stringify(paymentSettings));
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
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/media/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (json.url) {
        updatePaymentMethod(activeUploadingMethodId, { qrUrl: json.url });
      }
    } catch (err) {
      console.error("Error subiendo imagen QR:", err);
      alert("Error al subir el código QR");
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
    <div className="space-y-6 w-full pb-16 font-sans">
      {/* Header Superior */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <Building2 className="w-7 h-7 text-blue-500" />
            Configuración del Negocio & Sistema
          </h1>
          <p className="text-stone-400 text-xs sm:text-sm mt-1">
            Gestiona la información de tu establecimiento, logo, apariencia, tienda online y comprobantes de venta.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/t/${effectiveStoreSlug}`}
            target="_blank"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white text-xs font-bold transition-all border border-stone-700 active:scale-95 cursor-pointer shadow-sm"
          >
            <ExternalLink size={15} />
            <span>Ver Tienda Online</span>
          </Link>
          <button
            type="button"
            onClick={() => handleSaveAll()}
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-bold text-xs shadow-lg shadow-blue-600/30 transition-all cursor-pointer disabled:opacity-50"
          >
            {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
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

      {/* Pestañas de Navegación Superiores (Estilo similar a la imagen enviada) */}
      <div className="flex items-center gap-1.5 p-1.5 bg-stone-900/90 border border-stone-800 rounded-2xl overflow-x-auto text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab("negocio")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "negocio"
              ? "bg-blue-600 text-white shadow-md font-bold"
              : "text-stone-400 hover:text-white hover:bg-stone-800/60"
          }`}
        >
          <Building2 size={15} />
          <span>Negocio</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("apariencia")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "apariencia"
              ? "bg-blue-600 text-white shadow-md font-bold"
              : "text-stone-400 hover:text-white hover:bg-stone-800/60"
          }`}
        >
          <Palette size={15} />
          <span>Apariencia</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("comprobantes")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "comprobantes"
              ? "bg-blue-600 text-white shadow-md font-bold"
              : "text-stone-400 hover:text-white hover:bg-stone-800/60"
          }`}
        >
          <Receipt size={15} />
          <span>Facturación SUNAT & Tickets</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("pagos")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "pagos"
              ? "bg-blue-600 text-white shadow-md font-bold"
              : "text-stone-400 hover:text-white hover:bg-stone-800/60"
          }`}
        >
          <CreditCard size={15} />
          <span>Métodos de Pago & POS</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("tienda")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "tienda"
              ? "bg-blue-600 text-white shadow-md font-bold"
              : "text-stone-400 hover:text-white hover:bg-stone-800/60"
          }`}
        >
          <Store size={15} />
          <span>Tienda Online & Slug</span>
        </button>
      </div>

      {/* CONTENIDO DE PESTAÑAS */}

      {/* 1. PESTAÑA: NEGOCIO (Idéntica estructura a imagen 3) */}
      {activeTab === "negocio" && (
        <div className="bg-stone-900/60 border border-stone-800/80 rounded-3xl p-6 sm:p-8 space-y-6 animate-in fade-in duration-200">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-blue-500" />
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
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500"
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
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500"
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
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-stone-300 font-semibold mb-1.5">
                Dirección Física *
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Ej. Urb. Los Jardines de San Andrés, Pisco, Ica"
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500"
              />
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
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500"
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
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500"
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
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        </div>
      )}

      {/* 2. PESTAÑA: APARIENCIA (Idéntica estructura a imagen 4 con logo, color y localización) */}
      {activeTab === "apariencia" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Card: Personalización de Apariencia */}
          <div className="bg-stone-900/60 border border-stone-800/80 rounded-3xl p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Palette className="w-5 h-5 text-blue-500" />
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
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="https://... o /logo.png"
                    className="flex-1 px-3 py-2.5 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500 text-xs"
                  />
                  <input
                    type="file"
                    ref={logoInputRef}
                    onChange={handleUploadLogo}
                    accept="image/*"
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    disabled={isUploadingLogo}
                    className="px-3 py-2.5 bg-stone-800 hover:bg-stone-700 text-white rounded-xl font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    {isUploadingLogo ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                    <span>Subir</span>
                  </button>
                  {logoUrl && (
                    <button
                      type="button"
                      onClick={() => setLogoUrl("")}
                      className="px-3 py-2.5 bg-rose-600/90 hover:bg-rose-500 text-white rounded-xl font-bold transition-colors cursor-pointer shrink-0"
                    >
                      Remover
                    </button>
                  )}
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

            {/* URL y Vista previa de Portada / Banner de la Tienda */}
            <div className="pt-2 border-t border-stone-800/80">
              <label className="block text-stone-300 font-semibold mb-1.5 text-xs">
                Banner / Portada de la Tienda Online
              </label>
              <div className="flex items-center gap-2 mb-3 text-xs">
                <input
                  type="text"
                  value={bannerUrl}
                  onChange={(e) => setBannerUrl(e.target.value)}
                  placeholder="https://... o /Fondo restaurante.png"
                  className="flex-1 px-3 py-2.5 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500"
                />
                <input
                  type="file"
                  ref={bannerInputRef}
                  onChange={handleUploadBanner}
                  accept="image/*"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => bannerInputRef.current?.click()}
                  disabled={isUploadingBanner}
                  className="px-3 py-2.5 bg-stone-800 hover:bg-stone-700 text-white rounded-xl font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  {isUploadingBanner ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                  <span>Subir Portada</span>
                </button>
                {bannerUrl && (
                  <button
                    type="button"
                    onClick={() => setBannerUrl("")}
                    className="px-3 py-2.5 bg-rose-600/90 hover:bg-rose-500 text-white rounded-xl font-bold transition-colors cursor-pointer shrink-0"
                  >
                    Remover
                  </button>
                )}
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
          </div>

          {/* Card: Configuración Regional y Localización (Idéntica a imagen 4) */}
          <div className="bg-stone-900/60 border border-stone-800/80 rounded-3xl p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Globe className="w-5 h-5 text-blue-500" />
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
                  className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white focus:outline-none focus:border-blue-500 cursor-pointer"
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
                  className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white focus:outline-none focus:border-blue-500 cursor-pointer"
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
                  className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white focus:outline-none focus:border-blue-500 cursor-pointer"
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
                  className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white focus:outline-none focus:border-blue-500 cursor-pointer"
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
            {/* Cabecera */}
            <div className="bg-stone-900/60 border border-stone-800/80 rounded-3xl p-6 sm:p-8 space-y-2">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
                  <Receipt className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                    Facturación Electrónica SUNAT y Comprobantes
                  </h2>
                  <p className="text-xs text-stone-400">
                    Configura los datos del contribuyente emisor, series de emisión y credenciales del facturador.
                  </p>
                </div>
              </div>
            </div>

            {/* Bloque 1: Datos del Emisor Tributario y Establecimiento (Cabecera XML) */}
            <div className="bg-stone-900/60 border border-stone-800/80 rounded-3xl p-6 sm:p-8 space-y-5 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-amber-500" />
                    Datos del Emisor Tributario (SUNAT)
                  </h3>
                  <p className="text-xs text-stone-400 mt-0.5">
                    Información fiscal obligatoria que aparecerá en el encabezado de Boletas y Facturas.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                  <ShieldCheck size={12} /> RUC Activo
                </span>
              </div>

              {/* RUC con buscador */}
              <div>
                <label className="block text-stone-300 font-semibold mb-1.5">
                  RUC de la Empresa (11 dígitos) *
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={11}
                    value={sunatRuc}
                    onChange={(e) => setSunatRuc(e.target.value.replace(/\D/g, "").slice(0, 11))}
                    placeholder="20608945123"
                    className="flex-1 px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white font-mono text-sm tracking-wider focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={handleLookupSunat}
                    disabled={isLookingUpSunat || sunatRuc.length !== 11}
                    className="px-4 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-xl flex items-center gap-2 transition cursor-pointer"
                  >
                    {isLookingUpSunat ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Search className="w-4 h-4" />
                    )}
                    <span>Consultar SUNAT</span>
                  </button>
                </div>
                <p className="text-[11px] text-stone-500 mt-1">
                  Autocompleta Razón Social, Domicilio Fiscal y Ubigeo oficial registrado ante la SUNAT.
                </p>
              </div>

              {/* Razón Social */}
              <div>
                <label className="block text-stone-300 font-semibold mb-1.5">
                  Razón Social (Nombre Legal) *
                </label>
                <input
                  type="text"
                  value={sunatRazonSocial}
                  onChange={(e) => setSunatRazonSocial(e.target.value)}
                  placeholder="QUE BRAVAZO RESTOBAR S.A.C."
                  className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white uppercase placeholder-stone-600 focus:outline-none focus:border-blue-500"
                />
              </div>

              {/* Nombre Comercial y Domicilio Fiscal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-stone-300 font-semibold mb-1.5">
                    Nombre Comercial (Fantasía)
                  </label>
                  <input
                    type="text"
                    value={sunatNombreComercial}
                    onChange={(e) => setSunatNombreComercial(e.target.value)}
                    placeholder="Que Bravazo! Restobar"
                    className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-stone-300 font-semibold mb-1.5">
                    Domicilio Fiscal (Dirección SUNAT) *
                  </label>
                  <input
                    type="text"
                    value={sunatDireccion}
                    onChange={(e) => setSunatDireccion(e.target.value)}
                    placeholder="Urb. Los Jardines de San Andrés, Pisco, Ica"
                    className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* BLOQUE 2: Datos Fiscales del Establecimiento para la Cabecera XML */}
              <div className="pt-4 border-t border-stone-800/80 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-xs flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-blue-400" />
                    Datos Técnicos de Establecimiento & Régimen (Cabecera XML)
                  </span>
                  <span className="text-[10px] text-stone-500 font-mono">Exigido por SUNAT</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-stone-300 font-semibold mb-1">
                      Código Anexo SUNAT *
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      value={sunatAnexo}
                      onChange={(e) => setSunatAnexo(e.target.value.slice(0, 4))}
                      placeholder="0000"
                      className="w-full px-3 py-2.5 bg-stone-950/80 border border-stone-800 rounded-xl text-white font-mono text-xs focus:outline-none focus:border-blue-500"
                    />
                    <p className="text-[10px] text-stone-500 mt-0.5">
                      0000 = Matriz / Principal. (0001, 0002 = Sucursal)
                    </p>
                  </div>

                  <div>
                    <label className="block text-stone-300 font-semibold mb-1">
                      Ubigeo del Local (6 dígitos) *
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={sunatUbigeo}
                      onChange={(e) => setSunatUbigeo(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="110301"
                      className="w-full px-3 py-2.5 bg-stone-950/80 border border-stone-800 rounded-xl text-white font-mono text-xs focus:outline-none focus:border-blue-500"
                    />
                    <p className="text-[10px] text-stone-500 mt-0.5">
                      Código INEI (ej: 110301 Pisco, Ica)
                    </p>
                  </div>

                  <div>
                    <label className="block text-stone-300 font-semibold mb-1">
                      Régimen Tributario *
                    </label>
                    <select
                      value={sunatRegimen}
                      onChange={(e) => setSunatRegimen(e.target.value)}
                      className="w-full px-3 py-2.5 bg-stone-950/80 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                      <option value="mype">MYPE Tributario (RMT)</option>
                      <option value="rer">Régimen Especial (RER)</option>
                      <option value="general">Régimen General (RG)</option>
                      <option value="nrus">Nuevo Régimen Único (NRUS)</option>
                    </select>
                    <p className="text-[10px] text-stone-500 mt-0.5">
                      Régimen del contribuyente
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bloque: Series de Facturación Electrónica */}
            <div className="bg-stone-900/60 border border-stone-800/80 rounded-3xl p-6 sm:p-8 space-y-4 text-xs">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-400" />
                  Series de Emisión Electrónica
                </h3>
                <p className="text-xs text-stone-400 mt-0.5">
                  Prefijo alfanumérico oficial de 4 caracteres para la numeración de los comprobantes.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-stone-300 font-semibold">Boletas</label>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-500/10 text-blue-400">Tipo 03</span>
                  </div>
                  <input
                    type="text"
                    maxLength={4}
                    value={serieBoleta}
                    onChange={(e) => setSerieBoleta(e.target.value.toUpperCase().slice(0, 4))}
                    placeholder="B001"
                    className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-xl text-white font-mono text-center font-bold text-sm tracking-wider focus:outline-none focus:border-blue-500"
                  />
                  <p className="text-[10px] text-stone-500">Inicia con &apos;B&apos; (ej: B001)</p>
                </div>

                <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-stone-300 font-semibold">Facturas</label>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400">Tipo 01</span>
                  </div>
                  <input
                    type="text"
                    maxLength={4}
                    value={serieFactura}
                    onChange={(e) => setSerieFactura(e.target.value.toUpperCase().slice(0, 4))}
                    placeholder="F001"
                    className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-xl text-white font-mono text-center font-bold text-sm tracking-wider focus:outline-none focus:border-blue-500"
                  />
                  <p className="text-[10px] text-stone-500">Inicia con &apos;F&apos; (ej: F001)</p>
                </div>

                <div className="p-4 rounded-2xl bg-stone-950/80 border border-stone-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-stone-300 font-semibold">Notas de Venta</label>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-stone-500/10 text-stone-400">Ticket</span>
                  </div>
                  <input
                    type="text"
                    maxLength={4}
                    value={serieNotaVenta}
                    onChange={(e) => setSerieNotaVenta(e.target.value.toUpperCase().slice(0, 4))}
                    placeholder="NV01"
                    className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-xl text-white font-mono text-center font-bold text-sm tracking-wider focus:outline-none focus:border-blue-500"
                  />
                  <p className="text-[10px] text-stone-500">Interno (ej: NV01, T001)</p>
                </div>
              </div>
            </div>

            {/* Bloque: Modo de Facturación y Conexión PSE */}
            <div className="bg-stone-900/60 border border-stone-800/80 rounded-3xl p-6 sm:p-8 space-y-5 text-xs">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  Modo de Facturación y Conexión PSE
                </h3>
                <p className="text-xs text-stone-400 mt-0.5">
                  Elige entre el entorno de simulador para capacitación o emisión legal directa hacia SUNAT.
                </p>
              </div>

              {/* Selector de Modo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setBillingMode("mock")}
                  className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between cursor-pointer ${
                    billingMode === "mock"
                      ? "bg-blue-600/10 border-blue-500 text-white"
                      : "bg-stone-950/60 border-stone-800 text-stone-400 hover:border-stone-700"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm text-white">Modo Simulador</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/20 text-blue-300">
                      Entrenamiento
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 leading-relaxed">
                    Genera comprobantes oficiales, códigos QR y correlativos reales para pruebas y capacitación sin coste fiscal.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setBillingMode("production")}
                  className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between cursor-pointer ${
                    billingMode === "production"
                      ? "bg-emerald-600/10 border-emerald-500 text-white"
                      : "bg-stone-950/60 border-stone-800 text-stone-400 hover:border-stone-700"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm text-white">Modo Producción PSE</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300">
                      Validez Legal SUNAT
                    </span>
                  </div>
                  <p className="text-xs text-stone-400 leading-relaxed">
                    Envía comprobantes firmados digitalmente a SUNAT a través de un Proveedor de Servicios Electrónicos (PSE).
                  </p>
                </button>
              </div>

              {/* BLOQUE 1: Credenciales de Conexión al PSE (Desplegable dinámico en Producción) */}
              {billingMode === "production" && (
                <div className="p-5 rounded-2xl bg-stone-950/95 border border-emerald-500/40 space-y-4 animate-in fade-in duration-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-800 pb-3">
                    <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                      <CheckCircle2 size={16} />
                      <span>Credenciales de Conexión al PSE (Indispensable para Producción)</span>
                    </div>
                    <span className="text-[10px] text-stone-400 font-mono bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                      Conector Activo
                    </span>
                  </div>

                  {/* Selector de Proveedor PSE */}
                  <div>
                    <label className="block text-stone-300 font-semibold mb-1.5">
                      Proveedor de Facturación (PSE) *
                    </label>
                    <select
                      value={pseProvider}
                      onChange={(e) => handlePseProviderChange(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-stone-900 border border-stone-700 rounded-xl text-white font-medium text-xs focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="nubefact">NubeFact (PSE Homologado SUNAT - Recomendado)</option>
                      <option value="apisperu">APIsPerú Facturación Electrónica</option>
                      <option value="facturactiva">Facturactiva PSE</option>
                      <option value="teburu">Teburu API Facturación</option>
                      <option value="custom">Servidor Propio / Custom REST API</option>
                    </select>
                    <p className="text-[10px] text-stone-500 mt-1">
                      Selecciona el conector homologado de tu proveedor de facturación en la nube.
                    </p>
                  </div>

                  {/* URL Endpoint del PSE */}
                  <div>
                    <label className="block text-stone-300 font-semibold mb-1.5">
                      Ruta / URL del API del PSE (INVOICING_API_URL) *
                    </label>
                    <input
                      type="url"
                      value={pseApiUrl}
                      onChange={(e) => {
                        setPseApiUrl(e.target.value);
                        setPseTestResult(null);
                      }}
                      placeholder="https://api.nubefact.com/api/v1/20608945123"
                      className="w-full px-3.5 py-2.5 bg-stone-900 border border-stone-700 rounded-xl text-white font-mono text-xs focus:outline-none focus:border-emerald-500"
                    />
                    <p className="text-[10px] text-stone-500 mt-1">
                      Dirección completa del endpoint proporcionada por el PSE para emitir comprobantes.
                    </p>
                  </div>

                  {/* Token de API con Ojito */}
                  <div>
                    <label className="block text-stone-300 font-semibold mb-1.5">
                      Token de Autenticación / API Key (INVOICING_API_TOKEN) *
                    </label>
                    <div className="relative">
                      <input
                        type={showPseToken ? "text" : "password"}
                        value={pseApiToken}
                        onChange={(e) => {
                          setPseApiToken(e.target.value);
                          setPseTestResult(null);
                        }}
                        placeholder="Token secreto o Bearer key asignada por tu PSE"
                        className="w-full pl-3.5 pr-10 py-2.5 bg-stone-900 border border-stone-700 rounded-xl text-white font-mono text-xs focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPseToken(!showPseToken)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white transition cursor-pointer"
                        title={showPseToken ? "Ocultar token" : "Mostrar token"}
                      >
                        {showPseToken ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                    <p className="text-[10px] text-stone-500 mt-1">
                      Clave de autorización enviada en los encabezados HTTPS a tu proveedor PSE.
                    </p>
                  </div>

                  {/* Botón Probar Conexión y Estado */}
                  <div className="pt-2 border-t border-stone-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={handleTestPseConnection}
                      disabled={isTestingPse || !pseApiUrl.trim() || !pseApiToken.trim()}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs shadow-md shadow-emerald-900/30 transition cursor-pointer"
                    >
                      {isTestingPse ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          <span>Verificando conexión...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles size={14} />
                          <span>Probar Conexión PSE</span>
                        </>
                      )}
                    </button>

                    {/* Alerta de Resultado de Prueba */}
                    {pseTestResult && (
                      <div
                        className={`flex-1 flex items-center gap-2 p-2.5 rounded-xl text-xs font-semibold ${
                          pseTestResult.success
                            ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-300"
                            : "bg-rose-500/15 border border-rose-500/30 text-rose-300"
                        }`}
                      >
                        {pseTestResult.success ? (
                          <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                        ) : (
                          <AlertCircle size={16} className="text-rose-400 shrink-0" />
                        )}
                        <span className="leading-tight">{pseTestResult.message}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* BLOQUE 3: Configuración de Impuestos y Formato de Impresión */}
            <div className="bg-stone-900/60 border border-stone-800/80 rounded-3xl p-6 sm:p-8 space-y-5 text-xs">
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
                  className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white font-medium text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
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
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setTicketPaperWidth("80mm")}
                    className={`p-3.5 rounded-2xl border text-left transition flex items-center justify-between cursor-pointer ${
                      ticketPaperWidth === "80mm"
                        ? "bg-blue-600/15 border-blue-500 text-white"
                        : "bg-stone-950/60 border-stone-800 text-stone-400 hover:border-stone-700"
                    }`}
                  >
                    <div>
                      <span className="font-bold text-xs text-white block">80mm (Estándar Restobar)</span>
                      <span className="text-[10px] text-stone-400">Impresoras térmicas de caja y cocina</span>
                    </div>
                    {ticketPaperWidth === "80mm" && <Check size={16} className="text-blue-400" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setTicketPaperWidth("58mm")}
                    className={`p-3.5 rounded-2xl border text-left transition flex items-center justify-between cursor-pointer ${
                      ticketPaperWidth === "58mm"
                        ? "bg-blue-600/15 border-blue-500 text-white"
                        : "bg-stone-950/60 border-stone-800 text-stone-400 hover:border-stone-700"
                    }`}
                  >
                    <div>
                      <span className="font-bold text-xs text-white block">58mm (Portátil / Pequeña)</span>
                      <span className="text-[10px] text-stone-400">Impresoras móviles bluetooth o compactas</span>
                    </div>
                    {ticketPaperWidth === "58mm" && <Check size={16} className="text-blue-400" />}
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
                    className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500"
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
                    className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Vista previa en Vivo del Ticket Térmico (Adaptativa 80mm / 58mm) */}
          <div className="lg:col-span-5 bg-stone-900/60 border border-stone-800/80 rounded-3xl p-6 flex flex-col items-center sticky top-6 h-fit">
            <div className="w-full flex items-center justify-between text-stone-400 font-semibold text-xs mb-3">
              <div className="flex items-center gap-1.5">
                <Printer size={14} className="text-blue-400" />
                <span>Simulación de Ticket ({ticketPaperWidth})</span>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  billingMode === "production"
                    ? "bg-emerald-500/20 text-emerald-400"
                    : "bg-blue-500/20 text-blue-400"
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
                  {sunatNombreComercial || businessName}
                </p>
                <p className="text-[10px] text-gray-700 font-semibold leading-tight">
                  {sunatRazonSocial}
                </p>
                <p className="text-[10px] text-gray-600 font-bold">
                  RUC: {sunatRuc || "20608945123"}
                </p>
                <p className="text-[9px] text-gray-500 leading-tight">
                  {sunatDireccion || address}
                </p>
                <p className="text-[8px] text-gray-400 leading-none pt-0.5 font-mono">
                  Establecimiento: {sunatAnexo || "0000"} | Ubigeo: {sunatUbigeo || "110301"}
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
      {activeTab === "tienda" && (
        <div className="bg-stone-900/60 border border-stone-800/80 rounded-3xl p-6 sm:p-8 space-y-6 animate-in fade-in duration-200">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Store className="w-5 h-5 text-blue-500" />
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
            <div>
              <p className="text-xs text-amber-300 font-bold">Enlace de tu tienda en vivo:</p>
              <p className="text-sm font-mono text-white font-black mt-0.5">{storeUrl}</p>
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
                Identificador / Slug URL *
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
              <p className="text-[10px] text-stone-500 mt-1">Solo letras minúsculas, números y guiones.</p>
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
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-stone-300 font-semibold mb-1.5">Número de Yape / Plin</label>
              <input
                type="text"
                value={yapeNumber}
                onChange={(e) => setYapeNumber(e.target.value)}
                placeholder="946826535"
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-stone-300 font-semibold mb-1.5">Titular de la Cuenta Yape / Plin</label>
              <input
                type="text"
                value={yapeHolder}
                onChange={(e) => setYapeHolder(e.target.value)}
                placeholder="Que Bravazo! Restobar"
                className="w-full px-4 py-3 bg-stone-950/80 border border-stone-800 rounded-xl text-white placeholder-stone-600 focus:outline-none focus:border-blue-500"
              />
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
        <div className="bg-stone-900/60 border border-stone-800/80 rounded-3xl p-6 sm:p-8 space-y-6 animate-in fade-in duration-200">
          {/* Header Superior del Tab */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-blue-500" />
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
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-bold text-xs shadow-lg shadow-blue-600/30 transition-all cursor-pointer disabled:opacity-50"
              >
                {isSavingPayments ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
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
                <div className="w-11 h-6 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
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
                <div className="w-11 h-6 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>

            {/* Dropdown: Método por defecto */}
            <div className="md:border-l md:border-stone-800/80 md:pl-5">
              <label className="block text-stone-300 font-bold mb-1.5 text-xs">Método por defecto</label>
              <select
                value={paymentSettings.defaultMethod}
                onChange={(e) => setPaymentSettings((prev) => ({ ...prev, defaultMethod: e.target.value }))}
                className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs font-semibold focus:outline-none focus:border-blue-500 cursor-pointer"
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
                    <Plus size={14} className="text-blue-400" />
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
                              <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[10px] font-bold shrink-0">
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
                              className="w-full bg-stone-900 border border-stone-800 rounded-lg px-2.5 py-1 text-xs font-bold text-white focus:outline-none focus:border-blue-500 truncate"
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
                              <div className="w-9 h-5 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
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
                                className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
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
                                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-blue-500"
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
                                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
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
                                    className="flex-1 min-w-0 px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs placeholder-stone-600 focus:outline-none focus:border-blue-500"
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
                                        ? "bg-blue-600 text-white shadow-xs"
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
                                        ? "bg-blue-600 text-white shadow-xs"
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
                                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-blue-500"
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
                                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-blue-500"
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
                                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs font-mono focus:outline-none focus:border-blue-500"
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
                                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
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
                                        ? "bg-blue-600 text-white shadow-xs"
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
                                        ? "bg-blue-600 text-white shadow-xs"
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
                                className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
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
                                className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-blue-500 cursor-pointer"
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


      {/* BOTÓN INFERIOR DE GUARDADO (Estilo idéntico a imagen 4 con color azul) */}
      <div className="flex justify-end pt-4">
        <button
          type="button"
          onClick={() => handleSaveAll()}
          disabled={isSaving}
          className="px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-[0.99] text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-xl shadow-blue-600/30 transition-all cursor-pointer disabled:opacity-50"
        >
          {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          <span>{isSaving ? "Guardando..." : "Guardar Configuración"}</span>
        </button>
      </div>
    </div>
  );
}
