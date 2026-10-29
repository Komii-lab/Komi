/**
 * Cliente del webservice SOAP de SUNAT (billService y billConsultService) para Komi.com.
 *
 * Envía el comprobante firmado y comprimido en ZIP vía SOAP (sendBill)
 * usando las credenciales SOL del emisor (UsernameToken).
 * Retorna el CDR (constancia de recepción) extraído del ZIP de respuesta.
 */

import AdmZip from 'adm-zip'
import { DOMParser, Element } from '@xmldom/xmldom'
import { SUNAT_CONSULT_URL, SUNAT_ENDPOINTS, SUNAT_TIMEOUT_MS, UBL_NS } from './constants'
import { parseCdr } from './cdr-parser'
import { isCdrAccepted, SunatCredentials, SendBillResult } from './types'

export type SunatSendError = {
  code?: string
  message: string
  retriable: boolean
}

export const DOCUMENT_STATUS = {
  ACCEPTED: 0,
  IN_PROCESS: 1,
  REJECTED: 2,
  VOIDED: 3,
  NOT_FOUND: 98,
} as const

export type GetStatusResult = {
  statusCode: number
  cdrB64?: string
  cdrXml?: string
}

export const DUPLICATE_MESSAGE_PATTERN =
  /duplicad|ya fue registrado|ya se encuentra registrado|ya se registro|ya fue ingresado|ya fue emitido/i

const escapeXml = (value: string): string =>
  (value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

const buildSoapEnvelope = (
  fileName: string,
  contentFileB64: string,
  creds: SunatCredentials
): string => {
  const { solUser, solPassword } = creds
  return `<?xml version="1.0" encoding="utf-8"?>
<soapenv:Envelope xmlns:soapenv="${UBL_NS.soap}" xmlns:ser="http://service.sunat.gob.pe" xmlns:wsse="${UBL_NS.wsse}">
  <soapenv:Header>
    <wsse:Security>
      <wsse:UsernameToken>
        <wsse:Username>${escapeXml(solUser)}</wsse:Username>
        <wsse:Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordText">${escapeXml(solPassword)}</wsse:Password>
      </wsse:UsernameToken>
    </wsse:Security>
  </soapenv:Header>
  <soapenv:Body>
    <ser:sendBill>
      <fileName>${escapeXml(fileName)}</fileName>
      <contentFile>${contentFileB64}</contentFile>
    </ser:sendBill>
  </soapenv:Body>
</soapenv:Envelope>`
}

const MAX_CDR_ZIP_BYTES = 5 * 1024 * 1024
const MAX_CDR_XML_BYTES = 2 * 1024 * 1024

/** Comprimir el XML firmado en ZIP con la nomenclatura que exige SUNAT */
export const zipSignedXml = (fileName: string, signedXml: string): Buffer => {
  const xmlName = fileName.replace(/\.zip$/i, '.xml')
  const zip = new AdmZip()
  zip.addFile(xmlName, Buffer.from(signedXml, 'utf8'))
  return zip.toBuffer()
}

/** Extraer el CDR (XML) del ZIP devuelto en applicationResponse */
export const extractCdrFromZip = (zipBuffer: Buffer): string => {
  if (!Buffer.isBuffer(zipBuffer) || zipBuffer.length > MAX_CDR_ZIP_BYTES) {
    throw new Error('El ZIP de respuesta de SUNAT excede el tamaño máximo permitido.')
  }
  const zip = new AdmZip(zipBuffer)
  const entries = zip.getEntries()
  const cdrEntry = entries.find((e) => !e.isDirectory && e.entryName.toLowerCase().endsWith('.xml'))
  if (!cdrEntry) {
    throw new Error('El ZIP de respuesta de SUNAT no contiene el CDR (XML).')
  }
  const data = cdrEntry.getData()
  if (data.length > MAX_CDR_XML_BYTES) {
    throw new Error('El CDR (XML) de SUNAT excede el tamaño máximo permitido.')
  }
  return data.toString('utf8')
}

const findElementByLocalName = (node: Element, localName: string): Element | null => {
  if (node.localName === localName) return node
  for (let i = 0; i < node.childNodes.length; i++) {
    const child = node.childNodes[i]
    if (child.nodeType === 1) {
      const found = findElementByLocalName(child as Element, localName)
      if (found) return found
    }
  }
  return null
}

const collectTextByLocalName = (node: Element, localName: string): string[] => {
  const results: string[] = []
  const walk = (el: Element): void => {
    const text = el.textContent?.trim()
    if (el.localName === localName && text) results.push(text)
    for (let i = 0; i < el.childNodes.length; i++) {
      const child = el.childNodes[i]
      if (child.nodeType === 1) walk(child as Element)
    }
  }
  walk(node)
  return results
}

const extractSunatCode = (text: string): string | null => {
  const trimmed = text.trim()
  if (/^\d{1,5}$/.test(trimmed)) return trimmed
  const match = /(^|\D)(0100|0140|98|2334)(\D|$)/.exec(text)
  return match ? match[2] : null
}

const parseSoapFault = (body: string): SunatSendError | null => {
  let faultCode = ''
  let faultString = ''
  let detailText = ''
  try {
    const doc = new DOMParser().parseFromString(body, 'text/xml')
    const root = doc.documentElement
    const rootEl = root && root.nodeType === 1 ? (root as Element) : null
    const fault = rootEl ? findElementByLocalName(rootEl, 'Fault') : null
    if (!fault) return null
    faultCode = findElementByLocalName(fault, 'faultcode')?.textContent?.trim() || ''
    faultString = findElementByLocalName(fault, 'faultstring')?.textContent?.trim() || ''
    detailText = collectTextByLocalName(fault, 'detail')
      .concat(collectTextByLocalName(fault, 'code'))
      .join(' ')
  } catch {
    faultCode = /<faultcode[^>]*>([^<]+)<\/faultcode>/.exec(body)?.[1] || ''
    faultString = /<faultstring[^>]*>([^<]*)<\/faultstring>/.exec(body)?.[1] || ''
    detailText = /<detail[^>]*>([\s\S]*?)<\/detail>/.exec(body)?.[1] || ''
    if (!faultCode && !faultString && !detailText) return null
  }

  const searchSpace = `${faultString}\n${detailText}`
  const faultBusinessCode = /[.:](\d{3,5})$/.exec(faultCode)?.[1]
  const businessCode = faultBusinessCode || extractSunatCode(detailText) || extractSunatCode(searchSpace)
  const duplicateByText = DUPLICATE_MESSAGE_PATTERN.test(searchSpace)

  return {
    code: businessCode || (duplicateByText ? 'DUPLICATE' : faultCode || 'SUNAT_FAULT'),
    message: faultString || 'SUNAT devolvió un error sin detalle',
    retriable: businessCode === '0140' || businessCode === '0100',
  }
}

/** Enviar petición HTTP SOAP con timeout y abort controller */
const postSoap = async (
  url: string,
  envelope: string,
  soapAction: string
): Promise<{ ok: boolean; status: number; body: string }> => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), SUNAT_TIMEOUT_MS)
  const startedAt = Date.now()
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/xml; charset=utf-8',
        SOAPAction: soapAction,
      },
      body: envelope,
      signal: controller.signal,
    })
    const body = await response.text()
    return { ok: response.ok, status: response.status, body }
  } catch (err) {
    const aborted = (err as Error)?.name === 'AbortError'
    throw {
      code: aborted ? 'TIMEOUT' : 'NETWORK',
      message: aborted
        ? `SUNAT no respondió dentro de los ${SUNAT_TIMEOUT_MS / 1000}s permitidos (timeout de conexión).`
        : `Error de red al conectar con SUNAT: ${(err as Error).message}`,
      retriable: true,
    } as SunatSendError
  } finally {
    clearTimeout(timeout)
  }
}

