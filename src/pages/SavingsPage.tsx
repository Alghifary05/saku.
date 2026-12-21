import { CalendarCheck, Percent, PiggyBank, Plus, Repeat } from 'lucide-react'
import { useState, useEffect, useRef } from 'react'
import { CATEGORY_ICONS } from '../categories'
import { GoalSheet } from '../components/GoalSheet'
import { convert, formatMoney, formatShort, hiddenMoney } from '../format'
import { paydayCategories } from '../period'
import type { SavingsGoal } from '../plans'
import { goalStatus, type GoalStatus } from '../savings'
import { useStore } from '../store'

const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' })
const monthLong = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' })

function Ring({ progress, color, children }: { progress: number; color: string; children: React.ReactNode }) {
  const r = 24
  const c = 2 * Math.PI * r
  return (
    <span className="ring" aria-hidden="true">
      <svg viewBox="0 0 56 56">
        <circle cx="28" cy="28" r={r} className="ring-track" />
        <circle cx="28" cy="28" r={r} className="ring-fill" stroke={color} strokeDasharray={`${c * Math.max(progress, 0.001)} ${c}`} />
      </svg>
      <span className="ring-icon" style={{ color }}>
        {children}
      </span>
    </span>
  )
}

type Mode = 'date' | 'fixed' | 'percent'

