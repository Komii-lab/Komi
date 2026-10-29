/**
 * Firma digital XMLDSig para comprobantes SUNAT (RSA-SHA256, C14N 1.0) en Komi.com.
 *
 * Implementación nativa conforme a la normativa SUNAT:
 *   - Reference URI="" (referencia completa al documento raíz)
 *   - Canonicalización C14N (http://www.w3.org/TR/2001/REC-xml-c14n-20010315)
 *   - Digest SHA-256 y firma RSA-SHA256
 *   - Inyección en ext:ExtensionContent
 */

import crypto from 'crypto'
import { C14nCanonicalization, SignedXml } from 'xml-crypto'
import { DOMParser, Element, Node } from '@xmldom/xmldom'
import { XMLDSIG_ALGORITHMS, UBL_NS } from './constants'
import { SIGNATURE_MARKER } from './ubl-builder'

const DS = XMLDSIG_ALGORITHMS
const DS_NS = UBL_NS.ds

/** Obtener instancia de canonicalizador C14N 1.0 */
const getC14nInstance = () => {
  if (typeof C14nCanonicalization === 'function') {
    return new C14nCanonicalization()
  }
  const C14nCtor = (SignedXml as any)?.CanonicalizationAlgorithms?.[DS.canonicalization]
  if (C14nCtor) return new C14nCtor()
  throw new Error('Algoritmo de canonicalización C14N no disponible en xml-crypto')
}

/** Canonicalizar un nodo XML (C14N 1.0 sin comentarios) */
const canonicalize = (
  node: Node,
  ancestorNamespaces: Array<{ prefix: string; namespaceURI: string }> = []
): string => {
  const c14n = getC14nInstance()
  const process = (c14n as any).process.bind(c14n) as (
    node: Node,
    options?: { ancestorNamespaces?: Array<{ prefix: string; namespaceURI: string }> }
  ) => string
  return process(node, { ancestorNamespaces })
}

/**
 * Colectar los namespaces declarados en los ancestros de un nodo.
 * El C14N de un elemento incluye todos los namespaces en scope.
 */
const collectAncestorNamespaces = (node: Element): Array<{ prefix: string; namespaceURI: string }> => {
  const result: Array<{ prefix: string; namespaceURI: string }> = []
  let current: Node | null = node.parentNode
  while (current && current.nodeType === 1) {
    const el = current as Element
    if (el.attributes) {
      for (let i = 0; i < el.attributes.length; i++) {
        const attr = el.attributes[i]
        if (attr.prefix === 'xmlns') {
          result.push({ prefix: attr.localName || attr.name, namespaceURI: attr.value })
        } else if (attr.name === 'xmlns') {
          result.push({ prefix: '', namespaceURI: attr.value })
        }
      }
    }
    current = current.parentNode
  }
  return result
}

/** Canonicalizar el SignedInfo incluyendo los namespaces de los ancestros */
const canonicalizeSignedInfo = (
  node: Element,
  ancestorNamespaces: Array<{ prefix: string; namespaceURI: string }>
): string => {
  const defaultNs = ancestorNamespaces.find((a) => a.prefix === '')
  const filtered = ancestorNamespaces.filter((a) => a.prefix !== '')
  let out = canonicalize(node, filtered)
  if (defaultNs) {
    const insert = ` xmlns="${escapeXml(defaultNs.namespaceURI)}"`
    out = out.replace(/^<[^>\s]+/, (m) => m + insert)
  }
  return out
}

/** Extraer el base64 limpio de un certificado PEM */
const stripPem = (pem: string): string => {
  const match = pem.match(/-----BEGIN CERTIFICATE-----\s*([\s\S]*?)\s*-----END CERTIFICATE-----/)
  return match ? match[1].replace(/\s+/g, '') : pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')
}

/** Buscar un elemento por local-name dentro de un árbol */
const findElement = (node: Element | null, localName: string): Element | null => {
  if (!node) return null
  if (node.localName === localName) return node
  for (let i = 0; i < node.childNodes.length; i++) {
    const child = node.childNodes[i]
    if (child.nodeType === 1) {
      const found = findElement(child as Element, localName)
      if (found) return found
    }
  }
  return null
}

const findText = (node: Element, localName: string): string | null => {
  const el = findElement(node, localName)
  if (!el) return null
  return el.textContent || null
}