const decodeCdr = (cdrB64: string): string => {
  const buffer = Buffer.from(cdrB64, 'base64')
  try {
    return extractCdrFromZip(buffer)
  } catch {
    return buffer.toString('utf8')
  }
}

/**
 * Enviar un comprobante firmado a SUNAT vía sendBill.
 */
export const sendBill = async (
  environment: 'beta' | 'produccion',
  fileName: string,
  signedXml: string,
  creds: SunatCredentials
): Promise<SendBillResult> => {
  const url = SUNAT_ENDPOINTS[environment]
  const zip = zipSignedXml(fileName, signedXml)
  const contentFileB64 = zip.toString('base64')
  const envelope = buildSoapEnvelope(fileName, contentFileB64, creds)

  const response = await postSoap(url, envelope, 'urn:sendBill')
  const body = response.body

  if (!response.ok) {
    const fault = parseSoapFault(body)
    throw {
      code: fault?.code || `HTTP ${response.status}`,
      message: fault?.message || `SUNAT respondió status HTTP ${response.status}`,
      retriable: fault ? fault.retriable : (response.status >= 500 || response.status === 429),
    } as SunatSendError
  }

  const match = /<applicationResponse[^>]*>([\s\S]*?)<\/applicationResponse>/.exec(body)
  if (!match) {
    const fault = parseSoapFault(body)
    if (fault) throw fault
    throw {
      code: 'NO_CDR',
      message: 'SUNAT no devolvió la constancia (applicationResponse) en la respuesta.',
      retriable: true,
    } as SunatSendError
  }

  const cdrB64 = match[1].trim()
  try {
    const cdrXml = decodeCdr(cdrB64)
    if (parseCdr(cdrXml).responseCode < 0) throw new Error('CDR sin ResponseCode válido')
    return { cdrXml, cdrB64 }
  } catch {
    throw {
      code: 'INVALID_CDR',
      message: 'SUNAT devolvió una constancia ilegible o corrupta.',
      retriable: true,
    } as SunatSendError
  }
}

