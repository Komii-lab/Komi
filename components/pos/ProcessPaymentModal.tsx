"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import {
  X,
  Receipt,
  Banknote,
  CreditCard,
  CheckCircle2,
  QrCode,
  Coins,
  Loader2,
  ArrowRight,
  ShieldCheck,
  Smartphone,
  Copy,
  Check,
  Split,
  Layers,
  ArrowLeftRight,
  Search,
  Building2,
  User,
  AlertCircle,
  FileText,
  Lock,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { useDniRucLookup } from "@/hooks/useDniRucLookup";
import ReceiptPrintModal from "@/components/pos/ReceiptPrintModal";
import type { IssuedInvoice } from "@/lib/services/billing.service";
import { PaymentGlobalSettings, DEFAULT_PAYMENT_CONFIG } from "@/types";
import { useAuthStore } from "@/lib/stores/auth";
import { useCashShiftStore } from "@/lib/stores/cash-shift";

export type PaymentMethodType = "Efectivo" | "Yape" | "Plin" | "Tarjeta" | "Transferencia" | "Mixto" | (string & {});
export type SinglePaymentMethod = "Efectivo" | "Yape" | "Plin" | "Tarjeta" | "Transferencia";
export type DocumentType = "NTV" | "BOLETA" | "FACTURA" | "COTIZACIÓN";

export interface ProcessPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  total: number;
  subtotal?: number;
  orderTitle?: string; // Ej: "Mesa 4" o "Venta en Caja"
  customerName?: string;
  hasBillingPermission?: boolean;
  initialCustomerDoc?: {
    type: 'dni' | 'ruc' | 'ninguno';
    number: string;
    name: string;
    address?: string;
  } | null;
  initialDocType?: DocumentType;
  initialPaymentMethod?: PaymentMethodType;
  /** Cuando es true, oculta el selector de método de pago (ya fue elegido en el POS) */
  lockPaymentMethod?: boolean;
  /** Efectivo pre-ingresado en el POS (para pre-cargar el campo de efectivo recibido) */
  initialCashReceived?: number;
  items?: Array<{ name: string; price: number; quantity: number }>;
  onConfirm: (data: {
    paymentMethod: PaymentMethodType;
    docType: DocumentType;
    cashReceived: number;
    vuelto: number;
    referenceCode?: string;
    mixedDetails?: {
      method1: string;
      amount1: number;
      method2: string;
      amount2: number;
    };
    customerDoc?: {
      type: 'dni' | 'ruc' | 'ninguno';
      number: string;
      name: string;
      address?: string;
    };
    issuedInvoice?: IssuedInvoice;
  }) => Promise<void> | void;
  isSubmitting?: boolean;
}

