import { Check, ChevronDown, ChevronLeft, ChevronRight, Mail, Pencil } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CategoryGlyph } from '../components/CategoryGlyph'
import { PeriodSheet } from '../components/PeriodSheet'
import { SwipeRow } from '../components/SwipeRow'
import { convert, formatMoney, hiddenMoney, type RateSettings } from '../format'
import { bounds, canStep, inPeriod, paydays, periodKey, periodLabel, setPeriod, step, usePeriod } from '../period'
import { actions, useStore } from '../store'
import type { Transaction } from '../transactions'
import type { Currency } from '../types'

const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
const dayFmtYear = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })

function dayKey(at: number) {
  const d = new Date(at)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

function dayLabel(key: number) {
  const today = dayKey(Date.now())
  const diff = Math.round((today - key) / 86400000)
  if (diff === 0) return 'Today'
  const d = new Date(key)
  return d.getFullYear() === new Date().getFullYear() ? dayFmt.format(d) : dayFmtYear.format(d)
}

/** The day's income minus spending in the display currency. Transfers and balance adjustments don't count. */
function dayNet(items: Transaction[], to: Currency, rates: RateSettings) {
  return items.reduce((sum, t) => (t.kind ? sum : sum + convert(t.amount, t.currency, to, rates)), 0)
}

export function TransactionsPage({ onEdit }: { onEdit: (t: Transaction) => void }) {
  const { settings, transactions, categories } = useStore()
  const period = usePeriod()
  const [pickerOpen, setPickerOpen] = useState(false)
  // Which way the list slides when the period changes: arrows slide sideways, the picker just fades.
  const [dir, setDir] = useState<'prev' | 'next' | 'swap'>('swap')
  const pays = useMemo(() => paydays(transactions, categories), [transactions, categories])
  const b = bounds(period, pays)
  const label = periodLabel(period, pays)
  const go = (d: -1 | 1) => {
    setDir(d === 1 ? 'next' : 'prev')
    setPeriod(step(period, d))
  }

  const days = new Map<number, Transaction[]>()
  for (const t of [...transactions].filter((t) => inPeriod(t, b)).sort((a, b) => b.at - a.at)) days.set(dayKey(t.at), [...(days.get(dayKey(t.at)) ?? []), t])
  const hasSamples = transactions.some((t) => t.sample)
  const toReview = transactions.filter((t) => t.imported && !t.imported.reviewed).length

  // Swipe to delete: one row open at a time, with a short Undo after deleting.
  const [openId, setOpenId] = useState<string | null>(null)
  const closeRow = useCallback(() => setOpenId(null), [])
  const [deleted, setDeleted] = useState<Transaction | null>(null)
  const toastTimer = useRef(0)
  useEffect(() => () => window.clearTimeout(toastTimer.current), [])
  const remove = (id: string) => {
    setOpenId(null)
    const tx = actions.deleteTransaction(id)
    if (!tx) return
    setDeleted(tx)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setDeleted(null), 4500)
  }
  const edit = (t: Transaction) => {
    setOpenId(null)
    onEdit(t)
  }
  const undo = () => {
    if (deleted) actions.restoreTransaction(deleted)
    window.clearTimeout(toastTimer.current)
    setDeleted(null)
  }

  return (
    <section aria-labelledby="tx-title" className="transactions">
      <h1 id="tx-title" className="page-title">
        Transactions
      </h1>
      <div className="period-bar">
        <button type="button" className="glass-btn period-step" onClick={() => go(-1)} disabled={!canStep(period, -1, pays)} aria-label="Previous period">
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="period-label"
          onClick={() => {
            setDir('swap')
            setPickerOpen(true)
          }}
          aria-haspopup="dialog"
        >
          <span key={periodKey(period)} className="period-label-text" data-dir={dir}>
            {label}
          </span>
          <ChevronDown size={18} strokeWidth={2.5} aria-hidden="true" />
          <span className="visually-hidden">, change time interval</span>
        </button>
        <button type="button" className="glass-btn period-step" onClick={() => go(1)} disabled={!canStep(period, 1, pays)} aria-label="Next period">
          <ChevronRight size={22} aria-hidden="true" />
        </button>
      </div>
      {toReview > 0 && (
        <div className="review-banner" role="status">
          <span className="review-banner-glyph" aria-hidden="true">
            <Mail size={18} />
          </span>
          <span>
            <b>
              {toReview} {toReview === 1 ? 'purchase' : 'purchases'} to review
            </b>
            <span>Imported from Gmail. Tap ✓ when one looks right.</span>
          </span>
        </div>
      )}
      {hasSamples && <p className="page-note">The entries marked sample are examples and don't change your balances.</p>}
      <div className="period-list" key={periodKey(period)} data-dir={dir}>
      {days.size === 0 && (
        <div className="empty">
          <p className="empty-title">Nothing here yet</p>
          <p className="empty-body">
            {period.kind === 'payday' && pays.length === 0
              ? 'Add a Salary income to start counting from payday.'
              : `No transactions in ${period.kind === 'month' || period.kind === 'year' ? label : 'this period'}. Tap + to add one, or pick another period.`}
          </p>
        </div>
      )}
      {[...days].map(([key, items]) => {
        const net = dayNet(items, settings.displayCurrency, settings)
        const shown = Math.abs(net) < (settings.displayCurrency === 'IDR' ? 0.5 : 0.005) ? 0 : net
        return (
        <div className="group" key={key}>
          <div className="group-head">
            <h2>{dayLabel(key)}</h2>
            {items.some((t) => !t.kind) && (
              <span className="group-total day-net" data-in={shown > 0 || undefined} data-out={shown < 0 || undefined}>
                <span className="visually-hidden">{shown < 0 ? 'Net spent ' : 'Net received '}</span>
                {settings.hideAmounts ? hiddenMoney(settings.displayCurrency) : formatMoney(Math.abs(shown), settings.displayCurrency)}
              </span>
            )}
          </div>
          <ul className="list">
            {items.map((t) => {
              const transfer = t.kind === 'transfer'
              const adjustment = t.kind === 'adjustment'
              const neutral = transfer || adjustment
              const category = categories.find((c) => c.id === t.categoryId)
              const where = transfer ? `${t.account} to ${t.toAccount}` : t.account
              const detail = t.note || (transfer ? '' : category && category.name !== t.title ? category.name : '')
              return (
              <SwipeRow
                key={t.id}
                label={t.title}
                open={openId === t.id}
                onOpen={() => setOpenId(t.id)}
                onClose={closeRow}
                onDelete={() => remove(t.id)}
                // Balance adjustments are changed from the account itself, so they have no editor.
                onEdit={adjustment || t.sample ? undefined : () => edit(t)}
              >
                <div className="tx">
                  <CategoryGlyph category={category} transfer={transfer} adjustment={adjustment} size={40} />
                  <span className="tx-main">
                    <span className="tx-title">{t.title}</span>
                    <span
                      className="tx-amount"
                      data-in={(!neutral && t.amount > 0) || undefined}
                      data-neutral={transfer || undefined}
                      data-adjustment={adjustment || undefined}
                    >
                      {settings.hideAmounts
                        ? hiddenMoney(t.currency)
                        : adjustment
                          ? `${t.amount > 0 ? '+' : ''}${formatMoney(t.amount, t.currency)}`
                          : formatMoney(Math.abs(t.amount), t.currency)}
                      {!neutral && <span className="visually-hidden">{t.amount > 0 ? ' in' : ' out'}</span>}
                    </span>
                    <span className="tx-note">
                      <span className="tx-note-text">{detail ? `${detail}, ${where}` : where}</span>
                      {t.sample && <span className="tag">Sample</span>}
                      {t.imported && (
                        <span className="tag tag-imported">
                          <Mail size={12} aria-hidden="true" /> Imported
                        </span>
                      )}
                    </span>
                  </span>
                  {t.imported && !t.imported.reviewed ? (
                    <span className="tx-actions">
                      <button type="button" className="tx-act" onClick={() => edit(t)} aria-label={`Edit ${t.title}`}>
                        <Pencil size={18} aria-hidden="true" />
                      </button>
                      <button type="button" className="tx-act is-ok" onClick={() => actions.confirmImported(t.id)} aria-label={`Confirm ${t.title}`}>
                        <Check size={18} strokeWidth={2.6} aria-hidden="true" />
                      </button>
                    </span>
                  ) : (
                    <span className="tx-time">{timeFmt.format(t.at)}</span>
                  )}
                </div>
              </SwipeRow>
              )
            })}
          </ul>
        </div>
        )
      })}
      </div>
      {deleted && (
        <div className="toast" role="status" key={deleted.id}>
          <span>Transaction deleted</span>
          <button type="button" className="toast-action" onClick={undo}>
            Undo
          </button>
        </div>
      )}
      <PeriodSheet open={pickerOpen} onClose={() => setPickerOpen(false)} period={period} pays={pays} />
    </section>
  )
}
