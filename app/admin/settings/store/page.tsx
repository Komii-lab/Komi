"use client";

import React, { useState, useEffect, useRef, useCallback, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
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
  Sparkles,
  Loader2,
  Upload,
  ImageIcon,
  Plus,
  Edit2,
  Trash2,
  X,
  Video,
  Film,
  Wand2,
  Settings,
  Layers,
  FileText,
  Clock,
  Phone,
  Mail,
  MapPin,
} from "lucide-react";
import ImagePicker from "@/components/shared/ImagePicker";

interface MediaItem {
  id: string;
  type: "image" | "video" | "gif";
  url: string;
  alt_text: string;
  section: string;
  display_order: number;
  is_active: boolean;
}

interface CommunityLink {
  url: string;
  platform: "instagram" | "facebook" | "tiktok" | "other";
  title: string;
  thumbnail_url?: string;
}

interface HomepageContent {
  hero_subtitle: string;
  hero_description: string;
  hero_video_desktop: string;
  hero_video_mobile: string;
  hero_video_desktop_criollo: string;
  hero_video_mobile_criollo: string;
  hero_video_desktop_rapida: string;
  hero_video_mobile_rapida: string;
  fuego_title: string;
  fuegio_subtitle: string;
  fuego_description: string;
  fuego_card_1_image: string;
  fuego_card_2_image: string;
  fuego_card_3_image: string;
  community_handle: string;
  community_title: string;
  community_description: string;
  community_links: CommunityLink[];
  community_follow_platform: string;
  community_follow_url: string;
  contact_handle: string;
  contact_description: string;
  contact_address: string;
  contact_whatsapp: string;
  contact_email: string;
  contact_hours: string[];
}

const DEFAULT_CONTENT: HomepageContent = {
  hero_subtitle: "Tus favoritos en un solo lugar",
  hero_description: "Broaster, hamburguesas artesanales, alitas BBQ y la mejor barra de tragos del barrio.",
  hero_video_desktop: "/HAMBURGUESAS - HORIZONTAL.mp4",
  hero_video_mobile: "/HAMBURGUESAS - VERTICAL.mp4",
  hero_video_desktop_criollo: "",
  hero_video_mobile_criollo: "",
  hero_video_desktop_rapida: "",
  hero_video_mobile_rapida: "",
  fuego_title: "¿Por qué somos bravazos?",
  fuegio_subtitle: "",
  fuego_description: "Hamburguesas 100% artesanales, alitas BBQ adictivas y la mejor barra de tragos de Pisco. Todo hecho con sazón peruana y el fuelle que solo un verdadero bravazo puede dar.",
  fuego_card_1_image: "",
  fuego_card_2_image: "",
  fuego_card_3_image: "",
  community_handle: "@quebravazorestobar",
  community_title: "El muro de la comunidad",
  community_description: "Mira cómo disfruta nuestra gente y comparte tu momento más bravazo.",
  community_links: [],
  community_follow_platform: "instagram",
  community_follow_url: "",
  contact_handle: "@quebravazorestobar",
  contact_description: "Visítanos en nuestro local o pide por delivery. ¡También puedes escribirnos al WhatsApp!",
  contact_address: "Urb. Los Jardines de San Andrés, Pisco, Ica",
  contact_whatsapp: "+51 946 826 535",
  contact_email: "quebravazorestobar@gmail.com",
  contact_hours: ["Lun – Sáb: 12pm – 11pm", "Dom: 12pm – 9pm"],
};

const SECTIONS = [
  { value: "hero", label: "Hero principal", icon: "🎬", color: "from-purple-600/20 to-purple-900/10 border-purple-500/20" },
  { value: "logo", label: "Logo", icon: "🏷️", color: "from-amber-600/20 to-amber-900/10 border-amber-500/20" },
  { value: "background", label: "Fondo", icon: "🖼️", color: "from-blue-600/20 to-blue-900/10 border-blue-500/20" },
  { value: "gallery", label: "Galería", icon: "📸", color: "from-green-600/20 to-green-900/10 border-green-500/20" },
  { value: "promo", label: "Promoción", icon: "🔥", color: "from-rose-600/20 to-rose-900/10 border-rose-500/20" },
  { value: "other", label: "Otro", icon: "📁", color: "from-stone-600/20 to-stone-900/10 border-stone-500/20" },
];

const TYPE_ICONS: Record<string, React.ReactNode> = {
  image: <ImageIcon size={14} />,
  video: <Video size={14} />,
  gif: <Film size={14} />,
};

const TYPE_COLORS: Record<string, string> = {
  image: "bg-blue-500/10 text-blue-400",
  video: "bg-purple-500/10 text-purple-400",
  gif: "bg-green-500/10 text-green-400",
};

interface MediaForm {
  type: "image" | "video" | "gif";
  url: string;
  alt_text: string;
  section: string;
  display_order: number;
  is_active: boolean;
}

const emptyMediaForm: MediaForm = {
  type: "image",
  url: "",
  alt_text: "",
  section: "hero",
  display_order: 0,
  is_active: true,
};

type ActiveTab = "general" | "media" | "content";