export function SavingsPage({
  live = true,
  addNonce = 0,
  embedded = false,
}: {
  live?: boolean
  /** Goes up each time the bottom + is pressed on this tab. */
  addNonce?: number
  /** Shown as a section of the Plan tab, under its own heading. */
  embedded?: boolean
}) {
  const { goals, transactions, categories, settings, accounts } = useStore()
  const [sheet, setSheet] = useState<{ open: boolean; goal: SavingsGoal | null; mode: Mode }>({ open: false, goal: null, mode: 'date' })
  const open = (goal: SavingsGoal | null, mode: Mode = 'date') => live && setSheet({ open: true, goal, mode })
  const handled = useRef(addNonce)
  useEffect(() => {
    if (addNonce === handled.current) return
    handled.current = addNonce
    open(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addNonce])
  const hidden = settings.hideAmounts
  const cur = settings.displayCurrency
  const payCats = paydayCategories(categories)
  const payLabel = (id?: string) => categories.find((c) => c.id === id)?.name ?? (payCats.length === 1 ? payCats[0].name : 'payday')

  const rows = goals.map((g) => ({ g, s: goalStatus(g, transactions, categories, settings) }))
  const toDisplay = (v: number, g: SavingsGoal) => convert(v, g.currency, cur, settings)
  const total = rows.reduce((sum, { g, s }) => sum + toDisplay(s.saved, g), 0)
  const planned = rows.reduce((sum, { g, s }) => sum + (s.state === 'reached' || s.perPeriod === null ? 0 : toDisplay(s.perPeriod, g)), 0)
  const done = rows.reduce((sum, { g, s }) => sum + (s.state === 'reached' ? 0 : toDisplay(Math.min(s.doneThisPeriod, s.perPeriod ?? s.doneThisPeriod), g)), 0)
  const allMonthly = goals.length > 0 && goals.every((g) => g.rhythm === 'month')
  const periodWord = allMonthly ? 'this month' : 'this payday period'

  const money = (v: number, c = cur) => (hidden ? hiddenMoney(c) : formatMoney(v, c))
  const short = (v: number, c = cur) => (hidden ? hiddenMoney(c) : formatShort(v, c))

  const sub = (g: SavingsGoal, s: GoalStatus) => {
    const account = accounts.find((a) => a.id === g.accountId)?.name
    const every = g.rhythm === 'month' ? 'month' : `${payLabel(g.payCategoryId)}`
    const plan =
      g.plan.kind === 'date'
        ? `By ${monthLong.format(g.plan.date)}`
        : g.plan.kind === 'fixed'
          ? `${short(g.plan.amount, g.currency)} every ${every}`
          : `${g.plan.percent}% of every ${g.rhythm === 'month' ? 'month’s pay' : every}`
    const eta = g.plan.kind !== 'date' && s.finish && !s.reached ? ` · ~${monthYear.format(s.finish)}` : ''
    return [plan + eta, g.plan.kind === 'date' ? account : undefined].filter(Boolean).join(' · ')
  }

  const status = (g: SavingsGoal, s: GoalStatus) => {
    switch (s.state) {
      case 'reached':
        return <span className="status" data-tone="good">Reached</span>
      case 'done':
        return <span className="status" data-tone="good">Done</span>
      case 'awaiting-pay':
        return <span className="status">Waiting for pay</span>
      case 'no-plan':
        return null
      case 'to-go':
        return <span className="status" data-tone="warn">{short((s.perPeriod ?? 0) - s.doneThisPeriod, g.currency)} to go</span>
    }
  }

  return (
    <section aria-labelledby="savings-title" className="savings">
      <div className={embedded ? 'page-head plan-section-head' : 'page-head'}>
        {embedded ? (
          <h2 id="savings-title" className="plan-section-title">
            Savings
          </h2>
        ) : (
          <h1 id="savings-title" className="page-title">
            Savings
          </h1>
        )}
        {goals.length > 0 && (
          <button type="button" className="icon-btn" onClick={() => open(null)} aria-label="Add goal">
            <Plus size={22} strokeWidth={2.25} aria-hidden="true" />
          </button>
        )}
      </div>

      {goals.length === 0 ? (
        <>
          <div className="empty empty-plan">
            <PiggyBank className="empty-icon" size={52} strokeWidth={1.6} aria-hidden="true" />
            <p className="empty-title">No savings goals yet</p>
            <p className="empty-body">Pick a target and Saku works out how much to put aside each payday, even when payday moves.</p>
            <button type="button" className="btn-prominent" onClick={() => open(null)}>
              Start a goal
            </button>
          </div>
          <h2 className="ideas-title">Three ways to save</h2>
          <ul className="ideas">
            {(
              [
                ['date', CalendarCheck, 'By a date', 'Saku works out the amount'],
                ['fixed', Repeat, 'Fixed amount', 'Same amount every payday'],
                ['percent', Percent, 'Percent of pay', 'Grows with what you earn'],
              ] as const
            ).map(([mode, Icon, title, body]) => (
              <li key={mode}>
                <button type="button" className="idea" onClick={() => open(null, mode)}>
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
          <div className="hero-card">
            <p className="hero-label">
              Saved across {goals.length} {goals.length === 1 ? 'goal' : 'goals'}
            </p>
            <p className="hero-amount">{money(total)}</p>
            {planned > 0 && (
              <p className="hero-sub">
                {money(planned)} planned {periodWord} · {money(done)} done
              </p>
            )}
          </div>
          <ul className="plan-list">
            {rows.map(({ g, s }) => {
              const Icon = CATEGORY_ICONS[g.icon]
              const periodName = g.rhythm === 'month' ? 'This month' : 'This payday period'
              return (
                <li key={g.id}>
                  <button type="button" className="plan-card" onClick={() => open(g)}>
                    <span className="plan-top">
                      <Ring progress={s.progress} color={g.color}>
                        <Icon size={20} />
                      </Ring>
                      <span className="row-main">
                        <span className="row-name">{g.name}</span>
                        <span className="plan-amounts">
                          <strong>{money(s.saved, g.currency)}</strong> of {money(g.target, g.currency)}
                        </span>
                        <span className="plan-sub">{sub(g, s)}</span>
                      </span>
                    </span>
                    {s.state !== 'reached' && (
                      <span className="plan-foot">
                        <span>
                          {periodName}
                          {s.perPeriod !== null && ` · ${short(s.perPeriod, g.currency)}`}
                        </span>
                        {status(g, s)}
                      </span>
                    )}
                    {s.state === 'reached' && (
                      <span className="plan-foot">
                        <span>You made it</span>
                        {status(g, s)}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
          <p className="footnote">Transfers into a goal's account fill it, and moving money out takes from it.</p>
        </>
      )}
      {live && <GoalSheet open={sheet.open} goal={sheet.goal} mode={sheet.mode} onClose={() => setSheet((x) => ({ ...x, open: false }))} />}
    </section>
  )
}
