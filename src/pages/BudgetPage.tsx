import { ChartPie, Gauge, Plane, Plus, Utensils } from 'lucide-react'
import { useMemo, useState, type CSSProperties, useEffect, useRef } from 'react'
import { budgetPays, budgetStatus, type BudgetStatus } from '../budgets'
import { BudgetSheet, type BudgetPreset } from '../components/BudgetSheet'
import { CategoryGlyph } from '../components/CategoryGlyph'
import { formatMoney, formatShort, hiddenMoney } from '../format'
import { DAY, payGap, paydayCategories, startOfDay } from '../period'
import type { Budget } from '../plans'
import { payEveryFor } from '../savings'
import { useStore } from '../store'

const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })

function Bar({ s, showPace = true }: { s: BudgetStatus; showPace?: boolean }) {
  return (
    <span className="meter" data-tone={s.tone} aria-hidden="true">
      <span className="meter-fill" style={{ '--w': `${Math.min(100, s.ratio * 100)}%` } as CSSProperties} />
      {showPace && s.pace > 0 && s.pace < 1 && <span className="meter-pace" style={{ left: `${s.pace * 100}%` }} />}
    </span>
  )
}

const PERIOD_WORD: Record<Budget['period'], string> = { payday: 'payday period', month: 'month', week: 'week', day: 'day', trip: 'trip' }

