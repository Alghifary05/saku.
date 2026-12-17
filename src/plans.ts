import type { CategoryIcon } from './categories'
import type { Currency } from './types'

/** How a savings goal sets each period's amount. */
export type GoalPlan =
  /** Target date on: Saku works out the amount. */
  | { kind: 'date'; date: number }
  /** Target date off: the same amount every period. */
  | { kind: 'fixed'; amount: number }
  /** Target date off: a share of the pay that started the period. */
  | { kind: 'percent'; percent: number }

export interface SavingsGoal {
  id: string
  name: string
  icon: CategoryIcon
  color: string
  target: number
  currency: Currency
  /** Money already set aside when the goal starts. Counts as the first deposit. */
  alreadySaved: number
  /** The account the money sits in. Transfers into it after the goal starts fill the goal; transfers out take from it. */
  accountId?: string
  plan: GoalPlan
  /** Payday period follows paydays; month follows the calendar. */
  rhythm: 'payday' | 'month'
  /** Which pay starts its periods, when there is more than one kind. Empty = any payday. */
  payCategoryId?: string
  createdAt: number
}

export type BudgetKind = 'limit' | 'daily' | 'total'
export type BudgetPeriod = 'payday' | 'month' | 'week' | 'day' | 'trip'

export interface Budget {
  id: string
  kind: BudgetKind
  /** Shown for totals and trips. Category budgets use the category name. */
  name: string
  /** Limit and daily: one category. Total: empty means every expense. */
  categoryIds: string[]
  /** Per period for limits and totals, per day for daily allowances, for the whole trip on trips. */
  amount: number
  currency: Currency
  period: BudgetPeriod
  /** Trips only. Local midnight timestamps, both days included. */
  from?: number
  to?: number
  /** Leftover carries into the next period (daily: into tomorrow), overspending takes from it. Off = fresh start. */
  rollover: boolean
  /** Payday budgets: which pay starts a new period. Empty = any payday. */
  payCategoryId?: string
  createdAt: number
}
