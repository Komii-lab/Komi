import { createAdminClient } from '@/lib/supabase/server';
import {
  calculateInvoiceTaxes,
  generateSunatQrString,
  LineItemInput,
  CalculatedLineItem,
} from '@/lib/sunat/tax-calculator';
import { buildInvoiceXml } from '@/lib/sunat/ubl-builder';
import { signXml } from '@/lib/sunat/xml-signer';
import { sendBill, getStatus, DOCUMENT_STATUS, SunatSendError } from '@/lib/sunat/sunat-client';
import { parseCdr } from '@/lib/sunat/cdr-parser';
import { buildQrContent, formatQrEmissionDate, formatEmissionTime } from '@/lib/sunat/qr-content';
import {
  DOCUMENT_TYPES,
  DocumentType,
  InvoiceData,
  InvoiceEmitterConfig,
  InvoiceCustomer,
  InvoiceLine,
  isCdrAccepted,
  UNIT_CODES,
} from '@/lib/sunat/types';

export type InvoiceDocType = 'BOLETA' | 'FACTURA' | 'NTV';

export interface IssueInvoiceInput {
  docType: InvoiceDocType;
  items: LineItemInput[];
  customer: {
    tipoDoc: 'dni' | 'ruc' | 'ninguno';
    numDoc: string;
    denominacion: string;
    direccion?: string;
  };
  paymentMethod: string;
  orderTitle?: string;
}

export interface IssuedInvoice {
  id: string;
  docType: InvoiceDocType;
  serie: string;
  number: number;
  formattedNumber: string; // Ej: "B001-00000014"
  emisor: {
    ruc: string;
    razonSocial: string;
    nombreComercial: string;
    direccion: string;
    ubigeo?: string;
  };
  cliente: {
    tipoDoc: 'dni' | 'ruc' | 'ninguno';
    numDoc: string;
    denominacion: string;
    direccion?: string;
  };
  fechaEmision: string;
  horaEmision: string;
  moneda: 'PEN';
  subtotal: number;
  igv: number;
  total: number;
  paymentMethod: string;
  items: CalculatedLineItem[];
  amountInWords: string;
  qrString: string;
  hash: string;
  sunatStatus: 'ACEPTADO' | 'LOCAL' | 'RECHAZADO' | 'ERROR';
  sunatDescription: string;
  sunatResponseCode?: number;
  sunatNotes?: string[];
  xmlSigned?: string;
  cdrXml?: string;
  cdrB64?: string;
  isMock: boolean;
}

// Secuencias correlativas en memoria para fallback en desarrollo offline
const memorySequences: Record<string, number> = {
  NTV: 1,
  BOLETA: 1,
  FACTURA: 1,
};

/**
 * Obtiene la configuración SUNAT guardada para el restaurante
 */
export async function getSunatSettings(tenantSlug?: string): Promise<any> {
  try {
    const supabase = createAdminClient();
    if (tenantSlug && tenantSlug !== 'quebravazo') {
      const { data: tenantData } = await supabase
        .from('site_settings')
        .select('value')
        .eq('key', `restaurant_sunat_settings_${tenantSlug}`)
        .maybeSingle();

      if (tenantData?.value) {
        return tenantData.value;
      }
    }

    const { data } = await supabase
      .from('site_settings')
      .select('value')
      .eq('key', 'restaurant_sunat_settings')
      .maybeSingle();

    if (data?.value) {
      return data.value;
    }
  } catch {
    // Fallback silencioso
  }
  return null;
}

/**
 * Obtiene e incrementa el número correlativo para la serie aislado por restaurante
 */
