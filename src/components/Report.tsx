import { ChevronDown, Plane, Shapes } from 'lucide-react'
import { budgetStatus } from '../budgets'
import { useMemo, useState, type CSSProperties } from 'react'
import { CATEGORY_ICONS } from '../categories'
import { formatMoney, formatShort, hiddenMoney } from '../format'
import { DAY, createShared, isSalary, monthLabel, paydays, periodKey, rangeLabel, startOfDay, type Period } from '../period'
import { buildReport, type CategorySlice, type ReportData } from '../report'
import { useStore } from '../store'
import { CategoryGlyph } from './CategoryGlyph'
import { PeriodSheet } from './PeriodSheet'

/** The Report's own period. Null means the default: the current payday period, or this month before the first payday. */
const reportPeriod = createShared<Period | null>(null)
/** The tapped donut slice, shared so the glass mirror shows the same highlight. */
const selectedSlice = createShared<string | null>(null)

const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const monthShort = new Intl.DateTimeFormat('en-GB', { month: 'short' })

function pillLabel(p: Period): string {
  switch (p.kind) {
    case 'all':
      return 'All time'
    case 'payday':
      return p.index === 0 ? 'Payday period' : 'Earlier payday period'
    case 'month':
      return monthLabel(p.year, p.month).split(' ')[0]
    case 'year':
      return String(p.year)
    case 'range':
      return rangeLabel(p.from, p.to)
  }
}

function subtitle(p: Period, r: ReportData, payName: string) {
  const days = `${r.days} ${r.days === 1 ? 'day' : 'days'}`
  if (!Number.isFinite(r.start)) return 'No payday yet'
  const lastDay = r.end - DAY
  const isToday = lastDay >= new Date().setHours(0, 0, 0, 0)
  if (p.kind === 'payday' && p.index === 0) return `Since ${payName} on ${dayMonth.format(r.start)} · ${days}`
  return `${dayMonth.format(r.start)} – ${isToday ? 'today' : dayMonth.format(lastDay)} · ${days}`
}

function sliceName(s: CategorySlice) {
  return s.category?.name ?? 'Other'
}

/** Colour of one part of a split slice. Subcategories often share their main category's colour, so those get lighter shades of it in turn. */
function partColor(s: CategorySlice, i: number) {
  const base = s.category?.color ?? 'var(--label-3)'
  const own = s.parts[i].category?.color
  if (own && own !== base) return own
  const same = s.parts.slice(0, i).filter((p) => !p.category?.color || p.category.color === base).length
  return same ? `color-mix(in srgb, ${base} ${Math.max(35, 100 - same * 22)}%, white)` : base
}

const pct = (share: number) => (share > 0 && share < 0.01 ? '<1%' : `${Math.round(share * 100)}%`)

/* ---------- Donut ---------- */
const R = 100
const STROKE = 26
const GAP = 0.012 // of a full turn, between slices

function arc(from: number, to: number, r: number) {
  const a0 = from * 2 * Math.PI - Math.PI / 2
  const a1 = to * 2 * Math.PI - Math.PI / 2
  const large = to - from > 0.5 ? 1 : 0
  return `M ${R + r * Math.cos(a0)} ${R + r * Math.sin(a0)} A ${r} ${r} 0 ${large} 1 ${R + r * Math.cos(a1)} ${R + r * Math.sin(a1)}`
}

function Donut({ slices, spent, selected, onSelect, money, short }: { slices: CategorySlice[]; spent: number; selected: string | null; onSelect: (id: string | null) => void; money: (v: number) => string; short: (v: number) => string }) {
  const r = R - STROKE / 2 - 6
  const gap = slices.length > 1 ? GAP : 0
  let at = 0
  const sel = slices.find((s) => s.id === selected)
  const SelIcon = sel?.category ? CATEGORY_ICONS[sel.category.icon] : Shapes
  return (
    <div className="donut">
      <svg viewBox={`0 0 ${R * 2} ${R * 2}`} role="img" aria-label="Spending by category">
        {slices.map((s) => {
          const from = at
          at += s.share
          const mid = ((from + at) / 2) * 2 * Math.PI - Math.PI / 2
          const isSel = s.id === selected
          const single = slices.length === 1
          // A tapped category with subcategories splits into one segment per subcategory, inside its own slice.
          if (isSel && s.parts.length > 1) {
            const lo = from + gap / 2
            const span = Math.max(0.001, at - gap / 2 - lo)
            const subGap = Math.min(GAP / 2, span / (s.parts.length * 4))
            let p = lo
            return (
              <g key={s.id} className="donut-split">
                {s.parts.map((part, pi) => {
                  const p0 = p
                  p += span * (part.amount / s.amount)
                  return (
                    <path
                      key={part.id}
                      className="donut-slice donut-part"
                      d={arc(p0 + subGap / 2, Math.max(p0 + subGap / 2 + 0.001, p - subGap / 2), r)}
                      stroke={partColor(s, pi)}
                      strokeWidth={STROKE + 6}
                      style={{ '--dx': `${Math.cos(mid) * 6}px`, '--dy': `${Math.sin(mid) * 6}px` } as CSSProperties}
                      onClick={() => onSelect(null)}
                    />
                  )
                })}
              </g>
            )
          }
          return (
            <path
              key={s.id}
              className="donut-slice"
              d={single ? `M ${R} ${R - r} a ${r} ${r} 0 1 1 -0.01 0` : arc(from + gap / 2, Math.max(from + gap / 2 + 0.001, at - gap / 2), r)}
              stroke={s.category?.color ?? 'var(--label-3)'}
              strokeWidth={isSel ? STROKE + 6 : STROKE}
              data-dim={(selected && !isSel) || undefined}
              style={{ '--dx': `${isSel ? Math.cos(mid) * 6 : 0}px`, '--dy': `${isSel ? Math.sin(mid) * 6 : 0}px` } as CSSProperties}
              onClick={() => onSelect(isSel ? null : s.id)}
            />
          )
        })}
      </svg>
      <div className="donut-centre" key={selected ?? 'total'}>
        {sel ? (
          <>
            <span className="cat-glyph" style={{ width: 34, height: 34, background: sel.category?.color }} data-neutral={!sel.category || undefined} aria-hidden="true">
              <SelIcon size={18} />
            </span>
            <span className="donut-name">{sliceName(sel)}</span>
            <span className="donut-big">{pct(sel.share)}</span>
            <span className="donut-sub">{money(sel.amount)}</span>
          </>
        ) : (
          <>
            <span className="donut-sub">Spent</span>
            <span className="donut-big">{short(spent)}</span>
            {slices.length > 1 && <span className="donut-sub">Tap a slice</span>}
          </>
        )}
      </div>
    </div>
  )
}