const escapeXml = (value: string): string =>
  (value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

/**
 * Digest SHA-256 del elemento raíz en C14N (enveloped-signature).
 */
export const computeDigest = (xml: string): string => {
  const doc = new DOMParser().parseFromString(xml.replace(SIGNATURE_MARKER, ''), 'text/xml')
  const root = doc.documentElement
  if (!root || root.nodeType !== 1) throw new Error('No se pudo parsear el XML para firmar')
  const canonical = canonicalize(root)
  return crypto.createHash('sha256').update(canonical).digest('base64')
}

/** Construir el SignedInfo XML estándar SUNAT */
export const buildSignedInfo = (digestValue: string): string => {
  return `<ds:SignedInfo>
<ds:CanonicalizationMethod Algorithm="${DS.canonicalization}"/>
<ds:SignatureMethod Algorithm="${DS.signature}"/>
<ds:Reference URI="">
<ds:Transforms>
<ds:Transform Algorithm="${DS.envelopedSignature}"/>
<ds:Transform Algorithm="${DS.canonicalization}"/>
</ds:Transforms>
<ds:DigestMethod Algorithm="${DS.digest}"/>
<ds:DigestValue>${digestValue}</ds:DigestValue>
</ds:Reference>
</ds:SignedInfo>`
}

/**
 * Firmar el SignedInfo (RSA-SHA256).
 */
export const signSignedInfo = (
  signedInfoXml: string,
  keyPem: string,
  signedDocumentXml: string
): string => {
  const doc = new DOMParser().parseFromString(signedDocumentXml, 'text/xml')
  const signedInfoNode = findElement(doc.documentElement, 'SignedInfo')
  if (!signedInfoNode) throw new Error('No se encontró SignedInfo para firmar')
  const ancestorNs = collectAncestorNamespaces(signedInfoNode)
  const canonical = canonicalizeSignedInfo(signedInfoNode, ancestorNs)
  const signature = crypto.sign('RSA-SHA256', Buffer.from(canonical), keyPem)
  if (!signature) throw new Error('Firma RSA-SHA256 fallida')
  return signature.toString('base64')
}

/**
 * Firmar digitalmente un XML UBL inyectando la firma en SIGNATURE_MARKER.
 */
export const signXml = (
  xml: string,
  keyPem: string,
  certPem: string
): { signedXml: string; digest: string } => {
  const digest = computeDigest(xml)
  const signedInfo = buildSignedInfo(digest)
  const certBase64 = stripPem(certPem)

  if (!xml.includes(SIGNATURE_MARKER)) {
    throw new Error('El XML no contiene el marcador de firma (SIGNATURE_MARKER)')
  }

  const placeholder = 'PLACEHOLDER_SIGNATURE_VALUE'
  const certObj = new crypto.X509Certificate(certPem)

  const skeleton = `<ds:Signature xmlns:ds="${DS_NS}" Id="SignatureKomi">
${signedInfo}
<ds:SignatureValue>${placeholder}</ds:SignatureValue>
<ds:KeyInfo>
<ds:X509Data>
<ds:X509SubjectName>${escapeXml(String(certObj.subject))}</ds:X509SubjectName>
<ds:X509Certificate>${certBase64}</ds:X509Certificate>
</ds:X509Data>
</ds:KeyInfo>
</ds:Signature>`

  const signedDocumentXml = xml.replace(SIGNATURE_MARKER, skeleton)
  const signatureValue = signSignedInfo(signedInfo, keyPem, signedDocumentXml)
  const finalSignedXml = signedDocumentXml.replace(placeholder, signatureValue)

  return { signedXml: finalSignedXml, digest }
}

/**
 * Extraer el valor DigestValue de un XML firmado existente
 */
export const extractDigestFromXml = (signedXml: string): string | null => {
  const doc = new DOMParser().parseFromString(signedXml, 'text/xml')
  const signatureEl = findElement(doc.documentElement, 'Signature')
  if (!signatureEl) return null
  return findText(signatureEl, 'DigestValue')
}

/**
 * Verificar una firma digital de XML comprobando tanto el DigestValue como la firma RSA.
 */
export const verifySignedXml = (
  signedXml: string,
  certPem: string
): { valid: boolean; errors: string[] } => {
  const errors: string[] = []
  const doc = new DOMParser().parseFromString(signedXml, 'text/xml')
  const root = doc.documentElement

  const signatureEl = findElement(root, 'Signature')
  if (!signatureEl) return { valid: false, errors: ['No se encontró la firma'] }

  const digestValue = findText(signatureEl, 'DigestValue')
  const signatureValue = findText(signatureEl, 'SignatureValue')

  if (!digestValue || !signatureValue) {
    return { valid: false, errors: ['Firma incompleta (falta DigestValue o SignatureValue)'] }
  }

  // 1) Recalcular digest del documento sin la firma
  const rootClone = root?.cloneNode(true)
  if (!rootClone || rootClone.nodeType !== 1) {
    return { valid: false, errors: ['Documento XML inválido'] }
  }
  const rootCloneEl = rootClone as unknown as Element
  const signatureInClone = findElement(rootCloneEl, 'Signature')
  if (signatureInClone?.parentNode) {
    signatureInClone.parentNode.removeChild(signatureInClone)
  }
  const canonicalRoot = canonicalize(rootClone)
  const expectedDigest = crypto.createHash('sha256').update(canonicalRoot).digest('base64')

  if (expectedDigest !== digestValue.trim()) {
    errors.push('El DigestValue no coincide con el contenido canónico del documento.')
  }

  // 2) Verificar firma RSA
  const signedInfoNode = findElement(signatureEl, 'SignedInfo')
  if (signedInfoNode) {
    const ancestorNs = collectAncestorNamespaces(signedInfoNode)
    const canonicalSignedInfo = canonicalizeSignedInfo(signedInfoNode, ancestorNs)
    const publicKey = crypto.createPublicKey(certPem)
    const valid = crypto.verify(
      'RSA-SHA256',
      Buffer.from(canonicalSignedInfo),
      publicKey,
      Buffer.from(signatureValue.trim(), 'base64')
    )
    if (!valid) errors.push('La firma digital RSA-SHA256 no es válida para el certificado proporcionado.')
  }

  return { valid: errors.length === 0, errors }
}
