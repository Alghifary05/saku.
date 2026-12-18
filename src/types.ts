export type Currency = 'IDR' | 'USD' | 'EUR'

export type AccountType = 'bank' | 'ewallet' | 'cash' | 'savings' | 'investment' | 'credit'

export type AccountIcon = 'monogram' | 'bank' | 'wallet' | 'phone' | 'cash' | 'piggy' | 'chart' | 'card' | 'coins'

export interface Account {
  id: string
  name: string
  type: AccountType
  currency: Currency
  /** For credit accounts this is the amount owed, stored as a positive number. */
  balance: number
  color: string
  icon: AccountIcon
  includeInTotal: boolean
  /** Place in its group on the Accounts page, set by long-press dragging. Lower comes first. */
  order?: number
  /** The starred main account: picked first when adding a transaction by hand. Only one has it. */
  main?: boolean
}

/** Accounts in the order the person arranged them, falling back to when they were added. */
export function byOrder(accounts: Account[]): Account[] {
  return accounts
    .map((a, i) => ({ a, k: a.order ?? i }))
    .sort((x, y) => x.k - y.k)
    .map((x) => x.a)
}

export interface Settings {
  displayCurrency: Currency
  /** Rupiah per 1 US dollar, set by the user. */
  usdRate: number
  /** Rupiah per 1 euro, kept in step with the market like usdRate. */
  eurRate?: number
  hideAmounts: boolean
}

export const TYPE_LABEL: Record<AccountType, string> = {
  bank: 'Bank',
  ewallet: 'E-wallet',
  cash: 'Cash',
  savings: 'Savings',
  investment: 'Investment',
  credit: 'Credit card',
}

export const GROUP_LABEL: Record<AccountType, string> = {
  bank: 'Banks',
  ewallet: 'E-wallets',
  cash: 'Cash',
  savings: 'Savings',
  investment: 'Investments',
  credit: 'Credit cards',
}

export const TYPE_ORDER: AccountType[] = ['bank', 'ewallet', 'cash', 'savings', 'investment', 'credit']

export const ACCOUNT_COLORS = [
  '#1F5FBF', // bank blue
  '#16325C', // navy
  '#0E8F7E', // teal
  '#2E9E4F', // green
  '#C99412', // ochre
  '#D2572B', // orange
  '#C23B5A', // raspberry
  '#7A4BC4', // violet
  '#4A5268', // slate
]
