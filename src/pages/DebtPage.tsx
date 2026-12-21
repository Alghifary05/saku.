import { ArrowDownLeft, ArrowUpRight, Bell, CreditCard, Plus, ReceiptText, ShoppingBag, Split, User } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { AccountGlyph } from '../components/AccountGlyph'
import { DebtDetailSheet } from '../components/DebtDetailSheet'
import { DebtSheet, type DebtKind } from '../components/DebtSheet'
import type { TxPreset } from '../components/TransactionSheet'
import { debtStatus, debtTotals, dueWords, formatDay, type DebtStatus } from '../debts'
import { formatMoney, formatShort, hiddenMoney } from '../format'
import { useStore } from '../store'
import { byOrder, isDebt, type Account } from '../types'

interface Props {
  live?: boolean
  /** Goes up each time the bottom + is pressed on this tab. */
  addNonce?: number
  onTransaction?: (p: TxPreset) => void
}

export function DebtPage({ live = true, addNonce = 0, onTransaction }: Props) {
  const { accounts, transactions, settings } = useStore()
  const [edit, setEdit] = useState<{ open: boolean; account: Account | null; kind?: DebtKind }>({ open: false, account: null })
  const [detail, setDetail] = useState<{ open: boolean; account: Account | null }>({ open: false, account: null })
  const add = (kind?: DebtKind) => live && setEdit({ open: true, account: null, kind })
  const handled = useRef(addNonce)
  useEffect(() => {
    if (addNonce === handled.current) return
    handled.current = addNonce
    add()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addNonce])

  const hidden = settings.hideAmounts
  const cur = settings.displayCurrency
  const short = (v: number, c = cur) => (hidden ? hiddenMoney(c) : formatShort(v, c))
  const money = (v: number, c = cur) => (hidden ? hiddenMoney(c) : formatMoney(v, c))

  const rows = useMemo(
    () =>
      byOrder(accounts)
        .filter((a) => isDebt(a.type) || a.type === 'owed')
        .map((a) => ({ a, s: debtStatus(a, transactions, settings) })),
    [accounts, transactions, settings],
  )
  // Paid-off debts sink to the bottom; the rest come soonest-due first.
  const order = (x: { s: DebtStatus }, y: { s: DebtStatus }) =>
    Number(x.s.owed <= 0) - Number(y.s.owed <= 0) || (x.s.due ?? Infinity) - (y.s.due ?? Infinity)
  const owe = rows.filter(({ a }) => isDebt(a.type)).sort(order)
  const owed = rows.filter(({ a }) => a.type === 'owed').sort(order)
  const due = rows.filter(({ s }) => s.remind)
  const totals = debtTotals(accounts, settings)

  const openDetail = (a: Account) => live && setDetail({ open: true, account: a })

  const ideas: [DebtKind, typeof CreditCard, string, string][] = [
    ['credit', CreditCard, 'A credit card', 'Spending on it adds to what you owe'],
    ['paylater', ShoppingBag, 'PayLater or installments', 'See how many payments are left'],
    ['person', User, 'Money you borrowed', 'From a friend or family'],
    ['split', Split, 'Split a bill', 'Friends owe you their share'],
  ]

  const sub = (a: Account, s: DebtStatus) => {
    if (s.owed <= 0) return isDebt(a.type) ? 'Paid off' : 'All paid back'
    if (s.due !== null) return `${a.type === 'owed' ? 'Pay back by' : 'Due'} ${formatDay(s.due)}${s.daysLeft! < 0 ? ` · ${dueWords(s.daysLeft!)}` : ''}`
    if (a.type === 'paylater' && a.monthly) return `${short(a.monthly, a.currency)} a month`
    if (a.note) return a.note
    if (a.since) return `${a.type === 'owed' ? 'Since' : 'Borrowed'} ${formatDay(a.since)}`
    return ''
  }

  const row = ({ a, s }: { a: Account; s: DebtStatus }) => {
    const person = a.type === 'person' || a.type === 'owed'
    const showBar = a.limit ? 'limit' : s.left !== null && a.installments ? 'steps' : s.total > 0 && s.paid > 0 ? 'paid' : null
    const tone = isDebt(a.type) ? 'out' : 'in'
    return (
      <li key={a.id}>
        <button type="button" className="debt-row" onClick={() => openDetail(a)} data-done={s.owed <= 0 || undefined}>
          <span className="budget-row-top">
            <AccountGlyph icon={a.icon} name={a.name} color={a.color} size={44} round={person} />
            <span className="row-main">
              <span className="row-name">{a.name}</span>
              <span className="budget-sub" data-late={(s.daysLeft ?? 0) < 0 || undefined}>
                {sub(a, s)}
              </span>
            </span>
            <span className="row-amounts">
              <span className="row-balance" data-tone={s.owed > 0 ? tone : undefined}>
                {money(s.owed, a.currency)}
              </span>
              <span className="budget-sub">
                {a.limit
                  ? `of ${short(a.limit, a.currency)} limit`
                  : s.left !== null && s.owed > 0
                    ? `${s.left}${a.installments ? ` of ${a.installments}` : ''} left`
                    : s.paid > 0 && s.owed > 0
                      ? `paid ${short(s.paid, a.currency)}`
                      : !a.includeInTotal
                        ? 'not in total'
                        : ''}
              </span>
            </span>
          </span>
          {showBar === 'limit' && (
            <span className="meter debt-meter" data-tone={s.owed / a.limit! >= 0.8 ? 'bad' : 'debt'} aria-hidden="true">
              <span className="meter-fill" style={{ '--w': `${Math.min(100, (s.owed / a.limit!) * 100)}%` } as CSSProperties} />
            </span>
          )}
          {showBar === 'steps' && (
            <span className="debt-steps" aria-hidden="true">
              {Array.from({ length: Math.min(a.installments!, 24) }, (_, i) => (
                <i key={i} data-state={i < s.done! ? 'done' : i === s.done ? 'next' : undefined} />
              ))}
            </span>
          )}
          {showBar === 'paid' && (
            <>
              <span className="meter debt-meter" aria-hidden="true">
                <span className="meter-fill" style={{ '--w': `${Math.min(100, (s.paid / s.total) * 100)}%` } as CSSProperties} />
              </span>
              <span className="debt-foot">
                <span>{Math.round((s.paid / s.total) * 100)}% paid back</span>
                <span>of {short(s.total, a.currency)}</span>
              </span>
            </>
          )}
        </button>
      </li>
    )
  }

  return (
    <section aria-labelledby="debt-title" className="debt">
      <div className="page-head">
        <h1 id="debt-title" className="page-title">
          Debt
        </h1>
        {rows.length > 0 && (
          <button type="button" className="icon-btn" onClick={() => add()} aria-label="Add debt">
            <Plus size={22} strokeWidth={2.25} aria-hidden="true" />
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <>
          <div className="empty empty-plan">
            <ReceiptText className="empty-icon" size={52} strokeWidth={1.6} aria-hidden="true" />
            <p className="empty-title">No debts</p>
            <p className="empty-body">Keep track of credit cards, PayLater and loans, and of friends who owe you. Saku reminds you before a payment is due.</p>
            <button type="button" className="btn-prominent" onClick={() => add()}>
              Add a debt
            </button>
          </div>
          <h2 className="ideas-title">What you can track</h2>
          <ul className="ideas">
            {ideas.map(([kind, Icon, title, body]) => (
              <li key={kind}>
                <button type="button" className="idea" onClick={() => add(kind)}>
                  <span className="idea-icon" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <span className="row-main">
                    <span className="idea-title">{title}</span>
                    <span className="idea-body">{body}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <div className="debt-duo">
            <div className="card">
              <span className="debt-duo-label" data-tone="out">
                <ArrowUpRight size={16} aria-hidden="true" />
                You owe
              </span>
              <span className="debt-duo-value" data-tone={totals.owe > 0 ? 'out' : undefined}>
                {short(totals.owe)}
              </span>
              <span className="budget-sub">
                {totals.debts} {totals.debts === 1 ? 'debt' : 'debts'}
              </span>
            </div>
            <div className="card">
              <span className="debt-duo-label" data-tone="in">
                <ArrowDownLeft size={16} aria-hidden="true" />
                Owed to you
              </span>
              <span className="debt-duo-value" data-tone={totals.owed > 0 ? 'in' : undefined}>
                {short(totals.owed)}
              </span>
              <span className="budget-sub">
                {totals.people} {totals.people === 1 ? 'person' : 'people'}
              </span>
            </div>
          </div>

          {due.map(({ a, s }) => (
            <button key={a.id} type="button" className="debt-alert" data-late={s.daysLeft! < 0 || undefined} onClick={() => openDetail(a)}>
              <span className="debt-alert-icon" aria-hidden="true">
                <Bell size={18} />
              </span>
              <span className="row-main">
                <span className="debt-alert-title">
                  {a.type === 'owed' ? (
                    <>
                      <b>{a.name}</b> should pay you back {s.daysLeft! < 0 ? `· ${dueWords(s.daysLeft!)}` : dueWords(s.daysLeft!)}
                    </>
                  ) : (
                    <>
                      <b>{a.name}</b> {s.daysLeft! < 0 ? `is ${dueWords(s.daysLeft!)}` : `is due ${dueWords(s.daysLeft!)}`}
                    </>
                  )}
                </span>
                <span className="budget-sub">
                  {a.type === 'owed'
                    ? `${money(s.owed, a.currency)} by ${formatDay(s.due!)}`
                    : `Pay ${a.type === 'credit' ? 'at least ' : ''}${money(s.minimum ?? s.owed, a.currency)} by ${formatDay(s.due!)}`}
                </span>
              </span>
            </button>
          ))}

          {owe.length > 0 && (
            <>
              <h2 className="debt-section">You owe</h2>
              <ul className="card debt-list">{owe.map(row)}</ul>
            </>
          )}
          {owed.length > 0 && (
            <>
              <h2 className="debt-section">Owed to you</h2>
              <ul className="card debt-list">{owed.map(row)}</ul>
            </>
          )}
          <p className="footnote budget-foot">
            Debts count against your total balance. Pay one with a transfer into it, or tap it and press Pay.
          </p>
        </>
      )}

      {live && (
        <>
          <DebtSheet open={edit.open} account={edit.account} startKind={edit.kind} onClose={() => setEdit((x) => ({ ...x, open: false }))} />
          <DebtDetailSheet
            open={detail.open}
            account={detail.account}
            onClose={() => setDetail((x) => ({ ...x, open: false }))}
            onEdit={(a) => {
              setDetail((x) => ({ ...x, open: false }))
              setEdit({ open: true, account: a })
            }}
            onTransaction={(p) => {
              setDetail((x) => ({ ...x, open: false }))
              onTransaction?.(p)
            }}
          />
        </>
      )}
    </section>
  )
}
