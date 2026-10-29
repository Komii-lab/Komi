/**
 * Tipos del módulo de facturación electrónica (SUNAT / UBL 2.1) para Komi.com
 */

/** Tipos de documento (Catálogo 01 SUNAT) */
export const DOCUMENT_TYPES = {
  FACTURA: '01',
  BOLETA: '03',
  NOTA_CREDITO: '07',
  NOTA_DEBITO: '08',
  GUIA_REMISION: '09',
  NOTA_VENTA: 'NV',
} as const

export type DocumentType = (typeof DOCUMENT_TYPES)[keyof typeof DOCUMENT_TYPES]

/** Códigos de documento de identidad (Catálogo 06 SUNAT) */
export const IDENTITY_TYPES = {
  RUC: '6',
  DNI: '1',
  CARNET_EXTRANJERIA: '4',
  PASAPORTE: '7',
  OTROS: '0',
} as const

export type IdentityType = (typeof IDENTITY_TYPES)[keyof typeof IDENTITY_TYPES]

/** Unidades de medida (Catálogo 03 SUNAT) */
export const UNIT_CODES = {
  NIU: 'NIU', // Unidad
  KG: 'KGM',
  G: 'GRM',
  M: 'MTR',
  L: 'LTR',
  ML: 'MLT',
  PORCION: 'PR',
} as const

export type UnitCode = (typeof UNIT_CODES)[keyof typeof UNIT_CODES]

/** Datos fiscales del emisor */
export type InvoiceEmitterConfig = {
  ruc: string
  razonSocial: string
  nombreComercial?: string
  direccion: string
  ubigeo: string
  distrito: string
  provincia: string
  departamento: string
  pais: string
}

/** Datos del cliente / adquirente */
export type InvoiceCustomer = {
  identityType: IdentityType
  identityNumber: string
  name: string
  address?: string
  email?: string
} | null

/** Línea de detalle de comprobante */
export type InvoiceLine = {
  lineId: number
  description: string
  productCode?: string
  quantity: number
  unitCode: UnitCode | string
  unitPrice: number
  unitPriceInclTax: number
  lineBase: number
  lineTax: number
  lineTotal: number
  taxRate?: number
  taxExemptionCode?: string
}

export type InvoiceTotals = {
  subtotal: number
  igv: number
  total: number
  globalDiscount?: number
}

/** Datos para construir el XML de un comprobante */
export type InvoiceData = {
  documentType: DocumentType
  documentNumber: string // ej: "B001-00000001"
  issueDate: string // yyyy-MM-dd
  issueTime?: string // HH:mm:ss
  currency: string // "PEN"
  operationType?: string // Catálogo 51 (ej. "0101")
  paymentMeans?: string // Catálogo 59 (ej. "Contado")
  emitter: InvoiceEmitterConfig
  customer: InvoiceCustomer
  lines: InvoiceLine[]
  totals: InvoiceTotals
  notes?: string[]
  legends?: Array<{ code: string; text: string }>
  reference?: {
    type: DocumentType
    number: string
    reasonCode: string
    reasonDescription: string
  }
}

/** Resultado del CDR (Constancia de Recepción de SUNAT) */
export type CdrResult = {
  responseCode: number // 0 = Aceptado, >0 = Rechazado/Observado
  description: string
  notes: string[]
  cdrCode?: string
  responseDate?: string
  responseTime?: string
}

export const isCdrAccepted = (cdr: CdrResult): boolean => cdr.responseCode === 0

/** Estado del comprobante en base de datos */
export const INVOICE_STATUS = {
  PENDING: 'pending',
  SENDING: 'sending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  ERROR: 'error',
  LOCAL: 'local',
} as const

export type InvoiceStatus = (typeof INVOICE_STATUS)[keyof typeof INVOICE_STATUS]

/** Credenciales SOL */
export type SunatCredentials = {
  solUser: string
  solPassword: string
}

/** Resultado de envío sendBill */
export type SendBillResult = {
  cdrXml: string
  cdrB64: string
}

/** Configuración de facturación electrónica por restaurante */
export type EinvoiceConfig = {
  restaurantId: string
  slug: string
  enabled: boolean
  environment: 'beta' | 'produccion' | 'mock'
  emitter: InvoiceEmitterConfig
  solUser?: string
  solPassword?: string
  certPem?: string
  keyPem?: string
  taxRate: number
  taxExemptionCode?: string
  series: Partial<Record<DocumentType, string>>
}

export class InvoicingError extends Error {
  constructor(message: string, public code: string = 'INVOICING_ERROR') {
    super(message)
    this.name = 'InvoicingError'
  }
}
