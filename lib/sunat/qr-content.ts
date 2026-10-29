/**
 * Contenido del código QR de la representación impresa de comprobantes
 * electrónicos según el estándar de SUNAT (Anexo N.° 7 del Manual del Programador SEE).
 *
 * Formato: RUC|TIPO_DOC|SERIE|CORRELATIVO|IGV|TOTAL|FECHA|TIPO_DOC_CLI|NUM_DOC_CLI|HASH
 */

export type QrInvoiceData = {
  rucEmisor: string
  tipoComprobante: string // '01' | '03' | '07' | '08' | 'NV'
  serie: string
  correlativo: number | string
  igv: number
  total: number
  fechaEmision: string // AAAA-MM-DD
  tipoDocAdquirente: string // '1' (DNI), '6' (RUC), '0' (Varios)
  nroDocAdquirente: string
  hash?: string
}

export const buildQrContent = (data: QrInvoiceData): string => {
  const fields = [
    data.rucEmisor,
    data.tipoComprobante,
    data.serie,
    String(data.correlativo).padStart(8, '0'),
    data.igv.toFixed(2),
    data.total.toFixed(2),
    data.fechaEmision,
    data.tipoDocAdquirente,
    data.nroDocAdquirente,
  ]
  if (data.hash) {
    fields.push(data.hash)
  }
  return fields.join('|')
}

/**
 * Fecha de emisión del QR (AAAA-MM-DD) en zona horaria oficial de Perú (America/Lima).
 * Previene desfases cuando la fecha UTC cruza la medianoche.
 */
export const formatQrEmissionDate = (date: number | string | Date = new Date()): string => {
  const d = new Date(date)
  if (isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d)
}

/**
 * Hora de emisión en hora de Perú (HH:mm:ss)
 */
export const formatEmissionTime = (date: number | string | Date = new Date()): string => {
  const d = new Date(date)
  if (isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(d)
}
