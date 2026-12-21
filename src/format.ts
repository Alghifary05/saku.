import type { Currency } from './types'

/** Everything Saku needs to show a currency. Add a currency here (and to Currency in types.ts) to support it. */
export const CURRENCY_INFO: Record<Currency, { symbol: string; name: string; locale: string; group: string; decimal: string; digits: number }> = {
  IDR: { symbol: 'Rp', name: 'Rupiah', locale: 'id-ID', group: '.', decimal: ',', digits: 0 },
  USD: { symbol: '$', name: 'US dollar', locale: 'en-US', group: ',', decimal: '.', digits: 2 },
  EUR: { symbol: '€', name: 'Euro', locale: 'de-DE', group: '.', decimal: ',', digits: 2 },
}

/** In the order they are offered in pickers. */
export const CURRENCIES = Object.keys(CURRENCY_INFO) as Currency[]

export const SYMBOL = Object.fromEntries(CURRENCIES.map((c) => [c, CURRENCY_INFO[c].symbol])) as Record<Currency, string>

const shown = Object.fromEntries(
  CURRENCIES.map((c) => {
    const i = CURRENCY_INFO[c]
    return [c, new Intl.NumberFormat(i.locale, { minimumFractionDigits: i.digits, maximumFractionDigits: i.digits })]
  }),
) as Record<Currency, Intl.NumberFormat>
const grouping = Object.fromEntries(CURRENCIES.map((c) => [c, new Intl.NumberFormat(CURRENCY_INFO[c].locale, { maximumFractionDigits: 0 })])) as Record<Currency, Intl.NumberFormat>

/** Number part only, no symbol. */
export function formatNumber(value: number, currency: Currency): string {
  const v = Math.abs(value)
  return shown[currency].format(CURRENCY_INFO[currency].digits ? v : Math.round(v))
}

export function formatMoney(value: number, currency: Currency): string {
  const sign = value < 0 ? '−' : ''
  return `${sign}${SYMBOL[currency]}${formatNumber(value, currency)}`
}

export function hiddenMoney(currency: Currency): string {
  return `${SYMBOL[currency]}••••••`
}

/** Rates Saku converts with: rupiah per 1 US dollar and per 1 euro. */
export interface RateSettings {
  usdRate: number
  eurRate?: number
}

function rupiahPer(c: Currency, r: RateSettings) {
  if (c === 'IDR') return 1
  if (c === 'USD') return r.usdRate
  return r.eurRate || r.usdRate * 1.08
}

export function convert(value: number, from: Currency, to: Currency, rates: RateSettings): number {
  if (from === to) return value
  return (value * rupiahPer(from, rates)) / rupiahPer(to, rates)
}

/**
 * Turns whatever is in an amount field into a plain "1234.56" string.
 * Thousands follow the currency (1,234.56 for dollars, 1.234,56 for rupiah and euros), but the phone's keypad
 * may only offer the other mark. Saku never puts a separator at the end, so a mark
 * typed at the end is the decimal point.
 */
export function canonicalAmount(text: string, currency: Currency): string {
  const { group, decimal } = CURRENCY_INFO[currency]
  const t = text.replace(/[^\d.,]/g, '')
  let whole = t
  let frac: string | undefined
  const di = t.indexOf(decimal)
  if (di >= 0) {
    whole = t.slice(0, di)
    frac = t.slice(di + 1)
  } else {
    const gi = t.lastIndexOf(group)
    // Only a mark typed at the very end is a decimal point: the field turns it into the currency's own decimal mark
    // right away. One with digits after it is grouping, even when a digit was just added or deleted (5.555 → 5.5555 or 5.55).
    if (gi >= 0 && gi === t.length - 1) {
      whole = t.slice(0, gi)
      frac = t.slice(gi + 1)
    }
  }
  whole = whole.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 15)
  if (frac === undefined) return whole
  return `${whole || '0'}.${frac.replace(/\D/g, '').slice(0, 2)}`
}

/** Shows a plain "1234.5" string the way the currency writes it: 1,234.5 or 1.234,5. Keeps a trailing point while typing. */
export function formatCanonical(canon: string, currency: Currency): string {
  if (!canon) return ''
  const [whole, frac] = canon.split('.')
  const w = grouping[currency].format(Number(whole || '0'))
  return frac === undefined ? w : `${w}${CURRENCY_INFO[currency].decimal}${frac}`
}

/** Parse what a person typed into an amount field. */
export function parseAmount(text: string, currency: Currency): number {
  const n = Number.parseFloat(canonicalAmount(text, currency))
  return Number.isFinite(n) ? n : 0
}

/** Live formatting while typing, keeps the field readable. */
export function formatTyping(text: string, currency: Currency): string {
  return formatCanonical(canonicalAmount(text, currency), currency)
}

/** A stored amount, ready to edit in a field: cents only when there are any. */
export function amountField(n: number, currency: Currency): string {
  if (!n) return ''
  const r = Math.round(Math.abs(n) * 100) / 100
  return formatCanonical(Number.isInteger(r) ? String(r) : r.toFixed(2), currency)
}

const shortIdr = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 })
const shortUsd = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })
const shortEur = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 })

/** Compact amounts for cards and charts: Rp178rb, Rp1,25jt, Rp2M; $950, $1.2k. */
export function formatShort(value: number, currency: Currency): string {
  const sign = value < 0 ? '−' : ''
  const v = Math.abs(value)
  if (currency === 'IDR') {
    if (v >= 1e9) return `${sign}Rp${shortIdr.format(Math.round(v / 1e7) / 100)}M`
    if (v >= 1e6) return `${sign}Rp${shortIdr.format(Math.round(v / 1e4) / 100)}jt`
    if (v >= 1e4) return `${sign}Rp${shortIdr.format(Math.round(v / 1e3))}rb`
    return `${sign}Rp${formatNumber(v, 'IDR')}`
  }
  const sym = SYMBOL[currency]
  const fmt = currency === 'EUR' ? shortEur : shortUsd
  if (v >= 1e6) return `${sign}${sym}${fmt.format(v / 1e6)}M`
  if (v >= 1e4) return `${sign}${sym}${fmt.format(v / 1e3)}k`
  return `${sign}${sym}${formatNumber(v, currency)}`
}
