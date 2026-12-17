import { Banknote, Calendar, CalendarDays, CalendarRange, Check, Infinity as InfinityIcon, X, type LucideIcon } from 'lucide-react'
import { useState, useLayoutEffect } from 'react'
import { bounds, monthLabel, rangeLabel, setPeriod, startOfDay, thisMonth, thisYear, type Period } from '../period'
import { Sheet } from './Sheet'

const pad = (n: number) => String(n).padStart(2, '0')
const inputDate = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const fromInput = (v: string) => {
  const [y, m, d] = v.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}

interface Props {
  open: boolean
  onClose: () => void
  period: Period
  pays: number[]
  /** Where the choice goes. Defaults to the Transactions page. */
  onPick?: (p: Period) => void
}

/** "Time interval": pick what the Transactions list or the Report covers. */
export function PeriodSheet({ open, onClose, period, pays, onPick = setPeriod }: Props) {
  const [custom, setCustom] = useState(false)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  // Start the custom range from whatever is showing now, ending no later than today.
  useLayoutEffect(() => {
    if (!open) return
    setCustom(period.kind === 'range')
    const today = startOfDay(Date.now())
    const b = bounds(period, pays)
    const start = b && Number.isFinite(b.start) ? b.start : new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime()
    const end = b && Number.isFinite(b.end) ? Math.min(b.end - 86400000, today) : today
    setFrom(inputDate(start))
    setTo(inputDate(Math.max(start, end)))
  }, [open, period, pays])

  const pick = (p: Period) => {
    onPick(p)
    onClose()
  }

  const now = new Date()
  const noPayday = pays.length === 0
  const rangeOk = !!from && !!to && from <= to

  const options: { id: Period['kind']; label: string; sub: string; icon: LucideIcon; onPick: () => void; disabled?: boolean }[] = [
    { id: 'all', label: 'All time', sub: 'Every transaction', icon: InfinityIcon, onPick: () => pick({ kind: 'all' }) },
    {
      id: 'payday',
      label: 'Payday period',
      sub: noPayday ? 'No salary yet' : `Since ${rangeLabel(pays[0], pays[0])}`,
      icon: Banknote,
      onPick: () => pick({ kind: 'payday', index: 0 }),
      disabled: noPayday,
    },
    { id: 'month', label: 'Month', sub: monthLabel(now.getFullYear(), now.getMonth()), icon: Calendar, onPick: () => pick(thisMonth()) },
    { id: 'year', label: 'Year', sub: String(now.getFullYear()), icon: CalendarDays, onPick: () => pick(thisYear()) },
  ]

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Time interval"
      leading={
        <button type="button" className="glass-btn" onClick={onClose} aria-label="Cancel">
          <X size={20} aria-hidden="true" />
        </button>
      }
    >
      <div className="form">
        <div className="period-grid">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              className="tile period-tile"
              aria-pressed={period.kind === o.id && !custom}
              disabled={o.disabled}
              onClick={o.onPick}
            >
              <span className="period-icon" aria-hidden="true">
                <o.icon size={20} />
              </span>
              <span className="tile-text">
                <span className="tile-name">{o.label}</span>
                <span className="tile-sub">{o.sub}</span>
              </span>
            </button>
          ))}
          <button
            type="button"
            className="tile period-tile period-tile-wide"
            aria-pressed={custom}
            aria-expanded={custom}
            onClick={() => setCustom((c) => !c)}
          >
            <span className="period-icon" aria-hidden="true">
              <CalendarRange size={20} />
            </span>
            <span className="tile-text">
              <span className="tile-name">Date range</span>
              <span className="tile-sub">{rangeOk ? rangeLabel(fromInput(from), fromInput(to)) : 'Choose start and end'}</span>
            </span>
          </button>
        </div>

        {custom && (
          <div className="period-range">
            <div className="field-group">
              <label className="field">
                <span className="field-label">From</span>
                <input type="date" className="date-input" value={from} max={to || inputDate(Date.now())} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">To</span>
                <input type="date" className="date-input" value={to} min={from} max={inputDate(Date.now())} onChange={(e) => setTo(e.target.value)} />
              </label>
            </div>
            <button type="button" className="btn-prominent period-apply" disabled={!rangeOk} onClick={() => pick({ kind: 'range', from: fromInput(from), to: fromInput(to) })}>
              <Check size={18} aria-hidden="true" />
              Show this range
            </button>
          </div>
        )}
      </div>
    </Sheet>
  )
}
