export type Currency = 'IDR' | 'USD' | 'EUR'

export type AccountType = 'bank' | 'ewallet' | 'cash' | 'savings' | 'investment' | 'credit' | 'paylater' | 'loan' | 'person' | 'owed'

/** Money you owe. Their balance is the amount owed, stored as a positive number, and counts against your total. */
export const DEBT_TYPES: AccountType[] = ['credit', 'paylater', 'loan', 'person']
export const isDebt = (t: AccountType) => DEBT_TYPES.includes(t)
/** Lives on the Debt tab: what you owe, and what people owe you ('owed', which counts as yours). */
export const onDebtPage = (t: AccountType) => isDebt(t) || t === 'owed'

export type AccountIcon = 'monogram' | 'bank' | 'wallet' | 'phone' | 'cash' | 'piggy' | 'chart' | 'card' | 'coins' | 'bag'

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
  /* ---- Debt tab only ---- */
  /** Credit limit of a card or PayLater. */
  limit?: number
  /** Due every month on this day (1-31). */
  dueDay?: number
  /** One-time due date, for a loan from or to a person. */
  dueDate?: number
  /** Credit card minimum payment, as % of what you owe. */
  minPercent?: number
  /** Installment or monthly payment, for PayLater and loans. */
  monthly?: number
  /** How many installments in all, for PayLater and loans. */
  installments?: number
  /** What was owed when it was added. Later borrowing is read from transactions. */
  borrowed?: number
  /** When it was added. */
  since?: number
  /** Days before the due date to show the reminder. Missing means no reminder. */
  remindDays?: number
  /** Where payments usually come from (or repayments go to). */
  payFromId?: string
  note?: string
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
  paylater: 'PayLater',
  loan: 'Loan',
  person: 'Person',
  owed: 'Owes you',
}

export const GROUP_LABEL: Record<AccountType, string> = {
  bank: 'Banks',
  ewallet: 'E-wallets',
  cash: 'Cash',
  savings: 'Savings',
  investment: 'Investments',
  credit: 'Credit cards',
  paylater: 'PayLater',
  loan: 'Loans',
  person: 'People you owe',
  owed: 'Owed to you',
}

export const TYPE_ORDER: AccountType[] = ['bank', 'ewallet', 'cash', 'savings', 'investment', 'credit', 'paylater', 'loan', 'person', 'owed']
/** Types made on the Accounts tab. The rest are made on the Debt tab. */
export const MONEY_TYPES: AccountType[] = ['bank', 'ewallet', 'cash', 'savings', 'investment']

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