export async function getNextCorrelative(
  docType: InvoiceDocType,
  customSerie?: string,
  restaurantId?: string
): Promise<{ serie: string; number: number }> {
  const defaultSerie = docType === 'FACTURA' ? 'F001' : docType === 'BOLETA' ? 'B001' : 'NV01';
  const serie = customSerie && customSerie.trim().length >= 3 ? customSerie.trim().toUpperCase() : defaultSerie;

  try {
    const supabase = createAdminClient();

    // 1. Intentar invocar la RPC next_invoice_correlative (bloqueo pesimista FOR UPDATE en PostgreSQL)
    if (restaurantId) {
      try {
        const { data: rpcNum, error: rpcErr } = await supabase.rpc('next_invoice_correlative', {
          p_restaurant_id: restaurantId,
          p_serie: serie,
        });
        if (!rpcErr && typeof rpcNum === 'number' && rpcNum > 0) {
          return { serie, number: rpcNum };
        }
      } catch {
        // La función RPC no ha sido creada aún en la BD del usuario, continuar con query tradicional
      }
    }

    // 2. Query tradicional por si la RPC no existe aún
    let query = supabase
      .from('invoice_series')
      .select('current_number')
      .eq('serie', serie);

    if (restaurantId) {
      query = query.eq('restaurant_id', restaurantId);
    } else {
      query = query.is('restaurant_id', null);
    }

    const { data } = await query.maybeSingle();

    let nextNum = 1;
    if (data && typeof data.current_number === 'number') {
      nextNum = data.current_number + 1;
      let updateQuery = supabase
        .from('invoice_series')
        .update({ current_number: nextNum, updated_at: new Date().toISOString() })
        .eq('serie', serie);

      if (restaurantId) {
        updateQuery = updateQuery.eq('restaurant_id', restaurantId);
      } else {
        updateQuery = updateQuery.is('restaurant_id', null);
      }
      await updateQuery;
    } else {
      const insertPayload: Record<string, any> = {
        serie,
        doc_type: docType,
        current_number: nextNum,
      };
      if (restaurantId) {
        insertPayload.restaurant_id = restaurantId;
      }
      await supabase.from('invoice_series').insert(insertPayload);
    }

    return { serie, number: nextNum };
  } catch (err) {
    console.warn('[Correlative] Error al consultar correlativo en BD, usando memoria:', err);
    const memKey = `${restaurantId || 'global'}_${docType}`;
    const current = memorySequences[memKey] || memorySequences[docType] || 1;
    memorySequences[memKey] = current + 1;
    return { serie, number: current };
  }
}

/**
 * Emite un comprobante electrónico (Boleta, Factura) o comercial (Nota de Venta) en Komi.com.
 *
 * Utiliza el SEE del Contribuyente nativo en Node.js:
 * 1. Genera UBL 2.1 XML
 * 2. Firma con XMLDSig (C14N 1.0, RSA-SHA256)
 * 3. Comprime en ZIP y envía vía SOAP WS-Security a SUNAT
 * 4. Procesa y almacena el CDR oficial
 */
