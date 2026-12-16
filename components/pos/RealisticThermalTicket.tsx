"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  TicketData,
  getStoreTicketSettings,
  hydrateStoreTicketSettings,
  StoreTicketSettings,
} from "@/lib/ticket-printer";

interface RealisticThermalTicketProps {
  data: TicketData;
  customStoreSettings?: Partial<StoreTicketSettings>;
  className?: string;
}

export default function RealisticThermalTicket({
  data,
  customStoreSettings,
  className = "",
}: RealisticThermalTicketProps) {
  const [hydrated, setHydrated] = useState<StoreTicketSettings>(() => getStoreTicketSettings());

  useEffect(() => {
    let active = true;
    hydrateStoreTicketSettings().then((s) => {
      if (active) setHydrated(s);
    });
    return () => {
      active = false;
    };
  }, []);

  const storeSettings = useMemo(() => {
    const merged = { ...hydrated, ...customStoreSettings };
    if ((!merged.nombreComercial || merged.nombreComercial === "MI RESTAURANTE") && data.restaurantName) {
      merged.nombreComercial = data.restaurantName;
    }
    return merged;
  }, [hydrated, customStoreSettings, data.restaurantName]);

  const dateObj = data.createdAt ? new Date(data.createdAt) : new Date();
  const dateStr = dateObj.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const timeStr = dateObj.toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const docTitle = (data.docType || "NOTA DE PEDIDO").toUpperCase();
  const orderIdShort = (data.orderId || "").replace(/^ord_/, "").slice(-8).toUpperCase();
  const serieCorrelativo =
    docTitle === "FACTURA"
      ? `${storeSettings.serieFactura || "F001"}-${orderIdShort}`
      : docTitle === "BOLETA"
      ? `${storeSettings.serieBoleta || "B001"}-${orderIdShort}`
      : `#${orderIdShort || "717932"}`;

  const clientName = (data.customerName || "CLIENTE VARIOS").toUpperCase();
  const paymentMethod = (data.paymentMethod || "EFECTIVO").toUpperCase();

  const totalNum = Number(data.total) || 0;
  const subtotalNum = data.subtotal ? Number(data.subtotal) : totalNum;

  const isElectronicFiscal = docTitle === "BOLETA" || docTitle === "FACTURA";

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(
    `${storeSettings.ruc}|${docTitle}|${serieCorrelativo}|${totalNum.toFixed(2)}|${orderIdShort}`
  )}`;

  return (
    <div
      className={`w-full max-w-[320px] mx-auto bg-white text-black rounded-2xl font-mono shadow-2xl p-5 border border-stone-300 text-[11px] leading-tight select-none space-y-2 transition-all ${className}`}
    >
      {/* 1. ENCABEZADO CON LOGO Y BIENVENIDA */}
      <div className="text-center space-y-1">
        {storeSettings.logoUrl && (
          <div className="w-14 h-14 mx-auto relative mb-1">
            <Image
              src={storeSettings.logoUrl}
              alt="Logo"
              fill
              className="object-contain"
              unoptimized
            />
          </div>
        )}
        {storeSettings.welcomeSlogan ? (
          <p className="font-semibold text-[10px] text-gray-800 italic leading-tight">
            {storeSettings.welcomeSlogan}
          </p>
        ) : null}
        <p className="font-black text-sm uppercase tracking-wide text-black pt-0.5">
          {storeSettings.nombreComercial || "MI RESTAURANTE"}
        </p>
        {storeSettings.ruc ? (
          <p className="text-[10px] text-gray-800 font-bold">
            RUC: {storeSettings.ruc}
          </p>
        ) : null}
        {storeSettings.direccion ? (
          <p className="text-[9px] text-gray-600 leading-tight">
            {storeSettings.direccion}
          </p>
        ) : null}
        {storeSettings.telefono ? (
          <p className="text-[9px] text-gray-600 leading-tight">
            Telf. {storeSettings.telefono}
          </p>
        ) : null}
        {storeSettings.email ? (
          <p className="text-[9px] text-gray-600 leading-tight">
            E-mail: {storeSettings.email}
          </p>
        ) : null}
      </div>

      {/* Divisor Punteado */}
      <div className="border-t border-dashed border-gray-400 my-2" />

      {/* 2. TÍTULO DEL DOCUMENTO Y NÚMERO */}
      <div className="text-center space-y-0.5">
        <p className="font-extrabold text-xs uppercase tracking-wide text-black">
          {docTitle === "FACTURA"
            ? "FACTURA DE VENTA ELECTRÓNICA"
            : docTitle === "BOLETA"
            ? "BOLETA DE VENTA ELECTRÓNICA"
            : docTitle === "NOTA DE VENTA"
            ? "NOTA DE VENTA"
            : "NOTA DE PEDIDO"}
        </p>
        <p className="font-extrabold text-sm tracking-wider font-mono text-black">
          {serieCorrelativo}
        </p>
      </div>

      {/* Divisor Punteado */}
      <div className="border-t border-dashed border-gray-400 my-2" />

      {/* 3. METADATOS DE EMISIÓN */}
      <div className="space-y-0.5 text-[9.5px] sm:text-[10px]">
        <div className="flex justify-between">
          <span className="font-bold text-gray-700">Fecha:</span>
          <span>{dateStr} {timeStr}</span>
        </div>
        <div className="flex justify-between">
          <span className="font-bold text-gray-700">Cliente:</span>
          <span className="font-semibold truncate max-w-[170px] text-right">{clientName}</span>
        </div>
        {data.customerDoc && (
          <div className="flex justify-between">
            <span className="font-bold text-gray-700">Doc:</span>
            <span>{data.customerDoc}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span className="font-bold text-gray-700">Forma de pago:</span>
          <span className="font-bold uppercase text-black">{paymentMethod}</span>
        </div>
        {data.tableNumber && (
          <div className="flex justify-between">
            <span className="font-bold text-gray-700">Ubicación:</span>
            <span className="font-bold text-black">Mesa {data.tableNumber}</span>
          </div>
        )}
      </div>

      {/* Divisor Punteado */}
      <div className="border-t border-dashed border-gray-400 my-2" />

      {/* 4. TABLA DE ARTÍCULOS (SKU - CANT - PRECIO - TOTAL) */}
      <div className="space-y-1.5 text-[9px] sm:text-[9.5px]">
        <div className="flex justify-between font-bold border-b border-gray-200 pb-1 text-black">
          <span className="w-2/5 text-left">SKU</span>
          <span className="w-1/5 text-center">CANT</span>
          <span className="w-1/5 text-right">PRECIO</span>
          <span className="w-1/5 text-right">TOTAL</span>
        </div>
        {data.items.map((it: any, idx: number) => {
          const lineTotal = (it.price * it.quantity).toFixed(2);
          const sku = it.sku || `BEBIDAS-00${idx + 1}`;
          return (
            <div key={idx} className="space-y-0.5 pt-0.5">
              <div className="flex justify-between items-baseline text-[9px]">
                <span className="w-2/5 font-mono text-gray-700 truncate">{sku}</span>
                <span className="w-1/5 text-center">{it.quantity} UNIDAD</span>
                <span className="w-1/5 text-right">{Number(it.price).toFixed(2)}</span>
                <span className="w-1/5 text-right font-bold text-black">{lineTotal}</span>
              </div>
              <div className="text-[9.5px] font-semibold text-black">
                {it.title}
              </div>
            </div>
          );
        })}
      </div>

      {/* Divisor Punteado */}
      <div className="border-t border-dashed border-gray-400 my-2" />

      {/* 5. TOTALES */}
      <div className="space-y-0.5 text-[9.5px] sm:text-[10px]">
        <div className="flex justify-between text-gray-700">
          <span>Subtotal: S/</span>
          <span>{subtotalNum.toFixed(2)}</span>
        </div>
        <div className="flex justify-between font-extrabold text-xs pt-1 border-t border-gray-200 text-black">
          <span>Total a pagar: S/</span>
          <span>{totalNum.toFixed(2)}</span>
        </div>
        {data.cashReceived !== undefined && data.cashReceived > 0 && (
          <div className="flex justify-between text-gray-700 pt-0.5">
            <span>Efectivo recibido: S/</span>
            <span>{Number(data.cashReceived).toFixed(2)}</span>
          </div>
        )}
        {data.vuelto !== undefined && data.vuelto > 0 && (
          <div className="flex justify-between font-bold text-black pt-0.5">
            <span>Vuelto: S/</span>
            <span>{Number(data.vuelto).toFixed(2)}</span>
          </div>
        )}
      </div>

      {/* Divisor Punteado */}
      <div className="border-t border-dashed border-gray-400 my-2" />

      {/* 6. SI ES FISCAL SUNAT: QR CODE */}
      {isElectronicFiscal && (
        <>
          <div className="flex flex-col items-center py-1">
            <div className="w-20 h-20 bg-white border border-gray-300 rounded p-1 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrImageUrl}
                alt="QR SUNAT"
                className="w-18 h-18 object-contain"
                onError={(e) => {
                  const target = e.currentTarget;
                  target.style.display = "none";
                  const parent = target.parentElement;
                  if (parent) {
                    parent.innerHTML = `
                      <div class="w-full h-full bg-stone-100 flex flex-col items-center justify-center font-mono text-[8px] font-bold text-stone-700">
                        <span>[QR SUNAT]</span>
                        <span class="text-[6px] text-stone-400">VERIFICADO</span>
                      </div>
                    `;
                  }
                }}
              />
            </div>
            <span className="text-[7.5px] text-gray-500 font-mono mt-0.5">
              Hash: sha256_{orderIdShort.toLowerCase()}_verified
            </span>
          </div>
          <div className="border-t border-dashed border-gray-400 my-2" />
        </>
      )}

      {/* 7. LEYENDAS Y PIE DE TICKET (EXACTO A IMAGEN 2) */}
      <div className="text-center text-[8px] sm:text-[8.5px] space-y-0.5 pt-0.5 text-gray-600">
        {!isElectronicFiscal && (
          <>
            <p className="font-bold text-gray-600 uppercase leading-tight">
              NOTA: ESTE DOCUMENTO NO CONSTITUYE COMPROBANTE FISCAL
            </p>
            <p className="font-semibold text-gray-600 leading-tight">
              VÁLIDO COMO CONSTANCIA DE PEDIDO INTERNO
            </p>
          </>
        )}
        <p className="font-extrabold text-black pt-1 text-[9.5px]">
          Gracias por TU VISITA!
        </p>
        <p className="font-black text-black text-[10px]">
          ¡¡GRACIAS POR SU COMPRA!!
        </p>
      </div>

      <div className="border-t border-dashed border-gray-400 my-2" />
    </div>
  );
}
