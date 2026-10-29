/**
 * Convierte un monto en soles a letras para la representación impresa
 * de comprobantes electrónicos (ej. "VEINTICUATRO Y 00/100 SOLES").
 */

const UNIDADES = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE']
const DIEZ_A_DIECINUEVE = [
  'DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE',
  'DIECISEIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE',
]
const DECENAS = [
  '', '', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA',
  'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA',
]
const CENTENAS = [
  '', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS',
  'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS',
]

const centenasATexto = (n: number): string => {
  if (n === 0) return ''
  if (n === 100) return 'CIEN'
  const c = Math.floor(n / 100)
  const resto = n % 100
  const partes: string[] = []
  if (c > 0) partes.push(CENTENAS[c])
  if (resto > 0) partes.push(decenasATexto(resto))
  return partes.join(' ')
}

const decenasATexto = (n: number): string => {
  if (n < 10) return UNIDADES[n]
  if (n < 20) return DIEZ_A_DIECINUEVE[n - 10]
  if (n < 30) return n === 20 ? 'VEINTE' : `VEINTI${UNIDADES[n - 20]}`
  const d = Math.floor(n / 10)
  const u = n % 10
  return u === 0 ? DECENAS[d] : `${DECENAS[d]} Y ${UNIDADES[u]}`
}

const enterosATexto = (n: number): string => {
  if (n === 0) return 'CERO'
  if (n === 1) return 'UNO'

  const millones = Math.floor(n / 1_000_000)
  const miles = Math.floor((n % 1_000_000) / 1000)
  const resto = n % 1000

  const partes: string[] = []
  if (millones > 0) {
    partes.push(millones === 1 ? 'UN MILLON' : `${centenasATexto(millones)} MILLONES`)
  }
  if (miles > 0) {
    partes.push(miles === 1 ? 'MIL' : `${centenasATexto(miles)} MIL`)
  }
  if (resto > 0) {
    partes.push(centenasATexto(resto))
  }
  return partes.join(' ')
}

/** ej. amountToWordsSoles(24.50) => "VEINTICUATRO Y 50/100 SOLES" */
export const amountToWordsSoles = (amount: number): string => {
  const safeAmount = Math.max(0, Math.round(amount * 100) / 100)
  const entero = Math.floor(safeAmount)
  const centavos = Math.round((safeAmount - entero) * 100)
  const centavosStr = String(centavos).padStart(2, '0')
  return `${enterosATexto(entero)} Y ${centavosStr}/100 SOLES`
}
