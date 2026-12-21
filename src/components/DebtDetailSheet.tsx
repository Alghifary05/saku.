import { X } from 'lucide-react'
import { debtHistory, debtStatus, dueWords, formatDay } from '../debts'
import { formatMoney, hiddenMoney, formatShort } from '../format'
import { actions, useStore } from '../store'
import { MONEY_TYPES, TYPE_LABEL, byOrder, isDebt, type Account } from '../types'
import { AccountGlyph } from './AccountGlyph'
import { CategoryGlyph } from './CategoryGlyph'
import { Sheet } from './Sheet'
import type { TxPreset } from './TransactionSheet'

const REMIND_WORDS = (d?: number) => (d === undefined ? 'Off' : d === 0 ? 'On the day' : `${d} ${d === 1 ? 'day' : 'days'} before`)
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })

interface Props {
  open: boolean
  account: Account | null
  onClose: () => void
  onEdit: (a: Account) => void
  /** Opens the entry screen, for Pay and Borrow. */
  onTransaction: (p: TxPreset) => void
}

/** One debt (or one person who owes you): what's left, Pay and Borrow, its due date and history. */
export function DebtDetailSheet({ open, account, onClose, onEdit, onTransaction }: Props) {
  const { accounts, transactions, settings, categories } = useStore()
  // Follow the live record, so a payment shows here right away.
  const a = account ? (accounts.find((x) => x.id === account.id) ?? account) : null
  if (!a) return <Sheet open={false} onClose={onClose} title="" children={null} />

  const hidden = settings.hideAmounts
  const money = (v: number) => (hidden ? hiddenMoney(a.currency) : formatMoney(v, a.currency))
  const short = (v: number) => (hidden ? hiddenMoney(a.currency) : formatShort(v, a.currency))
  const s = debtStatus(a, transactions, settings)
  const debt = isDebt(a.type)
  const person = a.type === 'person' || a.type === 'owed'
  const own = byOrder(accounts).filter((x) => MONEY_TYPES.includes(x.type))
  const home = (own.find((x) => x.id === a.payFromId) ?? own.find((x) => x.main) ?? own[0])?.id ?? ''
  const spendable = a.type === 'credit' || a.type === 'paylater'

  const pay = () =>
    onTransaction(
      debt
        ? { mode: 'transfer', accountId: home, toId: a.id, amount: s.coveredThisCycle ? undefined : (s.minimum ?? undefined), title: `Pay ${a.name}` }
        : { mode: 'transfer', accountId: a.id, toId: home, amount: s.owed || undefined, title: `${a.name} paid back` },
    )
  const borrow = () =>
    onTransaction(
      debt
        ? spendable
          ? { mode: 'expense', accountId: a.id }
          : { mode: 'transfer', accountId: a.id, toId: home, title: `Borrowed from ${a.name}` }
        : { mode: 'transfer', accountId: home, toId: a.id, title: `Lent to ${a.name}` },
    )

  const history = debtHistory(a, transactions).slice(0, 30)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={a.name}
      leading={
        <button type="button" className="glass-btn" onClick={onClose} aria-label="Close">
          <X size={20} aria-hidden="true" />
        </button>
      }
      trailing={
        <button type="button" className="glass-btn glass-text" onClick={() => onEdit(a)}>
          Edit
        </button>
      }
    >
      <div className="debt-hero">
        <AccountGlyph icon={a.icon} name={a.name} color={a.color} size={60} round={person} />
        <p className="debt-hero-label">{debt ? (s.owed > 0 ? 'You owe' : 'Paid off') : s.owed > 0 ? `${a.name} owes you` : 'All paid back'}</p>
        <p className="debt-hero-amount" data-tone={s.owed > 0 ? (debt ? 'out' : 'in') : undefined}>
          {money(s.owed)}
        </p>
        {a.limit ? (
          <p className="debt-hero-sub">
            {short(Math.max(0, a.limit - s.owed))} of {short(a.limit)} limit available
          </p>
        ) : s.total > s.owed ? (
          <p className="debt-hero-sub">
            {short(s.paid)} of {short(s.total)} {debt ? 'paid' : 'paid back'}
          </p>
        ) : null}
      </div>

      <div className="debt-actions">
        <button type="button" className="btn-prominent" onClick={pay} disabled={!home || (s.owed <= 0 && debt)}>
          {debt ? 'Pay' : 'Got paid back'}
        </button>
        <button type="button" className="btn-tinted" onClick={borrow} disabled={!home && !spendable}>
          {debt ? (spendable ? 'Spend' : 'Borrow more') : 'Lend more'}
        </button>
      </div>

      <div className="field-group">
        {s.due !== null && (
          <div className="field">
            <span className="field-label">{debt ? 'Next due' : 'Pay back by'}</span>
            <span className="field-value" data-late={(s.daysLeft ?? 0) < 0 || undefined}>
              {formatDay(s.due)} · {dueWords(s.daysLeft!)}
            </span>
          </div>
        )}
        {s.minimum !== null && s.owed > 0 && (
          <div className="field">
            <span className="field-label">{a.type === 'credit' ? 'Minimum payment' : a.dueDate ? 'To pay' : 'This month'}</span>
            <span className="field-value">{s.coveredThisCycle ? `Paid ${short(s.paidThisCycle)} ✓` : money(s.minimum)}</span>
          </div>
        )}
        {s.left !== null && s.owed > 0 && (
          <div className="field">
            <span className="field-label">Installments left</span>
            <span className="field-value">
              {s.left}
              {a.installments ? ` of ${a.installments}` : ''}
            </span>
          </div>
        )}
        <div className="field">
          <span className="field-label">Remind me</span>
          <span className="field-value field-accent">{REMIND_WORDS(a.remindDays)}</span>
        </div>
        <label className="field toggle-field">
          <span className="field-label">Counts in total balance</span>
          <input
            type="checkbox"
            role="switch"
            className="switch"
            checked={a.includeInTotal}
            onChange={(e) => actions.saveAccount({ ...a, includeInTotal: e.target.checked })}
          />
        </label>
      </div>
      {a.note && <p className="footnote">{a.note}</p>}

      <h3 className="section-title debt-history-title">History</h3>
      {history.length === 0 ? (
        <p className="footnote">Payments and new spending show up here. {TYPE_LABEL[a.type]} added {a.since ? day.format(a.since) : ''}.</p>
      ) : (
        <ul className="list">
          {history.map((t) => {
            const cat = categories.find((c) => c.id === t.categoryId)
            const into = t.toAccountId === a.id
            const other = t.kind === 'transfer' ? (into ? accounts.find((x) => x.id === t.accountId) : accounts.find((x) => x.id === t.toAccountId)) : undefined
            // Which way it moved what's owed.
            let grows: boolean
            if (t.kind === 'adjustment') grows = debt ? t.amount < 0 : t.amount > 0
            else if (debt) grows = t.kind === 'transfer' ? !into : t.amount < 0
            else grows = into
            const word = t.kind === 'adjustment' ? 'adjusted' : debt ? (grows ? (spendable ? 'spent' : 'borrowed') : 'paid') : grows ? 'lent' : 'paid back'
            const amt = t.kind === 'adjustment' ? Math.abs(t.amount) : into && t.toAmount !== undefined ? t.toAmount : Math.abs(t.amount)
            const cur = t.kind === 'transfer' && into && t.toCurrency ? t.toCurrency : t.currency
            return (
              <li key={t.id}>
                <div className="row debt-tx">
                  {cat ? <CategoryGlyph category={cat} size={40} /> : other ? <AccountGlyph icon={other.icon} name={other.name} color={other.color} size={40} /> : <AccountGlyph icon="coins" name="" color="#4A5268" size={40} />}
                  <span className="row-main">
                    <span className="row-name">{t.title}</span>
                    <span className="row-meta">
                      {day.format(t.at)} · {cat?.name ?? (t.kind === 'adjustment' ? 'Adjustment' : other ? (into ? `From ${other.name}` : `To ${other.name}`) : 'Transfer')}
                    </span>
                  </span>
                  <span className="row-amounts">
                    <span className="row-balance" data-tone={grows ? 'out' : 'in'}>
                      {hidden ? hiddenMoney(cur) : formatMoney(amt, cur)}
                    </span>
                    <span className="budget-sub">{word}</span>
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Sheet>
  )
}