export async function issueInvoice(
  input: IssueInvoiceInput,
  tenantSlug?: string,
  restaurantId?: string
): Promise<IssuedInvoice> {
  const now = new Date();
  const fechaEmision = formatQrEmissionDate(now);
  const horaEmision = formatEmissionTime(now);

  // 1. Cargar configuración fiscal guardada
  const savedSettings = await getSunatSettings(tenantSlug);

  if (
    (input.docType === 'BOLETA' || input.docType === 'FACTURA') &&
    savedSettings &&
    savedSettings.electronicBillingEnabled === false
  ) {
    throw new Error(
      'La Facturación Electrónica SUNAT (Boletas/Facturas) no está habilitada para el plan o cuenta de este restaurante. Solo se permite emitir Nota de Venta (Ticket interno). Comuníquese con el Super Administrador.'
    );
  }

  // 2. Resolver emisor
  let fallbackName = 'Restaurante';
  let fallbackAddress = '';

  if (tenantSlug) {
    try {
      const { getTenantBySlugFromDb } = await import('@/lib/tenant-resolver');
      const tenantRecord = await getTenantBySlugFromDb(tenantSlug);
      if (tenantRecord) {
        fallbackName = tenantRecord.name || fallbackName;
        fallbackAddress = tenantRecord.address || fallbackAddress;
      }
    } catch {
      // Ignorar fallback
    }
  }

  const emisor: InvoiceEmitterConfig = {
    ruc: (savedSettings?.ruc || process.env.SUNAT_EMISOR_RUC || '').trim(),
    razonSocial: (savedSettings?.razonSocial || fallbackName).trim(),
    nombreComercial: (savedSettings?.nombreComercial || fallbackName).trim(),
    direccion: (savedSettings?.direccion || fallbackAddress).trim(),
    ubigeo: (savedSettings?.sunatUbigeo || '150101').trim(),
    distrito: (savedSettings?.distrito || 'Lima').trim(),
    provincia: (savedSettings?.provincia || 'Lima').trim(),
    departamento: (savedSettings?.departamento || 'Lima').trim(),
    pais: 'PE',
  };

  // Validar RUC para comprobantes fiscales
  if ((input.docType === 'BOLETA' || input.docType === 'FACTURA') && (!emisor.ruc || emisor.ruc.length !== 11)) {
    throw new Error(
      'Para emitir comprobantes electrónicos SUNAT (Boleta o Factura), es obligatorio registrar un RUC válido de 11 dígitos en la Configuración Fiscal del restaurante.'
    );
  }

  // 3. Cálculos tributarios estrictos (antes de consumir correlativo)
  const taxes = calculateInvoiceTaxes(input.items);

  // Regla tributaria obligatoria SUNAT: Boletas > S/ 700.00 requieren identificar al cliente
  if (input.docType === 'BOLETA' && taxes.total > 700) {
    const docNum = (input.customer?.numDoc || '').trim();
    if (!docNum || docNum === '00000000' || input.customer?.tipoDoc === 'ninguno') {
      throw new Error(
        'Según la normativa legal de SUNAT, las boletas de venta con importe total superior a S/ 700.00 deben identificar obligatoriamente al cliente con DNI o documento de identidad.'
      );
    }
  }

  // 4. Determinar modo de facturación y validar credenciales antes de consumir correlativo
  const billingMode: 'beta' | 'produccion' | 'mock' =
    savedSettings?.billingMode === 'production' || savedSettings?.billingMode === 'produccion'
      ? 'produccion'
      : savedSettings?.billingMode === 'beta'
      ? 'beta'
      : 'mock';

  const solUser = (savedSettings?.solUser || process.env.SUNAT_SOL_USER || '').trim();
  const solPassword = (savedSettings?.solPassword || process.env.SUNAT_SOL_PASSWORD || '').trim();
  const certPem = (savedSettings?.certPem || process.env.SUNAT_CERT_PEM || '').trim();
  const keyPem = (savedSettings?.keyPem || process.env.SUNAT_KEY_PEM || '').trim();

  if (
    input.docType !== 'NTV' &&
    (billingMode === 'beta' || billingMode === 'produccion') &&
    (!certPem || !keyPem || !solUser || !solPassword)
  ) {
    throw new Error(
      `Configuración SUNAT incompleta para modo ${billingMode}: faltan certificado digital o credenciales SOL.`
    );
  }

  // 5. Obtener correlativo atómico
  const customSerie =
    input.docType === 'FACTURA'
      ? savedSettings?.serieFactura
      : input.docType === 'BOLETA'
      ? savedSettings?.serieBoleta
      : savedSettings?.serieNotaVenta;

  const { serie, number } = await getNextCorrelative(input.docType, customSerie, restaurantId);
  const formattedNumber = `${serie}-${String(number).padStart(8, '0')}`;

  let sunatStatus: 'ACEPTADO' | 'LOCAL' | 'RECHAZADO' | 'ERROR' = 'LOCAL';
  let sunatDescription = 'Comprobante interno emitido correctamente.';
  let sunatResponseCode: number | undefined;
  let sunatNotes: string[] = [];
  let xmlSigned: string | undefined;
  let cdrXml: string | undefined;
  let cdrB64: string | undefined;
  let hash = `HASH-${serie}-${number}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
  let isMock = true;

  // CASO A: NOTA DE VENTA INTERNA (NTV)
  if (input.docType === 'NTV') {
    sunatStatus = 'LOCAL';
    sunatDescription = 'Comprobante interno de venta (Ticket no tributario).';
    isMock = true;
  }
  // CASO B: BOLETA O FACTURA EN MODO SIMULADOR / MOCK
  else if (billingMode === 'mock') {
    sunatStatus = 'ACEPTADO';
    sunatDescription = 'Comprobante emitido exitosamente (Modo Simulación / Pruebas Komi.com).';
    sunatResponseCode = 0;
    isMock = true;
  }
  // CASO C: EMISIÓN FISCAL REAL ANTE SUNAT (SEE DEL CONTRIBUYENTE: BETA O PRODUCCIÓN)
  else {
    isMock = false;
    const docTypeCode: DocumentType =
      input.docType === 'FACTURA' ? DOCUMENT_TYPES.FACTURA : DOCUMENT_TYPES.BOLETA;

    // Mapeo del cliente
    let customerData: InvoiceCustomer = null;
    if (input.customer && input.customer.numDoc) {
      customerData = {
        identityType: input.customer.tipoDoc === 'ruc' ? '6' : input.customer.tipoDoc === 'dni' ? '1' : '0',
        identityNumber: input.customer.numDoc.trim(),
        name: input.customer.denominacion.trim(),
        address: input.customer.direccion?.trim(),
      };
    }

    // Mapeo de líneas
    const invoiceLines: InvoiceLine[] = taxes.items.map((it, idx) => ({
      lineId: idx + 1,
      description: it.name,
      quantity: it.quantity,
      unitCode: UNIT_CODES.NIU,
      unitPrice: it.unitValue,
      unitPriceInclTax: it.priceWithTax,
      lineBase: it.lineBase,
      lineTax: it.lineTax,
      lineTotal: it.lineTotal,
      taxRate: 18,
      taxExemptionCode: '10', // Gravado - Operación Onerosa
    }));

    const invoiceData: InvoiceData = {
      documentType: docTypeCode,
      documentNumber: formattedNumber,
      issueDate: fechaEmision,
      issueTime: horaEmision,
      currency: 'PEN',
      operationType: '0101', // Venta interna
      paymentMeans: input.paymentMethod || 'Contado',
      emitter: emisor,
      customer: customerData,
      lines: invoiceLines,
      totals: {
        subtotal: taxes.subtotal,
        igv: taxes.igv,
        total: taxes.total,
      },
      legends: [
        {
          code: '1000',
          text: taxes.amountInWords,
        },
      ],
    };

    try {
      // 1. Construir XML UBL 2.1
      const unsignedXml = buildInvoiceXml(invoiceData, 18);

      // 2. Firmar digitalmente con certificado digital X.509
      const signResult = signXml(unsignedXml, keyPem, certPem);
      xmlSigned = signResult.signedXml;
      hash = signResult.digest;

      // 3. Enviar vía SOAP a SUNAT (sendBill)
      const fileName = `${emisor.ruc}-${docTypeCode}-${formattedNumber}.zip`;
      const fullSolUser = solUser.startsWith(emisor.ruc) ? solUser : `${emisor.ruc}${solUser}`;

      const billResult = await sendBill(
        billingMode,
        fileName,
        xmlSigned,
        { solUser: fullSolUser, solPassword }
      );

      cdrXml = billResult.cdrXml;
      cdrB64 = billResult.cdrB64;

      // 4. Analizar constancia de recepción (CDR)
      const parsedCdr = parseCdr(billResult.cdrXml);
      sunatResponseCode = parsedCdr.responseCode;
      sunatDescription = parsedCdr.description || 'Comprobante recibido por SUNAT';
      sunatNotes = parsedCdr.notes || [];

      if (isCdrAccepted(parsedCdr)) {
        sunatStatus = 'ACEPTADO';
      } else {
        sunatStatus = 'RECHAZADO';
      }
    } catch (sendError: any) {
      console.error('[SUNAT Client Error]:', sendError);

      // Manejo de contingencia por documento ya registrado o timeout
      if (sendError?.code === '98' || sendError?.code === '2334' || sendError?.code === 'DUPLICATE') {
        try {
          const fullSolUser = solUser.startsWith(emisor.ruc) ? solUser : `${emisor.ruc}${solUser}`;
          const statusResult = await getStatus(
            billingMode,
            emisor.ruc,
            docTypeCode,
            formattedNumber,
            { solUser: fullSolUser, solPassword }
          );

          if (statusResult.statusCode === DOCUMENT_STATUS.ACCEPTED && statusResult.cdrXml) {
            sunatStatus = 'ACEPTADO';
            sunatDescription = 'Comprobante previamente registrado y aceptado por SUNAT (recuperado por getStatusCdr).';
            cdrXml = statusResult.cdrXml;
            cdrB64 = statusResult.cdrB64;
          } else {
            sunatStatus = 'RECHAZADO';
            sunatDescription = sendError?.message || 'Comprobante duplicado o rechazado por SUNAT.';
          }
        } catch {
          sunatStatus = 'ERROR';
          sunatDescription = `SUNAT reportó duplicidad, pero no fue posible recuperar el CDR: ${sendError.message}`;
        }
      } else {
        sunatStatus = 'ERROR';
        sunatDescription = `Error de comunicación o rechazo SUNAT: ${sendError?.message || 'Error desconocido'}`;
      }
    }
  }

  // 6. Generar Código QR Reglamentario oficial
  const qrString = buildQrContent({
    rucEmisor: emisor.ruc,
    tipoComprobante:
      input.docType === 'FACTURA' ? '01' : input.docType === 'BOLETA' ? '03' : 'NV',
    serie,
    correlativo: number,
    igv: taxes.igv,
    total: taxes.total,
    fechaEmision,
    tipoDocAdquirente:
      input.customer.tipoDoc === 'ruc' ? '6' : input.customer.tipoDoc === 'dni' ? '1' : '0',
    nroDocAdquirente: input.customer.numDoc || '-',
    hash,
  });

  const invoice: IssuedInvoice = {
    id: `inv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    docType: input.docType,
    serie,
    number,
    formattedNumber,
    emisor: {
      ruc: emisor.ruc,
      razonSocial: emisor.razonSocial,
      nombreComercial: emisor.nombreComercial || emisor.razonSocial,
      direccion: emisor.direccion,
      ubigeo: emisor.ubigeo,
    },
    cliente: input.customer,
    fechaEmision,
    horaEmision,
    moneda: 'PEN',
    subtotal: taxes.subtotal,
    igv: taxes.igv,
    total: taxes.total,
    paymentMethod: input.paymentMethod,
    items: taxes.items,
    amountInWords: taxes.amountInWords,
    qrString,
    hash,
    sunatStatus,
    sunatDescription,
    sunatResponseCode,
    sunatNotes,
    xmlSigned,
    cdrXml,
    cdrB64,
    isMock,
  };

  // 7. Persistir en Supabase (issued_invoices)
  try {
    const supabase = createAdminClient();

    // Payload base compatible con el esquema actual existente en la base de datos
    const baseRow = {
      id: invoice.id,
      restaurant_id: restaurantId || null,
      doc_type: invoice.docType,
      formatted_number: invoice.formattedNumber,
      customer_doc: invoice.cliente.numDoc || '',
      customer_name: invoice.cliente.denominacion || '',
      total: invoice.total,
      subtotal: invoice.subtotal,
      igv: invoice.igv,
      payment_method: invoice.paymentMethod,
      payload: invoice, // Toda la información completa (hash, xmlSigned, cdrXml, items) preservada
      created_at: new Date().toISOString(),
    };

    // Intentar inserción con columnas extendidas (si la migración ya fue aplicada)
    const extendedRow = {
      ...baseRow,
      serie: invoice.serie,
      number: invoice.number,
      customer_doc_type: invoice.cliente.tipoDoc,
      customer_address: invoice.cliente.direccion || '',
      hash: invoice.hash,
      qr_string: invoice.qrString,
      sunat_status: invoice.sunatStatus,
      sunat_response_code: invoice.sunatResponseCode || (invoice.sunatStatus === 'ACEPTADO' ? 0 : null),
      sunat_description: invoice.sunatDescription,
      sunat_notes: invoice.sunatNotes || [],
      xml_signed: invoice.xmlSigned || null,
      cdr_xml: invoice.cdrXml || null,
      cdr_b64: invoice.cdrB64 || null,
    };

    const { error: insertErr } = await supabase.from('issued_invoices').insert(extendedRow);
    if (insertErr) {
      // Si el error es por columnas inexistentes en el esquema actual, guardar con el esquema base
      await supabase.from('issued_invoices').insert(baseRow);
    }
  } catch (dbErr) {
    console.warn('[DB Error]: No se pudo registrar issued_invoice en Supabase:', dbErr);
  }

  return invoice;
}
