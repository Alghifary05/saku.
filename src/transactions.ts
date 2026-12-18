import type { Currency } from './types'

export interface Transaction {
  id: string
  title: string
  note: string
  /** Negative for money out. Transfers store the positive amount that left the source account. */
  amount: number
  currency: Currency
  /** Account name shown on the row. */
  account: string
  accountId?: string
  categoryId?: string
  /** Set on transfers between two of the person's accounts. */
  /** 'adjustment' records a balance edited by hand; it is neither income nor spending. */
  kind?: 'transfer' | 'adjustment'
  toAccountId?: string
  toAccount?: string
  /** What arrived in the destination account, in its own currency. */
  toAmount?: number
  toCurrency?: Currency
  /** Epoch milliseconds. */
  at: number
  sample?: boolean
  /** Added from a purchase email by the scheduled check. Edit and ✓ show until it is reviewed. */
  /** `merchant` is the name the email gave, kept so Saku can learn what you rename it to. */
  imported?: { gmailId: string; sender?: string; reviewed?: boolean; merchant?: string }
  /** Trips this entry was taken out of. Entries dated inside a trip count toward it unless listed here. */
  notTrips?: string[]
}

function ago(days: number, time: string) {
  const d = new Date()
  d.setDate(d.getDate() - days)
  const [h, m] = time.split(':').map(Number)
  d.setHours(h, m, 0, 0)
  return d.getTime()
}

/** Sample transactions so the Transactions tab has something to show. They don't change account balances. */
export function sampleTransactions(): Transaction[] {
  const rows: [string, string, number, Currency, string, number, string, string?][] = [
    ['Shopee Indonesia', 'QRIS payment', -59000, 'IDR', 'GoPay', 0, '12:41', 'shopping'],
    ['Kopi Kenangan', '', -28000, 'IDR', 'GoPay', 0, '08:15', 'cafe'],
    ['Grab', '', -34500, 'IDR', 'OVO', 1, '18:02', 'transport'],
    ['Warteg Bahari', '', -22000, 'IDR', 'BCA', 2, '12:20', 'makan'],
    ['Indomaret', 'Groceries', -76300, 'IDR', 'BCA', 2, '20:11', 'shopping'],
    ['Transfer fee', '', -6500, 'IDR', 'Mandiri', 2, '10:05', 'admin'],
    ['Spotify', 'Subscription', -11.99, 'USD', 'Wise', 3, '07:00'],
    ['December salary', '', 12500000, 'IDR', 'BCA', 4, '06:00', 'salary'],
    ['Friday sedekah', '', -50000, 'IDR', 'BCA', 4, '11:47', 'sedekah'],
    ['Freelance payment', 'Income', 150, 'USD', 'Wise', 5, '15:20'],
  ]
  return rows.map(([title, note, amount, currency, account, d, t, categoryId], i) => ({
    id: `sample-${i}`,
    title,
    note,
    amount,
    currency,
    account,
    categoryId,
    at: ago(d, t),
    sample: true,
  }))
}
