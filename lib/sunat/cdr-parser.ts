/**
 * Parser del CDR (Constancia de Recepción) devuelto por SUNAT en Komi.com.
 *
 * El CDR es un XML ApplicationResponse (UBL 2.1) que indica si el comprobante
 * fue ACEPTADO (código 0), OBSERVADO o RECHAZADO (>0).
 */

import { DOMParser, Element } from '@xmldom/xmldom'
import { CdrResult } from './types'

const parseText = (node: Element | null, localName: string): string | null => {
  if (!node) return null
  const walk = (el: Element): Element | null => {
    if (el.localName === localName) return el
    for (let i = 0; i < el.childNodes.length; i++) {
      const child = el.childNodes[i]
      if (child.nodeType === 1) {
        const found = walk(child as Element)
        if (found) return found
      }
    }
    return null
  }
  const found = walk(node)
  return found?.textContent?.trim() || null
}

const parseAllText = (node: Element | null, localName: string): string[] => {
  if (!node) return []
  const results: string[] = []
  const walk = (el: Element): void => {
    if (el.localName === localName) {
      const text = el.textContent?.trim()
      if (text) results.push(text)
    }
    for (let i = 0; i < el.childNodes.length; i++) {
      const child = el.childNodes[i]
      if (child.nodeType === 1) walk(child as Element)
    }
  }
  walk(node)
  return results
}

const findChildElement = (node: Element, localName: string): Element | null => {
  for (let i = 0; i < node.childNodes.length; i++) {
    const child = node.childNodes[i]
    if (child.nodeType === 1 && (child as Element).localName === localName) {
      return child as Element
    }
  }
  return null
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

const extractReferenceId = (root: Element | null): string | undefined => {
  if (!root) return undefined
  const docRef = findElementByLocalName(root, 'DocumentReference')
  if (!docRef) return undefined
  return findChildElement(docRef, 'ID')?.textContent?.trim() || undefined
}

/**
 * Parsea el XML del CDR (ApplicationResponse).
 */
export const parseCdr = (cdrXml: string): CdrResult => {
  const doc = new DOMParser().parseFromString(cdrXml, 'text/xml')
  const root = doc.documentElement
  const rootEl = root && root.nodeType === 1 ? (root as Element) : null

  const responseCodeRaw = parseText(rootEl, 'ResponseCode') || ''
  const responseCode = parseInt(responseCodeRaw, 10)
  const description = parseText(rootEl, 'Description') || ''
  const notes = parseAllText(rootEl, 'Note')
  const cdrCode = extractReferenceId(rootEl)
  const responseDate = parseText(rootEl, 'ResponseDate') || undefined
  const responseTime = parseText(rootEl, 'ResponseTime') || undefined

  return {
    responseCode: isNaN(responseCode) ? -1 : responseCode,
    description,
    notes,
    cdrCode,
    responseDate,
    responseTime,
  }
}
