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
  Power,
  KeyRound,
  FileCheck,
  Upload,
  Server,
  Lock,
  Info,
  ChevronDown,
  ChevronUp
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
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form states - Generales
  const [electronicBillingEnabled, setElectronicBillingEnabled] = useState(false);
  const [sunatRuc, setSunatRuc] = useState("");
  const [sunatRazonSocial, setSunatRazonSocial] = useState("");
  const [sunatNombreComercial, setSunatNombreComercial] = useState("");
  const [sunatDireccion, setSunatDireccion] = useState("");
  const [sunatAnexo, setSunatAnexo] = useState("0000");
  const [sunatUbigeo, setSunatUbigeo] = useState("150101");
  const [sunatRegimen, setSunatRegimen] = useState("mype");
  const [serieBoleta, setSerieBoleta] = useState("B001");
  const [serieFactura, setSerieFactura] = useState("F001");
  const [serieNotaVenta, setSerieNotaVenta] = useState("NV01");

  // Modo de Facturación SUNAT
  const [billingMode, setBillingMode] = useState<"mock" | "beta" | "produccion">("mock");

  // Credenciales SUNAT Directo (SEE del Contribuyente)
  const [solUser, setSolUser] = useState("");
  const [solPassword, setSolPassword] = useState("");
  const [showSolPassword, setShowSolPassword] = useState(false);

  // Certificado Digital
  const [hasCertificate, setHasCertificate] = useState(false);
  const [certPem, setCertPem] = useState("");
  const [keyPem, setKeyPem] = useState("");
  const [certTab, setCertTab] = useState<"pfx" | "pem">("pfx");
  const [pfxFile, setPfxFile] = useState<File | null>(null);
  const [pfxPassword, setPfxPassword] = useState("");
  const [pfxProcessing, setPfxProcessing] = useState(false);
  const [pfxError, setPfxError] = useState<string | null>(null);
  const [pfxSuccess, setPfxSuccess] = useState<string | null>(null);
  const [certDetails, setCertDetails] = useState<{
    subject?: string;
    validTo?: string;
    issuer?: string;
    fileName?: string;
  } | null>(null);

  // Conector PSE Opcional / Legacy
  const [showLegacyPse, setShowLegacyPse] = useState(false);
  const [useLegacyPse, setUseLegacyPse] = useState(false);
  const [pseProvider, setPseProvider] = useState("nubefact");
  const [pseApiUrl, setPseApiUrl] = useState("");
  const [pseApiToken, setPseApiToken] = useState("");
  const [showPseToken, setShowPseToken] = useState(false);

  useEffect(() => {
    if (!isOpen || !restaurant) return;

    setStatusMessage(null);
    setPfxError(null);
    setPfxSuccess(null);
    setPfxFile(null);
    setPfxPassword("");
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
          setSunatUbigeo(d.sunatUbigeo || "150101");
          setSunatRegimen(d.sunatRegimen || "mype");
          setSerieBoleta(d.serieBoleta || "B001");
          setSerieFactura(d.serieFactura || "F001");
          setSerieNotaVenta(d.serieNotaVenta || "NV01");

          // Entorno
          if (d.billingMode === "produccion" || d.billingMode === "production") {
            setBillingMode("produccion");
          } else if (d.billingMode === "beta") {
            setBillingMode("beta");
          } else {
            setBillingMode("mock");
          }

          // Credenciales SOL
          setSolUser(d.solUser || "");
          setSolPassword(d.solPassword || "");

          // Certificado
          setHasCertificate(Boolean(d.hasCertificate));
          setCertPem(d.certPem || "");
          setKeyPem(d.keyPem || "");

          // PSE legacy
          setPseProvider(d.pseProvider || "nubefact");
          setPseApiUrl(d.pseApiUrl || "");
          setPseApiToken(d.pseApiToken || "");
          if (d.pseApiUrl || d.pseApiToken) {
            setUseLegacyPse(true);
            setShowLegacyPse(true);
          }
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

  const handleProcessPfx = async () => {
    if (!pfxFile) {
      setPfxError("Seleccione un archivo de certificado digital (.pfx o .p12).");
      return;
    }
    if (!pfxPassword) {
      setPfxError("Ingrese la contraseña del certificado.");
      return;
    }

    setPfxProcessing(true);
    setPfxError(null);
    setPfxSuccess(null);

    try {
      const fd = new FormData();
      fd.append("file", pfxFile);
      fd.append("password", pfxPassword);

      const res = await fetch("/api/superadmin/parse-certificate", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (json.ok && json.data) {
        setCertPem(json.data.certPem);
        setKeyPem(json.data.keyPem);
        setHasCertificate(true);
        setCertDetails({
          subject: json.data.subject,
          validTo: json.data.validTo,
          issuer: json.data.issuer,
          fileName: pfxFile.name,
        });
        setPfxSuccess(`¡Certificado extraído y validado exitosamente (${pfxFile.name})!`);
      } else {
        setPfxError(json.error || "No se pudo procesar el certificado PFX.");
      }
    } catch (err: any) {
      setPfxError(err?.message || "Error al conectar con el servidor.");
    } finally {
      setPfxProcessing(false);
    }
  };

  const handlePemFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'cert' | 'key') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    if (type === 'cert') {
      setCertPem(text);
      if (keyPem) setHasCertificate(true);
      setPfxSuccess(`Certificado cargado: ${file.name}`);
    } else {
      setKeyPem(text);
      if (certPem) setHasCertificate(true);
      setPfxSuccess(`Clave privada cargada: ${file.name}`);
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
          solUser,
          solPassword,
          certPem,
          keyPem,
          pseProvider: useLegacyPse ? pseProvider : undefined,
          pseApiUrl: useLegacyPse ? pseApiUrl : undefined,
          pseApiToken: useLegacyPse ? pseApiToken : undefined,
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
                <span className="text-xs text-stone-400">Komi.com SaaS</span>
              </div>
              <h2 className="text-lg font-black text-white tracking-tight mt-0.5">
                Facturación Electrónica SUNAT — {restaurant.name}
              </h2>
              <p className="text-xs text-stone-400">
                Slug: <span className="font-mono text-stone-300">{restaurant.slug}</span> • Emisión directa SEE del Contribuyente
              </p>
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
                  <p className="text-[10px] text-stone-500 mt-0.5">0000 = Establecimiento principal</p>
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
                    placeholder="150101"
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

            {/* SECCIÓN 3: ENTORNO Y CREDENCIALES SUNAT DIRECTO */}
            <div className="p-4 rounded-2xl bg-stone-950/60 border border-stone-800/80 space-y-4">
              <div>
                <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Server size={15} className="text-purple-400" />
                  3. Entorno de Emisión y Credenciales SUNAT (SEE)
                </h3>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  Komi.com emite directamente a SUNAT mediante el Sistema de Emisión Electrónica del Contribuyente (UBL 2.1).
                </p>
              </div>

              {/* Botones de Modo (3 Modos) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setBillingMode("mock")}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                    billingMode === "mock"
                      ? 'bg-amber-600/15 border-amber-500 text-white font-bold'
                      : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs">Modo Simulador</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">Pruebas</span>
                  </div>
                  <p className="text-[10px] text-stone-400 font-normal">
                    Correlativos y QR simulados para entrenamiento. No envía a SUNAT ni requiere certificado.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setBillingMode("beta")}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                    billingMode === "beta"
                      ? 'bg-blue-600/15 border-blue-500 text-white font-bold'
                      : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs">Modo Beta SUNAT</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300">Homologación</span>
                  </div>
                  <p className="text-[10px] text-stone-400 font-normal">
                    WebService de prueba oficial SUNAT (e-beta). Valida firma XML y obtiene CDRs de prueba.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setBillingMode("produccion")}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition ${
                    billingMode === "produccion"
                      ? 'bg-emerald-600/15 border-emerald-500 text-white font-bold'
                      : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs">SUNAT Producción</span>
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">Legal Oficial</span>
                  </div>
                  <p className="text-[10px] text-stone-400 font-normal">
                    Envío directo a servidores SUNAT con plena validez tributaria y tributación fiscal real.
                  </p>
                </button>
              </div>

              {/* Si es Beta o Producción, configurar credenciales SOL y Certificado */}
              {(billingMode === "beta" || billingMode === "produccion") && (
                <div className="space-y-4 pt-2">
                  {/* Credenciales SOL */}
                  <div className="p-3.5 rounded-xl bg-stone-900/90 border border-stone-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <KeyRound size={15} className="text-amber-400" />
                        <span className="font-bold text-white text-xs">Credenciales SOL del Emisor</span>
                      </div>
                      {billingMode === "beta" && (
                        <span className="text-[10px] text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                          Beta SUNAT: Puedes usar MODDATOS / moddatos
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-stone-300 font-semibold mb-1">
                          Usuario SOL Secundario *
                        </label>
                        <input
                          type="text"
                          value={solUser}
                          onChange={(e) => setSolUser(e.target.value)}
                          placeholder={billingMode === "beta" ? "MODDATOS" : "FACTURADOR1"}
                          className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-xs focus:outline-none focus:border-amber-500"
                        />
                        <p className="text-[10px] text-stone-500 mt-0.5">Usuario creado en SUNAT Operaciones en Línea</p>
                      </div>

                      <div>
                        <label className="block text-stone-300 font-semibold mb-1">
                          Clave SOL *
                        </label>
                        <div className="relative">
                          <input
                            type={showSolPassword ? "text" : "password"}
                            value={solPassword}
                            onChange={(e) => setSolPassword(e.target.value)}
                            placeholder={billingMode === "beta" ? "moddatos" : "••••••••"}
                            className="w-full pl-3 pr-9 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-xs focus:outline-none focus:border-amber-500"
                          />
                          <button
                            type="button"
                            onClick={() => setShowSolPassword(!showSolPassword)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white"
                          >
                            {showSolPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                        </div>
                        <p className="text-[10px] text-stone-500 mt-0.5">
                          {solPassword === "********" ? "Clave protegida en servidor. Dejar intacta para mantenerla." : "Contraseña del usuario secundario"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Certificado Digital */}
                  <div className="p-3.5 rounded-xl bg-stone-900/90 border border-stone-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FileCheck size={15} className="text-emerald-400" />
                        <span className="font-bold text-white text-xs">Certificado Digital Tributario (.pfx / .pem)</span>
                      </div>
                      {hasCertificate ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                          <CheckCircle2 size={12} />
                          Certificado Activo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                          <AlertCircle size={12} />
                          Falta Certificado
                        </span>
                      )}
                    </div>

                    {certDetails && (
                      <div className="p-2.5 rounded-xl bg-stone-950 border border-emerald-500/30 text-[11px] text-stone-300 space-y-1">
                        <div className="font-semibold text-emerald-400">✅ {certDetails.fileName || "Certificado válido"}</div>
                        {certDetails.subject && <div className="text-stone-400">Titular: {certDetails.subject}</div>}
                        {certDetails.validTo && (
                          <div className="text-stone-400">
                            Válido hasta: {new Date(certDetails.validTo).toLocaleDateString("es-PE")}
                          </div>
                        )}
                      </div>
                    )}

                    {pfxError && (
                      <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                        <AlertCircle size={14} className="shrink-0" />
                        <span>{pfxError}</span>
                      </div>
                    )}

                    {pfxSuccess && (
                      <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                        <CheckCircle2 size={14} className="shrink-0" />
                        <span>{pfxSuccess}</span>
                      </div>
                    )}

                    {/* Tabs de subida */}
                    <div className="flex items-center gap-2 border-b border-stone-800 pb-2">
                      <button
                        type="button"
                        onClick={() => setCertTab("pfx")}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition ${
                          certTab === "pfx"
                            ? "bg-amber-500 text-stone-950 font-bold"
                            : "bg-stone-950 text-stone-400 hover:text-white"
                        }`}
                      >
                        Subir Archivo .PFX / .P12 (Recomendado)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCertTab("pem")}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition ${
                          certTab === "pem"
                            ? "bg-amber-500 text-stone-950 font-bold"
                            : "bg-stone-950 text-stone-400 hover:text-white"
                        }`}
                      >
                        Cargar / Pegar PEM (.crt / .key)
                      </button>
                    </div>

                    {certTab === "pfx" ? (
                      <div className="space-y-3 pt-1">
                        <p className="text-[11px] text-stone-400">
                          Sube el archivo <span className="font-mono text-stone-200">.pfx</span> o <span className="font-mono text-stone-200">.p12</span> entregado por SUNAT o la entidad certificadora y escribe la contraseña con la que fue emitido:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-stone-400 text-[11px] mb-1">Archivo de Certificado (.pfx / .p12)</label>
                            <input
                              type="file"
                              accept=".pfx,.p12"
                              onChange={(e) => setPfxFile(e.target.files?.[0] || null)}
                              className="w-full text-xs text-stone-400 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-stone-800 file:text-white hover:file:bg-stone-700 cursor-pointer bg-stone-950 border border-stone-800 rounded-xl p-1"
                            />
                          </div>
                          <div>
                            <label className="block text-stone-400 text-[11px] mb-1">Contraseña del Certificado PFX</label>
                            <input
                              type="password"
                              value={pfxPassword}
                              onChange={(e) => setPfxPassword(e.target.value)}
                              placeholder="Contraseña del PFX"
                              className="w-full px-3 py-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-xs focus:outline-none focus:border-amber-500"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleProcessPfx}
                          disabled={pfxProcessing || !pfxFile || !pfxPassword}
                          className="px-4 py-2 bg-stone-800 hover:bg-stone-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl flex items-center gap-1.5 transition cursor-pointer text-xs"
                        >
                          {pfxProcessing ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                          <span>Procesar y Extraer Certificado</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <label className="text-stone-300 font-semibold text-[11px]">Certificado PEM (cert.pem)</label>
                              <label className="text-[10px] text-amber-400 cursor-pointer hover:underline">
                                Subir .crt/.pem
                                <input
                                  type="file"
                                  accept=".pem,.crt"
                                  onChange={(e) => handlePemFileUpload(e, 'cert')}
                                  className="hidden"
                                />
                              </label>
                            </div>
                            <textarea
                              rows={3}
                              value={certPem}
                              onChange={(e) => {
                                setCertPem(e.target.value);
                                if (keyPem && e.target.value) setHasCertificate(true);
                              }}
                              placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"
                              className="w-full p-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-[10px] focus:outline-none focus:border-amber-500"
                            />
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <label className="text-stone-300 font-semibold text-[11px]">Clave Privada PEM (key.pem)</label>
                              <label className="text-[10px] text-amber-400 cursor-pointer hover:underline">
                                Subir .key
                                <input
                                  type="file"
                                  accept=".key,.pem"
                                  onChange={(e) => handlePemFileUpload(e, 'key')}
                                  className="hidden"
                                />
                              </label>
                            </div>
                            <textarea
                              rows={3}
                              value={keyPem}
                              onChange={(e) => {
                                setKeyPem(e.target.value);
                                if (certPem && e.target.value) setHasCertificate(true);
                              }}
                              placeholder={keyPem === "********" ? "•••••••• (Clave protegida en servidor)" : "-----BEGIN RSA PRIVATE KEY-----&#10;...&#10;-----END RSA PRIVATE KEY-----"}
                              className="w-full p-2 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-[10px] focus:outline-none focus:border-amber-500"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SECCIÓN PSE EXTERNO (OPCIONAL/LEGACY) */}
              <div className="border-t border-stone-800/80 pt-3">
                <button
                  type="button"
                  onClick={() => setShowLegacyPse(!showLegacyPse)}
                  className="w-full flex items-center justify-between text-stone-400 hover:text-stone-300 text-[11px] py-1 cursor-pointer transition"
                >
                  <span className="flex items-center gap-1.5">
                    <Info size={13} className="text-stone-500" />
                    ¿Deseas usar un Proveedor PSE externo contratado (ej: NubeFact) en lugar de SUNAT Directo?
                  </span>
                  {showLegacyPse ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>

                {showLegacyPse && (
                  <div className="p-3.5 rounded-xl bg-stone-950 border border-stone-800 mt-2 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-stone-300">
                        Activar conector PSE externo (Legacy)
                      </span>
                      <input
                        type="checkbox"
                        checked={useLegacyPse}
                        onChange={(e) => setUseLegacyPse(e.target.checked)}
                        className="rounded border-stone-800 bg-stone-900 text-amber-500 focus:ring-amber-500 w-4 h-4 cursor-pointer"
                      />
                    </div>

                    {useLegacyPse && (
                      <div className="space-y-3 pt-1 border-t border-stone-800/60">
                        <div>
                          <label className="block text-stone-300 font-semibold mb-1">
                            Proveedor de Facturación (PSE)
                          </label>
                          <select
                            value={pseProvider}
                            onChange={(e) => {
                              setPseProvider(e.target.value);
                              const cleanRuc = sunatRuc.replace(/\D/g, "");
                              if (e.target.value === "nubefact") setPseApiUrl(`https://api.nubefact.com/api/v1/${cleanRuc}`);
                              else if (e.target.value === "apisperu") setPseApiUrl("https://facturacion.apisperu.com/api/v1/invoice/send");
                              else if (e.target.value === "facturactiva") setPseApiUrl(`https://api.facturactiva.pe/v1/${cleanRuc}`);
                            }}
                            className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white text-xs outline-none focus:border-amber-500"
                          >
                            <option value="nubefact">NubeFact (PSE Homologado)</option>
                            <option value="apisperu">APIsPerú Facturación Electrónica</option>
                            <option value="facturactiva">Facturactiva PSE</option>
                            <option value="custom">Servidor Propio / Custom REST API</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-stone-300 font-semibold mb-1">
                            URL Endpoint del PSE (INVOICING_API_URL)
                          </label>
                          <input
                            type="url"
                            value={pseApiUrl}
                            onChange={(e) => setPseApiUrl(e.target.value)}
                            placeholder="https://api.nubefact.com/api/v1/20608945123"
                            className="w-full px-3 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white font-mono text-xs outline-none focus:border-amber-500"
                          />
                        </div>

                        <div>
                          <label className="block text-stone-300 font-semibold mb-1">
                            Token Secreto / Bearer Key (INVOICING_API_TOKEN)
                          </label>
                          <div className="relative">
                            <input
                              type={showPseToken ? "text" : "password"}
                              value={pseApiToken}
                              onChange={(e) => setPseApiToken(e.target.value)}
                              placeholder="Token secreto asignado por el PSE"
                              className="w-full pl-3 pr-9 py-2 bg-stone-900 border border-stone-800 rounded-xl text-white font-mono text-xs outline-none focus:border-amber-500"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPseToken(!showPseToken)}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white"
                            >
                              {showPseToken ? <EyeOff size={14} /> : <Eye size={14} />}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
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
