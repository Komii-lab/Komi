import { Linking, Share, Platform } from 'react-native';

export interface TicketItem {
  title: string;
  price: number;
  quantity: number;
  notes?: string;
}

export interface TicketData {
  orderId: string;
  restaurantName?: string;
  restaurantRuc?: string;
  restaurantAddress?: string;
  restaurantPhone?: string;
  welcomeSlogan?: string;
  tableNumber?: string | number | null;
  orderType?: 'mesa' | 'llevar' | 'delivery' | string;
  waiterName?: string;
  customerName?: string;
  customerPhone?: string;
  customerDoc?: string;
  docType?: string; // 'NOTA DE VENTA' | 'BOLETA' | 'FACTURA' | string
  paymentMethod?: string;
  createdAt?: string | Date;
  items: TicketItem[];
  subtotal?: number;
  total: number;
  cashReceived?: number;
  vuelto?: number;
  notes?: string;
}

/**
 * Genera el mensaje formateado para enviar el comprobante por WhatsApp
 */
export function generateTicketTextMessage(data: TicketData): string {
  const dateObj = data.createdAt ? new Date(data.createdAt) : new Date();
  const dateStr = dateObj.toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeStr = dateObj.toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const docTitle = (data.docType || 'NOTA DE VENTA').toUpperCase();
  const orderIdShort = (data.orderId || '').replace(/^ord_/, '').slice(-8).toUpperCase() || '000001';
  const location = data.tableNumber
    ? `Mesa #${data.tableNumber}`
    : data.orderType === 'llevar'
    ? 'Para Llevar'
    : 'Salón';
  const restaurant = (data.restaurantName || 'RESTORBAR').toUpperCase();
  const clientName = (data.customerName || 'Cliente General').trim();
  const waiterName = (data.waiterName || 'Personal').trim();

  const itemsList = (data.items || [])
    .map((it) => {
      const lineTotal = ((Number(it.price) || 0) * (Number(it.quantity) || 1)).toFixed(2);
      const noteStr = it.notes ? ` _(${it.notes})_` : '';
      return `• *${it.quantity}x* ${it.title}${noteStr}  ->  _S/ ${lineTotal}_`;
    })
    .join('\n');

  let cashInfo = '';
  if (data.cashReceived && data.cashReceived > 0 && (data.paymentMethod || '').toLowerCase().includes('efectivo')) {
    cashInfo = `\n*Efectivo Recibido:* S/ ${Number(data.cashReceived).toFixed(2)}\n*Vuelto:* S/ ${Number(data.vuelto || 0).toFixed(2)}`;
  }

  return `*COMPROBANTE DE CONSUMO*
*${restaurant}*
━━━━━━━━━━━━━━━━━━━━━━
*Documento:* ${docTitle}
*N° Comanda:* #${orderIdShort}
*Fecha:* ${dateStr} - ${timeStr}
*Ubicación:* ${location}
*Atendido por:* ${waiterName}
*Cliente:* ${clientName}${data.customerDoc ? ` (${data.customerDoc})` : ''}
━━━━━━━━━━━━━━━━━━━━━━
*DETALLE DEL PEDIDO:*
${itemsList}
━━━━━━━━━━━━━━━━━━━━━━
*TOTAL PAGADO: S/ ${Number(data.total || 0).toFixed(2)}*
*Método de Pago:* ${(data.paymentMethod || 'Efectivo').toUpperCase()}${cashInfo}
━━━━━━━━━━━━━━━━━━━━━━
¡Muchas gracias por su preferencia!`;
}

/**
 * Genera el HTML térmico de 80mm idéntico a la web para impresión
 */
