import { useSyncExternalStore } from 'react'
import type { Category } from './categories'
import type { Transaction } from './transactions'

/** The time window the Transactions page shows. Day values are local midnight timestamps. */
export type Period =
  | { kind: 'all' }
  /** index 0 is the latest payday, 1 the one before it, and so on. */
  | { kind: 'payday'; index: number }
  | { kind: 'month'; year: number; month: number }
  | { kind: 'year'; year: number }
  /** Both days are included. */
  | { kind: 'range'; from: number; to: number }

export const DAY = 86400000

export const startOfDay = (t: number) => {
  const d = new Date(t)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

export function thisMonth(): Period {
  const d = new Date()
  return { kind: 'month', year: d.getFullYear(), month: d.getMonth() }
}

export function thisYear(): Period {
  return { kind: 'year', year: new Date().getFullYear() }
}

/* ---------- Shared state, so a page and its glass mirror show the same period. ---------- */
/** A tiny shared value with a hook, used for each page's chosen period. */
export function createShared<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  const subscribe = (l: () => void) => {
    listeners.add(l)
    return () => listeners.delete(l)
  }
  return {
    get: () => value,
    set(next: T) {
      value = next
      listeners.forEach((l) => l())
    },
    use: () => useSyncExternalStore(subscribe, () => value),
  }
}

/** Transactions: resets to this month on launch. */
const txPeriod = createShared<Period>(thisMonth())
export const setPeriod = txPeriod.set
export const usePeriod = txPeriod.use

/* ---------- Paydays ---------- */
export function isSalary(t: Transaction, categories: Category[]) {
  if (t.kind === 'transfer' || t.amount <= 0 || !t.categoryId) return false
  return isPaydayCategory(t.categoryId, categories)
}

/** Income categories marked as payday start a new payday period. Salary counts until someone turns it off. */
export function paydayCategories(categories: Category[]) {
  return categories.filter((c) => c.kind === 'income' && isPaydayCategory(c.id, categories))
}

export function isPaydayCategory(id: string, categories: Category[]) {
  const c = categories.find((x) => x.id === id)
  if (!c) return id === 'salary'
  if (c.kind !== 'income') return false
  return c.payday ?? (c.id === 'salary' || c.name.trim().toLowerCase() === 'salary')
}

/** Start of each day pay came in, newest first. Pass a category to follow only that pay (people can have weekly and monthly pay at once). */
export function paydays(transactions: Transaction[], categories: Category[], payId?: string): number[] {
  const days = new Set(transactions.filter((t) => isSalary(t, categories) && (!payId || t.categoryId === payId)).map((t) => startOfDay(t.at)))
  return [...days].sort((a, b) => b - a)
}

/** Start (inclusive) and end (exclusive) of a period, or null for all time. */
export function bounds(p: Period, pays: number[]): { start: number; end: number } | null {
  switch (p.kind) {
    case 'all':
      return null
    case 'payday': {
      const start = pays[p.index]
      if (start === undefined) return { start: Infinity, end: Infinity }
      return { start, end: p.index === 0 ? Infinity : pays[p.index - 1] }
    }
    case 'month':
      return { start: new Date(p.year, p.month, 1).getTime(), end: new Date(p.year, p.month + 1, 1).getTime() }
    case 'year':
      return { start: new Date(p.year, 0, 1).getTime(), end: new Date(p.year + 1, 0, 1).getTime() }
    case 'range': {
      const to = new Date(p.to)
      return { start: p.from, end: new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1).getTime() }
    }
  }
}

export function inPeriod(t: Transaction, b: ReturnType<typeof bounds>) {
  return !b || (t.at >= b.start && t.at < b.end)
}

/* ---------- Stepping with the arrows ---------- */
export function step(p: Period, dir: -1 | 1): Period {
  switch (p.kind) {
    case 'all':
      return p
    case 'payday':
      return { kind: 'payday', index: p.index - dir }
    case 'month': {
      const d = new Date(p.year, p.month + dir, 1)
      return { kind: 'month', year: d.getFullYear(), month: d.getMonth() }
    }
    case 'year':
      return { kind: 'year', year: p.year + dir }
    case 'range': {
      // Move by the range's own length in days, so "1 to 7 Dec" steps to "8 to 14 Dec".
      const days = Math.round((p.to - p.from) / DAY) + 1
      const shift = (t: number) => {
        const d = new Date(t)
        return new Date(d.getFullYear(), d.getMonth(), d.getDate() + dir * days).getTime()
      }
      return { kind: 'range', from: shift(p.from), to: shift(p.to) }
    }
  }
}

export function canStep(p: Period, dir: -1 | 1, pays: number[]): boolean {
  if (p.kind === 'all') return false
  if (p.kind === 'payday') return dir === 1 ? p.index > 0 : p.index < pays.length - 1
  // Nothing to see past today.
  if (dir === 1) {
    const b = bounds(step(p, 1), pays)
    return !!b && b.start <= Date.now()
  }
  return true
}

/* ---------- Labels ---------- */
const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const dayMonthYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

function shortDate(t: number) {
  return new Date(t).getFullYear() === new Date().getFullYear() ? dayMonth.format(t) : dayMonthYear.format(t)
}

export function monthLabel(year: number, month: number) {
  return monthYear.format(new Date(year, month, 1))
}

export function rangeLabel(from: number, to: number) {
  if (from === to) return shortDate(from)
  return `${shortDate(from)} – ${shortDate(to)}`
}

export function periodLabel(p: Period, pays: number[]): string {
  switch (p.kind) {
    case 'all':
      return 'All time'
    case 'payday': {
      const start = pays[p.index]
      if (start === undefined) return 'Payday period'
      if (p.index === 0) return `Payday period, since ${shortDate(start)}`
      return `Payday period, ${rangeLabel(start, pays[p.index - 1] - DAY)}`
    }
    case 'month':
      return monthLabel(p.year, p.month)
    case 'year':
      return String(p.year)
    case 'range':
      return rangeLabel(p.from, p.to)
  }
}

/** A stable key for animating between periods. */
export function periodKey(p: Period) {
  return JSON.stringify(p)
}

/** Average days between paydays, from the last few. Null until there are 3 paydays to learn from. */
export function averagePayGap(pays: number[]): number | null {
  if (pays.length < 3) return null
  const recent = pays.slice(0, 7)
  return Math.max(1, (recent[0] - recent[recent.length - 1]) / DAY / (recent.length - 1))
}

/** Days between paydays: learned from history, otherwise what the person told Saku. */
export function payGap(pays: number[], payEvery: 'week' | 'month' | undefined): number {
  // Pay that is "monthly" but has a moving date still averages out to about a month.
  return averagePayGap(pays) ?? (payEvery === 'week' ? 7 : 30.4)
}
