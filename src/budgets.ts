import { mainCategoryId, type Category } from './categories'
import { convert } from './format'
import { DAY, payGap, paydays, startOfDay } from './period'
import type { Budget } from './plans'
import { payEveryFor } from './savings'
import type { Transaction } from './transactions'
import type { Settings } from './types'

export interface Window {
  start: number
  /** Exclusive. For payday periods this is the estimated next payday. */
  end: number
  estimated: boolean
}

export type Tone = 'good' | 'warn' | 'bad' | 'idle'

export interface BudgetStatus {
  window: Window
  spent: number
  /** Limit plus anything rolled over. */
  available: number
  left: number
  carried: number
  /** Share of the time window that has passed. */
  pace: number
  /** Share of the budget used, for 80% / 100% alerts. */
  ratio: number
  tone: Tone
  /** Daily allowances. */
  today?: { left: number; spent: number; allowance: number; carried: number }
  /** Trips. */
  trip?: { phase: 'upcoming' | 'active' | 'ended'; days: number; dayNo: number; startsIn: number; perDay: number; daysLeft: number; topCategory?: string }
}

const monday = (t: number) => {
  const d = new Date(startOfDay(t))
  const shift = (d.getDay() + 6) % 7
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - shift).getTime()
}

/** The period that contains time t (index 0) or one of the ones before it (index 1, 2, ...). */
export function windowAt(b: Budget, pays: number[], gapDays: number, back = 0, now = Date.now()): Window | null {
  switch (b.period) {
    case 'trip':
      if (back || b.from === undefined || b.to === undefined) return null
      return { start: b.from, end: b.to + DAY, estimated: false }
    case 'day': {
      const s = startOfDay(now)
      const d = new Date(s)
      return { start: new Date(d.getFullYear(), d.getMonth(), d.getDate() - back).getTime(), end: new Date(d.getFullYear(), d.getMonth(), d.getDate() - back + 1).getTime(), estimated: false }
    }
    case 'week': {
      const s = new Date(monday(now))
      return { start: new Date(s.getFullYear(), s.getMonth(), s.getDate() - 7 * back).getTime(), end: new Date(s.getFullYear(), s.getMonth(), s.getDate() - 7 * back + 7).getTime(), estimated: false }
    }
    case 'month': {
      const d = new Date(now)
      return { start: new Date(d.getFullYear(), d.getMonth() - back, 1).getTime(), end: new Date(d.getFullYear(), d.getMonth() - back + 1, 1).getTime(), estimated: false }
    }
    case 'payday': {
      if (!pays.length) {
        // Before the first payday, behave like a month.
        return windowAt({ ...b, period: 'month' }, pays, gapDays, back, now)
      }
      const start = pays[back]
      if (start === undefined) return null
      if (back === 0) return { start, end: Math.max(start + Math.round(gapDays) * DAY, startOfDay(now) + DAY), estimated: true }
      return { start, end: pays[back - 1], estimated: false }
    }
  }
}

function matches(b: Budget, t: Transaction, categories: Category[]) {
  if (t.sample || t.kind || t.amount >= 0) return false
  // A budget on a main category also counts its subcategories (a Transport budget includes Fuel).
  if (b.categoryIds.length && !b.categoryIds.includes(t.categoryId ?? '') && !b.categoryIds.includes(mainCategoryId(categories, t.categoryId) ?? '')) return false
  if (b.period === 'trip' && t.notTrips?.includes(b.id)) return false
  return true
}

function spentIn(b: Budget, txs: Transaction[], categories: Category[], from: number, to: number, settings: Settings) {
  let s = 0
  for (const t of txs) if (t.at >= from && t.at < to && matches(b, t, categories)) s -= convert(t.amount, t.currency, b.currency, settings.usdRate)
  return s
}

export function budgetPays(b: Budget, txs: Transaction[], categories: Category[]) {
  return paydays(txs, categories, b.payCategoryId)
}

