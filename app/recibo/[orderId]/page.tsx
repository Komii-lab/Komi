"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Download, Printer, Receipt, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { downloadTicketImage, printThermalTicket, TicketData } from "@/lib/ticket-printer";

interface PublicReceipt extends TicketData {
  restaurantAddress?: string;
  restaurantLogo?: string;
  restaurantRuc?: string;
  ticketFooter?: string;
  ticketLegal?: string;
  paymentStatus?: string;
}

export default function PublicReceiptPage() {
  const params = useParams<{ orderId: string }>();
  const orderId = params?.orderId || "";

  const [receipt, setReceipt] = useState<PublicReceipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!orderId) return;
    let active = true;
    async function load() {
      try {
        const res = await fetch(`/api/receipts/${encodeURIComponent(orderId)}`);
        const json = await res.json();
        if (!active) return;
        if (!res.ok || !json.receipt) {
          setError(json.error || "Comprobante no encontrado");
        } else {
          setReceipt(json.receipt);
        }
      } catch {
        if (active) setError("No se pudo cargar el comprobante");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [orderId]);

  const handleDownloadPNG = async () => {
    if (!receipt) return;
    setDownloading(true);
    try {
    await downloadTicketImage(receipt, {
      nombreComercial: receipt.restaurantName || "Komi Restobar",
      direccion: receipt.restaurantAddress || "",
      ruc: receipt.restaurantRuc || "",
      logoUrl: receipt.restaurantLogo || "",
      ticketFooter: receipt.ticketFooter || "",
      ticketLegal: receipt.ticketLegal || "",
    });
    } finally {
      setDownloading(false);
    }
  };

  const handlePrintPDF = () => {
    if (!receipt) return;
    printThermalTicket(receipt, {
      nombreComercial: receipt.restaurantName || "Komi Restobar",
      direccion: receipt.restaurantAddress || "",
      ruc: receipt.restaurantRuc || "",
      logoUrl: receipt.restaurantLogo || "",
      ticketFooter: receipt.ticketFooter || "",
      ticketLegal: receipt.ticketLegal || "",
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0b0d14] text-stone-200 flex flex-col items-center justify-center p-6">
        <Loader2 className="w-9 h-9 text-amber-400 animate-spin mb-3" />
        <p className="text-sm font-semibold text-stone-400">Cargando comprobante...</p>
      </div>
    );
  }

  if (error || !receipt) {
    return (
      <div className="min-h-screen bg-[#0b0d14] text-stone-200 flex items-center justify-center p-6">
        <div className="bg-stone-900 border border-stone-800 rounded-2xl p-6 max-w-sm w-full text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-400 flex items-center justify-center mx-auto">
            <AlertCircle size={24} />
          </div>
          <h1 className="text-base font-bold text-white">Comprobante no disponible</h1>
          <p className="text-xs text-stone-400">{error || "No pudimos encontrar este comprobante."}</p>
        </div>
      </div>
    );
  }

  const orderIdShort = (receipt.orderId || "").replace(/^ord_/, "").slice(-8).toUpperCase();
  const dateObj = receipt.createdAt ? new Date(receipt.createdAt) : new Date();
  const dateStr = dateObj.toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" });
  const timeStr = dateObj.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
  const docLabel =
    receipt.docType === "factura" || receipt.docType === "FACTURA"
      ? "FACTURA ELECTRÓNICA"
      : receipt.docType === "boleta" || receipt.docType === "BOLETA"
      ? "BOLETA DE VENTA ELECTRÓNICA"
      : "NOTA DE VENTA";

  return (
    <div className="min-h-screen bg-[#0b0d14] text-stone-200 py-6 px-4 flex flex-col items-center">
      <div className="w-full max-w-md space-y-4">
        {/* Cabecera */}
        <div className="flex items-center justify-between bg-stone-900/90 border border-stone-800 rounded-2xl px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 size={18} />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-bold text-white truncate">Comprobante Digital</h1>
              <p className="text-[11px] text-stone-400 truncate">Pedido #{orderIdShort}</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold uppercase shrink-0">
            {receipt.paymentStatus === "paid" ? "Pagado" : "Emitido"}
          </span>
        </div>

        {/* Botones de Descarga / PDF */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPNG}
            disabled={downloading}
            className="py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-98 disabled:opacity-60 text-black font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 cursor-pointer transition-all"
          >
            {downloading ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
            <span>Descargar Imagen</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPDF}
            className="py-3 px-4 rounded-xl bg-stone-800 hover:bg-stone-700 active:scale-98 text-white border border-stone-700 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            <Printer size={15} />
            <span>Imprimir / PDF</span>
          </button>
        </div>

        {/* Ticket Visual */}
        <div className="bg-white text-black rounded-2xl p-5 shadow-2xl font-mono text-xs border border-stone-200">
          <div className="text-center space-y-1 pb-3 border-b border-dashed border-stone-400">
            {receipt.restaurantLogo ? (
              <div className="flex justify-center mb-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={receipt.restaurantLogo}
                  alt={receipt.restaurantName || "Logo"}
                  className="h-12 object-contain max-w-[140px]"
                />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-full bg-stone-100 border border-stone-300 flex items-center justify-center mx-auto mb-1 text-stone-700">
                <Receipt size={18} />
              </div>
            )}
            <h2 className="font-extrabold text-sm uppercase">{receipt.restaurantName}</h2>
            {receipt.restaurantRuc && (
              <p className="text-[10px] font-bold text-stone-700">RUC: {receipt.restaurantRuc}</p>
            )}
            {receipt.restaurantAddress && (
              <p className="text-[10px] text-stone-600 leading-tight">{receipt.restaurantAddress}</p>
            )}
          </div>

          <div className="py-2.5 border-b border-dashed border-stone-400 space-y-0.5 text-[11px]">
            <div className="text-center font-black text-xs my-1 uppercase">{docLabel}</div>
            <div><span className="font-bold">N° Pedido:</span> #{orderIdShort}</div>
            <div><span className="font-bold">Fecha:</span> {dateStr} {timeStr}</div>
            <div><span className="font-bold">Cliente:</span> {receipt.customerName || "Cliente General"}</div>
            {receipt.customerDoc && (
              <div><span className="font-bold">Doc:</span> {receipt.customerDoc}</div>
            )}
            <div>
              <span className="font-bold">Ubicación:</span>{" "}
              {receipt.tableNumber
                ? `Mesa ${receipt.tableNumber}`
                : receipt.orderType === "llevar"
                ? "Para Llevar"
                : "Venta Directa"}
            </div>
          </div>

          <div className="py-2.5 border-b border-dashed border-stone-400 space-y-1.5">
            <div className="flex justify-between text-[10px] font-bold text-stone-600 uppercase">
              <span>Cant. / Descripción</span>
              <span>Importe</span>
            </div>
            {(receipt.items || []).map((it: any, idx: number) => {
              const qty = Number(it.quantity) || 1;
              const lineTotal = (Number(it.price) || 0) * qty;
              return (
                <div key={idx} className="flex justify-between gap-2 text-[11px]">
                  <span className="flex-1">
                    {qty}x {it.title || it.name || "Producto"}
                  </span>
                  <span className="font-bold shrink-0">S/ {lineTotal.toFixed(2)}</span>
                </div>
              );
            })}
          </div>

          <div className="pt-3 space-y-1">
            <div className="flex justify-between text-sm font-black">
              <span>TOTAL PAGADO</span>
              <span>S/ {Number(receipt.total || 0).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-[11px] text-stone-700">
              <span>Método de Pago:</span>
              <span className="uppercase font-bold">{receipt.paymentMethod || "Efectivo"}</span>
            </div>
            {receipt.cashReceived != null && receipt.cashReceived > 0 && (
              <div className="flex justify-between text-[11px] text-stone-600">
                <span>Efectivo recibido:</span>
                <span>S/ {Number(receipt.cashReceived).toFixed(2)}</span>
              </div>
            )}
            {receipt.vuelto != null && receipt.vuelto > 0 && (
              <div className="flex justify-between text-[11px] text-stone-600">
                <span>Vuelto:</span>
                <span>S/ {Number(receipt.vuelto).toFixed(2)}</span>
              </div>
            )}
          </div>

          <p className="text-center text-[10px] text-stone-500 mt-4 pt-3 border-t border-dashed border-stone-300">
            ¡Gracias por su preferencia!
          </p>
        </div>
      </div>
    </div>
  );
}