export function generateTicketHtml(data: TicketData): string {
  const dateObj = data.createdAt ? new Date(data.createdAt) : new Date();
  const dateStr = dateObj.toLocaleDateString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timeStr = dateObj.toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const docTitle = (data.docType || 'NOTA DE VENTA').toUpperCase();
  const orderIdShort = (data.orderId || '').replace(/^ord_/, '').slice(-8).toUpperCase() || '000001';
  const restaurant = (data.restaurantName || 'RESTORBAR').toUpperCase();
  const clientName = (data.customerName || 'CLIENTE GENERAL').toUpperCase();
  const location = data.tableNumber
    ? `MESA #${data.tableNumber}`
    : data.orderType === 'llevar'
    ? 'PARA LLEVAR'
    : 'SALÓN';

  const totalNum = Number(data.total || 0);
  const subtotalNum = data.subtotal ? Number(data.subtotal) : totalNum;
  const isFiscal = docTitle === 'FACTURA' || docTitle === 'BOLETA';

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(
    `${data.restaurantRuc || '10410018531'}|${docTitle}|${orderIdShort}|${totalNum.toFixed(2)}`
  )}`;

  const itemsRows = (data.items || [])
    .map((it) => {
      const lineTotal = ((Number(it.price) || 0) * (Number(it.quantity) || 1)).toFixed(2);
      return `
        <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:11px;">
          <div style="flex:1; padding-right:6px;">
            <div><strong>${it.quantity}x</strong> ${it.title}</div>
            ${it.notes ? `<div style="font-size:9px; color:#555; font-style:italic;">(${it.notes})</div>` : ''}
          </div>
          <div style="text-align:right; font-weight:bold; white-space:nowrap;">S/ ${lineTotal}</div>
        </div>
      `;
    })
    .join('');

  return `
    <!DOCTYPE html>
    <html lang="es">
      <head>
        <meta charset="utf-8" />
        <title>Ticket #${orderIdShort}</title>
        <style>
          @page { margin: 0; size: 80mm auto; }
          body {
            font-family: 'Courier New', Courier, monospace;
            font-size: 11px;
            color: #000;
            background: #fff;
            width: 76mm;
            margin: 0 auto;
            padding: 8px 6px;
            line-height: 1.25;
          }
          .text-center { text-align: center; }
          .bold { font-weight: 800; }
          .divider { border-top: 1px dashed #444; margin: 8px 0; }
          .row { display: flex; justify-content: space-between; margin-bottom: 2px; }
          .title { font-size: 13px; font-weight: 900; margin: 2px 0; }
          .total-box { font-size: 14px; font-weight: 900; }
          .qr-img { width: 100px; height: 100px; margin: 4px auto; display: block; }
        </style>
      </head>
      <body>
        <div class="text-center">
          ${data.welcomeSlogan ? `<div style="font-size:10px; font-style:italic; margin-bottom:2px;">${data.welcomeSlogan}</div>` : ''}
          <div class="title">${restaurant}</div>
          ${data.restaurantRuc ? `<div>RUC: ${data.restaurantRuc}</div>` : ''}
          ${data.restaurantAddress ? `<div style="font-size:10px;">${data.restaurantAddress}</div>` : ''}
          ${data.restaurantPhone ? `<div style="font-size:10px;">Telf: ${data.restaurantPhone}</div>` : ''}
        </div>

        <div class="divider"></div>

        <div class="text-center">
          <div class="bold" style="font-size:12px;">${docTitle}</div>
          <div class="bold" style="font-size:13px; letter-spacing:1px;">#${orderIdShort}</div>
        </div>

        <div class="divider"></div>

        <div class="row"><span>Fecha:</span><span>${dateStr} ${timeStr}</span></div>
        <div class="row"><span>Ubicación:</span><span class="bold">${location}</span></div>
        <div class="row"><span>Mozo:</span><span>${data.waiterName || 'Personal'}</span></div>
        <div class="row"><span>Cliente:</span><span class="bold">${clientName}</span></div>
        ${data.customerDoc ? `<div class="row"><span>Documento:</span><span>${data.customerDoc}</span></div>` : ''}
        <div class="row"><span>Forma de Pago:</span><span class="bold">${(data.paymentMethod || 'Efectivo').toUpperCase()}</span></div>

        <div class="divider"></div>

        <div style="font-weight:bold; font-size:10px; margin-bottom:4px; display:flex; justify-content:space-between; border-bottom:1px solid #ccc; padding-bottom:2px;">
          <span>CANT / DESCRIPCIÓN</span>
          <span>IMPORTE</span>
        </div>

        ${itemsRows}

        <div class="divider"></div>

        <div class="row"><span>Subtotal:</span><span>S/ ${subtotalNum.toFixed(2)}</span></div>
        <div class="row total-box" style="margin-top:4px; padding-top:4px; border-top:1px solid #000;">
          <span>TOTAL A PAGAR:</span>
          <span>S/ ${totalNum.toFixed(2)}</span>
        </div>

        ${
          data.cashReceived && data.cashReceived > 0
            ? `<div class="row" style="margin-top:4px;"><span>Efectivo Recibido:</span><span>S/ ${Number(data.cashReceived).toFixed(2)}</span></div>`
            : ''
        }
        ${
          data.vuelto !== undefined && data.vuelto > 0
            ? `<div class="row bold"><span>Vuelto:</span><span>S/ ${Number(data.vuelto).toFixed(2)}</span></div>`
            : ''
        }

        <div class="divider"></div>

        <div class="text-center">
          <img class="qr-img" src="${qrImageUrl}" alt="QR Comprobante" />
          <div style="font-size:8px; color:#555;">Hash: #${orderIdShort.toLowerCase()}_komi_verified</div>
        </div>

        <div class="divider"></div>

        <div class="text-center" style="font-size:9px; color:#444;">
          ${!isFiscal ? `<div>VÁLIDO COMO CONSTANCIA DE CONSUMO INTERNO</div>` : ''}
          <div class="bold" style="font-size:11px; margin-top:4px; color:#000;">¡GRACIAS POR SU PREFERENCIA!</div>
        </div>
      </body>
    </html>
  `;
}

/**
 * Dispara la impresión del comprobante de forma inteligente:
 * - En Android nativo: llama a KomiNative.printHtml mediante PrintManager.
 * - En web/navegador: genera un iframe oculto y llama a window.print().
 */
export async function printTicket(data: TicketData): Promise<void> {
  const html = generateTicketHtml(data);
  const orderIdShort = (data.orderId || '').replace(/^ord_/, '').slice(-8).toUpperCase() || '000001';
  const jobName = `Ticket_${orderIdShort}`;

  // 1. Android Nativo Bridge
  if (typeof window !== 'undefined' && (window as any).KomiNative?.printHtml) {
    try {
      (window as any).KomiNative.printHtml(html, jobName);
      return;
    } catch (e) {
      console.warn('Error en KomiNative.printHtml, probando fallback web:', e);
    }
  }

  // 2. Web fallback (Iframe invisible)
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      let iframe = document.getElementById('ticket-print-frame') as HTMLIFrameElement;
      if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.id = 'ticket-print-frame';
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);
      }

      const doc = iframe.contentWindow?.document || iframe.contentDocument;
      if (doc) {
        doc.open();
        doc.write(html);
        doc.close();

        setTimeout(() => {
          try {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
          } catch {
            window.print();
          }
        }, 300);
        return;
      }
    } catch (e) {
      console.error('Error imprimiendo via iframe:', e);
    }

    try {
      window.print();
    } catch {}
  }
}

/**
 * Abre WhatsApp con el mensaje del ticket pre-redactado
 */
export async function sendTicketWhatsApp(data: TicketData, phone?: string): Promise<void> {
  const message = generateTicketTextMessage(data);
  let cleanPhone = (phone || data.customerPhone || '').replace(/\D/g, '');

  if (cleanPhone.length === 9) {
    cleanPhone = `51${cleanPhone}`;
  }

  const encodedMsg = encodeURIComponent(message);
  const waUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodedMsg}`
    : `https://wa.me/?text=${encodedMsg}`;

  try {
    const supported = await Linking.canOpenURL(waUrl);
    if (supported) {
      await Linking.openURL(waUrl);
    } else {
      await Linking.openURL(`https://api.whatsapp.com/send?text=${encodedMsg}`);
    }
  } catch {
    // Si no tiene WhatsApp instalado, comparte vía Share nativo
    await shareTicketNative(data);
  }
}

/**
 * Comparte el texto del comprobante mediante el diálogo nativo del teléfono
 */
export async function shareTicketNative(data: TicketData): Promise<void> {
  const message = generateTicketTextMessage(data);
  try {
    await Share.share({
      message,
      title: `Ticket #${(data.orderId || '').slice(-6)}`,
    });
  } catch (e) {
    console.warn('Error al compartir ticket:', e);
  }
}