export function budgetStatus(b: Budget, txs: Transaction[], categories: Category[], settings: Settings, now = Date.now()): BudgetStatus {
  const pays = budgetPays(b, txs, categories)
  const gapDays = payGap(pays, payEveryFor(b.payCategoryId, categories))
  const w = windowAt(b, pays, gapDays, 0, now) ?? { start: startOfDay(now), end: startOfDay(now) + DAY, estimated: false }
  const today = startOfDay(now)
  const created = startOfDay(b.createdAt)
  const spent = spentIn(b, txs, categories, w.start, w.end, settings)
  const pace = Math.min(1, Math.max(0, (now - w.start) / (w.end - w.start)))

  const tone = (ratio: number, pace: number): Tone => (ratio > 1.0001 ? 'bad' : ratio >= 0.8 || ratio > pace + 0.15 ? 'warn' : 'good')

  if (b.period === 'trip') {
    const from = b.from ?? today
    const to = b.to ?? today
    const days = Math.round((to - from) / DAY) + 1
    const phase = today < from ? 'upcoming' : today > to ? 'ended' : 'active'
    const dayNo = phase === 'active' ? Math.round((today - from) / DAY) + 1 : 0
    const daysLeft = phase === 'active' ? days - dayNo + 1 : phase === 'upcoming' ? days : 0
    const amountTotal = b.kind === 'daily' ? b.amount * days : b.amount
    const left = amountTotal - spent
    const spentBefore = spentIn(b, txs, categories, from, today, settings)
    const perDay = phase === 'active' ? Math.max(0, amountTotal - spentBefore) / daysLeft : amountTotal / days
    // Biggest category, for the summary once the trip is over.
    const byCat = new Map<string, number>()
    for (const t of txs) if (t.at >= w.start && t.at < w.end && matches(b, t, categories)) byCat.set(t.categoryId ?? '', (byCat.get(t.categoryId ?? '') ?? 0) - t.amount)
    const top = [...byCat].sort((a, c) => c[1] - a[1])[0]?.[0]
    const ratio = amountTotal ? spent / amountTotal : 0
    return {
      window: w,
      spent,
      available: amountTotal,
      left,
      carried: 0,
      pace: phase === 'upcoming' ? 0 : pace,
      ratio,
      tone: phase === 'upcoming' ? 'idle' : tone(ratio, phase === 'ended' ? 1 : pace),
      trip: { phase, days, dayNo, startsIn: Math.round((from - today) / DAY), perDay, daysLeft, topCategory: categories.find((c) => c.id === top)?.name },
    }
  }

  if (b.kind === 'daily') {
    const first = Math.max(w.start, created)
    const daysBefore = Math.max(0, Math.round((today - first) / DAY))
    const spentToday = spentIn(b, txs, categories, today, today + DAY, settings)
    const spentBefore = spentIn(b, txs, categories, first, today, settings)
    const carried = b.rollover ? b.amount * daysBefore - spentBefore : 0
    const allowance = b.amount + carried
    const left = allowance - spentToday
    const ratio = allowance > 0 ? spentToday / allowance : spentToday > 0 ? 2 : 0
    const days = Math.max(1, Math.round((w.end - w.start) / DAY))
    return {
      window: w,
      spent,
      available: b.amount * days,
      left,
      carried,
      pace,
      ratio,
      tone: tone(ratio, 1),
      today: { left, spent: spentToday, allowance, carried },
    }
  }

  // Limits and totals: leftovers from earlier periods since the budget started carry over when rollover is on.
  let carried = 0
  if (b.rollover) {
    for (let i = 1; i < 400; i++) {
      const pw = windowAt(b, pays, gapDays, i, now)
      if (!pw || pw.end <= created) break
      carried += b.amount - spentIn(b, txs, categories, Math.max(pw.start, created), pw.end, settings)
    }
  }
  const available = b.amount + carried
  const ratio = available > 0 ? spent / available : spent > 0 ? 2 : 0
  return { window: w, spent, available, left: available - spent, carried, pace, ratio, tone: tone(ratio, pace) }
}