export default function ProcessPaymentModal({
  isOpen,
  onClose,
  total,
  subtotal,
  orderTitle = "Comanda",
  customerName = "Cliente General",
  hasBillingPermission: propHasBillingPermission,
  initialCustomerDoc = null,
  initialDocType = "NTV",
  initialPaymentMethod = "Yape",
  lockPaymentMethod = false,
  initialCashReceived,
  onConfirm,
  isSubmitting = false,
  items = [],
}: ProcessPaymentModalProps) {
  // Estado reactivo de permisos de facturación SUNAT
  const [internalBillingPermission, setInternalBillingPermission] = useState<boolean>(() => {
    if (typeof propHasBillingPermission === "boolean") return propHasBillingPermission;
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("komi_has_billing_permission");
        if (stored !== null) return stored === "true";
      } catch {}
    }
    return false;
  });

  const effectiveBillingPermission = typeof propHasBillingPermission === "boolean"
    ? propHasBillingPermission
    : internalBillingPermission;

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodType>(initialPaymentMethod);
  const { user } = useAuthStore();
  const { isOpen: isCashOpen, fetchShiftStatus } = useCashShiftStore();

  useEffect(() => {
    if (isOpen) {
      const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || '';
      fetchShiftStatus(tenantTarget);
    }
  }, [isOpen, user, fetchShiftStatus]);

  const [docType, setDocType] = useState<DocumentType>(() => {
    if (!effectiveBillingPermission && (initialDocType === "BOLETA" || initialDocType === "FACTURA")) {
      return "NTV";
    }
    return initialDocType;
  });
  const [cashReceived, setCashReceived] = useState<string>("");
  const [referenceCode, setReferenceCode] = useState<string>("");
  const [copiedAmount, setCopiedAmount] = useState(false);

  // Estados de Pago Mixto
  const [mixedMethod1, setMixedMethod1] = useState<SinglePaymentMethod>("Efectivo");
  const [mixedAmount1, setMixedAmount1] = useState<string>("");
  const [mixedMethod2, setMixedMethod2] = useState<SinglePaymentMethod>("Yape");
  const [mixedAmount2, setMixedAmount2] = useState<string>("");
  const [mixedCashReceived, setMixedCashReceived] = useState<string>("");

  // Estados para Identificación de Cliente (DNI / RUC) y Comprobantes
  const [docNumber, setDocNumber] = useState<string>("");
  const [clientDenominacion, setClientDenominacion] = useState<string>("");
  const [clientAddress, setClientAddress] = useState<string>("");
  const [issuedInvoice, setIssuedInvoice] = useState<IssuedInvoice | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isIssuingInvoice, setIsIssuingInvoice] = useState(false);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  // Estado para comprimir o expandir la sección de comprobante y facturación
  const [isDocSectionOpen, setIsDocSectionOpen] = useState<boolean>(false);
  // Referencias para auto-scroll suave hacia los contenedores de efectivo y pago mixto
  const cashSectionRef = useRef<HTMLDivElement>(null);
  const mixedSectionRef = useRef<HTMLDivElement>(null);
  // Contenedor scrolleable propio del modal: el auto-scroll se confina aquí para
  // no mover la página de atrás (eso "bajaba" el modal y sacaba los botones de vista)
  const bodyRef = useRef<HTMLDivElement>(null);

  const scrollToSection = (target: React.RefObject<HTMLDivElement | null>, align: "center" | "start" = "center") => {
    const container = bodyRef.current;
    const el = target.current;
    if (!container || !el) return;
    const containerRect = container.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const currentTop = container.scrollTop;
    const delta = elRect.top - containerRect.top - (align === "center" ? container.clientHeight / 2 - elRect.height / 2 : 16);
    container.scrollTo({ top: Math.max(0, currentTop + delta), behavior: "smooth" });
  };

  // Auto-scroll suave hacia la sección complementaria cuando se selecciona 'Efectivo' o 'Mixto'
  useEffect(() => {
    if (selectedMethod === "Efectivo") {
      const timer = setTimeout(() => {
        scrollToSection(cashSectionRef, "center");
      }, 100);
      return () => clearTimeout(timer);
    }
    if (selectedMethod === "Mixto") {
      const timer = setTimeout(() => {
        scrollToSection(mixedSectionRef, "start");
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [selectedMethod]);

  const { lookup, loading: isLookingUp, error: lookupError, data: lookupData, clear: clearLookup } = useDniRucLookup();

  const tenantTarget = user?.storeSlug || (user as any)?.restaurantId || (user as any)?.accountId || '';

  // Configuración de QR (cargada dinámicamente)
  const [yapeConfig, setYapeConfig] = useState<{ qr_url: string; name: string }>({
    qr_url: "",
    name: "",
  });

  // Configuración de métodos de pago
  const [paymentConfig, setPaymentConfig] = useState<PaymentGlobalSettings>(() => {
    if (typeof window !== "undefined") {
      try {
        const stored =
          (tenantTarget ? localStorage.getItem(`komi_payment_methods_settings_${tenantTarget}`) : null) ||
          localStorage.getItem("komi_payment_methods_settings");
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed && Array.isArray(parsed.methods)) {
            // Asegurar que métodos estándar no se omitan
            const hasTarjeta = parsed.methods.some((m: any) => m.id === "tarjeta" || m.type === "terminal_pos");
            if (!hasTarjeta) {
              parsed.methods.push({
                id: "tarjeta",
                name: "Tarjeta / CULQI",
                type: "terminal_pos",
                enabled: true,
                commission: 4,
                commissionRule: "negocio",
                reportCategory: "tarjeta",
                provider: "Culqi",
                terminalName: "CULQI",
              });
            }
            const hasTrans = parsed.methods.some((m: any) => m.id === "transferencia" || m.name?.toLowerCase().includes("transferencia"));
            if (!hasTrans) {
              parsed.methods.push({
                id: "transferencia",
                name: "Transferencia",
                type: "digital",
                enabled: true,
                commission: 0,
                commissionRule: "negocio",
                reportCategory: "digital",
                phoneOrHolder: "BCP / Interbank",
              });
            }
            return parsed;
          }
        }
      } catch {}
    }
    return DEFAULT_PAYMENT_CONFIG;
  });

  useEffect(() => {
    const handleUpdate = () => {
      try {
        const stored =
          (tenantTarget ? localStorage.getItem(`komi_payment_methods_settings_${tenantTarget}`) : null) ||
          localStorage.getItem("komi_payment_methods_settings");
        if (stored) setPaymentConfig(JSON.parse(stored));
      } catch {}
    };
    window.addEventListener("komi_payment_methods_updated", handleUpdate);

    const headers: Record<string, string> = {};
    if (tenantTarget) headers["x-restaurant-id"] = tenantTarget;
    const qs = tenantTarget ? `&slug=${encodeURIComponent(tenantTarget)}` : "";

    fetch(`/api/admin/settings?key=komi_payment_methods_settings${qs}`, { headers })
      .then((r) => r.json())
      .then((res) => {
        if (res?.value) {
          setPaymentConfig(res.value);
          if (tenantTarget) {
            localStorage.setItem(`komi_payment_methods_settings_${tenantTarget}`, JSON.stringify(res.value));
          }
          localStorage.setItem("komi_payment_methods_settings", JSON.stringify(res.value));
        }
      })
      .catch(() => {});
    return () => window.removeEventListener("komi_payment_methods_updated", handleUpdate);
  }, [tenantTarget]);

  // Cargar y sincronizar permisos de facturación SUNAT
  useEffect(() => {
    if (typeof propHasBillingPermission === "boolean") {
      setInternalBillingPermission(propHasBillingPermission);
      return;
    }

    const fetchBillingStatus = async () => {
      try {
        let slug = "";
        try {
          const storeSettings = localStorage.getItem("komi_store_settings");
          if (storeSettings) {
            const parsed = JSON.parse(storeSettings);
            slug = parsed?.slug || "";
          }
        } catch {}

        const res = await fetch(`/api/admin/modules/status${slug ? `?slug=${encodeURIComponent(slug)}` : ""}`);
        const data = await res.json();
        if (data.ok && typeof data.has_billing_permission === "boolean") {
          setInternalBillingPermission(data.has_billing_permission);
          localStorage.setItem("komi_has_billing_permission", String(data.has_billing_permission));
          if (!data.has_billing_permission) {
            setDocType((prev) => (prev === "BOLETA" || prev === "FACTURA" ? "NTV" : prev));
          }
        }
      } catch {}
    };

    fetchBillingStatus();

    const handleSync = () => fetchBillingStatus();
    window.addEventListener("komi_store_settings_updated", handleSync);
    const handleStorage = (e: StorageEvent) => {
      if (e.key === "komi_modules_updated_at" || e.key === "komi_has_billing_permission") {
        fetchBillingStatus();
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("komi_store_settings_updated", handleSync);
      window.removeEventListener("storage", handleStorage);
    };
  }, [propHasBillingPermission]);

  // Resetear error de facturación cuando cambia el modal o el tipo de comprobante
  useEffect(() => {
    setInvoiceError(null);
  }, [isOpen, docType]);

  // Si la facturación SUNAT se desactiva, forzar NTV
  useEffect(() => {
    if (!effectiveBillingPermission && (docType === "BOLETA" || docType === "FACTURA")) {
      setDocType("NTV");
    }
  }, [effectiveBillingPermission, docType]);

  useEffect(() => {
    if (isOpen) {
      setInvoiceError(null);
      setSelectedMethod(initialPaymentMethod);
      const initialDoc = !effectiveBillingPermission && (initialDocType === "BOLETA" || initialDocType === "FACTURA")
        ? "NTV"
        : initialDocType;
      setDocType(initialDoc);
      setCashReceived(initialCashReceived !== undefined && initialCashReceived > 0 ? initialCashReceived.toFixed(2) : "");
      setReferenceCode("");
      if (initialCustomerDoc && initialCustomerDoc.number) {
        setDocNumber(initialCustomerDoc.number);
        setClientDenominacion(initialCustomerDoc.name || customerName);
        setClientAddress(initialCustomerDoc.address || "");
      } else {
        setDocNumber("");
        setClientDenominacion(customerName && customerName !== "Cliente General" ? customerName : "");
        setClientAddress("");
      }
      // Por defecto colapsado para agilizar el cobro directo en móvil/tablet/desktop, salvo que sea Factura con RUC
      setIsDocSectionOpen(initialDoc === "FACTURA");
      setIssuedInvoice(null);
      setIsReceiptModalOpen(false);
      clearLookup();

      // Inicializar split 50/50 por defecto para Mixto
      const half1 = Math.round((total / 2) * 100) / 100;
      const half2 = Math.round((total - half1) * 100) / 100;
      setMixedMethod1("Efectivo");
      setMixedAmount1(half1.toFixed(2));
      setMixedMethod2("Yape");
      setMixedAmount2(half2.toFixed(2));
      setMixedCashReceived(half1.toFixed(2));

      const yapeQs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : "";
      const yapeHeaders: Record<string, string> = tenantTarget ? { "x-restaurant-id": tenantTarget } : {};
      fetch(`/api/admin/yape-config${yapeQs}`, { headers: yapeHeaders })
        .then((r) => r.json())
        .then((res) => {
          if (res?.value) {
            setYapeConfig({
              qr_url: res.value.qr_url || "",
              name: res.value.name || user?.restaurantName || "",
            });
          }
        })
        .catch(() => {});
    }
  }, [isOpen, initialDocType, initialPaymentMethod, total, customerName, clearLookup]);

  const handleLookup = async () => {
    if (!docNumber.trim()) return;
    const type = docType === "FACTURA" ? "ruc" : "dni";
    const res = await lookup(type, docNumber);
    if (res) {
      setClientDenominacion(res.name);
      if (res.address) setClientAddress(res.address);
    }
  };

  if (!isOpen) return null;

  const isCashProvided = cashReceived.trim() !== "";
  const cashNum = parseFloat(cashReceived) || 0;
  const vuelto = selectedMethod === "Efectivo" && cashNum >= total ? Math.max(0, cashNum - total) : 0;
  const isCashInsufficient = selectedMethod === "Efectivo" && (!isCashProvided || cashNum < total);

  // Cálculos para Pago Mixto
  const mixedNum1 = parseFloat(mixedAmount1) || 0;
  const mixedNum2 = parseFloat(mixedAmount2) || 0;
  const mixedSum = Math.round((mixedNum1 + mixedNum2) * 100) / 100;
  const mixedDifference = Math.round((total - mixedSum) * 100) / 100;
  const isMixedMismatch = Math.abs(mixedDifference) > 0.05;

  // Vuelto en efectivo para pago mixto si alguno de los 2 es efectivo
  const isMixedCash1 = mixedMethod1 === "Efectivo";
  const isMixedCash2 = mixedMethod2 === "Efectivo";
  const hasCashInMixed = isMixedCash1 || isMixedCash2;
  const mixedCashRequired = isMixedCash1 ? mixedNum1 : isMixedCash2 ? mixedNum2 : 0;
  const mixedCashGiven = parseFloat(mixedCashReceived) || 0;
  const mixedCashVuelto = Math.max(0, mixedCashGiven - mixedCashRequired);
  const isMixedCashInsufficient = hasCashInMixed && mixedCashGiven < mixedCashRequired;

  const handleCopyAmount = () => {
    navigator.clipboard.writeText(total.toFixed(2));
    setCopiedAmount(true);
    setTimeout(() => setCopiedAmount(false), 2000);
  };

  const handleQuickCash = (amount: number) => {
    setCashReceived(amount.toFixed(2));
  };

  const handleMixedAmount1Change = (val: string) => {
    setMixedAmount1(val);
    const num = parseFloat(val);
    if (!isNaN(num)) {
      const rest = Math.max(0, Math.round((total - num) * 100) / 100);
      setMixedAmount2(rest.toFixed(2));
      if (mixedMethod1 === "Efectivo") {
        setMixedCashReceived(num.toFixed(2));
      }
    }
  };

  const handleMixedAmount2Change = (val: string) => {
    setMixedAmount2(val);
    const num = parseFloat(val);
    if (!isNaN(num)) {
      const rest = Math.max(0, Math.round((total - num) * 100) / 100);
      setMixedAmount1(rest.toFixed(2));
      if (mixedMethod2 === "Efectivo") {
        setMixedCashReceived(num.toFixed(2));
      }
    }
  };

  const handleSplit5050 = () => {
    const half1 = Math.round((total / 2) * 100) / 100;
    const half2 = Math.round((total - half1) * 100) / 100;
    setMixedAmount1(half1.toFixed(2));
    setMixedAmount2(half2.toFixed(2));
    if (mixedMethod1 === "Efectivo") setMixedCashReceived(half1.toFixed(2));
    if (mixedMethod2 === "Efectivo") setMixedCashReceived(half2.toFixed(2));
  };

  const handleSubmit = async () => {
    setInvoiceError(null);
    let mixedData = undefined;
    let finalCashReceived = cashNum;
    let finalVuelto = vuelto;

    if (selectedMethod === "Mixto") {
      mixedData = {
        method1: mixedMethod1,
        amount1: mixedNum1,
        method2: mixedMethod2,
        amount2: mixedNum2,
      };
      if (hasCashInMixed) {
        finalCashReceived = mixedCashGiven;
        finalVuelto = mixedCashVuelto;
      } else {
        finalCashReceived = total;
        finalVuelto = 0;
      }
    }

    const mixedSummaryStr = selectedMethod === "Mixto"
      ? `Mixto: ${mixedMethod1} (S/ ${mixedNum1.toFixed(2)}) + ${mixedMethod2} (S/ ${mixedNum2.toFixed(2)})`
      : "";

    const finalReference = selectedMethod === "Mixto"
      ? [mixedSummaryStr, referenceCode.trim()].filter(Boolean).join(" | ")
      : referenceCode.trim() || undefined;

    let issuedInvoiceData: IssuedInvoice | undefined = undefined;

    const finalDocTypeToSend: DocumentType = !effectiveBillingPermission
      ? "NTV"
      : docType;

    // Emisión del Comprobante Electrónico SUNAT solo si el módulo está habilitado y es BOLETA o FACTURA
    if (effectiveBillingPermission && (finalDocTypeToSend === "BOLETA" || finalDocTypeToSend === "FACTURA")) {
      try {
        setIsIssuingInvoice(true);
        const invoicePayload = {
          docType: finalDocTypeToSend,
          items: items && items.length > 0 ? items : [{ name: orderTitle || "Consumo en Restaurante", price: total, quantity: 1 }],
          customer: {
            tipoDoc: finalDocTypeToSend === "FACTURA" ? ("ruc" as const) : docNumber.trim() ? ("dni" as const) : ("ninguno" as const),
            numDoc: docNumber.trim(),
            denominacion: clientDenominacion.trim() || customerName || "Cliente General",
            direccion: clientAddress.trim(),
          },
          paymentMethod: selectedMethod,
          orderTitle,
        };

        const invoiceQs = tenantTarget ? `?slug=${encodeURIComponent(tenantTarget)}` : "";
        const res = await fetch(`/api/invoices/issue${invoiceQs}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(tenantTarget ? { "x-restaurant-id": tenantTarget } : {}),
          },
          body: JSON.stringify(invoicePayload),
        });

        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.success || !json?.data) {
          const errMsg =
            (typeof json?.error === "string" && json.error.trim()) ||
            "No se pudo emitir el comprobante SUNAT. Verifica los datos del cliente o intenta nuevamente.";
          setInvoiceError(errMsg);
          return;
        }

        issuedInvoiceData = json.data;
        setIssuedInvoice(json.data);
        setIsReceiptModalOpen(true);
      } catch (e) {
        console.error("Error al emitir comprobante SUNAT:", e);
        const errMsg =
          e instanceof Error && e.message
            ? e.message
            : "No se pudo emitir el comprobante SUNAT. Verifica los datos del cliente o intenta nuevamente.";
        setInvoiceError(errMsg);
        return;
      } finally {
        setIsIssuingInvoice(false);
      }
    }

    await onConfirm({
      paymentMethod: selectedMethod,
      docType: finalDocTypeToSend,
      cashReceived: selectedMethod === "Efectivo" ? cashNum : finalCashReceived,
      vuelto: selectedMethod === "Efectivo" ? vuelto : finalVuelto,
      referenceCode: finalReference,
      mixedDetails: mixedData,
      customerDoc: {
        type: finalDocTypeToSend === "FACTURA" ? "ruc" : finalDocTypeToSend === "BOLETA" && docNumber.trim() ? "dni" : "ninguno",
        number: docNumber.trim(),
        name: clientDenominacion.trim() || customerName || "Cliente General",
        address: clientAddress.trim(),
      },
      issuedInvoice: issuedInvoiceData,
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-5 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[92dvh] flex flex-col bg-stone-900 border border-stone-800 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden text-stone-100 pb-[env(safe-area-inset-bottom)] sm:pb-0">
        {/* ======================================================== */}
        {/* HEADER DEL MODAL */}
        {/* ======================================================== */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-800/80 bg-stone-950/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shadow-md shadow-amber-500/10">
              <Receipt size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-white tracking-tight">
                  Procesar Venta & Cobro
                </h2>
                {isCashOpen ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
                    Caja Activa
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-[10px] font-bold text-rose-400 uppercase tracking-wider">
                    Caja Cerrada
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-400">
                {orderTitle} {customerName ? `• ${customerName}` : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 border border-transparent hover:border-stone-700 transition-all cursor-pointer"
            title="Cerrar modal"
          >
            <X size={20} />
          </button>
        </div>

        {/* ======================================================== */}
        {/* CUERPO DEL MODAL (2 COLUMNAS EN DESKTOP) */}
        {/* ======================================================== */}
        <div ref={bodyRef} className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* ---------------------------------------------------- */}
          {/* COLUMNA IZQUIERDA (7 cols): Resumen + Comprobante + Métodos */}
          {/* ---------------------------------------------------- */}
          <div className="lg:col-span-7 space-y-5">
            {!isCashOpen && (
              <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center gap-3 text-rose-300 text-xs">
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                <div className="flex-1">
                  <p className="font-bold">Caja Cerrada</p>
                  <p className="text-[11px] text-rose-300/80 mt-0.5">
                    No puedes confirmar ventas ni cobros mientras no exista un turno de caja activo.
                  </p>
                </div>
              </div>
            )}

            {invoiceError && (
              <div
                role="alert"
                className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-start gap-3 text-rose-300 text-xs"
              >
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-rose-200">Error al emitir comprobante SUNAT</p>
                  <p className="text-[11px] text-rose-300/90 mt-0.5 break-words">{invoiceError}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setInvoiceError(null)}
                  className="p-1 rounded-lg text-rose-300/80 hover:text-white hover:bg-rose-500/20 transition-colors cursor-pointer shrink-0"
                  aria-label="Cerrar mensaje de error"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Total Hero Banner */}
            <div className="bg-gradient-to-br from-stone-950 via-stone-950 to-stone-900 border border-stone-800 p-4 sm:p-5 rounded-2xl flex items-center justify-between shadow-inner">
              <div>
                <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                  Total a Cobrar
                </span>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-3xl sm:text-4xl font-black text-amber-400 font-mono tracking-tight">
                    S/ {total.toFixed(2)}
                  </span>
                  {subtotal && subtotal !== total && (
                    <span className="text-xs text-stone-500 line-through font-mono">
                      S/ {subtotal.toFixed(2)}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyAmount}
                className="px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 border border-stone-800 text-stone-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Copiar monto"
              >
                {copiedAmount ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                <span>{copiedAmount ? "Copiado" : "Copiar Monto"}</span>
              </button>
            </div>

            {/* Sección de Comprobante y Facturación (Comprimible / Acordeón) */}
            <div className="bg-stone-950/70 border border-stone-800/90 rounded-2xl overflow-hidden shadow-inner transition-all">
              {/* Barra de Cabecera Comprimible (Clic para abrir o cerrar) */}
              <button
                type="button"
                onClick={() => setIsDocSectionOpen((prev) => !prev)}
                className="w-full p-3 sm:p-3.5 flex items-center justify-between gap-3 text-left hover:bg-stone-900/50 transition-colors cursor-pointer group"
                title={isDocSectionOpen ? "Comprimir sección de comprobante" : "Desplegar tipo de comprobante y datos"}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                      docType === "FACTURA"
                        ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                        : docType === "BOLETA"
                        ? "bg-sky-500/15 text-sky-400 border-sky-500/30"
                        : "bg-amber-500/15 text-amber-400 border-amber-500/30"
                    }`}
                  >
                    {docType === "FACTURA" ? (
                      <Building2 className="w-4 h-4" />
                    ) : docType === "BOLETA" ? (
                      <User className="w-4 h-4" />
                    ) : (
                      <FileText className="w-4 h-4" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">
                        Comprobante:
                      </span>
                      <span
                        className={`text-xs font-black uppercase ${
                          docType === "FACTURA"
                            ? "text-emerald-400"
                            : docType === "BOLETA"
                            ? "text-sky-400"
                            : "text-amber-400"
                        }`}
                      >
                        {docType === "FACTURA"
                          ? "Factura Electrónica"
                          : docType === "BOLETA"
                          ? "Boleta Electrónica"
                          : "Nota de Venta"}
                      </span>

                      {!effectiveBillingPermission && (
                        <span className="text-[9px] bg-stone-800 text-stone-400 border border-stone-700 px-1.5 py-0.5 rounded-full font-semibold">
                          Sin SUNAT
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-stone-400 truncate mt-0.5">
                      {clientDenominacion.trim()
                        ? `Cliente: ${clientDenominacion.trim()}${docNumber ? ` (${docNumber})` : ""}`
                        : !effectiveBillingPermission
                        ? "Control interno de caja (Sin valor tributario)"
                        : docType === "NTV"
                        ? "Cobro interno (Sin IGV)"
                        : "Comprobante electrónico SUNAT"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-semibold text-stone-400 group-hover:text-stone-200 transition-colors hidden sm:inline">
                    {isDocSectionOpen ? "Comprimir" : "Cambiar / Datos"}
                  </span>
                  <div className="w-7 h-7 rounded-lg bg-stone-900 border border-stone-800 flex items-center justify-center text-stone-400 group-hover:text-stone-200 group-hover:border-stone-700 transition-colors">
                    {isDocSectionOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </div>
                </div>
              </button>

              {/* Contenido Desplegable */}
              {isDocSectionOpen && (
                <div className="p-3.5 sm:p-4 pt-1 sm:pt-2 border-t border-stone-800/80 space-y-3.5 animate-in fade-in duration-150">
                  {/* Selector de Comprobante (Botones) */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-[11px] font-bold text-stone-400 uppercase tracking-wider">
                        Selecciona Documento
                      </label>
                      {!effectiveBillingPermission && (
                        <span className="text-[10px] text-amber-400 font-bold flex items-center gap-1 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">
                          <Lock size={10} /> SUNAT Inactiva
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(["BOLETA", "FACTURA", "NTV"] as DocumentType[]).map((doc) => {
                        const active = docType === doc;
                        const isBlocked = !effectiveBillingPermission && (doc === "BOLETA" || doc === "FACTURA");

                        return (
                          <button
                            key={doc}
                            type="button"
                            disabled={isBlocked}
                            onClick={() => {
                              if (!isBlocked) setDocType(doc);
                            }}
                            title={
                              isBlocked
                                ? "Módulo de Facturación SUNAT no habilitado en tu cuenta"
                                : `Emitir ${doc === "NTV" ? "Nota de Venta" : doc}`
                            }
                            className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition-all flex flex-col items-center justify-center gap-0.5 relative ${
                              isBlocked
                                ? "opacity-35 cursor-not-allowed bg-stone-950/40 text-stone-500 border-stone-800/80"
                                : active
                                ? doc === "BOLETA"
                                  ? "bg-sky-500/20 text-sky-400 border-sky-500/50 shadow-md shadow-sky-500/10 font-extrabold cursor-pointer"
                                  : doc === "FACTURA"
                                  ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/50 shadow-md shadow-emerald-500/10 font-extrabold cursor-pointer"
                                  : "bg-amber-500/20 text-amber-400 border-amber-500/50 shadow-md shadow-amber-500/10 font-extrabold cursor-pointer"
                                : "bg-stone-900/80 text-stone-400 border-stone-800 hover:border-stone-700 hover:text-white cursor-pointer"
                            }`}
                          >
                            <span className="flex items-center gap-1">
                              {isBlocked && <Lock size={11} className="text-stone-500" />}
                              {doc === "NTV" ? "Nota Venta" : doc === "BOLETA" ? "Boleta" : "Factura"}
                            </span>
                            <span className="text-[10px] font-normal opacity-70">
                              {isBlocked ? "Requiere SUNAT" : doc === "NTV" ? "Sin IGV" : "SUNAT"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {!effectiveBillingPermission && (
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center gap-2 text-xs text-amber-300/90">
                      <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span>
                        Facturación electrónica SUNAT desactivada para este negocio. Cobros registrados como Notas de Venta internas.
                      </span>
                    </div>
                  )}

                  {/* Campos de Cliente: Si es FACTURA o BOLETA con facturación habilitada */}
                  {effectiveBillingPermission && docType !== "NTV" && docType !== "COTIZACIÓN" ? (
                    <div className="space-y-2.5">
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <input
                            type="text"
                            maxLength={docType === "FACTURA" ? 11 : 8}
                            value={docNumber}
                            onChange={(e) => setDocNumber(e.target.value.replace(/\D/g, ""))}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleLookup();
                              }
                            }}
                            placeholder={docType === "FACTURA" ? "Ingresa RUC (11 dígitos)..." : "Ingresa DNI (8 dígitos)..."}
                            className="w-full bg-stone-900 border border-stone-700 focus:border-orange-500 text-white text-base sm:text-xs px-3 py-2.5 rounded-xl outline-none font-mono"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleLookup}
                          disabled={isLookingUp || (docType === "FACTURA" ? docNumber.length !== 11 : docNumber.length !== 8)}
                          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
                        >
                          {isLookingUp ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                          <span>{docType === "FACTURA" ? "Buscar RUC" : "Buscar DNI"}</span>
                        </button>
                      </div>

                      {lookupError && (
                        <p className="text-[11px] text-red-400 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>{lookupError}</span>
                        </p>
                      )}

                      {lookupData && (
                        <div className="flex items-center gap-2 text-[10px] flex-wrap">
                          {lookupData.isMock ? (
                            <span className="bg-amber-500/15 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded font-bold">
                              ● Modo Simulador
                            </span>
                          ) : (
                            <span className="bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded font-bold">
                              ✓ Padrón Oficial Verificado
                            </span>
                          )}
                          {lookupData.estado && (
                            <span className="bg-emerald-500/15 text-emerald-400 px-2 py-0.5 rounded font-bold">
                              {lookupData.estado}
                            </span>
                          )}
                          {lookupData.condicion && (
                            <span className="bg-amber-500/15 text-amber-400 border border-amber-500/25 px-2 py-0.5 rounded font-bold">
                              {lookupData.condicion}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="space-y-2 pt-0.5">
                        <input
                          type="text"
                          value={clientDenominacion}
                          onChange={(e) => setClientDenominacion(e.target.value)}
                          placeholder={docType === "FACTURA" ? "Razón Social de la empresa *" : "Nombres y Apellidos del cliente"}
                          className="w-full bg-stone-900 border border-stone-800 focus:border-stone-700 text-white text-base sm:text-xs px-3 py-2 rounded-xl outline-none"
                        />
                        {docType === "FACTURA" && (
                          <input
                            type="text"
                            value={clientAddress}
                            onChange={(e) => setClientAddress(e.target.value)}
                            placeholder="Dirección Fiscal (opcional)"
                            className="w-full bg-stone-900 border border-stone-800 focus:border-stone-700 text-white text-base sm:text-xs px-3 py-2 rounded-xl outline-none"
                          />
                        )}
                      </div>

                      {docType === "BOLETA" && total > 700 && !docNumber.trim() && (
                        <p className="text-[10px] text-amber-400/90 flex items-center gap-1 font-medium bg-amber-500/10 border border-amber-500/20 p-2 rounded-lg">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>Normativa SUNAT: Ventas mayores a S/ 700.00 requieren DNI obligatorio.</span>
                        </p>
                      )}
                    </div>
                  ) : (
                    /* Para NOTA DE VENTA */
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        value={clientDenominacion}
                        onChange={(e) => setClientDenominacion(e.target.value)}
                        placeholder="Nombre del cliente o referencia (ej: Mesa 4 / Juan Pérez)"
                        className="w-full bg-stone-900 border border-stone-800 focus:border-stone-700 text-white text-xs px-3 py-2 rounded-xl outline-none"
                      />
                      <p className="text-[10px] text-stone-500">
                        Comprobante interno para control administrativo y de caja (No va a SUNAT).
                      </p>
                    </div>
                  )}

                  {/* Desglose Tributario */}
                  {effectiveBillingPermission && (docType === "BOLETA" || docType === "FACTURA") ? (
                    <div className="flex items-center justify-between text-[11px] pt-2 border-t border-stone-800/80 text-stone-400 font-mono">
                      <span>Base Imponible: S/ {(total / 1.18).toFixed(2)}</span>
                      <span>I.G.V. (18%): S/ {(total - total / 1.18).toFixed(2)}</span>
                      <span className="font-bold text-amber-400">Total: S/ {total.toFixed(2)}</span>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-[11px] pt-2 border-t border-stone-800/80 text-stone-400 font-mono">
                      <span className="text-stone-400 font-semibold">Comprobante Interno (Sin IGV)</span>
                      <span className="text-stone-500">I.G.V. (0%): No aplica</span>
                      <span className="font-bold text-amber-400">Total a Cobrar: S/ {total.toFixed(2)}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Selector de Métodos de Pago con Logos Oficiales */}
            {lockPaymentMethod ? (
              /* Modo bloqueado: el método ya fue elegido en el POS */
              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-stone-950/70 border border-stone-800">
                <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                  <CheckCircle2 size={16} />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">Método de Pago Seleccionado</p>
                  <p className="text-sm font-black text-white">{selectedMethod}</p>
                </div>
                <span className="ml-auto text-[10px] text-stone-500 italic">Elegido en el POS</span>
              </div>
            ) : (
            <div>
              <label className="block text-xs font-bold text-stone-300 uppercase tracking-wider mb-2">
                Método de Pago
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {/* 1. YAPE (Logo Oficial) */}
                {paymentConfig.methods.find((m) => m.id === "yape")?.enabled !== false && (
                  <button
                    type="button"
                    onClick={() => setSelectedMethod("Yape")}
                    className={`relative p-3 rounded-2xl border transition-all flex items-center gap-3 text-left cursor-pointer group ${
                      selectedMethod === "Yape"
                        ? "bg-purple-950/40 border-purple-500 text-white shadow-lg shadow-purple-500/15 ring-1 ring-purple-500/50"
                        : "bg-stone-950/70 border-stone-800 text-stone-300 hover:border-stone-700 hover:bg-stone-900"
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#742284] flex items-center justify-center p-1 shrink-0 shadow-md shadow-purple-950/50">
                      <Image
                        src="/icono-yape.png"
                        alt="Logo Oficial Yape"
                        width={36}
                        height={36}
                        className="object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-black tracking-tight text-white flex items-center gap-1.5">
                        <span>Yape</span>
                        {selectedMethod === "Yape" && (
                          <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
                        )}
                      </h4>
                      <p className="text-[10px] text-purple-300/80 font-medium truncate">QR Digital</p>
                    </div>
                  </button>
                )}

                {/* 2. PLIN (Logo Oficial) */}
                {paymentConfig.methods.find((m) => m.id === "plin")?.enabled !== false && (
                  <button
                    type="button"
                    onClick={() => setSelectedMethod("Plin")}
                    className={`relative p-3 rounded-2xl border transition-all flex items-center gap-3 text-left cursor-pointer group ${
                      selectedMethod === "Plin"
                        ? "bg-cyan-950/40 border-cyan-500 text-white shadow-lg shadow-cyan-500/15 ring-1 ring-cyan-500/50"
                        : "bg-stone-950/70 border-stone-800 text-stone-300 hover:border-stone-700 hover:bg-stone-900"
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#00D0B7] flex items-center justify-center p-1 shrink-0 shadow-md shadow-cyan-950/50">
                      <Image
                        src="/icono-plin.png"
                        alt="Logo Oficial Plin"
                        width={36}
                        height={36}
                        className="object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-black tracking-tight text-white flex items-center gap-1.5">
                        <span>Plin</span>
                        {selectedMethod === "Plin" && (
                          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                        )}
                      </h4>
                      <p className="text-[10px] text-cyan-300/80 font-medium truncate">QR Digital</p>
                    </div>
                  </button>
                )}

                {/* 3. EFECTIVO */}
                {paymentConfig.methods.find((m) => m.id === "efectivo")?.enabled !== false && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMethod("Efectivo");
                      setTimeout(() => {
                        scrollToSection(cashSectionRef, "center");
                      }, 60);
                    }}
                    className={`relative p-3 rounded-2xl border transition-all flex items-center gap-3 text-left cursor-pointer group ${
                      selectedMethod === "Efectivo"
                        ? "bg-emerald-950/40 border-emerald-500 text-white shadow-lg shadow-emerald-500/15 ring-1 ring-emerald-500/50"
                        : "bg-stone-950/70 border-stone-800 text-stone-300 hover:border-stone-700 hover:bg-stone-900"
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                      <Banknote size={20} />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-black tracking-tight text-white flex items-center gap-1.5">
                        <span>Efectivo</span>
                        {selectedMethod === "Efectivo" && (
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        )}
                      </h4>
                      <p className="text-[10px] text-emerald-300/80 font-medium truncate">Calcula vuelto</p>
                    </div>
                  </button>
                )}

                {/* 4. TARJETA / POS */}
                {paymentConfig.methods.find((m) => m.type === "terminal_pos" || m.id === "tarjeta" || m.name?.toLowerCase().includes("tarjeta") || m.name?.toLowerCase().includes("culqi"))?.enabled !== false && (
                  <button
                    type="button"
                    onClick={() => setSelectedMethod("Tarjeta")}
                    className={`relative p-3 rounded-2xl border transition-all flex items-center gap-3 text-left cursor-pointer group ${
                      selectedMethod === "Tarjeta"
                        ? "bg-purple-950/40 border-purple-500 text-white shadow-lg shadow-purple-500/15 ring-1 ring-purple-500/50"
                        : "bg-stone-950/70 border-stone-800 text-stone-300 hover:border-stone-700 hover:bg-stone-900"
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-500/30 text-purple-400 flex items-center justify-center shrink-0">
                      <CreditCard size={20} />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-black tracking-tight text-white flex items-center gap-1.5">
                        <span>Tarjeta</span>
                        {selectedMethod === "Tarjeta" && (
                          <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
                        )}
                      </h4>
                      <p className="text-[10px] text-purple-300/80 font-medium truncate">POS / CULQI</p>
                    </div>
                  </button>
                )}

                {/* 5. TRANSFERENCIA BANCARIA */}
                {paymentConfig.methods.find((m) => m.id === "transferencia" || m.name.toLowerCase().includes("transferencia"))?.enabled !== false && (
                  <button
                    type="button"
                    onClick={() => setSelectedMethod("Transferencia")}
                    className={`relative p-3 rounded-2xl border transition-all flex items-center gap-3 text-left cursor-pointer group ${
                      selectedMethod === "Transferencia"
                        ? "bg-amber-950/40 border-amber-500 text-white shadow-lg shadow-amber-500/15 ring-1 ring-amber-500/50"
                        : "bg-stone-950/70 border-stone-800 text-stone-300 hover:border-stone-700 hover:bg-stone-900"
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                      <ArrowLeftRight size={20} />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-black tracking-tight text-white flex items-center gap-1.5">
                        <span>Transferencia</span>
                        {selectedMethod === "Transferencia" && (
                          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                        )}
                      </h4>
                      <p className="text-[10px] text-amber-300/80 font-medium truncate">
                        {paymentConfig.methods.find((m) => m.id === "transferencia")?.phoneOrHolder || "BCP / Interbank / BBVA"}
                      </p>
                    </div>
                  </button>
                )}

                {/* 6. MIXTO */}
                {paymentConfig.allowMixed && paymentConfig.methods.find((m) => m.id === "mixto")?.enabled !== false && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMethod("Mixto");
                      setTimeout(() => {
                        scrollToSection(mixedSectionRef, "start");
                      }, 60);
                    }}
                    className={`relative p-3 rounded-2xl border transition-all flex items-center gap-3 text-left cursor-pointer group ${
                      selectedMethod === "Mixto"
                        ? "bg-amber-950/40 border-amber-500 text-white shadow-lg shadow-amber-500/15 ring-1 ring-amber-500/50"
                        : "bg-stone-950/70 border-stone-800 text-stone-300 hover:border-stone-700 hover:bg-stone-900"
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                      <Coins size={20} />
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-black tracking-tight text-white flex items-center gap-1.5">
                        <span>Pago Mixto</span>
                        {selectedMethod === "Mixto" && (
                          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                        )}
                      </h4>
                      <p className="text-[10px] text-amber-300/80 font-medium truncate">Parte Efectivo + Digital</p>
                    </div>
                  </button>
                )}
              </div>
            </div>
            )}


            {/* Inputs complementarios según método */}
            {selectedMethod === "Efectivo" && (
              <div ref={cashSectionRef} className="p-4 rounded-2xl bg-stone-950 border border-stone-800 space-y-3 scroll-mt-6 transition-all">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-stone-300">
                    Monto Recibido en Efectivo:
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 font-mono text-xs">
                      S/
                    </span>
                    <input
                      type="number"
                      step="0.50"
                      min="0"
                      value={cashReceived}
                      onChange={(e) => setCashReceived(e.target.value)}
                      onFocus={(e) => {
                        if (cashReceived === total.toFixed(2) || cashReceived === "0" || cashReceived === "0.00") {
                          setCashReceived("");
                        } else {
                          e.target.select();
                        }
                      }}
                      onClick={() => {
                        if (cashReceived === total.toFixed(2)) {
                          setCashReceived("");
                        }
                      }}
                      placeholder="0.00"
                      className="w-32 pl-8 pr-3 py-2 bg-stone-900 border border-stone-700 rounded-xl text-white font-mono text-base sm:text-sm font-bold text-right focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                {/* Botones rápidos de denominación */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] text-stone-400 mr-1">Rápido:</span>
                  <button
                    type="button"
                    onClick={() => handleQuickCash(total)}
                    className="px-2.5 py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold cursor-pointer border border-stone-700"
                  >
                    Exacto
                  </button>
                  {[10, 20, 50, 100, 200]
                    .filter((bill) => bill >= total || bill === 10)
                    .slice(0, 4)
                    .map((bill) => (
                      <button
                        key={bill}
                        type="button"
                        onClick={() => handleQuickCash(bill)}
                        className="px-2.5 py-1 rounded-lg bg-stone-900 hover:bg-stone-800 text-amber-400 text-xs font-mono font-semibold cursor-pointer border border-stone-800 hover:border-stone-700"
                      >
                        S/{bill}
                      </button>
                    ))}
                </div>

                {/* Vuelto */}
                <div className="pt-2 border-t border-stone-800/80 flex items-center justify-between">
                  <span className="text-xs font-semibold text-stone-400">Vuelto a entregar:</span>
                  <span
                    className={`text-base font-black font-mono ${
                      isCashInsufficient ? "text-rose-400" : "text-emerald-400"
                    }`}
                  >
                    {isCashInsufficient
                      ? (!isCashProvided ? "Ingresa efectivo" : `Faltan S/ ${(total - cashNum).toFixed(2)}`)
                      : `S/ ${vuelto.toFixed(2)}`}
                  </span>
                </div>
              </div>
            )}

            {/* PAGO MIXTO: SELECCIÓN DE 2 MÉTODOS Y MONTOS */}
            {selectedMethod === "Mixto" && (
              <div ref={mixedSectionRef} className="p-4 rounded-2xl bg-stone-950 border border-amber-500/30 space-y-4 shadow-lg scroll-mt-6 transition-all">
                <div className="flex items-center justify-between pb-2 border-b border-stone-800">
                  <div className="flex items-center gap-2">
                    <Split size={16} className="text-amber-400" />
                    <span className="text-xs font-black text-white uppercase tracking-wider">
                      Dividir Cuenta en 2 Formas de Pago
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSplit5050}
                    className="px-2.5 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-lg text-[11px] font-bold transition-all cursor-pointer"
                  >
                    50% / 50%
                  </button>
                </div>

                {/* Método 1 */}
                <div className="p-3 bg-stone-900/80 rounded-xl border border-stone-800 space-y-2">
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wide block">
                    1º Método de Pago:
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {(["Efectivo", "Yape", "Plin", "Tarjeta", "Transferencia"] as SinglePaymentMethod[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setMixedMethod1(m);
                          if (m === "Efectivo") setMixedCashReceived(mixedAmount1);
                        }}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer border truncate ${
                          mixedMethod1 === m
                            ? "bg-amber-500 text-black border-amber-400 shadow-sm"
                            : "bg-stone-950 text-stone-400 border-stone-800 hover:text-white hover:border-stone-700"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-stone-400">Monto {mixedMethod1}:</span>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-500 font-mono text-xs">
                        S/
                      </span>
                      <input
                        type="number"
                        step="0.50"
                        min="0"
                        value={mixedAmount1}
                        onChange={(e) => handleMixedAmount1Change(e.target.value)}
                        className="w-28 pl-7 pr-2.5 py-1.5 bg-stone-950 border border-stone-700 rounded-lg text-white font-mono text-base sm:text-xs font-bold text-right focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Método 2 */}
                <div className="p-3 bg-stone-900/80 rounded-xl border border-stone-800 space-y-2">
                  <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wide block">
                    2º Método de Pago:
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {(["Efectivo", "Yape", "Plin", "Tarjeta", "Transferencia"] as SinglePaymentMethod[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setMixedMethod2(m);
                          if (m === "Efectivo") setMixedCashReceived(mixedAmount2);
                        }}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer border truncate ${
                          mixedMethod2 === m
                            ? "bg-amber-500 text-black border-amber-400 shadow-sm"
                            : "bg-stone-950 text-stone-400 border-stone-800 hover:text-white hover:border-stone-700"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-stone-400">Monto {mixedMethod2}:</span>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-500 font-mono text-xs">
                        S/
                      </span>
                      <input
                        type="number"
                        step="0.50"
                        min="0"
                        value={mixedAmount2}
                        onChange={(e) => handleMixedAmount2Change(e.target.value)}
                        className="w-28 pl-7 pr-2.5 py-1.5 bg-stone-950 border border-stone-700 rounded-lg text-white font-mono text-base sm:text-xs font-bold text-right focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Sub-cálculo de efectivo si alguno de los métodos es Efectivo */}
                {hasCashInMixed && (
                  <div className="p-3 bg-emerald-950/20 border border-emerald-500/30 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-400">
                        Efectivo Recibido para la parte en efectivo (S/ {mixedCashRequired.toFixed(2)}):
                      </span>
                      <div className="relative">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400 font-mono text-xs">
                          S/
                        </span>
                        <input
                          type="number"
                          step="0.50"
                          min="0"
                          value={mixedCashReceived}
                          onChange={(e) => setMixedCashReceived(e.target.value)}
                          onFocus={(e) => {
                            if (mixedCashReceived === mixedCashRequired.toFixed(2) || mixedCashReceived === "0" || mixedCashReceived === "0.00") {
                              setMixedCashReceived("");
                            } else {
                              e.target.select();
                            }
                          }}
                          onClick={() => {
                            if (mixedCashReceived === mixedCashRequired.toFixed(2)) {
                              setMixedCashReceived("");
                            }
                          }}
                          className="w-24 pl-7 pr-2.5 py-1.5 bg-stone-900 border border-stone-700 rounded-lg text-white font-mono text-base sm:text-xs font-bold text-right focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                    <div className="flex justify-between items-center text-xs pt-1 border-t border-emerald-500/20">
                      <span className="text-stone-400">Vuelto a entregar:</span>
                      <span
                        className={`font-mono font-black ${
                          isMixedCashInsufficient ? "text-rose-400" : "text-emerald-400"
                        }`}
                      >
                        {isMixedCashInsufficient
                          ? `Falta S/ ${(mixedCashRequired - mixedCashGiven).toFixed(2)}`
                          : `S/ ${mixedCashVuelto.toFixed(2)}`}
                      </span>
                    </div>
                  </div>
                )}

                {/* Barra de Validación de Cuadre */}
                <div
                  className={`p-2.5 rounded-xl border flex items-center justify-between text-xs ${
                    isMixedMismatch
                      ? "bg-rose-950/30 border-rose-500/50 text-rose-300"
                      : "bg-emerald-950/30 border-emerald-500/50 text-emerald-300"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    {isMixedMismatch ? (
                      <span className="w-2 h-2 rounded-full bg-rose-400 animate-ping" />
                    ) : (
                      <CheckCircle2 size={15} className="text-emerald-400" />
                    )}
                    <span className="font-semibold">
                      {isMixedMismatch
                        ? mixedDifference > 0
                          ? `Falta cubrir: S/ ${mixedDifference.toFixed(2)}`
                          : `Excede por: S/ ${Math.abs(mixedDifference).toFixed(2)}`
                        : "Suma exacta: Cuenta cubierta al 100%"}
                    </span>
                  </div>
                  <span className="font-mono font-bold">
                    S/ {mixedSum.toFixed(2)} / S/ {total.toFixed(2)}
                  </span>
                </div>
              </div>
            )}

            {(selectedMethod === "Yape" ||
              selectedMethod === "Plin" ||
              selectedMethod === "Tarjeta" ||
              selectedMethod === "Transferencia" ||
              selectedMethod === "Mixto") && (
              <div>
                <label className="block text-xs font-semibold text-stone-400 mb-1">
                  Código de Operación / Referencia (Opcional):
                </label>
                <input
                  type="text"
                  value={referenceCode}
                  onChange={(e) => setReferenceCode(e.target.value)}
                  placeholder="Ej: 948271 o últimos 4 dígitos"
                  className="w-full px-3.5 py-2.5 bg-stone-950 border border-stone-800 rounded-xl text-base sm:text-xs text-white placeholder-stone-600 focus:outline-none focus:border-amber-500 font-mono"
                />
              </div>
            )}
          </div>

          {/* ---------------------------------------------------- */}
          {/* COLUMNA DERECHA (5 cols): SHOWCASE QR / DETALLES DE PAGO */}
          {/* ---------------------------------------------------- */}
          <div className="lg:col-span-5 flex flex-col">
            {selectedMethod === "Yape" || selectedMethod === "Plin" ? (
              /* PANEL DE QR DIGITAL (YAPE / PLIN) - SIN MARCA DE AGUA CENTRAL */
              <div className="flex-1 bg-gradient-to-b from-stone-950 via-stone-950 to-stone-900 border border-stone-800 rounded-3xl p-5 flex flex-col items-center justify-between text-center shadow-xl">
                {/* Cabecera del QR con logo oficial */}
                <div className="flex items-center gap-2 mb-3">
                  <div
                    className={`w-8 h-8 rounded-xl p-1 flex items-center justify-center ${
                      selectedMethod === "Yape" ? "bg-[#742284]" : "bg-[#00D0B7]"
                    }`}
                  >
                    <Image
                      src={selectedMethod === "Yape" ? "/icono-yape.png" : "/icono-plin.png"}
                      alt={selectedMethod}
                      width={28}
                      height={28}
                      className="object-contain"
                    />
                  </div>
                  <div className="text-left">
                    <h3 className="text-xs font-black text-white leading-tight">
                      Pagar con {selectedMethod}
                    </h3>
                    <p className="text-[10px] text-stone-400">Escaneo nítido sin marcas</p>
                  </div>
                </div>

                {/* Contenedor del QR en marco blanco de alto contraste (Limpio para escaneo) */}
                {yapeConfig.qr_url ? (
                  <div className="relative p-3.5 bg-white rounded-2xl shadow-2xl border-4 border-stone-800/80 group">
                    <div className="relative w-48 h-48 sm:w-52 sm:h-52">
                      <Image
                        src={yapeConfig.qr_url}
                        alt={`Código QR ${selectedMethod}`}
                        fill
                        className="object-contain"
                        unoptimized
                      />
                    </div>
                  </div>
                ) : (
                  <div className="p-6 bg-stone-900 border border-stone-800 rounded-2xl text-center space-y-2 max-w-xs">
                    <QrCode size={36} className="mx-auto text-amber-500/60" />
                    <p className="text-xs font-bold text-stone-300">QR no configurado</p>
                    <p className="text-[10px] text-stone-500">Configura tu código QR de {selectedMethod} en Administración</p>
                  </div>
                )}

                {/* Titular e instrucciones */}
                <div className="mt-3 space-y-1">
                  {yapeConfig.name ? (
                    <p className="text-xs font-bold text-white tracking-wide">
                      Titular: <span className="text-amber-400 font-extrabold">{yapeConfig.name}</span>
                    </p>
                  ) : null}
                  <p className="text-[11px] text-stone-400 leading-snug max-w-xs">
                    1. Abre tu app {selectedMethod} • 2. Escanea el código QR • 3. Monto exacto:
                  </p>
                  <div className="inline-block px-3 py-1 bg-stone-900 border border-stone-800 rounded-full text-amber-400 font-mono font-black text-sm mt-1">
                    S/ {total.toFixed(2)}
                  </div>
                </div>
              </div>
            ) : selectedMethod === "Mixto" ? (
              /* PANEL DE PAGO MIXTO CON QR Y DESGLOSE */
              <div className="flex-1 bg-stone-950 border border-stone-800 rounded-3xl p-5 flex flex-col justify-between shadow-xl">
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                      <Coins size={18} />
                    </div>
                    <div>
                      <h3 className="text-xs font-black text-white">Resumen de Pago Dividido</h3>
                      <p className="text-[10px] text-stone-400">2 métodos combinados</p>
                    </div>
                  </div>

                  {/* Tarjetas de Desglose */}
                  <div className="space-y-2 mb-4">
                    <div className="p-3 bg-stone-900 rounded-xl border border-stone-800 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {mixedMethod1 === "Yape" && (
                          <div className="w-6 h-6 rounded-lg bg-[#742284] p-0.5 flex items-center justify-center">
                            <Image src="/icono-yape.png" alt="Yape" width={20} height={20} className="object-contain" />
                          </div>
                        )}
                        {mixedMethod1 === "Plin" && (
                          <div className="w-6 h-6 rounded-lg bg-[#00D0B7] p-0.5 flex items-center justify-center">
                            <Image src="/icono-plin.png" alt="Plin" width={20} height={20} className="object-contain" />
                          </div>
                        )}
                        {mixedMethod1 === "Efectivo" && <Banknote size={18} className="text-emerald-400" />}
                        {mixedMethod1 === "Tarjeta" && <CreditCard size={18} className="text-purple-400" />}
                        {mixedMethod1 === "Transferencia" && <ArrowLeftRight size={18} className="text-amber-400" />}
                        <span className="text-xs font-bold text-white">{mixedMethod1}</span>
                      </div>
                      <span className="text-sm font-black font-mono text-amber-400">
                        S/ {mixedNum1.toFixed(2)}
                      </span>
                    </div>

                    <div className="p-3 bg-stone-900 rounded-xl border border-stone-800 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {mixedMethod2 === "Yape" && (
                          <div className="w-6 h-6 rounded-lg bg-[#742284] p-0.5 flex items-center justify-center">
                            <Image src="/icono-yape.png" alt="Yape" width={20} height={20} className="object-contain" />
                          </div>
                        )}
                        {mixedMethod2 === "Plin" && (
                          <div className="w-6 h-6 rounded-lg bg-[#00D0B7] p-0.5 flex items-center justify-center">
                            <Image src="/icono-plin.png" alt="Plin" width={20} height={20} className="object-contain" />
                          </div>
                        )}
                        {mixedMethod2 === "Efectivo" && <Banknote size={18} className="text-emerald-400" />}
                        {mixedMethod2 === "Tarjeta" && <CreditCard size={18} className="text-purple-400" />}
                        {mixedMethod2 === "Transferencia" && <ArrowLeftRight size={18} className="text-amber-400" />}
                        <span className="text-xs font-bold text-white">{mixedMethod2}</span>
                      </div>
                      <span className="text-sm font-black font-mono text-amber-400">
                        S/ {mixedNum2.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Si alguno es digital QR (Yape o Plin), mostramos el código QR limpio */}
                {mixedMethod1 === "Yape" || mixedMethod1 === "Plin" || mixedMethod2 === "Yape" || mixedMethod2 === "Plin" ? (
                  <div className="bg-stone-900/90 border border-stone-800 rounded-2xl p-3 flex flex-col items-center text-center">
                    <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider mb-2">
                      Código QR para parte digital (
                      {mixedMethod1 === "Yape" || mixedMethod1 === "Plin" ? mixedMethod1 : mixedMethod2}: S/{" "}
                      {(mixedMethod1 === "Yape" || mixedMethod1 === "Plin" ? mixedNum1 : mixedNum2).toFixed(2)}
                      )
                    </span>
                    {yapeConfig.qr_url ? (
                      <div className="p-2 bg-white rounded-xl shadow-lg border-2 border-stone-700">
                        <div className="relative w-36 h-36">
                          <Image
                            src={yapeConfig.qr_url}
                            alt="QR Digital"
                            fill
                            className="object-contain"
                            unoptimized
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 bg-stone-800/60 rounded-xl text-center border border-stone-700/60">
                        <p className="text-[10px] text-stone-400">QR no configurado</p>
                      </div>
                    )}
                    {yapeConfig.name ? (
                      <span className="text-[10px] text-stone-400 mt-1">Titular: {yapeConfig.name}</span>
                    ) : null}
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-stone-900/60 border border-stone-800 text-center space-y-1">
                    <span className="text-xs font-bold text-stone-300">Total de la Transacción:</span>
                    <span className="text-2xl font-black font-mono text-emerald-400 block">
                      S/ {total.toFixed(2)}
                    </span>
                    <p className="text-[10px] text-stone-500">Cobro dividido validado</p>
                  </div>
                )}
              </div>
            ) : selectedMethod === "Efectivo" ? (
              /* PANEL RESUMEN DE EFECTIVO */
              <div className="flex-1 bg-stone-950 border border-stone-800 rounded-3xl p-5 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-500/10">
                  <Banknote size={32} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Cobro en Efectivo</h3>
                  <p className="text-xs text-stone-400 mt-1 max-w-xs">
                    Verifica el efectivo recibido e introduce el importe para el cálculo automático de cambio.
                  </p>
                </div>

                <div className="w-full bg-stone-900/90 border border-stone-800 rounded-2xl p-4 space-y-2 text-left">
                  <div className="flex justify-between text-xs text-stone-400">
                    <span>Total de la Cuenta:</span>
                    <span className="font-mono text-white font-bold">S/ {total.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-stone-400">
                    <span>Efectivo Recibido:</span>
                    <span className="font-mono text-white font-bold">S/ {cashNum.toFixed(2)}</span>
                  </div>
                  <div className="pt-2 border-t border-stone-800 flex justify-between items-baseline">
                    <span className="text-xs font-bold text-stone-300">Vuelto:</span>
                    <span className="text-xl font-black font-mono text-emerald-400">
                      S/ {vuelto.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            ) : selectedMethod === "Transferencia" ? (
              /* PANEL DE TRANSFERENCIA BANCARIA */
              <div className="flex-1 bg-stone-950 border border-stone-800 rounded-3xl p-5 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-16 h-16 rounded-3xl bg-amber-500/10 border border-amber-500/25 text-amber-400 flex items-center justify-center shadow-lg shadow-amber-500/10">
                  <ArrowLeftRight size={32} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Transferencia Bancaria</h3>
                  <p className="text-xs text-stone-400 mt-1 max-w-xs">
                    Solicita y verifica el comprobante de transferencia bancaria antes de confirmar el cobro.
                  </p>
                </div>
                <div className="w-full bg-stone-900/90 border border-stone-800 rounded-2xl p-4 text-center space-y-1.5">
                  <span className="text-[11px] text-stone-400 block uppercase font-medium">Monto a Transferir</span>
                  <span className="text-2xl font-black text-amber-400 font-mono block">
                    S/ {total.toFixed(2)}
                  </span>
                  {paymentConfig.methods.find((m) => m.id === "transferencia")?.phoneOrHolder && (
                    <div className="pt-2 border-t border-stone-800 text-xs text-stone-300">
                      <span className="text-stone-500 text-[10px] block">Cuentas disponibles:</span>
                      <span className="font-semibold text-amber-400">
                        {paymentConfig.methods.find((m) => m.id === "transferencia")?.phoneOrHolder}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* PANEL DE TARJETA / OTROS */
              <div className="flex-1 bg-stone-950 border border-stone-800 rounded-3xl p-5 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-16 h-16 rounded-3xl bg-purple-500/10 border border-purple-500/25 text-purple-400 flex items-center justify-center shadow-lg shadow-purple-500/10">
                  <CreditCard size={32} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Terminal POS Externo</h3>
                  <p className="text-xs text-stone-400 mt-1 max-w-xs">
                    Procesa el cobro en el POS inalámbrico (Visa, Mastercard, Diners) y confirma la transacción.
                  </p>
                </div>
                <div className="w-full bg-stone-900/90 border border-stone-800 rounded-2xl p-4 text-center">
                  <span className="text-[11px] text-stone-400 block uppercase">Monto a cobrar en POS</span>
                  <span className="text-2xl font-black text-amber-400 font-mono mt-0.5 block">
                    S/ {total.toFixed(2)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ======================================================== */}
        {/* FOOTER DEL MODAL */}
        {/* ======================================================== */}
        <div className="px-6 py-4 border-t border-stone-800/80 bg-stone-950/70 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-stone-400">
            {effectiveBillingPermission ? (
              <ShieldCheck size={16} className="text-emerald-400 shrink-0" />
            ) : (
              <FileText size={16} className="text-amber-400 shrink-0" />
            )}
            <span>
              {!effectiveBillingPermission
                ? "Comprobante comercial interno de caja (Nota de Venta)"
                : docType === "FACTURA"
                ? "Emisión con Facturación Electrónica SUNAT"
                : docType === "BOLETA"
                ? "Emisión con Boleta Electrónica SUNAT"
                : "Comprobante comercial interno de caja"}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto">
            {effectiveBillingPermission && docType === "FACTURA" && (docNumber.trim().replace(/\D/g, "").length !== 11 || !clientDenominacion.trim()) && (
              <span className="text-[11px] text-amber-400 font-medium">
                * Ingresa RUC (11 dígitos) y Razón Social
              </span>
            )}

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting || isIssuingInvoice}
                className="flex-1 sm:flex-none py-3 px-5 rounded-xl border border-stone-700 hover:bg-stone-800 text-stone-300 font-bold text-xs transition-colors cursor-pointer"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={
                  !isCashOpen ||
                  isSubmitting ||
                  isIssuingInvoice ||
                  (selectedMethod === "Efectivo" && isCashInsufficient) ||
                  (selectedMethod === "Mixto" && (isMixedMismatch || isMixedCashInsufficient)) ||
                  (effectiveBillingPermission && docType === "FACTURA" && (docNumber.trim().replace(/\D/g, "").length !== 11 || !clientDenominacion.trim()))
                }
                className="flex-1 sm:flex-none py-3 px-6 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 disabled:opacity-50 text-white font-black rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 active:scale-[0.99] transition-all cursor-pointer"
              >
                {isSubmitting || isIssuingInvoice ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Emitiendo Comprobante...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} />
                    <span>Confirmar y Finalizar Cobro</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Impresión de Comprobante / Ticket SUNAT */}
      <ReceiptPrintModal
        isOpen={isReceiptModalOpen}
        onClose={() => {
          setIsReceiptModalOpen(false);
          onClose();
        }}
        invoice={issuedInvoice}
      />
    </div>
  );
}
