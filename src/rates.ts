import { useSyncExternalStore } from 'react'
import { actions } from './store'

/** Market mid rates from open.er-api.com (free, no key, updated once a day). Base is US dollars. */
export interface Rates {
  /** Units of each currency per 1 USD. */
  perUsd: { IDR: number; EUR: number; USD: number }
  /** When the provider last updated, epoch ms. */
  updatedAt: number
  /** When Saku last fetched, epoch ms. */
  fetchedAt: number
}

export type RateCode = keyof Rates['perUsd']

const KEY = 'saku:rates'
const URL = 'https://open.er-api.com/v6/latest/USD'
const FALLBACK = 'https://api.frankfurter.dev/v1/latest?base=USD&symbols=IDR,EUR'

function load(): Rates | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Rates) : null
  } catch {
    return null
  }
}

let rates: Rates | null = load()
let status = 'idle' as 'idle' | 'loading' | 'error'
const listeners = new Set<() => void>()
let snapshot = { rates, status }
const emit = () => {
  snapshot = { rates, status }
  listeners.forEach((l) => l())
}

export function useRates() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => snapshot,
  )
}

async function fetchPrimary(): Promise<Rates> {
  const res = await fetch(URL)
  const j = await res.json()
  if (j.result !== 'success' || !j.rates?.IDR || !j.rates?.EUR) throw new Error('bad rates')
  return { perUsd: { USD: 1, IDR: j.rates.IDR, EUR: j.rates.EUR }, updatedAt: j.time_last_update_unix * 1000, fetchedAt: Date.now() }
}

async function fetchFallback(): Promise<Rates> {
  const res = await fetch(FALLBACK)
  const j = await res.json()
  if (!j.rates?.IDR || !j.rates?.EUR) throw new Error('bad rates')
  return { perUsd: { USD: 1, IDR: j.rates.IDR, EUR: j.rates.EUR }, updatedAt: new Date(`${j.date}T16:00:00Z`).getTime(), fetchedAt: Date.now() }
}

/** Fetches fresh rates (at most once an hour unless forced) and keeps Saku's dollar rate in step. */
export async function refreshRates(force = false) {
  if (status === 'loading') return
  if (!force && rates && Date.now() - rates.fetchedAt < 60 * 60 * 1000) return
  status = 'loading'
  emit()
  try {
    let next: Rates
    try {
      next = await fetchPrimary()
    } catch {
      next = await fetchFallback()
    }
    rates = next
    localStorage.setItem(KEY, JSON.stringify(next))
    status = 'idle'
    actions.updateSettings({ usdRate: Math.round(next.perUsd.IDR * 100) / 100, eurRate: Math.round((next.perUsd.IDR / next.perUsd.EUR) * 100) / 100 })
  } catch {
    status = 'error'
  }
  emit()
}

/** Latest rates outside React. */
export function latestRates() {
  return rates
}

/** Value of `amount` units of `code`, in `main`. */
export function rateIn(r: Rates, code: RateCode, main: RateCode, amount = 1) {
  return (amount / r.perUsd[code]) * r.perUsd[main]
}
