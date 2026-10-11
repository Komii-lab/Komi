"use client";

import { useEffect, useState } from "react";
import { 
  Receipt, 
  Building2, 
  FileText, 
  Search, 
  Loader2, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  AlertCircle,
  X,
  ShieldCheck,
  Power
} from "lucide-react";
import { useDniRucLookup } from "@/hooks/useDniRucLookup";
interface SunatBillingModalProps {
  isOpen: boolean;
  onClose: () => void;
  restaurant: {
    id: string;
    name: string;
    slug: string;
    ruc?: string;
  } | null;
  onSuccess?: () => void;
}

export default function SunatBillingModal({
  isOpen,
  onClose,
  restaurant,
  onSuccess,
}: SunatBillingModalProps) {
  const { lookup, loading: isLookingUpSunat } = useDniRucLookup();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form states
  const [electronicBillingEnabled, setElectronicBillingEnabled] = useState(false);
  const [sunatRuc, setSunatRuc] = useState("");
  const [sunatRazonSocial, setSunatRazonSocial] = useState("");
  const [sunatNombreComercial, setSunatNombreComercial] = useState("");
  const [sunatDireccion, setSunatDireccion] = useState("");
  const [sunatAnexo, setSunatAnexo] = useState("0000");
  const [sunatUbigeo, setSunatUbigeo] = useState("110301");
  const [sunatRegimen, setSunatRegimen] = useState("mype");
  const [serieBoleta, setSerieBoleta] = useState("B001");
  const [serieFactura, setSerieFactura] = useState("F001");
  const [serieNotaVenta, setSerieNotaVenta] = useState("NV01");
  const [billingMode, setBillingMode] = useState<"mock" | "production">("mock");
  const [pseProvider, setPseProvider] = useState("nubefact");
  const [pseApiUrl, setPseApiUrl] = useState("");
  const [pseApiToken, setPseApiToken] = useState("");

  useEffect(() => {
    if (!isOpen || !restaurant) return;

    setStatusMessage(null);
    setLoading(true);
    fetch(`/api/superadmin/sunat-config?slug=${restaurant.slug || restaurant.id}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.ok && res.data) {
          const d = res.data;
          setElectronicBillingEnabled(Boolean(d.electronicBillingEnabled));
          setSunatRuc(d.ruc || restaurant.ruc || "");
          setSunatRazonSocial(d.razonSocial || restaurant.name || "");
          setSunatNombreComercial(d.nombreComercial || restaurant.name || "");
          setSunatDireccion(d.direccion || "");
          setSunatAnexo(d.sunatAnexo || "0000");
          setSunatUbigeo(d.sunatUbigeo || "110301");
          setSunatRegimen(d.sunatRegimen || "mype");
          setSerieBoleta(d.serieBoleta || "B001");
          setSerieFactura(d.serieFactura || "F001");
          setSerieNotaVenta(d.serieNotaVenta || "NV01");
          setBillingMode(d.billingMode === "production" ? "production" : "mock");
          setPseProvider(d.pseProvider || "nubefact");
          setPseApiUrl(d.pseApiUrl || "");
          setPseApiToken(d.pseApiToken || "");
        }
      })
      .catch((err) => {
        console.error("Error loading sunat config:", err);
      })
      .finally(() => setLoading(false));
  }, [isOpen, restaurant]);

  if (!isOpen || !restaurant) return null;

  const handleLookupSunat = async () => {
    const clean = sunatRuc.replace(/\D/g, "");
    if (clean.length !== 11) {
      alert("Ingrese un RUC de 11 dígitos para consultar en SUNAT.");
      return;
    }
    const result = await lookup("ruc", clean);
    if (result) {
      if (result.name) {
        setSunatRazonSocial(result.name);
        if (!sunatNombreComercial) setSunatNombreComercial(result.name);
      }
      if (result.address) setSunatDireccion(result.address);
      if (result.ubigeo) setSunatUbigeo(result.ubigeo);
    }
  };

  const handlePseProviderChange = (newProvider: string) => {
    setPseProvider(newProvider);
    const cleanRuc = sunatRuc.replace(/\D/g, "") || (restaurant?.slug === "quebravazo" ? "20608945123" : "");
    if (newProvider === "nubefact") {
      setPseApiUrl(`https://api.nubefact.com/api/v1/${cleanRuc}`);
    } else if (newProvider === "apisperu") {
      setPseApiUrl("https://facturacion.apisperu.com/api/v1/invoice/send");
    } else if (newProvider === "facturactiva") {
      setPseApiUrl(`https://api.facturactiva.pe/v1/${cleanRuc}`);
    } else if (newProvider === "teburu") {
      setPseApiUrl("https://api.teburu.pe/v1/documents");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);

    try {
      const res = await fetch("/api/superadmin/sunat-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: restaurant.slug || restaurant.id,
          electronicBillingEnabled,
          ruc: sunatRuc,
          razonSocial: sunatRazonSocial,
          nombreComercial: sunatNombreComercial,
          direccion: sunatDireccion,
          sunatAnexo,
          sunatUbigeo,
          sunatRegimen,
          serieBoleta,
          serieFactura,
          serieNotaVenta,
          billingMode,
          pseProvider,
          pseApiUrl,
          pseApiToken,
        }),
      });

      const json = await res.json();
      if (json.ok) {
        setStatusMessage({ type: 'success', text: 'Configuración fiscal SUNAT guardada exitosamente.' });
        if (onSuccess) onSuccess();
        setTimeout(() => {
          onClose();
        }, 1200);
      } else {
        setStatusMessage({ type: 'error', text: json.error || 'Error al guardar configuración SUNAT' });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Error de conexión' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="max-w-3xl w-full bg-stone-900 border border-stone-800 rounded-3xl p-4 sm:p-6 sm:p-7 shadow-2xl space-y-5 my-auto max-h-[92dvh] overflow-y-auto">
        {/* Cabecera Modal */}
        <div className="flex items-center justify-between border-b border-stone-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <Receipt className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  Control Fiscal SuperAdmin
                </span>
                <span className="text-xs text-stone-400">Komi SaaS</span>
              </div>
              <h2 className="text-lg font-black text-white tracking-tight mt-0.5">
                Facturación Electrónica SUNAT — {restaurant.name}
              </h2>
              <p className="text-xs text-stone-400">Slug: <span className="font-mono text-stone-300">{restaurant.slug}</span></p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {statusMessage && (
          <div className={`p-3.5 rounded-2xl text-xs font-semibold flex items-center gap-2 ${
            statusMessage.type === 'success' 
              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' 
              : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
          }`}>
            {statusMessage.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-stone-400">
            <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
            <p className="text-xs">Cargando parámetros fiscales del restaurante...</p>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-5 text-xs">
            {/* SWITCH HABILITAR FACTURACIÓN ELECTRÓNICA */}
            <div className={`p-4 rounded-2xl border transition-all ${
              electronicBillingEnabled 
                ? 'bg-emerald-950/20 border-emerald-500/40' 
                : 'bg-stone-950 border-stone-800'
            }`}>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Power size={16} className={electronicBillingEnabled ? "text-emerald-400" : "text-stone-500"} />
                    <span className="font-bold text-sm text-white">
                      Habilitar Facturación Electrónica SUNAT
                    </span>
                  </div>
                  <p className="text-xs text-stone-400">
                    {electronicBillingEnabled 
                      ? 'Este restaurante puede emitir Boletas y Facturas electrónicas oficiales con validez SUNAT.'
                      : 'Facturación desactivada para este restaurante. Solo podrán emitir notas de venta internas.'}
                  </p>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={electronicBillingEnabled}
                    onChange={(e) => setElectronicBillingEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                </label>
              </div>
            </div>

            {/* SECCIÓN 1: DATOS FISCALES */}
            <div className="p-4 rounded-2xl bg-stone-950/60 border border-stone-800/80 space-y-4">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Building2 size={15} className="text-amber-500" />
                1. Datos del Emisor Tributario (SUNAT)
              </h3>

              {/* RUC con botón de consulta */}
              <div>
                <label className="block text-stone-300 font-semibold mb-1">
                  RUC de la Empresa (11 dígitos) *
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={11}
                    value={sunatRuc}
                    onChange={(e) => setSunatRuc(e.target.value.replace(/\D/g, "").slice(0, 11))}
                    placeholder="20608945123"
                    className="flex-1 px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white font-mono text-sm tracking-wider focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={handleLookupSunat}
                    disabled={isLookingUpSunat || sunatRuc.length !== 11}
                    className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed text-stone-950 font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                  >
                    {isLookingUpSunat ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                    <span>Consultar SUNAT</span>
                  </button>
                </div>
              </div>

              {/* Razón Social */}
              <div>
                <label className="block text-stone-300 font-semibold mb-1">
                  Razón Social (Nombre Legal registrado en SUNAT) *
                </label>
                <input
                  type="text"
                  value={sunatRazonSocial}
                  onChange={(e) => setSunatRazonSocial(e.target.value)}
                  placeholder="QUE BRAVAZO RESTOBAR S.A.C."
                  className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white uppercase focus:outline-none focus:border-amber-500"
                />
              </div>

              {/* Nombre Comercial y Domicilio */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-300 font-semibold mb-1">
                    Nombre Comercial (Fantasía)
                  </label>
                  <input
                    type="text"
                    value={sunatNombreComercial}
                    onChange={(e) => setSunatNombreComercial(e.target.value)}
                    placeholder="Que Bravazo! Restobar"
                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-stone-300 font-semibold mb-1">
                    Domicilio Fiscal (Dirección SUNAT) *
                  </label>
                  <input
                    type="text"
                    value={sunatDireccion}
                    onChange={(e) => setSunatDireccion(e.target.value)}
                    placeholder="Av. Las Camelias 450, San Isidro, Lima"
                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Anexo, Ubigeo y Régimen */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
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
                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white font-mono text-center focus:outline-none focus:border-amber-500"
                  />
                  <p className="text-[10px] text-stone-500 mt-0.5">0000 = Matriz principal</p>
                </div>
                <div>
                  <label className="block text-stone-300 font-semibold mb-1">
                    Ubigeo (6 dígitos) *
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={sunatUbigeo}
                    onChange={(e) => setSunatUbigeo(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="150131"
                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white font-mono text-center focus:outline-none focus:border-amber-500"
                  />
                  <p className="text-[10px] text-stone-500 mt-0.5">Código distrital INEI</p>
                </div>
                <div>
                  <label className="block text-stone-300 font-semibold mb-1">
                    Régimen Tributario *
                  </label>
                  <select
                    value={sunatRegimen}
                    onChange={(e) => setSunatRegimen(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="mype">MYPE Tributario (RMT)</option>
                    <option value="rer">Régimen Especial (RER)</option>
                    <option value="general">Régimen General (RG)</option>
                    <option value="nrus">Nuevo RUS (NRUS)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* SECCIÓN 2: SERIES DE FACTURACIÓN */}
            <div className="p-4 rounded-2xl bg-stone-950/60 border border-stone-800/80 space-y-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <FileText size={15} className="text-blue-400" />
                2. Series de Emisión Oficiales
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-stone-900/80 border border-stone-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-stone-300 font-semibold text-xs">Serie Boleta</label>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400">Tipo 03</span>
                  </div>
                  <input
                    type="text"
                    maxLength={4}
                    value={serieBoleta}
                    onChange={(e) => setSerieBoleta(e.target.value.toUpperCase().slice(0, 4))}
                    className="w-full px-2.5 py-1.5 bg-stone-950 border border-stone-800 rounded-lg text-white font-mono text-center font-bold text-sm focus:border-blue-500 outline-none"
                  />
                  <p className="text-[10px] text-stone-500">Inicia con &apos;B&apos; (ej: B001)</p>
                </div>

                <div className="p-3 rounded-xl bg-stone-900/80 border border-stone-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-stone-300 font-semibold text-xs">Serie Factura</label>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400">Tipo 01</span>
                  </div>
                  <input
                    type="text"
                    maxLength={4}
                    value={serieFactura}
                    onChange={(e) => setSerieFactura(e.target.value.toUpperCase().slice(0, 4))}
                    className="w-full px-2.5 py-1.5 bg-stone-950 border border-stone-800 rounded-lg text-white font-mono text-center font-bold text-sm focus:border-emerald-500 outline-none"
                  />
                  <p className="text-[10px] text-stone-500">Inicia con &apos;F&apos; (ej: F001)</p>
                </div>

                <div className="p-3 rounded-xl bg-stone-900/80 border border-stone-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-stone-300 font-semibold text-xs">Nota de Venta</label>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-stone-700/30 text-stone-400">Ticket</span>
                  </div>
                  <input
                    type="text"
                    maxLength={4}
                    value={serieNotaVenta}
                    onChange={(e) => setSerieNotaVenta(e.target.value.toUpperCase().slice(0, 4))}
                    className="w-full px-2.5 py-1.5 bg-stone-950 border border-stone-800 rounded-lg text-white font-mono text-center font-bold text-sm focus:border-amber-500 outline-none"
                  />
                  <p className="text-[10px] text-stone-500">Interno (ej: NV01)</p>
                </div>
              </div>
            </div>

            {/* SECCIÓN 3: CONECTOR PSE Y MODO */}
            <div className="p-4 rounded-2xl bg-stone-950/60 border border-stone-800/80 space-y-3">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <FileText size={15} className="text-purple-400" />
                3. Entorno de Emisión y Proveedor PSE
              </h3>

              {/* Botones de Modo */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBillingMode("mock")}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                    billingMode === "mock"
                      ? 'bg-amber-600/15 border-amber-500 text-white font-bold'
                      : 'bg-stone-900 border-stone-800 text-stone-400'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs">Modo Simulador</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">Pruebas</span>
                  </div>
                  <p className="text-[10px] text-stone-400 font-normal">Correlativos y QR simulados para entrenamiento sin valor tributario.</p>
                </button>

                <button
                  type="button"
                  onClick={() => setBillingMode("production")}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                    billingMode === "production"
                      ? 'bg-emerald-600/15 border-emerald-500 text-white font-bold'
                      : 'bg-stone-900 border-stone-800 text-stone-400'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs">Modo Producción PSE</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">SUNAT Legal</span>
                  </div>
                  <p className="text-[10px] text-stone-400 font-normal">Envío legal firmado por PSE homologado directo a SUNAT.</p>
                </button>
              </div>

              {/* Si es producción, configurar credenciales */}
              {billingMode === "production" && (
                <div className="p-3.5 rounded-xl bg-stone-900/90 border border-emerald-500/30 space-y-3 mt-2">
                  <div>
                    <label className="block text-stone-300 font-semibold mb-1">
                      Proveedor de Facturación (PSE) *
                    </label>
                    <select
                      value={pseProvider}
                      onChange={(e) => handlePseProviderChange(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs outline-none focus:border-emerald-500"
                    >
                      <option value="nubefact">NubeFact (PSE Homologado)</option>
                      <option value="apisperu">APIsPerú Facturación Electrónica</option>
                      <option value="facturactiva">Facturactiva PSE</option>
                      <option value="teburu">Teburu API Facturación</option>
                      <option value="custom">Servidor Propio / Custom REST API</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-stone-300 font-semibold mb-1">
                      URL Endpoint del PSE (INVOICING_API_URL) *
                    </label>
                    <input
                      type="url"
                      value={pseApiUrl}
                      onChange={(e) => setPseApiUrl(e.target.value)}
                      placeholder="https://api.nubefact.com/api/v1/20608945123"
                      className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-xs outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-stone-300 font-semibold mb-1">
                      Token Secreto / Bearer Key (INVOICING_API_TOKEN) *
                    </label>
                    <div className="relative">
                      <input
                        type={showToken ? "text" : "password"}
                        value={pseApiToken}
                        onChange={(e) => setPseApiToken(e.target.value)}
                        placeholder="Token secreto asignado por el PSE"
                        className="w-full pl-3 pr-9 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-xs outline-none focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowToken(!showToken)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white"
                      >
                        {showToken ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* BOTONES DE ACCIÓN */}
            <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 sm:gap-3 pt-3 border-t border-stone-800">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-stone-400 hover:text-white transition cursor-pointer text-center"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-stone-950 font-black shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Guardando Configuración...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck size={16} />
                    <span>Guardar Configuración SUNAT</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