/* ---------- Bars ---------- */
function Bars({ r, avg, money }: { r: ReportData; avg: number; money: (v: number) => string }) {
  const max = Math.max(avg, ...r.bars.map((b) => b.amount), 1)
  const label = (t: number) => (r.barUnit === 'month' ? monthShort.format(t) : t >= new Date().setHours(0, 0, 0, 0) ? 'Today' : dayMonth.format(t))
  const n = r.bars.length
  const ticks = n > 2 ? [0, Math.floor((n - 1) / 2), n - 1] : n === 2 ? [0, 1] : [0]
  return (
    <div className="bars">
      <div className="bars-plot" style={{ '--n': n } as CSSProperties}>
        <span className="bars-avg" style={{ bottom: `${(avg / max) * 100}%` }}>
          <span>avg / {r.barUnit}</span>
        </span>
        {r.bars.map((b) => (
          <span
            key={b.start}
            className="bar"
            data-heavy={b.amount > avg * 1.8 || undefined}
            data-light={b.amount < avg * 0.5 || undefined}
            style={{ height: `${Math.max(b.amount ? 3 : 1.5, (b.amount / max) * 100)}%` }}
            title={`${label(b.start)}: ${money(b.amount)}`}
          />
        ))}
      </div>
      <div className="bars-axis" aria-hidden="true">
        {ticks.map((i) => (
          <span key={i}>{label(r.bars[i].start)}</span>
        ))}
      </div>
    </div>
  )
}

