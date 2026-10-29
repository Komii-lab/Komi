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
  Info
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

  // Conexión Excluyente: "direct" (SUNAT Directo SEE) vs "pse" (Proveedor Externo NubeFact)
  const [connectionType, setConnectionType] = useState<"direct" | "pse">("direct");

  // Modo de Facturación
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

  // Conector PSE Opcional / Externo (NubeFact)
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

          // Conexión excluyente: Si viene marcado pse explícitamente o solo hay URL de PSE sin certificado
          const isPse = Boolean(d.connectionType === "pse");
          setConnectionType(isPse ? "pse" : "direct");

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
        setPfxSuccess(`¡Certificado extraído y validado (${pfxFile.name})!`);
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
          connectionType,
          solUser: connectionType === "direct" ? solUser : undefined,
          solPassword: connectionType === "direct" ? solPassword : undefined,
          certPem: connectionType === "direct" ? certPem : undefined,
          keyPem: connectionType === "direct" ? keyPem : undefined,
          useLegacyPse: connectionType === "pse",
          pseProvider: connectionType === "pse" ? pseProvider : undefined,
          pseApiUrl: connectionType === "pse" ? pseApiUrl : undefined,
          pseApiToken: connectionType === "pse" ? pseApiToken : undefined,
        }),
      });

      const json = await res.json();
      if (json.ok) {
        setStatusMessage({ type: 'success', text: 'Configuración fiscal guardada exitosamente.' });
        if (onSuccess) onSuccess();
        setTimeout(() => {
          onClose();
        }, 1200);
      } else {
        setStatusMessage({ type: 'error', text: json.error || 'Error al guardar configuración fiscal' });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Error de conexión' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-y-auto">
      <div className="max-w-6xl xl:max-w-7xl w-full bg-stone-900 border border-stone-800 rounded-3xl p-4 sm:p-5 md:p-6 shadow-2xl space-y-4 my-auto max-h-[96dvh] overflow-y-auto">
        {/* Cabecera Modal */}
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 shrink-0">
              <Receipt className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  Control Fiscal SuperAdmin
                </span>
                <span className="text-xs text-stone-400">Komi.com SaaS</span>
              </div>
              <h2 className="text-base sm:text-lg font-black text-white tracking-tight mt-0.5">
                Facturación Electrónica — {restaurant.name}
              </h2>
              <p className="text-[11px] text-stone-400">
                Slug: <span className="font-mono text-stone-300">{restaurant.slug}</span> • {connectionType === "direct" ? "Emisión directa SEE del Contribuyente (UBL 2.1)" : "Emisión delegada vía Proveedor PSE"}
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
          <div className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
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
          <form onSubmit={handleSave} className="space-y-4 text-xs">
            {/* SWITCH HABILITAR FACTURACIÓN ELECTRÓNICA (Barra Horizontal Compacta) */}
            <div className={`px-4 py-2.5 rounded-2xl border transition-all flex items-center justify-between ${
              electronicBillingEnabled 
                ? 'bg-emerald-950/20 border-emerald-500/40' 
                : 'bg-stone-950 border-stone-800'
            }`}>
              <div className="flex items-center gap-2.5">
                <Power size={18} className={electronicBillingEnabled ? "text-emerald-400" : "text-stone-500"} />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-white">Habilitar Facturación Electrónica SUNAT</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      electronicBillingEnabled 
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                        : 'bg-stone-800 text-stone-400'
                    }`}>
                      {electronicBillingEnabled ? 'Activo' : 'Desactivado'}
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-400">
                    {electronicBillingEnabled 
                      ? 'Este restaurante puede emitir Boletas y Facturas electrónicas oficiales con validez SUNAT.'
                      : 'Facturación desactivada para este restaurante. Solo podrán emitir notas de venta internas.'}
                  </p>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-4">
                <input
                  type="checkbox"
                  checked={electronicBillingEnabled}
                  onChange={(e) => setElectronicBillingEnabled(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
              </label>
            </div>

            {/* GRID DE 2 COLUMNAS EN DESKTOP (lg:grid-cols-2) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              {/* COLUMNA IZQUIERDA: DATOS FISCALES Y SERIES */}
              <div className="space-y-4">
                {/* SECCIÓN 1: DATOS FISCALES */}
                <div className="p-3.5 sm:p-4 rounded-2xl bg-stone-950/60 border border-stone-800/80 space-y-3">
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
                        className="flex-1 px-3 py-1.5 bg-stone-900 border border-stone-800 rounded-xl text-white font-mono text-sm tracking-wider focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="button"
                        onClick={handleLookupSunat}
                        disabled={isLookingUpSunat || sunatRuc.length !== 11}
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed text-stone-950 font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer text-xs shrink-0"
                      >
                        {isLookingUpSunat ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
                        <span>Consultar SUNAT</span>
                      </button>
                    </div>
                  </div>

                  {/* Razón Social */}
                  <div>
                    <label className="block text-stone-300 font-semibold mb-1">
                      Razón Social (Nombre Legal SUNAT) *
                    </label>
                    <input
                      type="text"
                      value={sunatRazonSocial}
                      onChange={(e) => setSunatRazonSocial(e.target.value)}
                      placeholder="QUE BRAVAZO RESTOBAR S.A.C."
                      className="w-full px-3 py-1.5 bg-stone-900 border border-stone-800 rounded-xl text-white uppercase focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  {/* Nombre Comercial y Domicilio */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-stone-300 font-semibold mb-1">
                        Nombre Comercial (Fantasía)
                      </label>
                      <input
                        type="text"
                        value={sunatNombreComercial}
                        onChange={(e) => setSunatNombreComercial(e.target.value)}
                        placeholder="Que Bravazo! Restobar"
                        className="w-full px-3 py-1.5 bg-stone-900 border border-stone-800 rounded-xl text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-stone-300 font-semibold mb-1">
                        Domicilio Fiscal (Dirección) *
                      </label>
                      <input
                        type="text"
                        value={sunatDireccion}
                        onChange={(e) => setSunatDireccion(e.target.value)}
                        placeholder="Av. Las Camelias 450, Pisco"
                        className="w-full px-3 py-1.5 bg-stone-900 border border-stone-800 rounded-xl text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  {/* Anexo, Ubigeo y Régimen */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-0.5">
                    <div>
                      <label className="block text-stone-300 font-semibold mb-1">
                        Anexo SUNAT *
                      </label>
                      <input
                        type="text"
                        maxLength={4}
                        value={sunatAnexo}
                        onChange={(e) => setSunatAnexo(e.target.value.slice(0, 4))}
                        placeholder="0000"
                        className="w-full px-2.5 py-1.5 bg-stone-900 border border-stone-800 rounded-xl text-white font-mono text-center focus:outline-none focus:border-amber-500"
                      />
                      <p className="text-[9px] text-stone-500 mt-0.5">0000 = Matriz</p>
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
                        placeholder="110301"
                        className="w-full px-2.5 py-1.5 bg-stone-900 border border-stone-800 rounded-xl text-white font-mono text-center focus:outline-none focus:border-amber-500"
                      />
                      <p className="text-[9px] text-stone-500 mt-0.5">Distrital INEI</p>
                    </div>
                    <div>
                      <label className="block text-stone-300 font-semibold mb-1">
                        Régimen *
                      </label>
                      <select
                        value={sunatRegimen}
                        onChange={(e) => setSunatRegimen(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-900 border border-stone-800 rounded-xl text-white focus:outline-none focus:border-amber-500 text-xs"
                      >
                        <option value="mype">MYPE (RMT)</option>
                        <option value="rer">Especial (RER)</option>
                        <option value="general">General (RG)</option>
                        <option value="nrus">Nuevo RUS</option>
                      </select>
                    </div>
                  </div>

                  {/* NOTA INTELIGENTE PARA RUC 10 */}
                  {sunatRuc.startsWith("10") && (
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-300 text-[10px] space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <Info size={12} className="shrink-0 text-amber-400" />
                        <span>Aviso para RUC 10 (Persona Natural con Negocio)</span>
                      </div>
                      <p className="text-stone-400 leading-tight">
                        Si este negocio figura actualmente en el <strong>Nuevo RUS</strong> ante SUNAT, cambiarlo aquí no altera su condición en la base de datos tributaria. Para poder solicitar el <strong>Certificado Digital Tributario (CDT) gratuito</strong> en SUNAT Operaciones en Línea, el contribuyente debe realizar primero su cambio formal al Régimen MYPE Tributario en el portal SOL.
                      </p>
                    </div>
                  )}
                </div>

                {/* SECCIÓN 2: SERIES DE FACTURACIÓN */}
                <div className="p-3.5 sm:p-4 rounded-2xl bg-stone-950/60 border border-stone-800/80 space-y-2.5">
                  <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <FileText size={15} className="text-blue-400" />
                    2. Series de Emisión Oficiales
                  </h3>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-stone-900/80 border border-stone-800 space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-stone-300 font-semibold text-[11px]">Boleta</label>
                        <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-blue-500/10 text-blue-400">Tipo 03</span>
                      </div>
                      <input
                        type="text"
                        maxLength={4}
                        value={serieBoleta}
                        onChange={(e) => setSerieBoleta(e.target.value.toUpperCase().slice(0, 4))}
                        className="w-full px-2 py-1 bg-stone-950 border border-stone-800 rounded-lg text-white font-mono text-center font-bold text-sm focus:border-blue-500 outline-none"
                      />
                      <p className="text-[9px] text-stone-500 text-center">B001</p>
                    </div>

                    <div className="p-2.5 rounded-xl bg-stone-900/80 border border-stone-800 space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-stone-300 font-semibold text-[11px]">Factura</label>
                        <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-emerald-500/10 text-emerald-400">Tipo 01</span>
                      </div>
                      <input
                        type="text"
                        maxLength={4}
                        value={serieFactura}
                        onChange={(e) => setSerieFactura(e.target.value.toUpperCase().slice(0, 4))}
                        className="w-full px-2 py-1 bg-stone-950 border border-stone-800 rounded-lg text-white font-mono text-center font-bold text-sm focus:border-emerald-500 outline-none"
                      />
                      <p className="text-[9px] text-stone-500 text-center">F001</p>
                    </div>

                    <div className="p-2.5 rounded-xl bg-stone-900/80 border border-stone-800 space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-stone-300 font-semibold text-[11px]">Nota Venta</label>
                        <span className="text-[9px] font-mono px-1 py-0.5 rounded bg-stone-700/30 text-stone-400">Ticket</span>
                      </div>
                      <input
                        type="text"
                        maxLength={4}
                        value={serieNotaVenta}
                        onChange={(e) => setSerieNotaVenta(e.target.value.toUpperCase().slice(0, 4))}
                        className="w-full px-2 py-1 bg-stone-950 border border-stone-800 rounded-lg text-white font-mono text-center font-bold text-sm focus:border-amber-500 outline-none"
                      />
                      <p className="text-[9px] text-stone-500 text-center">NV01</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* COLUMNA DERECHA: CONEXIÓN TRIBUTARIA EXCLUYENTE */}
              <div className="space-y-4">
                <div className="p-3.5 sm:p-4 rounded-2xl bg-stone-950/60 border border-stone-800/80 space-y-3">
                  {/* SELECTOR EXCLUYENTE: SUNAT DIRECTO VS PROVEEDOR PSE */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                        <Server size={15} className="text-purple-400" />
                        3. Método de Emisión Tributaria
                      </h3>
                      <span className="text-[10px] text-stone-400 font-mono">Selección Excluyente</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 p-1 bg-stone-900 border border-stone-800 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setConnectionType("direct")}
                        className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                          connectionType === "direct"
                            ? "bg-amber-500 text-stone-950 shadow-md shadow-amber-500/20"
                            : "text-stone-400 hover:text-white"
                        }`}
                      >
                        <ShieldCheck size={14} />
                        <span>SUNAT Directo (SEE)</span>
                        <span className="text-[9px] px-1 py-0.2 rounded bg-stone-950/20 font-black">NATIVO</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setConnectionType("pse")}
                        className={`py-2 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                          connectionType === "pse"
                            ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                            : "text-stone-400 hover:text-white"
                        }`}
                      >
                        <Server size={14} />
                        <span>Proveedor PSE (NubeFact)</span>
                      </button>
                    </div>
                  </div>

                  {/* CASO A: MÉTODO SUNAT DIRECTO (SEE DEL CONTRIBUYENTE) */}
                  {connectionType === "direct" ? (
                    <div className="space-y-3 pt-1">
                      {/* Selector de Modo (3 botones en 1 fila) */}
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setBillingMode("mock")}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition ${
                            billingMode === "mock"
                              ? 'bg-amber-600/15 border-amber-500 text-white font-bold'
                              : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs">Simulador</span>
                            <span className="text-[8px] px-1 py-0.5 rounded bg-amber-500/20 text-amber-300">Pruebas</span>
                          </div>
                          <p className="text-[9px] text-stone-400 font-normal leading-tight">
                            Sin valor fiscal. No requiere certificado.
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setBillingMode("beta")}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition ${
                            billingMode === "beta"
                              ? 'bg-blue-600/15 border-blue-500 text-white font-bold'
                              : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs">Beta SUNAT</span>
                            <span className="text-[8px] px-1 py-0.5 rounded bg-blue-500/20 text-blue-300">Pruebas</span>
                          </div>
                          <p className="text-[9px] text-stone-400 font-normal leading-tight">
                            Servidor e-beta oficial. Homologación.
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setBillingMode("produccion")}
                          className={`p-2.5 rounded-xl border text-left cursor-pointer transition ${
                            billingMode === "produccion"
                              ? 'bg-emerald-600/15 border-emerald-500 text-white font-bold'
                              : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs">Producción</span>
                            <span className="text-[8px] px-1 py-0.5 rounded bg-emerald-500/20 text-emerald-300">Oficial</span>
                          </div>
                          <p className="text-[9px] text-stone-400 font-normal leading-tight">
                            Envío legal directo con validez SUNAT.
                          </p>
                        </button>
                      </div>

                      {/* Si es Beta o Producción, configurar credenciales SOL y Certificado */}
                      {(billingMode === "beta" || billingMode === "produccion") && (
                        <div className="space-y-3 pt-1">
                          {/* Credenciales SOL */}
                          <div className="p-3 rounded-xl bg-stone-900/90 border border-stone-800 space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <KeyRound size={14} className="text-amber-400" />
                                <span className="font-bold text-white text-[11px]">Credenciales SOL del Emisor</span>
                              </div>
                              {billingMode === "beta" && (
                                <span className="text-[9px] text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20">
                                  Beta: MODDATOS / moddatos
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-stone-300 font-semibold text-[11px] mb-1">
                                  Usuario SOL Secundario *
                                </label>
                                <input
                                  type="text"
                                  value={solUser}
                                  onChange={(e) => setSolUser(e.target.value)}
                                  placeholder={billingMode === "beta" ? "MODDATOS" : "FACTURADOR1"}
                                  className="w-full px-2.5 py-1.5 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-xs focus:outline-none focus:border-amber-500"
                                />
                              </div>

                              <div>
                                <label className="block text-stone-300 font-semibold text-[11px] mb-1">
                                  Clave SOL *
                                </label>
                                <div className="relative">
                                  <input
                                    type={showSolPassword ? "text" : "password"}
                                    value={solPassword}
                                    onChange={(e) => setSolPassword(e.target.value)}
                                    placeholder={billingMode === "beta" ? "moddatos" : "••••••••"}
                                    className="w-full pl-2.5 pr-8 py-1.5 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-xs focus:outline-none focus:border-amber-500"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowSolPassword(!showSolPassword)}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white"
                                  >
                                    {showSolPassword ? <EyeOff size={13} /> : <Eye size={13} />}
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Certificado Digital */}
                          <div className="p-3 rounded-xl bg-stone-900/90 border border-stone-800 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <FileCheck size={14} className="text-emerald-400" />
                                <span className="font-bold text-white text-[11px]">Certificado Digital Tributario (.pfx / .pem)</span>
                              </div>
                              {hasCertificate ? (
                                <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                                  <CheckCircle2 size={11} />
                                  Certificado Activo
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[9px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                                  <AlertCircle size={11} />
                                  Falta Certificado
                                </span>
                              )}
                            </div>

                            {certDetails && (
                              <div className="p-2 rounded-xl bg-stone-950 border border-emerald-500/30 text-[10px] text-stone-300 space-y-0.5">
                                <div className="font-semibold text-emerald-400">✅ {certDetails.fileName || "Certificado válido"}</div>
                                {certDetails.subject && <div className="text-stone-400 truncate">Titular: {certDetails.subject}</div>}
                                {certDetails.validTo && (
                                  <div className="text-stone-400">
                                    Válido hasta: {new Date(certDetails.validTo).toLocaleDateString("es-PE")}
                                  </div>
                                )}
                              </div>
                            )}

                            {pfxError && (
                              <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] flex items-center gap-2">
                                <AlertCircle size={13} className="shrink-0" />
                                <span>{pfxError}</span>
                              </div>
                            )}

                            {pfxSuccess && (
                              <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] flex items-center gap-2">
                                <CheckCircle2 size={13} className="shrink-0" />
                                <span>{pfxSuccess}</span>
                              </div>
                            )}

                            {/* Tabs de subida */}
                            <div className="flex items-center gap-1.5 border-b border-stone-800 pb-1.5">
                              <button
                                type="button"
                                onClick={() => setCertTab("pfx")}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition ${
                                  certTab === "pfx"
                                    ? "bg-amber-500 text-stone-950 font-bold"
                                    : "bg-stone-950 text-stone-400 hover:text-white"
                                }`}
                              >
                                Subir .PFX / .P12 (Recomendado)
                              </button>
                              <button
                                type="button"
                                onClick={() => setCertTab("pem")}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition ${
                                  certTab === "pem"
                                    ? "bg-amber-500 text-stone-950 font-bold"
                                    : "bg-stone-950 text-stone-400 hover:text-white"
                                }`}
                              >
                                Pegar / Cargar PEM
                              </button>
                            </div>

                            {certTab === "pfx" ? (
                              <div className="space-y-2 pt-0.5">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <div>
                                    <label className="block text-stone-400 text-[10px] mb-0.5">Archivo .pfx / .p12</label>
                                    <input
                                      type="file"
                                      accept=".pfx,.p12"
                                      onChange={(e) => setPfxFile(e.target.files?.[0] || null)}
                                      className="w-full text-[11px] text-stone-400 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:font-semibold file:bg-stone-800 file:text-white hover:file:bg-stone-700 cursor-pointer bg-stone-950 border border-stone-800 rounded-xl p-1"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-stone-400 text-[10px] mb-0.5">Contraseña del PFX</label>
                                    <div className="flex gap-1.5">
                                      <input
                                        type="password"
                                        value={pfxPassword}
                                        onChange={(e) => setPfxPassword(e.target.value)}
                                        placeholder="Contraseña"
                                        className="flex-1 px-2.5 py-1 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-xs focus:outline-none focus:border-amber-500"
                                      />
                                      <button
                                        type="button"
                                        onClick={handleProcessPfx}
                                        disabled={pfxProcessing || !pfxFile || !pfxPassword}
                                        className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 disabled:cursor-not-allowed text-stone-950 font-bold rounded-xl flex items-center gap-1 transition cursor-pointer text-[10px] shrink-0"
                                      >
                                        {pfxProcessing ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                                        <span>Extraer</span>
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-2 pt-0.5">
                                <div className="grid grid-cols-2 gap-2">
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                      <label className="text-stone-300 font-semibold text-[10px]">Certificado PEM</label>
                                      <label className="text-[9px] text-amber-400 cursor-pointer hover:underline">
                                        Subir .crt
                                        <input
                                          type="file"
                                          accept=".pem,.crt"
                                          onChange={(e) => handlePemFileUpload(e, 'cert')}
                                          className="hidden"
                                        />
                                      </label>
                                    </div>
                                    <textarea
                                      rows={2}
                                      value={certPem}
                                      onChange={(e) => {
                                        setCertPem(e.target.value);
                                        if (keyPem && e.target.value) setHasCertificate(true);
                                      }}
                                      placeholder="-----BEGIN CERTIFICATE-----..."
                                      className="w-full p-1.5 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-[9px] focus:outline-none focus:border-amber-500"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                      <label className="text-stone-300 font-semibold text-[10px]">Clave Privada PEM</label>
                                      <label className="text-[9px] text-amber-400 cursor-pointer hover:underline">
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
                                      rows={2}
                                      value={keyPem}
                                      onChange={(e) => {
                                        setKeyPem(e.target.value);
                                        if (certPem && e.target.value) setHasCertificate(true);
                                      }}
                                      placeholder={keyPem === "********" ? "•••••••• (Guardada)" : "-----BEGIN RSA PRIVATE KEY-----..."}
                                      className="w-full p-1.5 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-[9px] focus:outline-none focus:border-amber-500"
                                    />
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* CASO B: MÉTODO PROVEEDOR PSE EXTERNO (NUBEFACT) */
                    <div className="p-3 rounded-xl bg-stone-900/90 border border-blue-500/30 space-y-3">
                      {/* Banner aclaratorio oficial */}
                      <div className="p-2.5 rounded-xl bg-blue-950/30 border border-blue-500/20 text-blue-300 text-[11px] flex items-start gap-2">
                        <Info size={15} className="shrink-0 mt-0.5 text-blue-400" />
                        <div>
                          <span className="font-bold block">Modo Proveedor Homologado (PSE):</span>
                          NubeFact firma con su propio certificado homologado y envía a SUNAT desde sus servidores. 
                          <strong> No necesitas subir Certificado Digital PFX ni Usuario SOL en Komi.com.</strong>
                        </div>
                      </div>

                      {/* Modo PSE */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setBillingMode("mock")}
                          className={`p-2 rounded-xl border text-left cursor-pointer transition ${
                            billingMode === "mock"
                              ? 'bg-amber-600/15 border-amber-500 text-white font-bold'
                              : 'bg-stone-950 border-stone-800 text-stone-400'
                          }`}
                        >
                          <span className="text-xs block">Simulador PSE</span>
                          <span className="text-[9px] text-stone-400">Pruebas internas</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setBillingMode("produccion")}
                          className={`p-2 rounded-xl border text-left cursor-pointer transition ${
                            billingMode === "produccion"
                              ? 'bg-emerald-600/15 border-emerald-500 text-white font-bold'
                              : 'bg-stone-950 border-stone-800 text-stone-400'
                          }`}
                        >
                          <span className="text-xs block">Producción PSE</span>
                          <span className="text-[9px] text-stone-400">Envío legal vía PSE</span>
                        </button>
                      </div>

                      <div className="space-y-2 pt-1 border-t border-stone-800/80">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-stone-300 font-semibold text-[10px] mb-0.5">
                              Proveedor PSE *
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
                              className="w-full px-2.5 py-1.5 bg-stone-950 border border-stone-800 rounded-xl text-white text-xs outline-none focus:border-blue-500"
                            >
                              <option value="nubefact">NubeFact (PSE)</option>
                              <option value="apisperu">APIsPerú</option>
                              <option value="facturactiva">Facturactiva</option>
                              <option value="custom">Custom REST API</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-stone-300 font-semibold text-[10px] mb-0.5">
                              Token Secreto / Bearer Key *
                            </label>
                            <div className="relative">
                              <input
                                type={showPseToken ? "text" : "password"}
                                value={pseApiToken}
                                onChange={(e) => setPseApiToken(e.target.value)}
                                placeholder="Token secreto PSE"
                                className="w-full pl-2.5 pr-8 py-1.5 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-xs outline-none focus:border-blue-500"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPseToken(!showPseToken)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-white"
                              >
                                {showPseToken ? <EyeOff size={13} /> : <Eye size={13} />}
                              </button>
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="block text-stone-300 font-semibold text-[10px] mb-0.5">
                            URL Endpoint del PSE (INVOICING_API_URL) *
                          </label>
                          <input
                            type="url"
                            value={pseApiUrl}
                            onChange={(e) => setPseApiUrl(e.target.value)}
                            placeholder="https://api.nubefact.com/api/v1/20608945123"
                            className="w-full px-2.5 py-1.5 bg-stone-950 border border-stone-800 rounded-xl text-white font-mono text-xs outline-none focus:border-blue-500"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* BOTONES DE ACCIÓN */}
            <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 pt-2 border-t border-stone-800">
              <button
                type="button"
                onClick={onClose}
                className="w-full sm:w-auto px-4 py-2 rounded-xl text-stone-400 hover:text-white transition cursor-pointer text-center text-xs"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto justify-center px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-stone-950 font-black shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 text-xs"
              >
                {saving ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Guardando Configuración...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck size={15} />
                    <span>Guardar Configuración Fiscal</span>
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
