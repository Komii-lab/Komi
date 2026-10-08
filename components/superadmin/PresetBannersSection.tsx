"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import {
  Image as ImageIcon,
  Plus,
  Trash2,
  Edit2,
  Check,
  Star,
  Copy,
  Upload,
  Loader2,
  ExternalLink,
  Sparkles,
  AlertCircle,
  Eye,
  EyeOff,
  RefreshCw,
  Layers,
} from "lucide-react";
import { PresetBanner, DEFAULT_SYSTEM_BANNERS } from "@/app/api/superadmin/preset-banners/route";

export default function PresetBannersSection() {
  const [banners, setBanners] = useState<PresetBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modal Crear / Editar
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<PresetBanner | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formUrl, setFormUrl] = useState("");
  const [formCategory, setFormCategory] = useState("Brasas & Parrilla");
  const [formDescription, setFormDescription] = useState("");
  const [formIsActive, setFormIsActive] = useState(true);
  const [formIsDefault, setFormIsDefault] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchBanners = async () => {
    try {
      setRefreshing(true);
      const res = await fetch("/api/superadmin/preset-banners?all=true");
      const json = await res.json();
      if (json.success && Array.isArray(json.banners)) {
        setBanners(json.banners);
      } else {
        setBanners(DEFAULT_SYSTEM_BANNERS);
      }
    } catch (e) {
      console.error("Error loading preset banners:", e);
      setBanners(DEFAULT_SYSTEM_BANNERS);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchBanners();
  }, []);

  const handleOpenCreateModal = () => {
    setEditingBanner(null);
    setFormTitle("");
    setFormUrl("/menú.webp");
    setFormCategory("Brasas & Parrilla");
    setFormDescription("");
    setFormIsActive(true);
    setFormIsDefault(false);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (banner: PresetBanner) => {
    setEditingBanner(banner);
    setFormTitle(banner.title);
    setFormUrl(banner.url);
    setFormCategory(banner.category || "General");
    setFormDescription(banner.description || "");
    setFormIsActive(banner.isActive);
    setFormIsDefault(Boolean(banner.isDefault));
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setFormError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/media/upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (json.url) {
        setFormUrl(json.url);
      } else {
        throw new Error(json.error || "No se pudo subir la imagen.");
      }
    } catch (err: any) {
      setFormError(err.message || "Error al subir la imagen.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formUrl.trim()) {
      setFormError("El título y la URL de la imagen son obligatorios.");
      return;
    }

    setIsSaving(true);
    setFormError(null);

    try {
      const payload = {
        action: editingBanner ? "update" : "create",
        banner: {
          id: editingBanner?.id,
          title: formTitle.trim(),
          url: formUrl.trim(),
          category: formCategory.trim() || "General",
          description: formDescription.trim(),
          isActive: formIsActive,
          isDefault: formIsDefault,
        },
      };

      const res = await fetch("/api/superadmin/preset-banners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || json.error) {
        throw new Error(json.error || "Error al guardar la portada.");
      }

      if (json.banners) {
        setBanners(json.banners);
      } else {
        await fetchBanners();
      }

      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || "Error inesperado al guardar.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (bannerId: string) => {
    try {
      const res = await fetch("/api/superadmin/preset-banners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_active", bannerId }),
      });
      const json = await res.json();
      if (json.banners) {
        setBanners(json.banners);
      }
    } catch (err) {
      console.error("Error toggling banner status:", err);
    }
  };

  const handleSetDefault = async (bannerId: string) => {
    try {
      const res = await fetch("/api/superadmin/preset-banners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_default", bannerId }),
      });
      const json = await res.json();
      if (json.banners) {
        setBanners(json.banners);
      }
    } catch (err) {
      console.error("Error setting default banner:", err);
    }
  };

  const handleDeleteBanner = async (banner: PresetBanner) => {
    if (banner.isDefault) {
      alert("No puedes eliminar la portada predeterminada principal del sistema. Asigna otra portada como predeterminada primero.");
      return;
    }
    if (!confirm(`¿Eliminar la portada predeterminada "${banner.title}"?`)) return;

    try {
      const res = await fetch("/api/superadmin/preset-banners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", bannerId: banner.id }),
      });
      const json = await res.json();
      if (json.banners) {
        setBanners(json.banners);
      }
    } catch (err) {
      console.error("Error deleting banner:", err);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const activeCount = banners.filter((b) => b.isActive).length;
  const defaultBanner = banners.find((b) => b.isDefault);

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-200">
      {/* CABECERA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
              <ImageIcon size={20} />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
                Banners y Portadas Predeterminadas
                <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  Tienda Online
                </span>
              </h1>
              <p className="text-xs text-stone-400">
                Administra las portadas predeterminadas que tus restaurantes clientes podrán seleccionar para sus tiendas online y cartas digitales.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto">
          <button
            type="button"
            onClick={fetchBanners}
            disabled={refreshing}
            className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 text-stone-400 hover:text-white hover:bg-stone-800 transition cursor-pointer"
            title="Refrescar lista"
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin text-amber-400" : ""} />
          </button>

          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition cursor-pointer"
          >
            <Plus size={16} />
            <span>Nueva Portada Predeterminada</span>
          </button>
        </div>
      </div>

      {/* TARJETAS RESUMEN */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-stone-900/80 border border-stone-800 space-y-1">
          <span className="text-xs text-stone-400">Total de Portadas</span>
          <p className="text-2xl font-black text-white">{banners.length}</p>
          <span className="text-[11px] text-stone-500">Configuradas en el sistema</span>
        </div>

        <div className="p-4 rounded-2xl bg-stone-900/80 border border-stone-800 space-y-1">
          <span className="text-xs text-stone-400">Visibles para Clientes</span>
          <p className="text-2xl font-black text-emerald-400">{activeCount}</p>
          <span className="text-[11px] text-stone-500">Listas para ser elegidas por los restaurantes</span>
        </div>

        <div className="p-4 rounded-2xl bg-stone-900/80 border border-stone-800 space-y-1">
          <span className="text-xs text-stone-400">Portada por Defecto</span>
          <p className="text-sm font-bold text-amber-400 truncate">
            {defaultBanner ? defaultBanner.title : "Ninguna asignada"}
          </p>
          <span className="text-[11px] text-stone-500">Asignada automáticamente a cuentas nuevas</span>
        </div>
      </div>

      {/* GRILLA DE PORTADAS */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center gap-3 text-stone-500">
          <Loader2 size={28} className="animate-spin text-amber-500" />
          <p className="text-xs">Cargando portadas predeterminadas...</p>
        </div>
      ) : banners.length === 0 ? (
        <div className="py-16 text-center rounded-3xl bg-stone-900/50 border border-stone-800 p-8 space-y-3">
          <ImageIcon size={36} className="mx-auto text-stone-600" />
          <h3 className="text-base font-bold text-white">No hay portadas configuradas</h3>
          <p className="text-xs text-stone-400 max-w-md mx-auto">
            Agrega portadas predeterminadas para que tus clientes puedan elegir una estética atractiva para su restaurante en un solo clic.
          </p>
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="px-4 py-2 rounded-xl bg-amber-500 text-stone-950 font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus size={14} />
            <span>Crear Primera Portada</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {banners.map((banner) => (
            <div
              key={banner.id}
              className={`group rounded-3xl bg-stone-900 border transition-all overflow-hidden flex flex-col ${
                banner.isDefault
                  ? "border-amber-500/60 shadow-lg shadow-amber-500/10"
                  : banner.isActive
                  ? "border-stone-800 hover:border-stone-700"
                  : "border-stone-800/60 opacity-60"
              }`}
            >
              {/* Imagen Preview */}
              <div className="relative aspect-[16/9] w-full bg-stone-950 overflow-hidden">
                <Image
                  src={banner.url}
                  alt={banner.title}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                  unoptimized
                />
                <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-transparent to-black/40" />

                {/* Badges superiores */}
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-black/70 backdrop-blur text-stone-200 border border-white/10">
                    {banner.category || "General"}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {banner.isDefault && (
                      <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-amber-500 text-stone-950 flex items-center gap-1 shadow-md shadow-amber-500/20">
                        <Star size={11} className="fill-stone-950" />
                        PREDETERMINADA
                      </span>
                    )}

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        banner.isActive
                          ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                          : "bg-stone-800 text-stone-400 border-stone-700"
                      }`}
                    >
                      {banner.isActive ? "Activa" : "Oculta"}
                    </span>
                  </div>
                </div>

                {/* Título en overlay inferior */}
                <div className="absolute bottom-3 left-3 right-3">
                  <h3 className="text-base font-bold text-white drop-shadow-md truncate">
                    {banner.title}
                  </h3>
                </div>
              </div>

              {/* Información y Acciones */}
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <p className="text-xs text-stone-400 line-clamp-2 leading-relaxed">
                  {banner.description || "Sin descripción proporcionada."}
                </p>

                <div className="pt-2 border-t border-stone-800/80 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-stone-400 bg-stone-950/60 px-3 py-1.5 rounded-xl border border-stone-800">
                    <span className="truncate font-mono">{banner.url}</span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(banner.url, banner.id)}
                      className="p-1 hover:text-white transition shrink-0 cursor-pointer"
                      title="Copiar URL"
                    >
                      {copiedId === banner.id ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      {!banner.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(banner.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                          title="Hacer esta la portada predeterminada principal"
                        >
                          <Star size={12} />
                          <span>Hacer Default</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleToggleActive(banner.id)}
                        className={`p-1.5 rounded-lg text-xs transition cursor-pointer ${
                          banner.isActive
                            ? "bg-stone-800 text-stone-300 hover:text-white"
                            : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                        }`}
                        title={banner.isActive ? "Ocultar a clientes" : "Habilitar para clientes"}
                      >
                        {banner.isActive ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(banner)}
                        className="p-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white transition cursor-pointer"
                        title="Editar portada"
                      >
                        <Edit2 size={14} />
                      </button>

                      <button
                        type="button"
                        disabled={banner.isDefault}
                        onClick={() => handleDeleteBanner(banner)}
                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                          banner.isDefault
                            ? "text-stone-700 cursor-not-allowed"
                            : "bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20"
                        }`}
                        title={banner.isDefault ? "No puedes eliminar la predeterminada" : "Eliminar portada"}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL CREAR / EDITAR PORTADA */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-stone-900 border border-stone-800 rounded-3xl max-w-xl w-full p-4 sm:p-6 sm:p-7 space-y-5 sm:space-y-6 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[92dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
                  <ImageIcon size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {editingBanner ? "Editar Portada Predeterminada" : "Nueva Portada Predeterminada"}
                  </h3>
                  <p className="text-xs text-stone-400">
                    Estará disponible en la galería de elección para las tiendas de tus clientes.
                  </p>
                </div>
              </div>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSaveBanner} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Título de la Portada *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Ej. Fuego & Brasas, Madera Rústica, Pizzería Artesanal"
                  className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-xs sm:text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    Categoría / Estilo
                  </label>
                  <input
                    type="text"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    placeholder="Ej. Brasas, Criollo, Rústico, Fast Food"
                    className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-300 mb-1">
                    Estado y Visibilidad
                  </label>
                  <label className="flex items-center gap-2.5 px-3 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-xs text-stone-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formIsActive}
                      onChange={(e) => setFormIsActive(e.target.checked)}
                      className="accent-amber-500 w-4 h-4 rounded cursor-pointer"
                    />
                    <span>Habilitada para clientes</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-300 mb-1">
                  Descripción o Recomendación de Uso
                </label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Ej. Ideal para restaurantes con ambiente nocturno, parrillas o bares con luces cálidas."
                  className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              {/* Imagen y Subida */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-stone-300">
                  Imagen de la Portada *
                </label>

                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={formUrl}
                    onChange={(e) => setFormUrl(e.target.value)}
                    placeholder="URL de la imagen (ej: /menú.webp o enlace web)"
                    className="flex-1 px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-xs text-white font-mono focus:outline-none focus:border-amber-500"
                  />

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadImage}
                    className="hidden"
                  />

                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-medium flex items-center gap-1.5 transition border border-stone-700 cursor-pointer shrink-0"
                  >
                    {isUploading ? (
                      <>
                        <Loader2 size={13} className="animate-spin text-amber-400" />
                        <span>Subiendo...</span>
                      </>
                    ) : (
                      <>
                        <Upload size={13} />
                        <span>Subir Imagen</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Previsualización en vivo */}
                {formUrl && (
                  <div className="relative aspect-[16/9] w-full rounded-2xl bg-stone-950 border border-stone-800 overflow-hidden mt-3">
                    <Image
                      src={formUrl}
                      alt="Preview"
                      fill
                      className="object-cover"
                      unoptimized
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-stone-950/80 via-transparent to-transparent flex items-end p-3">
                      <span className="text-xs font-bold text-white drop-shadow">
                        Vista Previa: {formTitle || "Título de la Portada"}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Switch Marcar como Default */}
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                    <Star size={14} className="fill-amber-400" />
                    Establecer como Portada Predeterminada del Sistema
                  </span>
                  <p className="text-[11px] text-stone-400">
                    Será la portada que aparecerá automáticamente en todos los restaurantes nuevos que se registren.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={formIsDefault}
                  onChange={(e) => setFormIsDefault(e.target.checked)}
                  className="accent-amber-500 w-5 h-5 rounded cursor-pointer shrink-0"
                />
              </div>

              {/* Botones */}
              <div className="pt-3 flex items-center justify-end gap-3 border-t border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-semibold transition cursor-pointer"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={isSaving || isUploading}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                >
                  {isSaving ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <span>{editingBanner ? "Guardar Cambios" : "Crear Portada"}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