const buildGetStatusEnvelope = (
  ruc: string,
  docType: string,
  series: string,
  correlative: number,
  creds: SunatCredentials
): string => {
  const { solUser, solPassword } = creds
  return `<?xml version="1.0" encoding="utf-8"?>
<soapenv:Envelope xmlns:soapenv="${UBL_NS.soap}" xmlns:ser="http://service.sunat.gob.pe" xmlns:wsse="${UBL_NS.wsse}">
  <soapenv:Header>
    <wsse:Security>
      <wsse:UsernameToken>
        <wsse:Username>${escapeXml(solUser)}</wsse:Username>
        <wsse:Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordText">${escapeXml(solPassword)}</wsse:Password>
      </wsse:UsernameToken>
    </wsse:Security>
  </soapenv:Header>
  <soapenv:Body>
    <ser:getStatusCdr>
      <rucComprobante>${escapeXml(ruc)}</rucComprobante>
      <tipoComprobante>${escapeXml(docType)}</tipoComprobante>
      <serieComprobante>${escapeXml(series)}</serieComprobante>
      <numeroComprobante>${correlative}</numeroComprobante>
    </ser:getStatusCdr>
  </soapenv:Body>
</soapenv:Envelope>`
}

/**
 * Recuperar el CDR de un comprobante emitido previamente mediante getStatusCdr (billConsultService).
 */
export const getStatus = async (
  environment: 'beta' | 'produccion',
  ruc: string,
  docType: string,
  documentNumber: string,
  creds: SunatCredentials
): Promise<GetStatusResult> => {
  const [series, correlativeStr] = documentNumber.split('-')
  const correlative = /^\d+$/.test(correlativeStr || '') ? parseInt(correlativeStr, 10) : NaN
  if (!series || isNaN(correlative) || correlative <= 0) {
    throw {
      code: 'INVALID_DOC_NUMBER',
      message: `Número de documento inválido para consulta de estado: ${documentNumber}`,
      retriable: false,
    } as SunatSendError
  }

  if (environment === 'beta') {
    throw {
      code: 'CONSULT_UNSUPPORTED',
      message: 'SUNAT no ofrece recuperación de CDR para el ambiente de pruebas (beta).',
      retriable: false,
    } as SunatSendError
  }

  const envelope = buildGetStatusEnvelope(ruc, docType, series, correlative, creds)
  const response = await postSoap(SUNAT_CONSULT_URL, envelope, 'urn:getStatusCdr')
  const body = response.body

  if (!response.ok) {
    const fault = parseSoapFault(body)
    throw {
      code: fault?.code || `HTTP ${response.status}`,
      message: fault?.message || `SUNAT respondió ${response.status}`,
      retriable: fault ? fault.retriable : (response.status >= 500 || response.status === 429),
    } as SunatSendError
  }

  const fault = parseSoapFault(body)
  if (fault) throw fault

  const doc = new DOMParser().parseFromString(body, 'text/xml')
  const root = doc.documentElement
  const statusCdr = root ? findElementByLocalName(root, 'statusCdr') : null
  const code = statusCdr ? findElementByLocalName(statusCdr, 'statusCode')?.textContent?.trim() : undefined
  const message = statusCdr ? findElementByLocalName(statusCdr, 'statusMessage')?.textContent?.trim() : undefined
  const cdrB64 = statusCdr ? findElementByLocalName(statusCdr, 'content')?.textContent?.trim() : undefined

  if (code === '0004' && cdrB64) {
    try {
      const cdrXml = decodeCdr(cdrB64)
      const cdr = parseCdr(cdrXml)
      if (cdr.responseCode < 0) throw new Error('El CDR no contiene ResponseCode válido')
      return {
        statusCode: isCdrAccepted(cdr) ? DOCUMENT_STATUS.ACCEPTED : DOCUMENT_STATUS.REJECTED,
        cdrB64,
        cdrXml,
      }
    } catch {
      throw {
        code: 'INVALID_CDR',
        message: 'SUNAT devolvió una constancia ilegible en la consulta de estado.',
        retriable: true,
      } as SunatSendError
    }
  }

  if (code === '0127') return { statusCode: DOCUMENT_STATUS.NOT_FOUND }
  if (code === '0140') return { statusCode: DOCUMENT_STATUS.IN_PROCESS }

  throw {
    code: code || 'NO_STATUS',
    message: message || 'SUNAT no devolvió una constancia verificable en getStatusCdr.',
    retriable: true,
  } as SunatSendError
}