/** Report on the Accounts page: what came in and went out over a period. Transfers and adjustments don't count. */
export function Report() {
  const { transactions, categories, settings, budgets } = useStore()
  const chosen = reportPeriod.use()
  const selected = selectedSlice.use()
  const [pickerOpen, setPickerOpen] = useState(false)
  const pays = useMemo(() => paydays(transactions, categories), [transactions, categories])
  const now = new Date()
  const period: Period = chosen ?? (pays.length ? { kind: 'payday', index: 0 } : { kind: 'month', year: now.getFullYear(), month: now.getMonth() })
  const r = useMemo(() => buildReport(transactions, categories, settings, period, pays), [transactions, categories, settings, period, pays])
  const cur = settings.displayCurrency
  const hidden = settings.hideAmounts
  const short = (v: number) => (hidden ? hiddenMoney(cur) : formatShort(v, cur))
  const full = (v: number) => (hidden ? hiddenMoney(cur) : formatMoney(v, cur))
  // Name the pay that started this payday period (Salary, Weekly pay...).
  const payStart = period.kind === 'payday' ? pays[period.index] : undefined
  const payTx = payStart === undefined ? undefined : transactions.find((t) => isSalary(t, categories) && startOfDay(t.at) === payStart)
  const payName = categories.find((c) => c.id === payTx?.categoryId)?.name ?? 'payday'
  const sel = r.slices.some((s) => s.id === selected) ? selected : null

  // Finished trips leave the Budget tab and show here, in the periods they overlap.
  const trips = budgets
    .filter((b) => b.period === 'trip' && b.from !== undefined && b.to !== undefined && b.from < r.end && b.to + DAY > r.start)
    .map((b) => ({ b, s: budgetStatus(b, transactions, categories, settings) }))
    .filter(({ s }) => s.trip?.phase === 'ended')

  const change = r.previousSpent ? (r.spent - r.previousSpent) / r.previousSpent : null
  const prevName = period.kind === 'payday' ? 'last payday period' : period.kind === 'month' ? 'last month' : period.kind === 'year' ? 'last year' : 'the period before'

  return (
    <section className="report" aria-labelledby="report-title">
      <div className="report-head">
        <h2 id="report-title" className="report-title">
          Report
        </h2>
        <button type="button" className="pill-btn" onClick={() => setPickerOpen(true)} aria-haspopup="dialog">
          <span key={periodKey(period)}>{pillLabel(period)}</span>
          <ChevronDown size={16} strokeWidth={2.5} aria-hidden="true" />
          <span className="visually-hidden">, change report period</span>
        </button>
      </div>
      <p className="report-sub">{subtitle(period, r, payName)}</p>
      {r.sample && <p className="page-note report-note">Showing the sample entries until you add your own.</p>}

      <div className="report-body" key={periodKey(period)}>
        <div className="card summary">
          <div className="summary-grid">
            <div>
              <span className="summary-label">Spent</span>
              <span className="summary-value" data-out>
                {short(r.spent)}
              </span>
            </div>
            <div>
              <span className="summary-label">Earned</span>
              <span className="summary-value" data-in>
                {short(r.earned)}
              </span>
            </div>
            <div>
              <span className="summary-label">Left</span>
              <span className="summary-value">{short(r.left)}</span>
            </div>
          </div>
          {change !== null && Math.abs(change) >= 0.005 && (
            <p className="summary-compare">
              You spent{' '}
              <strong data-good={change < 0 || undefined}>
                {Math.round(Math.abs(change) * 100)}% {change < 0 ? 'less' : 'more'}
              </strong>{' '}
              than {prevName}
            </p>
          )}
        </div>

        <div className="card">
          <h3 className="card-title">Spending by category</h3>
          {r.slices.length === 0 ? (
            <p className="card-empty">No spending in this period.</p>
          ) : (
            <>
              <Donut slices={r.slices} spent={r.spent} selected={sel} onSelect={selectedSlice.set} money={full} short={short} />
              <ul className="cat-list">
                {r.slices.map((s) => (
                  <li key={s.id}>
                    <button type="button" className="cat-row" aria-pressed={sel === s.id} aria-expanded={s.parts.length > 1 ? sel === s.id : undefined} onClick={() => selectedSlice.set(sel === s.id ? null : s.id)}>
                      <CategoryGlyph category={s.category} size={34} />
                      <span className="cat-row-name">{sliceName(s)}</span>
                      <span className="cat-row-amounts">
                        <span className="cat-row-amount">{full(s.amount)}</span>
                        <span className="cat-row-pct">{pct(s.share)}</span>
                      </span>
                    </button>
                    {sel === s.id && s.parts.length > 1 && (
                      <ul className="cat-parts" aria-label={`${sliceName(s)} by subcategory`}>
                        {s.parts.map((part, pi) => (
                          <li key={part.id} className="cat-part">
                            <CategoryGlyph category={part.category ?? s.category ? { ...(part.category ?? s.category)!, color: partColor(s, pi) } : undefined} size={26} />
                            <span className="cat-row-name">{part.category?.name ?? sliceName(s)}</span>
                            <span className="cat-row-amounts">
                              <span className="cat-row-amount">{full(part.amount)}</span>
                              <span className="cat-row-pct">{pct(part.amount / s.amount)}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <h3 className="card-title">Average spending</h3>
            <span className="card-aside">
              based on {r.days} {r.days === 1 ? 'day' : 'days'}
            </span>
          </div>
          <div className="avg-grid">
            {(
              [
                ['Day', 1],
                ['Week', 7],
                ['Month', 365 / 12],
              ] as const
            ).map(([name, mult]) => (
              <div key={name} className="avg-tile">
                <span className="summary-label">{name}</span>
                <span className="avg-value">{short(r.perDay * mult)}</span>
              </div>
            ))}
          </div>
          {r.bars.length > 1 && <Bars r={r} avg={r.barUnit === 'day' ? r.perDay : r.perDay * (365 / 12)} money={full} />}
        </div>
        {trips.length > 0 && (
          <div className="card">
            <h3 className="card-title">Trips</h3>
            {trips.map(({ b, s }) => (
              <div key={b.id} className="budget-row">
                <span className="budget-row-top">
                  <span className="cat-glyph trip-glyph" style={{ width: 40, height: 40 }} aria-hidden="true">
                    <Plane size={20} />
                  </span>
                  <span className="row-main">
                    <span className="row-name">{b.name}</span>
                    <span className="budget-sub">
                      {dayMonth.format(b.from!)} – {dayMonth.format(b.to!)}
                      {s.trip?.topCategory && ` · mostly ${s.trip.topCategory}`}
                    </span>
                  </span>
                  <span className="row-amounts">
                    <span className="row-balance">{short(s.spent)}</span>
                    <span className="budget-sub">of {short(s.available)}</span>
                  </span>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <PeriodSheet open={pickerOpen} onClose={() => setPickerOpen(false)} period={period} pays={pays} onPick={(p) => reportPeriod.set(p)} />
    </section>
  )
}
