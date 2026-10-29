/**
 * Constantes del módulo de facturación electrónica SUNAT para Komi.com
 * (SEE del Contribuyente - UBL 2.1)
 */

/** Webservices oficiales de SUNAT para envío de comprobantes */
export const SUNAT_ENDPOINTS = {
  beta: process.env.SUNAT_BILL_URL_BETA || 'https://e-beta.sunat.gob.pe/ol-ti-itcpfegem-beta/billService',
  produccion: process.env.SUNAT_BILL_URL || 'https://e-factura.sunat.gob.pe/ol-ti-itcpfegem/billService',
} as const

/** Recuperación de CDR por getStatusCdr en billConsultService */
export const SUNAT_CONSULT_URL =
  process.env.SUNAT_CONSULT_URL || 'https://e-factura.sunat.gob.pe/ol-it-wsconscpegem/billConsultService'

/** WSDL oficial de SUNAT */
export const SUNAT_WSDL = {
  beta: 'https://e-beta.sunat.gob.pe/ol-ti-itcpfegem-beta/billService?wsdl',
  produccion: 'https://e-factura.sunat.gob.pe/ol-ti-itcpfegem/billService?wsdl',
} as const

/** Timeout de conexión a SUNAT (ms) */
export const SUNAT_TIMEOUT_MS = 45000

/** Namespaces oficiales UBL 2.1 */
export const UBL_NS = {
  invoice: 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2',
  creditNote: 'urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2',
  cac: 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2',
  cbc: 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
  ext: 'urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2',
  ds: 'http://www.w3.org/2000/09/xmldsig#',
  ar: 'urn:oasis:names:specification:ubl:schema:xsd:ApplicationResponse-2',
  soap: 'http://schemas.xmlsoap.org/soap/envelope/',
  wsse: 'http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd',
} as const

/** Algoritmos de firma digital (SUNAT exige RSA-SHA256 + C14N 1.0 + digest SHA-256) */
export const XMLDSIG_ALGORITHMS = {
  canonicalization: 'http://www.w3.org/TR/2001/REC-xml-c14n-20010315',
  signature: 'http://www.w3.org/2001/04/xmldsig-more#rsa-sha256',
  digest: 'http://www.w3.org/2001/04/xmlenc#sha256',
  envelopedSignature: 'http://www.w3.org/2000/09/xmldsig#enveloped-signature',
} as const

/** Tasa de IGV por defecto (16% IGV + 2% IPM = 18%) */
export const DEFAULT_TAX_RATE = 18

/** Códigos de tributo (Catálogo 05) */
export const TAX_CODES = {
  IGV: '1000',
  EXONERADO: '9997',
  INAFECTO: '9998',
  EXPORTACION: '9995',
  GRATUITO: '9996',
} as const

/** Esquemas de tributo según Catálogo 05 */
export const TAX_SCHEMES: Record<string, { id: string; name: string; taxTypeCode: string }> = {
  [TAX_CODES.IGV]: { id: '1000', name: 'IGV', taxTypeCode: 'VAT' },
  [TAX_CODES.EXONERADO]: { id: '9997', name: 'EXO', taxTypeCode: 'VAT' },
  [TAX_CODES.INAFECTO]: { id: '9998', name: 'INA', taxTypeCode: 'FRE' },
  [TAX_CODES.EXPORTACION]: { id: '9995', name: 'EXP', taxTypeCode: 'FRE' },
  [TAX_CODES.GRATUITO]: { id: '9996', name: 'GRA', taxTypeCode: 'FRE' },
}

/** Códigos de afectación del IGV (Catálogo 07) */
export const TAX_EXEMPTION_CODES = {
  GRAVADO: '10',
  EXONERADO: '20',
  INAFECTO: '30',
} as const

/** Leyendas tributarias de SUNAT (Catálogo 52) */
export const SUNAT_LEGENDS = {
  AMAZON_GOODS: {
    code: '2001',
    text: 'BIENES TRANSFERIDOS EN LA AMAZONÍA REGIÓN SELVA PARA SER CONSUMIDOS EN LA MISMA',
  },
  AMAZON_SERVICES: {
    code: '2002',
    text: 'SERVICIOS PRESTADOS EN LA AMAZONÍA REGIÓN SELVA PARA SER CONSUMIDOS EN LA MISMA',
  },
} as const

/** Series por defecto según tipo de documento */
export const DEFAULT_SERIES: Record<string, string> = {
  '01': 'F001',
  '03': 'B001',
  '07': 'FC01',
  '07_03': 'BC01',
  '08': 'FD01',
  '08_03': 'BD01',
  '09': 'T001',
  'NV': 'NV01',
}
