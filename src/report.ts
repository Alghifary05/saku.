import { mainCategoryId, type Category } from './categories'
import { convert } from './format'
import { DAY, bounds, inPeriod, startOfDay, step, type Period } from './period'
import type { Transaction } from './transactions'
import type { Settings } from './types'

/** Income and spending only: transfers and balance adjustments are neither. */
export const counts = (t: Transaction) => !t.kind

export interface CategoryPart {
  id: string
  category?: Category
  amount: number
}

export interface CategorySlice {
  id: string
  category?: Category
  amount: number
  share: number
  /** What the slice is made of: the main category itself and each subcategory, largest first. */
  parts: CategoryPart[]
}

export interface Bar {
  start: number
  amount: number
}

export interface ReportData {
  start: number
  /** Exclusive, capped at the end of today. */
  end: number
  days: number
  spent: number
  earned: number
  left: number
  /** Spending in the period before, for "vs last period". Null when there is nothing to compare. */
  previousSpent: number | null
  slices: CategorySlice[]
  perDay: number
  /** One bar per day, or per month on long periods. */
  bars: Bar[]
  barUnit: 'day' | 'month'
  /** True when the report is built from the sample entries because there are no real ones yet. */
  sample: boolean
}

function totals(txs: Transaction[], settings: Settings) {
  let spent = 0
  let earned = 0
  for (const t of txs) {
    const v = convert(t.amount, t.currency, settings.displayCurrency, settings)
    if (v < 0) spent -= v
    else earned += v
  }
  return { spent, earned }
}

export function buildReport(all: Transaction[], categories: Category[], settings: Settings, period: Period, pays: number[]): ReportData {
  const real = all.filter((t) => !t.sample && counts(t))
  const sample = real.length === 0 && all.some((t) => t.sample)
  const pool = sample ? all.filter(counts) : real
  const today = startOfDay(Date.now())
  const tomorrow = today + DAY

  const b = bounds(period, pays)
  // Averages only count days since tracking began, so a year with three months of data isn't watered down.
  const first = pool.length ? startOfDay(Math.min(...pool.map((t) => t.at))) : today
  const start = b ? (Number.isFinite(b.start) ? Math.max(b.start, Math.min(first, today)) : b.start) : first
  const end = Math.min(b ? b.end : tomorrow, tomorrow)
  const txs = pool.filter((t) => inPeriod(t, b) && t.at < end)
  const days = Number.isFinite(start) ? Math.max(1, Math.round((startOfDay(end - 1) - start) / DAY) + 1) : 1

  const { spent, earned } = totals(txs, settings)

  let previousSpent: number | null = null
  if (period.kind !== 'all') {
    const prev = step(period, -1)
    const pb = bounds(prev, pays)
    const exists = period.kind === 'payday' ? pays[period.index + 1] !== undefined : true
    const prevTxs = pool.filter((t) => inPeriod(t, pb))
    if (exists && prevTxs.length) previousSpent = totals(prevTxs, settings).spent
  }

  const byCat = new Map<string, number>()
  const byPart = new Map<string, Map<string, number>>()
  for (const t of txs) {
    const v = convert(t.amount, t.currency, settings.displayCurrency, settings)
    if (v >= 0) continue
    // Subcategories count toward their main category, e.g. Fuel shows as Transport.
    const main = mainCategoryId(categories, t.categoryId)
    const id = main && categories.some((c) => c.id === main) ? main : 'other'
    byCat.set(id, (byCat.get(id) ?? 0) - v)
    const partId = id !== 'other' && t.categoryId && categories.some((c) => c.id === t.categoryId) ? t.categoryId : id
    const parts = byPart.get(id) ?? new Map<string, number>()
    parts.set(partId, (parts.get(partId) ?? 0) - v)
    byPart.set(id, parts)
  }
  const slices = [...byCat]
    .map(([id, amount]) => ({
      id,
      category: categories.find((c) => c.id === id),
      amount,
      share: spent ? amount / spent : 0,
      parts: [...(byPart.get(id) ?? [])].map(([pid, a]) => ({ id: pid, category: categories.find((c) => c.id === pid), amount: a })).sort((a, b) => b.amount - a.amount),
    }))
    .sort((a, b) => b.amount - a.amount)

  const barUnit = days > 62 ? 'month' : 'day'
  const bars: Bar[] = []
  if (Number.isFinite(start)) {
    if (barUnit === 'day') {
      for (let i = 0; i < days; i++) {
        const d = new Date(start)
        bars.push({ start: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i).getTime(), amount: 0 })
      }
    } else {
      const s = new Date(start)
      for (let m = new Date(s.getFullYear(), s.getMonth(), 1); m.getTime() < end; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) bars.push({ start: m.getTime(), amount: 0 })
    }
    for (const t of txs) {
      const v = convert(t.amount, t.currency, settings.displayCurrency, settings)
      if (v >= 0) continue
      let i = bars.length - 1
      while (i > 0 && bars[i].start > t.at) i--
      if (bars[i]) bars[i].amount -= v
    }
  }

  return {
    start,
    end,
    days,
    spent,
    earned,
    left: earned - spent,
    previousSpent,
    slices,
    perDay: spent / days,
    bars,
    barUnit,
    sample,
  }
}