export function BudgetPage({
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
  const { budgets, transactions, categories, settings } = useStore()
  const [sheet, setSheet] = useState<{ open: boolean; budget: Budget | null; preset?: BudgetPreset }>({ open: false, budget: null })
  const open = (budget: Budget | null, preset?: BudgetPreset) => live && setSheet({ open: true, budget, preset })
  const handled = useRef(addNonce)
  useEffect(() => {
    if (addNonce === handled.current) return
    handled.current = addNonce
    open(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addNonce])
  const hidden = settings.hideAmounts
  const money = (v: number, c = settings.displayCurrency) => (hidden ? hiddenMoney(c) : formatMoney(v, c))
  const short = (v: number, c = settings.displayCurrency) => (hidden ? hiddenMoney(c) : formatShort(v, c))

  const rows = useMemo(() => budgets.map((b) => ({ b, s: budgetStatus(b, transactions, categories, settings) })), [budgets, transactions, categories, settings])
  const totals = rows.filter(({ b }) => b.kind === 'total' && b.period !== 'trip')
  const daily = rows.filter(({ b }) => b.kind === 'daily' && b.period !== 'trip')
  const limits = rows.filter(({ b }) => b.kind === 'limit' && b.period !== 'trip')
  const trips = rows.filter(({ b, s }) => b.period === 'trip' && s.trip?.phase !== 'ended')
  const ended = rows.filter(({ s }) => s.trip?.phase === 'ended')

  // Header line: where the current payday period stands.
  const payCats = paydayCategories(categories)
  const payName = payCats.length === 1 ? payCats[0].name : 'payday'
  const pays = budgetPays({ period: 'payday' } as Budget, transactions, categories)
  let headLine = ''
  if (pays.length) {
    const gap = payGap(pays, payEveryFor(undefined, categories))
    const next = Math.round((pays[0] + gap * DAY - startOfDay(Date.now())) / DAY)
    headLine = next > 0 ? `This payday period · about ${next} ${next === 1 ? 'day' : 'days'} to next ${payName}` : `This payday period · ${payName} is due any day`
  }

  const catName = (b: Budget) => categories.find((c) => c.id === b.categoryIds[0])?.name ?? 'Category'
  const catOf = (b: Budget) => categories.find((c) => c.id === b.categoryIds[0])
  const pct = (s: BudgetStatus) => `${Math.round(s.ratio * 100)}%`

  const ideas: [BudgetPreset, typeof Utensils, string, string][] = [
    [{ kind: 'daily', period: 'payday' }, Utensils, 'A daily allowance', 'Like Rp100rb a day for Makan'],
    [{ kind: 'total', period: 'payday' }, Gauge, 'A spending cap', 'One total for the payday period'],
    [{ kind: 'total', period: 'trip' }, Plane, 'A trip with its own dates', 'Trip budget'],
  ]

  return (
    <section aria-labelledby="budget-title" className="budget">
      <div className={embedded ? 'page-head plan-section-head' : 'page-head'}>
        {embedded ? (
          <h2 id="budget-title" className="plan-section-title">
            Budget
          </h2>
        ) : (
          <h1 id="budget-title" className="page-title">
            Budget
          </h1>
        )}
        {budgets.length > 0 && (
          <button type="button" className="icon-btn" onClick={() => open(null)} aria-label="Add budget">
            <Plus size={22} strokeWidth={2.25} aria-hidden="true" />
          </button>
        )}
      </div>
      {budgets.length > 0 && headLine && <p className="page-sub">{headLine}</p>}

      {budgets.length === 0 && (
        <>
          <div className="empty empty-plan">
            <ChartPie className="empty-icon" size={52} strokeWidth={1.6} aria-hidden="true" />
            <p className="empty-title">No budgets yet</p>
            <p className="empty-body">Set a limit per payday period, a daily allowance, or a budget for a trip. Saku warns you at 80% and 100%.</p>
            <button type="button" className="btn-prominent" onClick={() => open(null)}>
              Plan a budget
            </button>
          </div>
          <h2 className="ideas-title">Ideas to start with</h2>
          <ul className="ideas">
            {ideas.map(([preset, Icon, title, body]) => (
              <li key={title}>
                <button type="button" className="idea" onClick={() => open(null, preset)}>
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
      )}

      {totals.map(({ b, s }) => (
        <button key={b.id} type="button" className="card budget-card" onClick={() => open(b)}>
          <span className="card-head">
            <span className="card-title">{b.name || 'Total spending'}</span>
            <span className="status" data-tone={s.tone}>
              {s.tone === 'bad' ? `Over ${short(-s.left, b.currency)}` : s.tone === 'warn' ? (s.ratio >= 0.8 ? pct(s) : 'Ahead of pace') : 'On track'}
            </span>
          </span>
          <span className="budget-big">
            <strong>{short(Math.max(0, s.left), b.currency)}</strong> left
            <span className="budget-of">of {short(Math.max(0, s.available), b.currency)}</span>
          </span>
          <Bar s={s} />
          <span className="budget-note">
            {short(s.spent, b.currency)} spent this {PERIOD_WORD[b.period]}
            {s.carried !== 0 && ` · ${s.carried > 0 ? '+' : '−'}${short(Math.abs(s.carried), b.currency)} rolled over`}
            {s.pace > 0 && s.pace < 1 && ' · the mark shows an even pace'}
          </span>
        </button>
      ))}

      {daily.length > 0 && (
        <div className="card">
          <h3 className="card-title">Daily allowance</h3>
          {daily.map(({ b, s }) => (
            <button key={b.id} type="button" className="budget-row" onClick={() => open(b)}>
              <span className="budget-row-top">
                <CategoryGlyph category={catOf(b)} size={40} />
                <span className="row-main">
                  <span className="row-name">{catName(b)}</span>
                  <span className="budget-sub">
                    {short(b.amount, b.currency)} a day{b.rollover ? ' · rolls over' : ''}
                  </span>
                </span>
                <span className="row-amounts">
                  <span className="row-balance" data-over={(s.today && s.today.left < 0) || undefined}>
                    {s.today && money(Math.abs(s.today.left), b.currency)}
                  </span>
                  <span className="budget-sub">{s.today && s.today.left < 0 ? 'over today' : 'left today'}</span>
                </span>
              </span>
              <Bar s={s} showPace={false} />
              {s.today && Math.abs(s.today.carried) >= 1 && (
                <span className="budget-note">
                  {s.today.carried > 0 ? `+${short(s.today.carried, b.currency)} carried from earlier days` : `−${short(-s.today.carried, b.currency)} overspent on earlier days`}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {limits.length > 0 && (
        <div className="card">
          <h3 className="card-title">Category limits</h3>
          {limits.map(({ b, s }) => (
            <button key={b.id} type="button" className="budget-row" onClick={() => open(b)}>
              <span className="budget-row-top">
                <CategoryGlyph category={catOf(b)} size={40} />
                <span className="row-main">
                  <span className="row-name">{catName(b)}</span>
                  <span className="budget-sub">
                    {short(s.spent, b.currency)} of {short(b.amount, b.currency)} · {PERIOD_WORD[b.period]}
                  </span>
                </span>
                <span className="status" data-tone={s.tone}>
                  {s.tone === 'bad' ? `Over ${short(-s.left, b.currency)}` : pct(s)}
                </span>
              </span>
              <Bar s={s} />
              {Math.abs(s.carried) >= 1 && (
                <span className="budget-note">
                  {s.carried > 0 ? `+${short(s.carried, b.currency)} left over from before` : `−${short(-s.carried, b.currency)} overspent before, taken from this ${PERIOD_WORD[b.period]}`}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {trips.map(({ b, s }) => {
        const t = s.trip!
        return (
          <button key={b.id} type="button" className="card budget-card trip-card" data-phase={t.phase} onClick={() => open(b)}>
            <span className="budget-row-top">
              <span className="cat-glyph trip-glyph" style={{ width: 40, height: 40 }} aria-hidden="true">
                <Plane size={20} />
              </span>
              <span className="row-main">
                <span className="row-name">{b.name}</span>
                <span className="budget-sub">
                  {dayMonth.format(b.from!)} – {dayMonth.format(b.to!)} · {short(s.available, b.currency)} · {short(s.available / t.days, b.currency)} a day
                </span>
              </span>
              <span className="status" data-tone={t.phase === 'upcoming' ? undefined : s.tone}>
                {t.phase === 'upcoming' ? (t.startsIn === 1 ? 'Starts tomorrow' : `Starts in ${t.startsIn} days`) : `Day ${t.dayNo} of ${t.days}`}
              </span>
            </span>
            {t.phase === 'active' && (
              <>
                <Bar s={s} />
                <span className="budget-note">
                  {s.left >= 0 ? `${short(s.left, b.currency)} left · ${short(t.perDay, b.currency)} a day for the ${t.daysLeft === 1 ? 'last day' : `${t.daysLeft} days left`}` : `Over by ${short(-s.left, b.currency)}`}
                </span>
              </>
            )}
          </button>
        )
      })}

      {ended.length > 0 && <p className="footnote budget-foot">Finished trips move to the Report on Accounts.</p>}

      {live && <BudgetSheet open={sheet.open} budget={sheet.budget} preset={sheet.preset} onClose={() => setSheet((x) => ({ ...x, open: false }))} />}
    </section>
  )
}