function StoreSettingsContent() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as ActiveTab) || "general";
  const [activeTab, setActiveTab] = useState<ActiveTab>(
    ["general", "media", "content"].includes(initialTab) ? initialTab : "general"
  );

  // 1. ESTADOS DE CONFIGURACIÓN DE TIENDA
  const [slug, setSlug] = useState("quebravazo");
  const [storeName, setStoreName] = useState("Que Bravazo! Restobar");
  const [whatsapp, setWhatsapp] = useState("51946826535");
  const [address, setAddress] = useState("Urb. Los Jardines de San Andrés, Pisco, Ica");
  const [description, setDescription] = useState(
    "Catálogo digital interactivo con pedidos directos a WhatsApp y entrega rápida."
  );
  const [deliveryCost, setDeliveryCost] = useState("5.00");
  const [allowDelivery, setAllowDelivery] = useState(true);
  const [allowTakeaway, setAllowTakeaway] = useState(true);
  const [yapeNumber, setYapeNumber] = useState("946826535");
  const [yapeHolder, setYapeHolder] = useState("Que Bravazo! Restobar");
  const [isOpen, setIsOpen] = useState(true);
  const [logoUrl, setLogoUrl] = useState("/logo_que_bravazo.png");
  const [bannerUrl, setBannerUrl] = useState("/Fondo restaurante.png");
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [originUrl, setOriginUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // 2. ESTADOS DE MULTIMEDIA
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [mediaLoading, setMediaLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState("");
  const [uploadingMediaFile, setUploadingMediaFile] = useState(false);
  const [showMediaForm, setShowMediaForm] = useState(false);
  const [editingMedia, setEditingMedia] = useState<MediaItem | null>(null);
  const [mediaForm, setMediaForm] = useState<MediaForm>(emptyMediaForm);
  const [savingMedia, setSavingMedia] = useState(false);
  const [deleteMediaId, setDeleteMediaId] = useState<string | null>(null);

  // 3. ESTADOS DE CONTENIDO DE PORTADA
  const [homepageContent, setHomepageContent] = useState<HomepageContent>(DEFAULT_CONTENT);
  const [contentLoading, setContentLoading] = useState(true);
  const [contentSaving, setContentSaving] = useState(false);
  const [contentSaved, setContentSaved] = useState(false);
  const [linkFormOpen, setLinkFormOpen] = useState(false);
  const [editingLinkIndex, setEditingLinkIndex] = useState<number | null>(null);
  const [linkForm, setLinkForm] = useState<CommunityLink>({
    url: "",
    platform: "instagram",
    title: "",
  });

  const applyConfig = (parsed: any) => {
    if (!parsed) return;
    if (parsed.name) setStoreName(parsed.name);
    if (parsed.slug) setSlug(parsed.slug);
    if (parsed.whatsapp) setWhatsapp(parsed.whatsapp);
    if (parsed.address) setAddress(parsed.address);
    if (parsed.description) setDescription(parsed.description);
    if (parsed.deliveryCost !== undefined) setDeliveryCost(String(parsed.deliveryCost));
    if (parsed.allowDelivery !== undefined) setAllowDelivery(parsed.allowDelivery);
    if (parsed.allowTakeaway !== undefined) setAllowTakeaway(parsed.allowTakeaway);
    if (parsed.yapeNumber) setYapeNumber(parsed.yapeNumber);
    if (parsed.yapeHolder) setYapeHolder(parsed.yapeHolder);
    if (parsed.isOpen !== undefined) setIsOpen(parsed.isOpen);
    if (parsed.logo_url) setLogoUrl(parsed.logo_url);
    if (parsed.banner_url) setBannerUrl(parsed.banner_url);
  };

  const fetchMedia = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/media");
      const json = await res.json();
      setMediaItems(json.data || []);
    } catch {} finally {
      setMediaLoading(false);
    }
  }, []);

  const fetchContent = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/settings?key=homepage");
      const json = await res.json();
      if (json.value) {
        setHomepageContent({ ...DEFAULT_CONTENT, ...json.value });
      }
    } catch {} finally {
      setContentLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOriginUrl(window.location.origin);

      // Cargar localmente primero
      try {
        const savedStore =
          localStorage.getItem(`komi_store_settings_${slug}`) ||
          localStorage.getItem("komi_store_settings");
        const savedRest = localStorage.getItem("restaurant_settings");
        if (savedStore) {
          applyConfig(JSON.parse(savedStore));
        } else if (savedRest) {
          applyConfig(JSON.parse(savedRest));
        }
      } catch (e) {
        console.warn("Could not load local store settings", e);
      }

      // Cargar settings, media y homepage
      Promise.all([
        fetch("/api/admin/settings?key=komi_store_settings").then((r) => r.json()).catch(() => ({})),
        fetch("/api/admin/settings?key=restaurant_settings").then((r) => r.json()).catch(() => ({})),
        fetch("/api/admin/media").then((r) => r.json()).catch(() => ({})),
      ])
        .then(([storeRes, restRes, mediaRes]) => {
          if (storeRes?.value) {
            applyConfig(storeRes.value);
            try {
              localStorage.setItem("komi_store_settings", JSON.stringify(storeRes.value));
            } catch {}
          } else if (restRes?.value) {
            applyConfig(restRes.value);
          }

          if (mediaRes?.data && Array.isArray(mediaRes.data)) {
            setMediaItems(mediaRes.data);
            const mediaLogo = mediaRes.data.find((m: any) => m.section === "logo" && m.is_active);
            const mediaHero = mediaRes.data.find(
              (m: any) => (m.section === "hero" || m.section === "background") && m.is_active
            );
            if (mediaLogo && (!storeRes?.value?.logo_url && !restRes?.value?.logo_url)) {
              setLogoUrl(mediaLogo.url);
            }
            if (mediaHero && (!storeRes?.value?.banner_url && !restRes?.value?.banner_url)) {
              setBannerUrl(mediaHero.url);
            }
          }
        })
        .catch((e) => console.warn("Could not load remote store settings", e))
        .finally(() => {
          setIsLoading(false);
          setMediaLoading(false);
        });

      fetchContent();
    }
  }, [fetchContent, slug]);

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
    const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, "") || "quebravazo";
    const config = {
      name: storeName.trim(),
      slug: cleanSlug,
      whatsapp: whatsapp.trim(),
      address: address.trim(),
      description: description.trim(),
      deliveryCost: parseFloat(deliveryCost) || 0,
      allowDelivery,
      allowTakeaway,
      yapeNumber: yapeNumber.trim(),
      yapeHolder: yapeHolder.trim(),
      isOpen,
      logo_url: logoUrl.trim(),
      banner_url: bannerUrl.trim(),
      updated_at: new Date().toISOString(),
    };

    try {
      await Promise.all([
        fetch("/api/admin/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            key: "komi_store_settings",
            value: config,
          }),
        }),
        (async () => {
          try {
            const rRes = await fetch("/api/admin/settings?key=restaurant_settings");
            const rJson = await rRes.json().catch(() => ({}));
            const currentRest = rJson?.value || {};
            const updatedRest = {
              ...currentRest,
              name: storeName.trim(),
              slug: cleanSlug,
              address: address.trim(),
              phone: whatsapp.trim(),
              logo_url: logoUrl.trim(),
              banner_url: bannerUrl.trim(),
              updated_at: new Date().toISOString(),
            };
            localStorage.setItem("restaurant_settings", JSON.stringify(updatedRest));
            await fetch("/api/admin/settings", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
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

      localStorage.setItem("komi_store_settings", JSON.stringify(config));
      localStorage.setItem(`komi_store_settings_${cleanSlug}`, JSON.stringify(config));

      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("komi_store_settings_updated"));
      }

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3500);
    } catch (err) {
      console.error("Error saving settings:", err);
      localStorage.setItem("komi_store_settings", JSON.stringify(config));
      localStorage.setItem(`komi_store_settings_${cleanSlug}`, JSON.stringify(config));
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("komi_store_settings_updated"));
      }
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3500);
    } finally {
      setIsSaving(false);
    }
  };

  // MULTIMEDIA HANDLERS
  async function handleSeedMedia() {
    setSeeding(true);
    setSeedError("");
    try {
      const res = await fetch("/api/admin/media/seed", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setSeedError(json.error || "Error al restaurar medios");
      } else {
        setMediaItems(json.data || []);
      }
    } catch {
      setSeedError("Error de red al restaurar medios");
    } finally {
      setSeeding(false);
    }
  }

  async function handleMediaFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingMediaFile(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/media/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (json.url) setMediaForm({ ...mediaForm, url: json.url });
    } catch {} finally {
      setUploadingMediaFile(false);
    }
  }

  function openCreateMedia(section?: string) {
    setEditingMedia(null);
    setMediaForm({ ...emptyMediaForm, section: section || "hero" });
    setShowMediaForm(true);
  }

  function openEditMedia(item: MediaItem) {
    setEditingMedia(item);
    setMediaForm({
      type: item.type,
      url: item.url,
      alt_text: item.alt_text || "",
      section: item.section,
      display_order: item.display_order,
      is_active: item.is_active,
    });
    setShowMediaForm(true);
  }

  async function handleSaveMedia(e: React.FormEvent) {
    e.preventDefault();
    if (!mediaForm.url.trim()) return;
    setSavingMedia(true);
    try {
      const method = editingMedia ? "PUT" : "POST";
      const url = editingMedia ? `/api/admin/media/${editingMedia.id}` : "/api/admin/media";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mediaForm),
      });
      if (res.ok) {
        setShowMediaForm(false);
        setEditingMedia(null);
        await fetchMedia();
      }
    } catch {} finally {
      setSavingMedia(false);
    }
  }

  async function handleDeleteMedia(id: string) {
    try {
      await fetch(`/api/admin/media/${id}`, { method: "DELETE" });
      setDeleteMediaId(null);
      await fetchMedia();
    } catch {}
  }

  async function handleToggleMedia(item: MediaItem) {
    try {
      await fetch(`/api/admin/media/${item.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !item.is_active }),
      });
      await fetchMedia();
    } catch {}
  }

  function groupedMedia() {
    const groups: Record<string, MediaItem[]> = {};
    for (const s of SECTIONS) {
      groups[s.value] = [];
    }
    for (const item of mediaItems) {
      if (!groups[item.section]) groups[item.section] = [];
      groups[item.section].push(item);
    }
    return groups;
  }

  // CONTENIDO WEB HANDLERS
  async function handleSaveContent() {
    setContentSaving(true);
    setContentSaved(false);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "homepage", value: homepageContent }),
      });
      if (res.ok) {
        setContentSaved(true);
        setTimeout(() => setContentSaved(false), 3000);
      }
    } catch {} finally {
      setContentSaving(false);
    }
  }

  return (
    <div className="space-y-6 w-full pb-16 font-sans">
      {/* Header Unificado de Tienda Online (dentro de Configuración) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-stone-500 mb-1">
            <span>Configuración</span>
            <span>/</span>
            <span className="text-amber-400 font-bold">Tienda Online</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <Store className="w-7 h-7 text-amber-400" />
            Tienda Online & Catálogo Digital
          </h1>
          <p className="text-stone-400 text-xs sm:text-sm mt-1">
            Gestiona tu vitrina virtual completa, pedidos a WhatsApp, delivery, cobros con Yape/Plin, galería y banners en un solo lugar.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/t/${slug}`}
            target="_blank"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer"
          >
            <ExternalLink size={15} />
            <span>Ver Tienda Online</span>
          </Link>
        </div>
      </div>

      {/* Banner Destacado: Enlace Oficial en Vivo */}
      <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-stone-900 border border-amber-500/30 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                <Sparkles size={13} />
                Enlace Oficial de tu Tienda
              </span>
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                  isOpen
                    ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                    : "bg-stone-800 text-stone-400 border border-stone-700"
                }`}
              >
                {isOpen ? "En línea / Aceptando Pedidos" : "Tienda Pausada"}
              </span>
            </div>
            <h3 className="text-sm sm:text-base font-bold text-white">
              Coloca este link en la bio de tu Instagram, TikTok, Facebook o compártelo por WhatsApp:
            </h3>
            <div className="flex items-center gap-2 mt-2 bg-stone-950/80 px-3.5 py-2 rounded-xl border border-stone-800 text-xs sm:text-sm font-mono text-amber-400">
              <Globe size={15} className="text-stone-400 shrink-0" />
              <span className="truncate">{storeUrl}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyLink}
              className="px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-white font-bold text-xs flex items-center gap-2 transition-all border border-stone-700 cursor-pointer shadow-sm"
            >
              {copiedLink ? (
                <>
                  <Check size={15} className="text-emerald-400" />
                  <span className="text-emerald-400 font-bold">¡Enlace Copiado!</span>
                </>
              ) : (
                <>
                  <Copy size={15} />
                  <span>Copiar Enlace</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Pestañas de Navegación de la Tienda Online Unificada */}
      <div className="flex items-center gap-1.5 p-1.5 bg-stone-900/90 border border-stone-800 rounded-2xl overflow-x-auto text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab("general")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "general"
              ? "bg-amber-500 text-black shadow-md font-bold"
              : "text-stone-400 hover:text-white hover:bg-stone-800/60"
          }`}
        >
          <Settings size={15} />
          <span>Configuración & Pedidos</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("media")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "media"
              ? "bg-amber-500 text-black shadow-md font-bold"
              : "text-stone-400 hover:text-white hover:bg-stone-800/60"
          }`}
        >
          <ImageIcon size={15} />
          <span>Multimedia & Banners ({mediaItems.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("content")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "content"
              ? "bg-amber-500 text-black shadow-md font-bold"
              : "text-stone-400 hover:text-white hover:bg-stone-800/60"
          }`}
        >
          <Edit2 size={15} />
          <span>Contenido de Portada & Redes</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* 1. TAB: CONFIGURACIÓN GENERAL & PEDIDOS WHATSAPP               */}
      {/* ============================================================== */}
      {activeTab === "general" && (
        <form onSubmit={handleSaveStore} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-in fade-in duration-200">
          {/* Columna Izquierda: Información de la Tienda y WhatsApp */}
          <div className="lg:col-span-7 space-y-6">
            {/* Card: Datos Comerciales */}
            <div className="p-5 sm:p-6 rounded-2xl bg-stone-900 border border-stone-800 shadow-md space-y-4">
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
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    Identificador / Slug URL *
                  </label>
                  <div className="flex items-center bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs text-stone-400">
                    <span>/t/</span>
                    <input
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                      className="bg-transparent text-white font-mono focus:outline-none w-full ml-1"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    Número de WhatsApp para Pedidos *
                  </label>
                  <div className="flex items-center bg-stone-950 border border-stone-800 rounded-xl px-3 py-2 text-xs">
                    <MessageCircle size={15} className="text-emerald-400 mr-2 shrink-0" />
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
                      <Store className="w-7 h-7 text-stone-600" />
                    )}
                  </div>
                  <div className="flex-1 w-full space-y-2">
                    <input
                      type="text"
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      placeholder="URL o sube un archivo"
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
                            <Loader2 size={13} className="animate-spin" />
                            <span>Subiendo...</span>
                          </>
                        ) : (
                          <>
                            <Upload size={13} />
                            <span>Subir Logo</span>
                          </>
                        )}
                      </button>
                      {logoUrl && (
                        <button
                          type="button"
                          onClick={() => setLogoUrl("")}
                          className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-medium transition-colors border border-rose-500/20 cursor-pointer"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Portada / Banner de la Tienda */}
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Portada / Banner Principal de la Tienda
                </label>
                <div className="space-y-3 bg-stone-950 p-3.5 rounded-xl border border-stone-800">
                  <div className="relative aspect-[3/1] w-full rounded-xl bg-stone-900 border border-stone-800 flex items-center justify-center overflow-hidden">
                    {bannerUrl ? (
                      <Image src={bannerUrl} alt="Banner Preview" fill className="object-cover" unoptimized />
                    ) : (
                      <div className="flex items-center gap-2 text-stone-600 text-xs">
                        <ImageIcon size={20} />
                        <span>Sin portada asignada</span>
                      </div>
                    )}
                  </div>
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
                            <Loader2 size={13} className="animate-spin" />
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
            </div>

            {/* Card: Opciones de Entrega y Delivery */}
            <div className="p-5 sm:p-6 rounded-2xl bg-stone-900 border border-stone-800 shadow-md space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-stone-800">
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center">
                  <Bike size={16} />
                </div>
                <h3 className="text-sm font-bold text-white">Modalidades de Entrega</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 rounded-xl bg-stone-950 border border-stone-800 space-y-2">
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
                    <label className="block text-[11px] text-stone-400 mb-1">Costo de envío estándar (S/)</label>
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

                <div className="p-3.5 rounded-xl bg-stone-950 border border-stone-800 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-white block">Retiro en local</span>
                    <span className="text-[11px] text-stone-400">Cliente recoge en tienda sin costo adicional</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={allowTakeaway}
                    onChange={(e) => setAllowTakeaway(e.target.checked)}
                    className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Columna Derecha: Pagos, Estado y Guardado */}
          <div className="lg:col-span-5 space-y-6">
            {/* Card: Métodos de Pago Digitales */}
            <div className="p-5 sm:p-6 rounded-2xl bg-stone-900 border border-stone-800 shadow-md space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-stone-800">
                <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center">
                  <Smartphone size={16} />
                </div>
                <h3 className="text-sm font-bold text-white">Cobro por Yape / Plin</h3>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Número de Yape / Plin del Negocio
                </label>
                <input
                  type="text"
                  value={yapeNumber}
                  onChange={(e) => setYapeNumber(e.target.value)}
                  placeholder="Ej. 987654321"
                  className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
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
                  className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                />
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
                disabled={isSaving}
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
      )}

      {/* ============================================================== */}
      {/* 2. TAB: MULTIMEDIA & BANNERS                                   */}
      {/* ============================================================== */}
      {activeTab === "media" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-stone-900 border border-stone-800 rounded-2xl p-5">
            <div>
              <h2 className="text-lg font-bold text-white">Galería Multimedia & Banners Promocionales</h2>
              <p className="text-stone-400 text-xs mt-0.5">
                {mediaItems.length} archivos multimedia activos para portada, promociones, logos y fondos.
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={handleSeedMedia}
                disabled={seeding}
                className="flex items-center gap-2 px-3 sm:px-4 py-2.5 bg-stone-800 hover:bg-stone-700 disabled:bg-stone-800/50 disabled:text-stone-600 text-stone-300 rounded-xl transition-colors text-xs font-semibold cursor-pointer"
              >
                {seeding ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />}
                <span>Restaurar por Defecto</span>
              </button>
              <button
                onClick={() => openCreateMedia()}
                className="flex items-center gap-2 px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl transition-colors text-xs cursor-pointer shadow-md"
              >
                <Plus size={16} />
                <span>Agregar Media</span>
              </button>
            </div>
          </div>

          {seedError && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-xs text-rose-400">
              {seedError}
            </div>
          )}

          {mediaItems.length === 0 && !seedError && !mediaLoading && (
            <div className="bg-stone-900 border border-stone-800 rounded-2xl p-12 text-center">
              <ImageIcon className="w-12 h-12 text-stone-700 mx-auto mb-3" />
              <p className="text-stone-400 text-sm mb-4">No hay archivos multimedia registrados.</p>
              <button
                onClick={handleSeedMedia}
                disabled={seeding}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:bg-stone-700 disabled:text-stone-500 text-black font-bold rounded-xl transition-colors text-xs cursor-pointer shadow"
              >
                {seeding ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />}
                <span>Restaurar Medios Predeterminados</span>
              </button>
            </div>
          )}

          {/* Grilla de secciones multimedia */}
          {mediaItems.length > 0 && (
            <div className="space-y-6">
              {SECTIONS.filter((s) => s.value !== "other" || groupedMedia()[s.value].length > 0).map((section) => {
                const sectionItems = groupedMedia()[section.value];
                return (
                  <div key={section.value} className="bg-stone-900/60 border border-stone-800/80 rounded-2xl p-5 space-y-4">
                    <div className={`flex items-center justify-between p-3.5 rounded-xl border bg-gradient-to-r ${section.color}`}>
                      <div className="flex items-center gap-3">
                        <span className="text-xl">{section.icon}</span>
                        <div>
                          <h3 className="text-white font-bold text-sm sm:text-base">{section.label}</h3>
                          <p className="text-stone-400 text-xs">
                            {sectionItems.length} archivo{sectionItems.length !== 1 ? "s" : ""}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => openCreateMedia(section.value)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        <Plus size={14} />
                        <span>Agregar</span>
                      </button>
                    </div>

                    {sectionItems.length === 0 ? (
                      <div className="border border-dashed border-stone-800 rounded-xl p-6 text-center">
                        <p className="text-stone-600 text-xs">No hay archivos en esta sección</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {sectionItems.map((item) => (
                          <div
                            key={item.id}
                            className="group bg-stone-900 border border-stone-800 rounded-xl overflow-hidden hover:border-stone-600 transition-all hover:shadow-lg hover:shadow-black/20"
                          >
                            <div className="relative aspect-video bg-stone-800 overflow-hidden">
                              {item.type === "image" || item.type === "gif" ? (
                                <Image
                                  src={item.url}
                                  alt={item.alt_text || "Media"}
                                  fill
                                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                                  unoptimized
                                />
                              ) : (
                                <div className="relative w-full h-full bg-stone-800">
                                  <video
                                    src={item.url}
                                    muted
                                    loop
                                    playsInline
                                    preload="metadata"
                                    className="w-full h-full object-cover"
                                    onMouseEnter={(e) => e.currentTarget.play()}
                                    onMouseLeave={(e) => {
                                      e.currentTarget.pause();
                                      e.currentTarget.currentTime = 0;
                                    }}
                                  />
                                </div>
                              )}
                              <div className="absolute top-2 left-2 flex gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    TYPE_COLORS[item.type] || TYPE_COLORS.image
                                  }`}
                                >
                                  {item.type.toUpperCase()}
                                </span>
                              </div>
                              {!item.is_active && (
                                <div className="absolute inset-0 bg-stone-900/60 flex items-center justify-center">
                                  <span className="text-xs text-stone-400 font-bold bg-stone-900/80 px-3 py-1 rounded-full">
                                    Inactivo
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className="p-3">
                              <p className="text-xs text-white font-medium truncate mb-2">
                                {item.alt_text || "Sin descripción"}
                              </p>
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] text-stone-500">#{item.display_order}</span>
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => handleToggleMedia(item)}
                                    className={`w-7 h-4 rounded-full transition-colors relative cursor-pointer ${
                                      item.is_active ? "bg-emerald-500" : "bg-stone-700"
                                    }`}
                                  >
                                    <span
                                      className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full shadow transition-transform ${
                                        item.is_active ? "translate-x-3" : "translate-x-0"
                                      }`}
                                    />
                                  </button>
                                  <button
                                    onClick={() => openEditMedia(item)}
                                    className="p-1.5 text-stone-500 hover:text-amber-400 hover:bg-amber-500/10 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Edit2 size={12} />
                                  </button>
                                  <button
                                    onClick={() => setDeleteMediaId(item.id)}
                                    className="p-1.5 text-stone-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. TAB: CONTENIDO DE PORTADA & REDES                            */}
      {/* ============================================================== */}
      {activeTab === "content" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-stone-900 border border-stone-800 rounded-2xl p-5">
            <div>
              <h2 className="text-lg font-bold text-white">Contenido Web, Redes Sociales & Horarios</h2>
              <p className="text-stone-400 text-xs mt-0.5">
                Personaliza los textos de bienvenida, videos de fondo dinámicos, muro de Instagram y datos de contacto de tu vitrina.
              </p>
            </div>
            <button
              onClick={handleSaveContent}
              disabled={contentSaving}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl transition-all text-xs font-bold w-full sm:w-auto justify-center cursor-pointer shadow-md ${
                contentSaved ? "bg-emerald-500 text-white" : "bg-amber-500 hover:bg-amber-400 text-black"
              }`}
            >
              {contentSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              <span>{contentSaved ? "¡Guardado!" : "Guardar Contenido Web"}</span>
            </button>
          </div>

          {/* Hero Section */}
          <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden shadow-md">
            <div className="px-5 py-3.5 border-b border-stone-800 bg-gradient-to-r from-purple-600/10 to-transparent">
              <h3 className="text-white font-bold flex items-center gap-2 text-sm">
                <span>🎬</span> Hero Principal de Bienvenida
              </h3>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Subtítulo (arriba del título principal)
                </label>
                <input
                  type="text"
                  value={homepageContent.hero_subtitle}
                  onChange={(e) => setHomepageContent({ ...homepageContent, hero_subtitle: e.target.value })}
                  className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Descripción (debajo del título)
                </label>
                <textarea
                  value={homepageContent.hero_description}
                  onChange={(e) => setHomepageContent({ ...homepageContent, hero_description: e.target.value })}
                  rows={2}
                  className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              <div className="border-t border-stone-800 pt-4">
                <p className="text-xs text-stone-400 font-semibold mb-3">🎥 Video / Imagen de Fondo — Predeterminado</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <ImagePicker
                    value={homepageContent.hero_video_desktop}
                    onChange={(url) => setHomepageContent({ ...homepageContent, hero_video_desktop: url })}
                    label="Escritorio (horizontal)"
                  />
                  <ImagePicker
                    value={homepageContent.hero_video_mobile}
                    onChange={(url) => setHomepageContent({ ...homepageContent, hero_video_mobile: url })}
                    label="Móvil (vertical)"
                  />
                </div>
              </div>

              <div className="border-t border-stone-800 pt-4">
                <p className="text-xs text-stone-400 font-semibold mb-1">🥘 Cuando el menú activo es Criollo</p>
                <p className="text-[10px] text-stone-600 mb-3">Si está vacío, se usa el predeterminado</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <ImagePicker
                    value={homepageContent.hero_video_desktop_criollo}
                    onChange={(url) => setHomepageContent({ ...homepageContent, hero_video_desktop_criollo: url })}
                    label="Escritorio (criollo)"
                    compact
                  />
                  <ImagePicker
                    value={homepageContent.hero_video_mobile_criollo}
                    onChange={(url) => setHomepageContent({ ...homepageContent, hero_video_mobile_criollo: url })}
                    label="Móvil (criollo)"
                    compact
                  />
                </div>
              </div>

              <div className="border-t border-stone-800 pt-4">
                <p className="text-xs text-stone-400 font-semibold mb-1">🍔 Cuando el menú activo es Rápida</p>
                <p className="text-[10px] text-stone-600 mb-3">Si está vacío, se usa el predeterminado</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <ImagePicker
                    value={homepageContent.hero_video_desktop_rapida}
                    onChange={(url) => setHomepageContent({ ...homepageContent, hero_video_desktop_rapida: url })}
                    label="Escritorio (rápida)"
                    compact
                  />
                  <ImagePicker
                    value={homepageContent.hero_video_mobile_rapida}
                    onChange={(url) => setHomepageContent({ ...homepageContent, hero_video_mobile_rapida: url })}
                    label="Móvil (rápida)"
                    compact
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Sección Fuego */}
          <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden shadow-md">
            <div className="px-5 py-3.5 border-b border-stone-800 bg-gradient-to-r from-amber-600/10 to-transparent">
              <h3 className="text-white font-bold flex items-center gap-2 text-sm">
                <span>🔥</span> "¿Por qué somos bravazos?" — Destacados
              </h3>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">Título</label>
                  <input
                    type="text"
                    value={homepageContent.fuego_title}
                    onChange={(e) => setHomepageContent({ ...homepageContent, fuego_title: e.target.value })}
                    className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">Subtítulo</label>
                  <input
                    type="text"
                    value={homepageContent.fuegio_subtitle}
                    onChange={(e) => setHomepageContent({ ...homepageContent, fuegio_subtitle: e.target.value })}
                    className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">Descripción</label>
                <textarea
                  value={homepageContent.fuego_description}
                  onChange={(e) => setHomepageContent({ ...homepageContent, fuego_description: e.target.value })}
                  rows={2}
                  className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              <div className="border-t border-stone-800 pt-4">
                <p className="text-xs text-stone-400 font-semibold mb-3">🖼️ Imágenes de las 3 tarjetas</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  <ImagePicker
                    value={homepageContent.fuego_card_1_image}
                    onChange={(url) => setHomepageContent({ ...homepageContent, fuego_card_1_image: url })}
                    label="Tarjeta #1"
                    compact
                  />
                  <ImagePicker
                    value={homepageContent.fuego_card_2_image}
                    onChange={(url) => setHomepageContent({ ...homepageContent, fuego_card_2_image: url })}
                    label="Tarjeta #2"
                    compact
                  />
                  <ImagePicker
                    value={homepageContent.fuego_card_3_image}
                    onChange={(url) => setHomepageContent({ ...homepageContent, fuego_card_3_image: url })}
                    label="Tarjeta #3"
                    compact
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Comunidad & Redes Sociales */}
          <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden shadow-md">
            <div className="px-5 py-3.5 border-b border-stone-800 bg-gradient-to-r from-green-600/10 to-transparent">
              <h3 className="text-white font-bold flex items-center gap-2 text-sm">
                <span>📸</span> Muro de la Comunidad & Redes Sociales
              </h3>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">Usuario de Instagram</label>
                  <input
                    type="text"
                    value={homepageContent.community_handle}
                    onChange={(e) => setHomepageContent({ ...homepageContent, community_handle: e.target.value })}
                    className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">Título del Muro</label>
                  <input
                    type="text"
                    value={homepageContent.community_title}
                    onChange={(e) => setHomepageContent({ ...homepageContent, community_title: e.target.value })}
                    className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">Descripción</label>
                <textarea
                  value={homepageContent.community_description}
                  onChange={(e) => setHomepageContent({ ...homepageContent, community_description: e.target.value })}
                  rows={2}
                  className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              {/* Botón Seguir */}
              <div className="border-t border-stone-800 pt-4">
                <p className="text-xs text-stone-400 font-semibold mb-3">🔗 Botón de Seguimiento</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-stone-400 mb-1">Plataforma</label>
                    <div className="flex gap-2">
                      {(["instagram", "facebook", "tiktok"] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setHomepageContent({ ...homepageContent, community_follow_platform: p })}
                          className={`flex-1 px-3 py-2 rounded-xl text-xs font-semibold transition-all border capitalize cursor-pointer ${
                            homepageContent.community_follow_platform === p
                              ? "bg-amber-500/15 text-amber-400 border-amber-500/40"
                              : "bg-stone-950 text-stone-400 border-stone-800 hover:border-stone-700"
                          }`}
                        >
                          {p === "instagram" ? "📸" : p === "facebook" ? "👍" : "🎵"} {p}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-400 mb-1">URL del Perfil</label>
                    <input
                      type="url"
                      value={homepageContent.community_follow_url}
                      onChange={(e) => setHomepageContent({ ...homepageContent, community_follow_url: e.target.value })}
                      className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                      placeholder="https://www.instagram.com/quebravazorestobar/"
                    />
                  </div>
                </div>
              </div>

              {/* Publicaciones del Muro */}
              <div className="border-t border-stone-800 pt-4">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs text-stone-400 font-semibold">🔗 Enlaces a publicaciones destacadas</p>
                  <button
                    onClick={() => {
                      setEditingLinkIndex(null);
                      setLinkForm({ url: "", platform: "instagram", title: "" });
                      setLinkFormOpen(true);
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    <Plus size={14} />
                    <span>Agregar Publicación</span>
                  </button>
                </div>
                {homepageContent.community_links.length === 0 ? (
                  <p className="text-stone-600 text-xs text-center py-4">No hay publicaciones configuradas en el muro</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {homepageContent.community_links.map((link, i) => (
                      <div key={i} className="flex items-center gap-3 bg-stone-950 border border-stone-800 rounded-xl p-3">
                        <div className="w-8 h-8 rounded-lg bg-stone-900 border border-stone-800 flex items-center justify-center text-sm shrink-0">
                          {link.platform === "instagram" ? "📸" : link.platform === "facebook" ? "👍" : "🎵"}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-white text-xs font-medium truncate">{link.title || link.url}</p>
                          <p className="text-stone-500 text-[10px] truncate">{link.url}</p>
                        </div>
                        <button
                          onClick={() => {
                            setEditingLinkIndex(i);
                            setLinkForm({ ...link });
                            setLinkFormOpen(true);
                          }}
                          className="p-1.5 text-stone-500 hover:text-amber-400 rounded-lg cursor-pointer"
                        >
                          <Edit2 size={12} />
                        </button>
                        <button
                          onClick={() => {
                            const next = [...homepageContent.community_links];
                            next.splice(i, 1);
                            setHomepageContent({ ...homepageContent, community_links: next });
                          }}
                          className="p-1.5 text-stone-500 hover:text-rose-400 rounded-lg cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Contacto & Horarios */}
          <div className="bg-stone-900 border border-stone-800 rounded-2xl overflow-hidden shadow-md">
            <div className="px-5 py-3.5 border-b border-stone-800 bg-gradient-to-r from-blue-600/10 to-transparent">
              <h3 className="text-white font-bold flex items-center gap-2 text-sm">
                <span>📞</span> Contacto & Horarios de Atención
              </h3>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">Dirección Física</label>
                  <input
                    type="text"
                    value={homepageContent.contact_address}
                    onChange={(e) => setHomepageContent({ ...homepageContent, contact_address: e.target.value })}
                    className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">WhatsApp de Atención</label>
                  <input
                    type="text"
                    value={homepageContent.contact_whatsapp}
                    onChange={(e) => setHomepageContent({ ...homepageContent, contact_whatsapp: e.target.value })}
                    className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">Email de Contacto</label>
                  <input
                    type="text"
                    value={homepageContent.contact_email}
                    onChange={(e) => setHomepageContent({ ...homepageContent, contact_email: e.target.value })}
                    className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">Handle Redes</label>
                  <input
                    type="text"
                    value={homepageContent.contact_handle}
                    onChange={(e) => setHomepageContent({ ...homepageContent, contact_handle: e.target.value })}
                    className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">Horarios (uno por línea)</label>
                <textarea
                  value={homepageContent.contact_hours.join("\n")}
                  onChange={(e) => setHomepageContent({ ...homepageContent, contact_hours: e.target.value.split("\n") })}
                  rows={3}
                  className="w-full px-3.5 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 resize-none font-mono"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODALES: AGREGAR / EDITAR MULTIMEDIA                           */}
      {/* ============================================================== */}
      {showMediaForm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => !savingMedia && setShowMediaForm(false)} />
          <div className="relative bg-stone-900 border border-stone-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-stone-800">
              <h2 className="text-base font-bold text-white">{editingMedia ? "Editar Archivo Multimedia" : "Agregar Archivo Multimedia"}</h2>
              <button onClick={() => setShowMediaForm(false)} disabled={savingMedia} className="text-stone-400 hover:text-white cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveMedia} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5">Tipo de Archivo</label>
                <div className="flex gap-2">
                  {["image", "video", "gif"].map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setMediaForm({ ...mediaForm, type: t as "image" | "video" | "gif" })}
                      className={`flex-1 px-3 py-2 rounded-xl text-xs font-semibold transition-all border flex items-center justify-center gap-1.5 cursor-pointer capitalize ${
                        mediaForm.type === t
                          ? "bg-amber-500/15 text-amber-400 border-amber-500/40"
                          : "bg-stone-950 text-stone-400 border-stone-800 hover:border-stone-700"
                      }`}
                    >
                      {TYPE_ICONS[t]}
                      <span>{t}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5">URL del Archivo *</label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    required
                    value={mediaForm.url}
                    onChange={(e) => setMediaForm({ ...mediaForm, url: e.target.value })}
                    className="flex-1 px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 font-mono"
                    placeholder="https://ejemplo.com/imagen.jpg"
                  />
                  <label
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      uploadingMediaFile ? "bg-stone-800 text-stone-500" : "bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700"
                    }`}
                  >
                    {uploadingMediaFile ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                    <span>Subir</span>
                    <input
                      type="file"
                      accept="image/*,video/*,.gif"
                      className="hidden"
                      onChange={handleMediaFileUpload}
                      disabled={uploadingMediaFile}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5">Texto Alternativo / Título</label>
                <input
                  type="text"
                  value={mediaForm.alt_text}
                  onChange={(e) => setMediaForm({ ...mediaForm, alt_text: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                  placeholder="Ej: Hamburguesa Clásica con Papas"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1.5">Sección Destino</label>
                <select
                  value={mediaForm.section}
                  onChange={(e) => setMediaForm({ ...mediaForm, section: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                >
                  {SECTIONS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-2.5">
                  <label className="text-xs font-semibold text-stone-300">Activo en la web</label>
                  <button
                    type="button"
                    onClick={() => setMediaForm({ ...mediaForm, is_active: !mediaForm.is_active })}
                    className={`w-8 h-4.5 rounded-full transition-colors relative cursor-pointer ${
                      mediaForm.is_active ? "bg-emerald-500" : "bg-stone-700"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-3.5 h-3.5 bg-white rounded-full shadow transition-transform ${
                        mediaForm.is_active ? "translate-x-3.5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
                <div className="w-24">
                  <label className="block text-[11px] text-stone-400 mb-1 text-right">Orden</label>
                  <input
                    type="number"
                    min={0}
                    value={mediaForm.display_order}
                    onChange={(e) => setMediaForm({ ...mediaForm, display_order: parseInt(e.target.value) || 0 })}
                    className="w-full px-2 py-1 bg-stone-950 border border-stone-800 rounded-lg text-white text-xs text-center focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowMediaForm(false)}
                  disabled={savingMedia}
                  className="flex-1 py-2.5 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingMedia || !mediaForm.url.trim()}
                  className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md"
                >
                  {savingMedia && <Loader2 size={13} className="animate-spin" />}
                  <span>{editingMedia ? "Guardar Cambios" : "Agregar"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR ENLACE DE COMUNIDAD */}
      {linkFormOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setLinkFormOpen(false)} />
          <div className="relative bg-stone-900 border border-stone-800 rounded-2xl w-full max-w-lg shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <h2 className="text-sm font-bold text-white">{editingLinkIndex !== null ? "Editar Publicación" : "Agregar Publicación"}</h2>
              <button onClick={() => setLinkFormOpen(false)} className="text-stone-400 hover:text-white cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-300 mb-1">Plataforma</label>
              <div className="flex gap-2">
                {(["instagram", "facebook", "tiktok", "other"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setLinkForm({ ...linkForm, platform: p })}
                    className={`flex-1 px-3 py-2 rounded-xl text-xs font-semibold transition-all border capitalize cursor-pointer ${
                      linkForm.platform === p
                        ? "bg-amber-500/15 text-amber-400 border-amber-500/40"
                        : "bg-stone-950 text-stone-400 border-stone-800 hover:border-stone-700"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-300 mb-1">URL de la Publicación *</label>
              <input
                type="url"
                required
                value={linkForm.url}
                onChange={(e) => setLinkForm({ ...linkForm, url: e.target.value })}
                className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500 font-mono"
                placeholder="https://www.instagram.com/p/..."
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-300 mb-1">Título / Descripción</label>
              <input
                type="text"
                value={linkForm.title}
                onChange={(e) => setLinkForm({ ...linkForm, title: e.target.value })}
                className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs focus:outline-none focus:border-amber-500"
                placeholder="Ej: Noche de Alitas BBQ 🔥"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-300 mb-1">Miniatura</label>
              <ImagePicker
                value={linkForm.thumbnail_url || ""}
                onChange={(url) => setLinkForm({ ...linkForm, thumbnail_url: url })}
                compact
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLinkFormOpen(false)}
                className="flex-1 py-2.5 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!linkForm.url.trim()) return;
                  const next = [...homepageContent.community_links];
                  if (editingLinkIndex !== null) {
                    next[editingLinkIndex] = { ...linkForm };
                  } else {
                    next.push({ ...linkForm });
                  }
                  setHomepageContent({ ...homepageContent, community_links: next });
                  setLinkFormOpen(false);
                  setEditingLinkIndex(null);
                }}
                disabled={!linkForm.url.trim()}
                className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl text-xs cursor-pointer shadow-md"
              >
                {editingLinkIndex !== null ? "Guardar" : "Agregar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CONFIRMAR ELIMINACIÓN DE MULTIMEDIA */}
      {deleteMediaId && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setDeleteMediaId(null)} />
          <div className="relative bg-stone-900 border border-stone-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl text-center space-y-4">
            <div className="w-12 h-12 bg-rose-500/10 rounded-full flex items-center justify-center mx-auto text-rose-400">
              <Trash2 size={22} />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">¿Eliminar este archivo?</h3>
              <p className="text-stone-400 text-xs mt-1">Esta acción no se puede deshacer.</p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setDeleteMediaId(null)}
                className="flex-1 py-2.5 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => handleDeleteMedia(deleteMediaId)}
                className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl text-xs cursor-pointer shadow"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StoreSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
            <p className="text-xs text-stone-400">Cargando Tienda Online...</p>
          </div>
        </div>
      }
    >
      <StoreSettingsContent />
    </Suspense>
  );
}
