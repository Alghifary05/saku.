import type { Category } from './categories'
import { convert } from './format'
import { DAY, isSalary, payGap, paydayCategories, paydays } from './period'
import type { SavingsGoal } from './plans'
import type { Transaction } from './transactions'
import type { Settings } from './types'

export interface GoalStatus {
  saved: number
  progress: number
  reached: boolean
  periodStart: number
  /** What this period asks for. Null for % of pay before pay has arrived. */
  perPeriod: number | null
  doneThisPeriod: number
  /** Estimated finish, when the target date is off. */
  finish: number | null
  state: 'reached' | 'done' | 'to-go' | 'awaiting-pay' | 'no-plan'
}

/** Money moved into (+) or out of (−) the goal's account by transfers in a window, in the goal's currency. */
function moved(goal: SavingsGoal, txs: Transaction[], from: number, settings: Settings) {
  if (!goal.accountId) return 0
  let sum = 0
  for (const t of txs) {
    if (t.sample || t.kind !== 'transfer' || t.at < from) continue
    if (t.toAccountId === goal.accountId) {
      const v = t.toAmount !== undefined && t.toCurrency ? convert(t.toAmount, t.toCurrency, goal.currency, settings.usdRate) : convert(t.amount, t.currency, goal.currency, settings.usdRate)
      sum += v
    }
    if (t.accountId === goal.accountId) sum -= convert(t.amount, t.currency, goal.currency, settings.usdRate)
  }
  return sum
}

/** Pay that came in during a window, in the goal's currency. */
function payIn(goal: SavingsGoal, txs: Transaction[], from: number, to: number, categories: Category[], settings: Settings) {
  const currency = goal.currency
  return txs
    .filter((t) => !t.sample && t.at >= from && t.at < to && isSalary(t, categories) && (!goal.payCategoryId || t.categoryId === goal.payCategoryId)).reduce((s, t) => s + convert(t.amount, t.currency, currency, settings.usdRate), 0)
}

export function periodStartFor(rhythm: SavingsGoal['rhythm'], pays: number[], createdAt: number) {
  if (rhythm === 'month') {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), 1).getTime()
  }
  return pays[0] ?? createdAt
}

/** How often the pay a goal or budget follows comes, as the person set it on the category. */
export function payEveryFor(payCategoryId: string | undefined, categories: Category[]) {
  const c = payCategoryId ? categories.find((x) => x.id === payCategoryId) : paydayCategories(categories)[0]
  return c?.payEvery
}

export function goalStatus(goal: SavingsGoal, txs: Transaction[], categories: Category[], settings: Settings): GoalStatus {
  const now = Date.now()
  const pays = paydays(txs, categories, goal.payCategoryId)
  const saved = Math.max(0, goal.alreadySaved + moved(goal, txs, goal.createdAt, settings))
  const progress = goal.target > 0 ? Math.min(1, saved / goal.target) : 0
  const reached = goal.target > 0 && saved >= goal.target
  const periodStart = periodStartFor(goal.rhythm, pays, goal.createdAt)
  const doneThisPeriod = Math.max(0, moved(goal, txs, Math.max(periodStart, goal.createdAt), settings))
  const gapDays = goal.rhythm === 'month' ? 365 / 12 : payGap(pays, payEveryFor(goal.payCategoryId, categories))

  let perPeriod: number | null = null
  let lastPay = 0
  if (goal.plan.kind === 'date') {
    const savedAtStart = Math.max(0, saved - doneThisPeriod)
    const remaining = Math.max(0, goal.target - savedAtStart)
    let left: number
    if (goal.rhythm === 'month') {
      const a = new Date(periodStart)
      const b = new Date(goal.plan.date)
      left = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() + 1
    } else {
      left = Math.ceil((goal.plan.date - periodStart) / (gapDays * DAY))
    }
    perPeriod = remaining / Math.max(1, left)
  } else if (goal.plan.kind === 'fixed') {
    perPeriod = goal.plan.amount
  } else {
    const pay = payIn(goal, txs, periodStart, now + DAY, categories, settings)
    if (pay > 0) perPeriod = (pay * goal.plan.percent) / 100
    // For the finish estimate before pay arrives, use the latest pay.
    if (goal.rhythm === 'payday' && pays[0] !== undefined) lastPay = payIn(goal, txs, pays[0], pays[0] + DAY, categories, settings)
    else {
      const d = new Date()
      lastPay = payIn(goal, txs, new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), new Date(d.getFullYear(), d.getMonth(), 1).getTime(), categories, settings) || pay
    }
    lastPay = Math.max(lastPay, pay)
  }

  let finish: number | null = null
  if (goal.plan.kind !== 'date' && !reached) {
    const rate = goal.plan.kind === 'fixed' ? goal.plan.amount : (lastPay * goal.plan.percent) / 100
    if (rate > 0) {
      const remaining = goal.target - saved + (perPeriod !== null ? Math.min(doneThisPeriod, perPeriod) : 0)
      const periods = Math.ceil(remaining / rate)
      finish = periodStart + Math.max(1, periods) * gapDays * DAY
    }
  }

  const state: GoalStatus['state'] = reached
    ? 'reached'
    : goal.plan.kind === 'percent' && perPeriod === null
      ? 'awaiting-pay'
      : perPeriod === null || perPeriod <= 0
        ? 'no-plan'
        : doneThisPeriod >= perPeriod - 0.5
          ? 'done'
          : 'to-go'

  return { saved, progress, reached, periodStart, perPeriod, doneThisPeriod, finish, state }
}
