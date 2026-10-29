/**
 * Generador de XML UBL 2.1 para comprobantes de pago electrónicos (SUNAT) en Komi.com.
 *
 * Genera Factura (01), Boleta (03), Nota de Crédito (07) y Nota de Débito (08).
 * Funciones puras: transforman objetos de negocio en XML estándar OASIS UBL 2.1.
 */

import {
  DOCUMENT_TYPES,
  DocumentType,
  IdentityType,
  InvoiceCustomer,
  InvoiceData,
  InvoiceLine,
  UNIT_CODES,
} from './types'
import {
  DEFAULT_TAX_RATE,
  TAX_CODES,
  TAX_EXEMPTION_CODES,
  TAX_SCHEMES,
  UBL_NS,
} from './constants'

/** Marcador interno donde se inyectará la firma digital XMLDSig */
export const SIGNATURE_MARKER = '__SIGNATURE__'

/** Escape seguro de texto XML */
export const escapeXml = (value: string): string =>
  (value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

/** Formato monetario SUNAT: 2 decimales fijos */
export const money = (value: number): string => Number(value || 0).toFixed(2)

/**
 * Formato de precio unitario: hasta 8 decimales sin ceros superfluos.
 * Exigencia SUNAT: cantidad × valor unitario = base exacta de la línea.
 */
export const moneyFlex = (value: number): string =>
  Number(value || 0).toFixed(8).replace(/0+$/, '').replace(/\.$/, '')

/** Redondeo aritmético a 2 decimales estándar SUNAT */
export const round2 = (value: number): number =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100

/**
 * Calcular montos de una línea a partir del precio unitario de venta (con IGV incluido).
 */
export const calculateLine = (
  priceInclTax: number,
  quantity: number,
  taxRate: number = DEFAULT_TAX_RATE
): { unitPrice: number; lineBase: number; lineTax: number; lineTotal: number } => {
  const lineTotal = round2(priceInclTax * quantity)
  if (taxRate === 0) {
    return {
      unitPrice: priceInclTax,
      lineBase: lineTotal,
      lineTax: 0,
      lineTotal,
    }
  }
  const lineBase = round2(lineTotal / (1 + taxRate / 100))
  const lineTax = round2(lineTotal - lineBase)
  const unitPrice = quantity > 0 ? lineBase / quantity : 0
  return { unitPrice, lineBase, lineTax, lineTotal }
}

const rootTag = (type: DocumentType): string =>
  type === DOCUMENT_TYPES.NOTA_CREDITO ? 'CreditNote' : 'Invoice'

const lineTag = (type: DocumentType): string =>
  type === DOCUMENT_TYPES.NOTA_CREDITO ? 'CreditNoteLine' : 'InvoiceLine'

const lineTotalTag = (type: DocumentType): string =>
  type === DOCUMENT_TYPES.NOTA_CREDITO ? 'CreditedQuantity' : 'InvoicedQuantity'

/** Referencia al bloque de firma (cac:Signature) */
const signatureBlock = (ruc: string, razonSocial: string): string => `
  <cac:Signature>
    <cbc:ID>IDSignKomi</cbc:ID>
    <cac:SignatoryParty>
      <cac:PartyIdentification>
        <cbc:ID>${escapeXml(ruc)}</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyName>
        <cbc:Name>${escapeXml(razonSocial)}</cbc:Name>
      </cac:PartyName>
    </cac:SignatoryParty>
    <cac:DigitalSignatureAttachment>
      <cac:ExternalReference>
        <cbc:URI>#SignatureKomi</cbc:URI>
      </cac:ExternalReference>
    </cac:DigitalSignatureAttachment>
  </cac:Signature>`

/** Bloque de namespace en el elemento raíz */
const rootNamespaces = (type?: DocumentType): string => {
  const defaultNs = type === DOCUMENT_TYPES.NOTA_CREDITO ? UBL_NS.creditNote : UBL_NS.invoice
  return `xmlns="${defaultNs}" xmlns:cac="${UBL_NS.cac}" xmlns:cbc="${UBL_NS.cbc}" xmlns:ds="${UBL_NS.ds}" xmlns:ext="${UBL_NS.ext}"`
}

/** Bloque de extensiones donde se ubica la firma digital */
const extensionsBlock = (): string => `
  <ext:UBLExtensions>
    <ext:UBLExtension>
      <ext:ExtensionContent>
        ${SIGNATURE_MARKER}
      </ext:ExtensionContent>
    </ext:UBLExtension>
  </ext:UBLExtensions>`

/** Datos de la parte (Emisor o Cliente) */
const partyBlock = (data: {
  identityType: IdentityType
  identityNumber: string
  name: string
  address?: string
  ubigeo?: string
  distrito?: string
  provincia?: string
  departamento?: string
  pais?: string
  isSupplier: boolean
}): string => {
  const identity = escapeXml(data.identityNumber)
  const name = escapeXml(data.name)
  const address = data.address ? escapeXml(data.address) : null
  const ubigeo = data.ubigeo ? escapeXml(data.ubigeo) : null
  const distrito = data.distrito ? escapeXml(data.distrito) : null
  const provincia = data.provincia ? escapeXml(data.provincia) : null
  const departamento = data.departamento ? escapeXml(data.departamento) : null
  const pais = escapeXml(data.pais || 'PE')

  return `
  <cac:Accounting${data.isSupplier ? 'Supplier' : 'Customer'}Party>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="${escapeXml(data.identityType)}">${identity}</cbc:ID>
      </cac:PartyIdentification>
      ${data.isSupplier ? `<cac:PartyName><cbc:Name>${name}</cbc:Name></cac:PartyName>` : ''}
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>${name}</cbc:RegistrationName>
        ${data.isSupplier || address ? `
        <cac:RegistrationAddress>
          ${ubigeo ? `<cbc:ID>${ubigeo}</cbc:ID>` : ''}
          <cbc:AddressTypeCode>0000</cbc:AddressTypeCode>
          ${provincia ? `<cbc:CityName>${provincia}</cbc:CityName>` : ''}
          ${departamento ? `<cbc:CountrySubentity>${departamento}</cbc:CountrySubentity>` : ''}
          ${distrito ? `<cbc:District>${distrito}</cbc:District>` : ''}
          ${address ? `<cac:AddressLine><cbc:Line>${address}</cbc:Line></cac:AddressLine>` : ''}
          <cac:Country>
            <cbc:IdentificationCode>${pais}</cbc:IdentificationCode>
          </cac:Country>
        </cac:RegistrationAddress>` : ''}
      </cac:PartyLegalEntity>
    </cac:Party>
  </cac:Accounting${data.isSupplier ? 'Supplier' : 'Customer'}Party>`
}

/** Nodo de categoría de tributo (IGV / Exonerado / Inafecto) */
const taxCategoryBlock = (base: number, tax: number, taxRate: number, exemptionCode: string): string => {
  const isExempt = exemptionCode === TAX_EXEMPTION_CODES.EXONERADO
  const isInafecto = exemptionCode === TAX_EXEMPTION_CODES.INAFECTO

  let scheme = TAX_SCHEMES[TAX_CODES.IGV]
  let percent = taxRate

  if (isExempt) {
    scheme = TAX_SCHEMES[TAX_CODES.EXONERADO] || { id: '9997', name: 'EXO', taxTypeCode: 'VAT' }
    percent = 0
  } else if (isInafecto) {
    scheme = TAX_SCHEMES[TAX_CODES.INAFECTO] || { id: '9998', name: 'INA', taxTypeCode: 'FRE' }
    percent = 0
  }

  return `
        <cac:TaxCategory>
          <cbc:Percent>${money(percent)}</cbc:Percent>
          <cbc:TaxExemptionReasonCode>${escapeXml(exemptionCode)}</cbc:TaxExemptionReasonCode>
          <cac:TaxScheme>
            <cbc:ID>${scheme.id}</cbc:ID>
            <cbc:Name>${scheme.name}</cbc:Name>
            <cbc:TaxTypeCode>${scheme.taxTypeCode}</cbc:TaxTypeCode>
          </cac:TaxScheme>
        </cac:TaxCategory>`
}

/** Línea de detalle del comprobante */
const lineBlock = (line: InvoiceLine, taxRate: number, docType: DocumentType, currency: string): string => {
  const description = escapeXml(line.description)
  const productCode = line.productCode ? escapeXml(line.productCode) : null
  const unitCode = escapeXml(line.unitCode || UNIT_CODES.NIU)
  const exemptionCode = line.taxExemptionCode || (taxRate === 0 ? TAX_EXEMPTION_CODES.EXONERADO : TAX_EXEMPTION_CODES.GRAVADO)
  const isExemptOrInafecto = exemptionCode === TAX_EXEMPTION_CODES.EXONERADO || exemptionCode === TAX_EXEMPTION_CODES.INAFECTO
  const rate = isExemptOrInafecto ? 0 : (line.taxRate ?? taxRate)

  return `
    <cac:${lineTag(docType)}>
      <cbc:ID>${line.lineId}</cbc:ID>
      <cbc:${lineTotalTag(docType)} unitCode="${unitCode}">${money(line.quantity)}</cbc:${lineTotalTag(docType)}>
      <cbc:LineExtensionAmount currencyID="${currency}">${money(line.lineBase)}</cbc:LineExtensionAmount>
      <cac:PricingReference>
        <cac:AlternativeConditionPrice>
          <cbc:PriceAmount currencyID="${currency}">${money(line.unitPriceInclTax)}</cbc:PriceAmount>
          <cbc:PriceTypeCode>01</cbc:PriceTypeCode>
        </cac:AlternativeConditionPrice>
      </cac:PricingReference>
      <cac:TaxTotal>
        <cbc:TaxAmount currencyID="${currency}">${money(line.lineTax)}</cbc:TaxAmount>
        <cac:TaxSubtotal>
          <cbc:TaxableAmount currencyID="${currency}">${money(line.lineBase)}</cbc:TaxableAmount>
          <cbc:TaxAmount currencyID="${currency}">${money(line.lineTax)}</cbc:TaxAmount>
          ${taxCategoryBlock(line.lineBase, line.lineTax, rate, exemptionCode)}
        </cac:TaxSubtotal>
      </cac:TaxTotal>
      <cac:Item>
        <cbc:Description>${description}</cbc:Description>
        ${productCode ? `<cac:SellersItemIdentification><cbc:ID>${productCode}</cbc:ID></cac:SellersItemIdentification>` : ''}
      </cac:Item>
      <cac:Price>
        <cbc:PriceAmount currencyID="${currency}">${moneyFlex(line.unitPrice)}</cbc:PriceAmount>
      </cac:Price>
    </cac:${lineTag(docType)}>`
}

/**
 * Construir el XML UBL 2.1 completo para SUNAT (contiene SIGNATURE_MARKER para firma posterior).
 */
export const buildInvoiceXml = (data: InvoiceData, taxRate: number = DEFAULT_TAX_RATE): string => {
  const isCreditNote = data.documentType === DOCUMENT_TYPES.NOTA_CREDITO
  const isDebitNote = data.documentType === DOCUMENT_TYPES.NOTA_DEBITO
  const isNote = isCreditNote || isDebitNote
  const type = data.documentType
  const lines = data.lines

  const baseTotal = round2(lines.reduce((s, l) => s + l.lineBase, 0))
  const taxTotal = round2(lines.reduce((s, l) => s + l.lineTax, 0))
  const total = round2(baseTotal + taxTotal - (data.totals.globalDiscount || 0))

  const supplier = data.emitter
  const customer = data.customer

  if (!supplier.ubigeo || supplier.ubigeo.length !== 6) {
    throw new Error('El ubigeo del emisor es obligatorio (6 dígitos, ej: 150101)')
  }

  if (type === DOCUMENT_TYPES.FACTURA && !customer) {
    throw new Error('La factura electrónica requiere obligatoriamente los datos del cliente con RUC válido.')
  }

  // Fallback reglamentario para Boletas sin datos de cliente
  const effectiveCustomer: InvoiceCustomer =
    customer ?? { identityType: '1', identityNumber: '00000000', name: 'CLIENTE VARIOS' }

  if (customer && customer.identityType === '6' && !/^\d{11}$/.test(customer.identityNumber)) {
    throw new Error('El RUC del cliente debe tener exactamente 11 dígitos numéricos.')
  }
  if (customer && customer.identityType === '1' && customer.identityNumber !== '00000000' && !/^\d{8}$/.test(customer.identityNumber)) {
    throw new Error('El DNI del cliente debe tener exactamente 8 dígitos numéricos.')
  }

  const noteNotes = isDebitNote && data.reference
    ? [`NOTA DE DÉBITO ${data.reference.reasonCode}: ${data.reference.reasonDescription}`]
    : []
  const standardNotes = (data.notes || []).map((n) => `<cbc:Note languageLocaleID="1000">${escapeXml(n)}</cbc:Note>`)
  const legendNotes = (data.legends || []).map((l) => `<cbc:Note languageLocaleID="${escapeXml(l.code)}">${escapeXml(l.text)}</cbc:Note>`)
  const allNotes = [
    ...noteNotes.map((n) => `<cbc:Note languageLocaleID="1000">${escapeXml(n)}</cbc:Note>`),
    ...standardNotes,
    ...legendNotes,
  ]

  const docHeader = `
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>2.0</cbc:CustomizationID>
  <cbc:ID>${escapeXml(data.documentNumber)}</cbc:ID>
  <cbc:IssueDate>${data.issueDate}</cbc:IssueDate>
  ${data.issueTime ? `<cbc:IssueTime>${data.issueTime}</cbc:IssueTime>` : ''}
  <cbc:${isCreditNote ? 'CreditNoteTypeCode' : 'InvoiceTypeCode'} listID="${escapeXml(data.operationType || '0101')}">${type}</cbc:${isCreditNote ? 'CreditNoteTypeCode' : 'InvoiceTypeCode'}>
  ${allNotes.length > 0 ? allNotes.join('\n  ') : ''}
  <cbc:DocumentCurrencyCode>${escapeXml(data.currency)}</cbc:DocumentCurrencyCode>`

  const referenceBlock = isCreditNote && data.reference
    ? `
  <cac:DiscrepancyResponse>
    <cbc:ReferenceID>${escapeXml(data.reference.number)}</cbc:ReferenceID>
    <cbc:ResponseCode>${escapeXml(data.reference.reasonCode)}</cbc:ResponseCode>
    <cbc:Description>${escapeXml(data.reference.reasonDescription)}</cbc:Description>
  </cac:DiscrepancyResponse>
  <cac:BillingReference>
    <cac:InvoiceDocumentReference>
      <cbc:ID>${escapeXml(data.reference.number)}</cbc:ID>
      <cbc:DocumentTypeCode>${escapeXml(data.reference.type)}</cbc:DocumentTypeCode>
    </cac:InvoiceDocumentReference>
  </cac:BillingReference>`
    : isDebitNote && data.reference
    ? `
  <cac:BillingReference>
    <cac:InvoiceDocumentReference>
      <cbc:ID>${escapeXml(data.reference.number)}</cbc:ID>
      <cbc:DocumentTypeCode>${escapeXml(data.reference.type)}</cbc:DocumentTypeCode>
    </cac:InvoiceDocumentReference>
  </cac:BillingReference>`
    : ''

  // Agrupar impuestos por tipo de afectación
  const exemptionGroups = new Map<string, { base: number; tax: number; rate: number }>()
  for (const line of lines) {
    const code = line.taxExemptionCode || (taxRate === 0 ? TAX_EXEMPTION_CODES.EXONERADO : TAX_EXEMPTION_CODES.GRAVADO)
    const isExemptOrInafecto = code === TAX_EXEMPTION_CODES.EXONERADO || code === TAX_EXEMPTION_CODES.INAFECTO
    const rate = isExemptOrInafecto ? 0 : (line.taxRate ?? taxRate)
    const current = exemptionGroups.get(code) || { base: 0, tax: 0, rate }
    current.base = round2(current.base + line.lineBase)
    current.tax = round2(current.tax + line.lineTax)
    exemptionGroups.set(code, current)
  }

  if (exemptionGroups.size === 0) {
    const code = taxRate === 0 ? TAX_EXEMPTION_CODES.EXONERADO : TAX_EXEMPTION_CODES.GRAVADO
    exemptionGroups.set(code, { base: baseTotal, tax: taxTotal, rate: taxRate === 0 ? 0 : taxRate })
  }

  const taxSubtotalsXml = Array.from(exemptionGroups.entries())
    .map(([code, g]) => `
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${data.currency}">${money(g.base)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${data.currency}">${money(g.tax)}</cbc:TaxAmount>
      ${taxCategoryBlock(g.base, g.tax, g.rate, code)}
    </cac:TaxSubtotal>`)
    .join('')

  const taxTotalsBlock = `
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="${data.currency}">${money(taxTotal)}</cbc:TaxAmount>${taxSubtotalsXml}
  </cac:TaxTotal>`

  const monetaryTotalBlock = `
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${data.currency}">${money(baseTotal)}</cbc:LineExtensionAmount>
    <cbc:TaxInclusiveAmount currencyID="${data.currency}">${money(total)}</cbc:TaxInclusiveAmount>
    <cbc:AllowanceTotalAmount currencyID="${data.currency}">${money(data.totals.globalDiscount || 0)}</cbc:AllowanceTotalAmount>
    <cbc:ChargeTotalAmount currencyID="${data.currency}">0.00</cbc:ChargeTotalAmount>
    <cbc:PayableAmount currencyID="${data.currency}">${money(total)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>`

  const xml = `<?xml version="1.0" encoding="utf-8"?>
<${rootTag(type)} ${rootNamespaces(type)}>
  ${extensionsBlock()}
  ${docHeader}
${referenceBlock}
  ${signatureBlock(supplier.ruc, supplier.razonSocial)}
  ${partyBlock({
    identityType: '6',
    identityNumber: supplier.ruc,
    name: supplier.razonSocial,
    address: supplier.direccion,
    ubigeo: supplier.ubigeo,
    distrito: supplier.distrito,
    provincia: supplier.provincia,
    departamento: supplier.departamento,
    pais: supplier.pais || 'PE',
    isSupplier: true,
  })}
  ${effectiveCustomer
    ? partyBlock({
        identityType: effectiveCustomer.identityType,
        identityNumber: effectiveCustomer.identityNumber,
        name: effectiveCustomer.name,
        address: effectiveCustomer.address,
        isSupplier: false,
      })
    : ''}
  ${!isNote
    ? `  <cac:PaymentTerms>
    <cbc:ID>FormaPago</cbc:ID>
    <cbc:PaymentMeansID>${escapeXml(data.paymentMeans || 'Contado')}</cbc:PaymentMeansID>
  </cac:PaymentTerms>`
    : ''}
  ${taxTotalsBlock}
  ${monetaryTotalBlock}
${lines.map((l) => lineBlock(l, taxRate, type, data.currency)).join('')}
</${rootTag(type)}>`

  return xml
}
