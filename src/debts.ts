import { convert } from './format'
import { DAY, startOfDay } from './period'
import type { Transaction } from './transactions'
import { ACCOUNT_COLORS, isDebt, type Account, type Settings } from './types'

/** Does this transaction make the amount owed (or owed to you) bigger? */
function grows(a: Account, t: Transaction): boolean {
  if (t.sample || t.kind === 'adjustment') return false
  if (isDebt(a.type)) {
    // Spending with a card, or taking cash out of a loan into your own account.
    if (t.kind === 'transfer') return t.accountId === a.id
    return t.accountId === a.id && t.amount < 0
  }
  // Owed to you: lending more is a transfer into it.
  return t.kind === 'transfer' && t.toAccountId === a.id
}

/** Does this transaction pay some of it back? */
function shrinks(a: Account, t: Transaction): boolean {
  if (t.sample || t.kind === 'adjustment') return false
  if (isDebt(a.type)) return (t.kind === 'transfer' && t.toAccountId === a.id) || (t.kind !== 'transfer' && t.accountId === a.id && t.amount > 0)
  return t.kind === 'transfer' && t.accountId === a.id
}

/** The amount a transaction moved this account by, in the account's currency. */
function moved(a: Account, t: Transaction, settings: Settings): number {
  if (t.kind === 'transfer' && t.toAccountId === a.id && t.toAmount !== undefined && t.toCurrency === a.currency) return t.toAmount
  return convert(Math.abs(t.amount), t.currency, a.currency, settings)
}

/** Every transaction that touched this account, newest first. */
export function debtHistory(a: Account, transactions: Transaction[]) {
  return transactions
    .filter((t) => !t.sample && (t.accountId === a.id || t.toAccountId === a.id))
    .sort((x, y) => y.at - x.at)
}

/** Next day this is due, at the start of the day, or null when it has no due date. */
export function nextDue(a: Account, now = Date.now()): number | null {
  const today = startOfDay(now)
  if (a.dueDate) return startOfDay(a.dueDate)
  if (!a.dueDay) return null
  const at = (y: number, m: number) => {
    const last = new Date(y, m + 1, 0).getDate()
    return new Date(y, m, Math.min(a.dueDay!, last)).getTime()
  }
  const d = new Date(today)
  const thisMonth = at(d.getFullYear(), d.getMonth())
  return thisMonth >= today ? thisMonth : at(d.getFullYear(), d.getMonth() + 1)
}

/** The due date before `due`, for a monthly due day. */
function previousDue(a: Account, due: number): number {
  const d = new Date(due)
  const last = new Date(d.getFullYear(), d.getMonth(), 0).getDate()
  return new Date(d.getFullYear(), d.getMonth() - 1, Math.min(a.dueDay ?? d.getDate(), last)).getTime()
}

export interface DebtStatus {
  /** Owed now, in the account's currency. */
  owed: number
  /** Borrowed in all: what it started at plus everything added since. */
  total: number
  /** Paid back so far, 0 to total. */
  paid: number
  due: number | null
  /** Whole days until it's due. Negative when late. */
  daysLeft: number | null
  /** What should be paid by the due date. */
  minimum: number | null
  /** Paid since the last due date. */
  paidThisCycle: number
  /** The minimum (or anything, when there is no minimum) was paid for this due date. */
  coveredThisCycle: boolean
  /** Show the reminder banner. */
  remind: boolean
  /** Installments left and done, for PayLater and loans with a monthly amount. */
  left: number | null
  done: number | null
}

export function debtStatus(a: Account, transactions: Transaction[], settings: Settings, now = Date.now()): DebtStatus {
  const owed = Math.max(0, a.balance)
  const since = a.since ?? 0
  let added = 0
  for (const t of transactions) if (t.at >= since && grows(a, t)) added += moved(a, t, settings)
  const total = Math.max(owed, (a.borrowed ?? 0) + added)
  const paid = Math.max(0, total - owed)

  const due = owed > 0 ? nextDue(a, now) : null
  const daysLeft = due === null ? null : Math.round((due - startOfDay(now)) / DAY)
  let minimum: number | null = null
  if (a.type === 'credit' && a.minPercent) minimum = Math.min(owed, (owed * a.minPercent) / 100)
  else if (a.monthly) minimum = Math.min(owed, a.monthly)
  else if (a.dueDate) minimum = owed

  let paidThisCycle = 0
  if (due !== null && a.dueDay) {
    const from = previousDue(a, due) + DAY
    for (const t of transactions) if (t.at >= from && shrinks(a, t)) paidThisCycle += moved(a, t, settings)
  }
  const coveredThisCycle = !!a.dueDay && paidThisCycle > 0 && paidThisCycle + 0.5 >= (minimum ?? 0)
  const remind = a.remindDays !== undefined && daysLeft !== null && daysLeft <= a.remindDays && !coveredThisCycle

  let left: number | null = null
  let done: number | null = null
  if (a.monthly && a.monthly > 0) {
    left = Math.ceil(owed / a.monthly - 0.001)
    if (a.installments) {
      left = Math.min(left, a.installments)
      done = a.installments - left
    }
  }
  return { owed, total, paid, due, daysLeft, minimum, paidThisCycle, coveredThisCycle, remind, left, done }
}

const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
export const formatDay = (t: number) => dayMonth.format(t)

/** "today", "tomorrow", "in 5 days", "2 days late". */
export function dueWords(daysLeft: number): string {
  if (daysLeft === 0) return 'today'
  if (daysLeft === 1) return 'tomorrow'
  if (daysLeft < 0) return `${-daysLeft} ${daysLeft === -1 ? 'day' : 'days'} late`
  return `in ${daysLeft} days`
}

/** Sums of what you owe and what you're owed, in the display currency. */
export function debtTotals(accounts: Account[], settings: Settings) {
  let owe = 0
  let owed = 0
  let debts = 0
  let people = 0
  for (const a of accounts) {
    if (a.balance <= 0) continue
    const v = convert(a.balance, a.currency, settings.displayCurrency, settings)
    if (isDebt(a.type)) {
      owe += v
      debts++
    } else if (a.type === 'owed') {
      owed += v
      people++
    }
  }
  return { owe, owed, debts, people }
}

/** A steady color per person, so the same name keeps its circle color. */
export function personColor(name: string) {
  let h = 0
  for (const ch of name.trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return ACCOUNT_COLORS[h % ACCOUNT_COLORS.length]
}
