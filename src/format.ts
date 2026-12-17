import type { Currency } from './types'

const idr = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })
const usd = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const SYMBOL: Record<Currency, string> = { IDR: 'Rp', USD: '$' }

/** Number part only, no symbol. */
export function formatNumber(value: number, currency: Currency): string {
  return currency === 'IDR' ? idr.format(Math.round(Math.abs(value))) : usd.format(Math.abs(value))
}

export function formatMoney(value: number, currency: Currency): string {
  const sign = value < 0 ? '−' : ''
  return `${sign}${SYMBOL[currency]}${formatNumber(value, currency)}`
}

export function hiddenMoney(currency: Currency): string {
  return `${SYMBOL[currency]}••••••`
}

export function convert(value: number, from: Currency, to: Currency, usdRate: number): number {
  if (from === to) return value
  return from === 'USD' ? value * usdRate : value / usdRate
}

/** Parse what a person typed into a balance field. */
export function parseAmount(text: string, currency: Currency): number {
  let clean = text.trim()
  if (currency === 'IDR') {
    // Indonesian style: dots group thousands, comma marks decimals.
    clean = clean.replace(/[^\d,]/g, '').replace(',', '.')
  } else {
    clean = clean.replace(/[^\d.]/g, '')
  }
  const n = Number.parseFloat(clean)
  return Number.isFinite(n) ? n : 0
}

/** Live formatting while typing, keeps the field readable. */
export function formatTyping(text: string, currency: Currency): string {
  if (currency === 'IDR') {
    const digits = text.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
    return digits ? idr.format(Number(digits)) : ''
  }
  const cleaned = text.replace(/[^\d.]/g, '')
  const [whole, ...rest] = cleaned.split('.')
  const wholeFmt = whole ? new Intl.NumberFormat('en-US').format(Number(whole.replace(/^0+(?=\d)/, ''))) : rest.length ? '0' : ''
  return rest.length ? `${wholeFmt}.${rest.join('').slice(0, 2)}` : wholeFmt
}

const shortIdr = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
const shortUsd = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

/** Compact amounts for cards and charts: Rp178rb, Rp1,25jt, Rp2M; $950, $1.2k. */
export function formatShort(value: number, currency: Currency): string {
  const sign = value < 0 ? '−' : ''
  const v = Math.abs(value)
  if (currency === 'IDR') {
    if (v >= 1e9) return `${sign}Rp${shortIdr.format(Math.round(v / 1e7) / 100)}M`
    if (v >= 1e6) return `${sign}Rp${shortIdr.format(Math.round(v / 1e4) / 100)}jt`
    if (v >= 1e4) return `${sign}Rp${shortIdr.format(Math.round(v / 1e3))}rb`
    return `${sign}Rp${idr.format(Math.round(v))}`
  }
  if (v >= 1e6) return `${sign}$${shortUsd.format(v / 1e6)}M`
  if (v >= 1e4) return `${sign}$${shortUsd.format(v / 1e3)}k`
  return `${sign}$${usd.format(v)}`
}
