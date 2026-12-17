import { Check, X } from 'lucide-react'
import { useState, useLayoutEffect } from 'react'
import { SYMBOL, amountField, formatShort, formatTyping, parseAmount } from '../format'
import { DAY, paydayCategories, startOfDay } from '../period'
import type { Budget, BudgetKind, BudgetPeriod } from '../plans'
import { actions, newId, useStore } from '../store'
import type { Currency } from '../types'
import { CategoryGlyph } from './CategoryGlyph'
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
const field = (n: number, c: Currency) => amountField(n, c)

const KIND_LABEL: Record<BudgetKind, string> = { limit: 'Category', daily: 'Daily', total: 'Total' }
const KIND_HINT: Record<BudgetKind, string> = {
  limit: 'A limit for one category, like Rp1jt for Cafe each payday period.',
  daily: 'An allowance for each day, like Rp100rb a day for Makan.',
  total: 'One cap across all your spending.',
}
const PERIOD_LABEL: Record<BudgetPeriod, string> = { payday: 'Payday period', month: 'Month', week: 'Week', day: 'Day', trip: 'Trip' }

export type BudgetPreset = { kind: BudgetKind; period: BudgetPeriod }

function blank(currency: Currency, preset: BudgetPreset, categoryId?: string): Budget {
  const today = startOfDay(Date.now())
  return {
    id: newId(),
    kind: preset.kind,
    name: preset.period === 'trip' ? '' : 'Total spending',
    categoryIds: preset.kind === 'total' || !categoryId ? [] : [categoryId],
    amount: 0,
    currency,
    period: preset.period,
    from: preset.period === 'trip' ? today + 7 * DAY : undefined,
    to: preset.period === 'trip' ? today + 13 * DAY : undefined,
    rollover: preset.kind === 'daily',
    createdAt: Date.now(),
  }
}

interface Props {
  open: boolean
  budget: Budget | null
  preset?: BudgetPreset
  onClose: () => void
}

// One shared default: a fresh object each render would re-run the open effect forever.
const DEFAULT_PRESET: BudgetPreset = { kind: 'limit', period: 'payday' }

export function BudgetSheet({ open, budget, preset = DEFAULT_PRESET, onClose }: Props) {
  const { categories, settings } = useStore()
  const expense = categories.filter((c) => c.kind === 'expense')
  const isNew = !budget
  const [draft, setDraft] = useState<Budget>(() => budget ?? blank(settings.displayCurrency, preset, expense[0]?.id))
  const [amount, setAmount] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useLayoutEffect(() => {
    if (!open) return
    const b = budget ?? blank(settings.displayCurrency, preset, expense[0]?.id)
    setDraft(b)
    setAmount(field(b.amount, b.currency))
    setFrom(b.from !== undefined ? inputDate(b.from) : '')
    setTo(b.to !== undefined ? inputDate(b.to) : '')
    setConfirmDelete(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, budget, preset])

  const set = <K extends keyof Budget>(k: K, v: Budget[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const trip = draft.period === 'trip'
  const payCats = paydayCategories(categories)

  const setKind = (k: BudgetKind) =>
    setDraft((d) => ({
      ...d,
      kind: k,
      categoryIds: k === 'total' ? [] : d.categoryIds.length ? d.categoryIds.slice(0, 1) : expense[0] ? [expense[0].id] : [],
      period: k === 'daily' && d.period === 'day' ? 'payday' : d.period,
      rollover: k === 'daily' ? true : d.rollover,
    }))
  const setPeriod = (p: BudgetPeriod) => {
    if (p === 'trip' && (!from || !to)) {
      const today = startOfDay(Date.now())
      setFrom(inputDate(today + 7 * DAY))
      setTo(inputDate(today + 13 * DAY))
    }
    setDraft((d) => ({ ...d, period: p, name: p === 'trip' && d.name === 'Total spending' ? '' : d.name }))
  }

  const value = parseAmount(amount, draft.currency)
  const tripDays = trip && from && to ? Math.round((fromInput(to) - fromInput(from)) / DAY) + 1 : 0
  const built: Budget = {
    ...draft,
    name: draft.name.trim() || (trip ? 'Trip' : 'Total spending'),
    amount: value,
    from: trip ? fromInput(from) : undefined,
    to: trip ? fromInput(to) : undefined,
    payCategoryId: draft.period === 'payday' ? draft.payCategoryId : undefined,
  }
  const canSave = value > 0 && (draft.kind === 'total' || draft.categoryIds.length > 0) && (!trip || (tripDays > 0 && draft.name.trim().length > 0))

  const save = () => {
    if (!canSave) return
    actions.saveBudget(built)
    onClose()
  }

  const amountLabel = draft.kind === 'daily' ? 'Per day' : trip ? 'For the whole trip' : 'Limit'
  const periods: BudgetPeriod[] = draft.kind === 'daily' ? ['payday', 'month', 'week', 'trip'] : ['payday', 'month', 'week', 'day', 'trip']
  const per = draft.kind === 'daily' ? 'day' : PERIOD_LABEL[draft.period].toLowerCase()

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isNew ? (trip ? 'New trip budget' : 'New budget') : 'Edit budget'}
      leading={
        <button type="button" className="glass-btn" onClick={onClose} aria-label="Cancel">
          <X size={20} aria-hidden="true" />
        </button>
      }
      trailing={
        <button type="button" className="glass-btn is-prominent" onClick={save} disabled={!canSave} aria-label={isNew ? 'Add budget' : 'Save changes'}>
          <Check size={20} aria-hidden="true" />
        </button>
      }
    >
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="segmented segmented-wide" role="radiogroup" aria-label="Kind of budget">
          {(['limit', 'daily', 'total'] as BudgetKind[]).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={draft.kind === k} onClick={() => setKind(k)}>
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
        <p className="footnote">{KIND_HINT[draft.kind]}</p>

        <div className="field-group">
          <div className="field field-stack">
            <span className="field-label">Period</span>
            <div className="chips" role="radiogroup" aria-label="Period">
              {periods.map((p) => (
                <button key={p} type="button" role="radio" className="chip-choice" aria-checked={draft.period === p} onClick={() => setPeriod(p)}>
                  {PERIOD_LABEL[p]}
                </button>
              ))}
            </div>
          </div>
          {draft.period === 'payday' && payCats.length > 1 && (
            <div className="field field-stack">
              <span className="field-label">Starts when</span>
              <div className="chips" role="radiogroup" aria-label="Which pay starts a new period">
                {[undefined, ...payCats].map((c) => (
                  <button key={c?.id ?? 'any'} type="button" role="radio" className="chip-choice" aria-checked={draft.payCategoryId === c?.id} onClick={() => set('payCategoryId', c?.id)}>
                    {c ? `${c.name} comes in` : 'Any pay comes in'}
                  </button>
                ))}
              </div>
            </div>
          )}
          {trip && (
            <>
              <label className="field">
                <span className="field-label">Trip name</span>
                <input value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="Bali trip" autoComplete="off" />
              </label>
              <label className="field">
                <span className="field-label">From</span>
                <input type="date" className="date-input" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label className="field">
                <span className="field-label">To</span>
                <input type="date" className="date-input" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
              </label>
            </>
          )}
        </div>
        {trip && <p className="footnote">Everything you spend between these dates counts toward the trip. You can take an entry out with the trip tag when you add it.</p>}

        {draft.kind !== 'total' && (
          <fieldset className="field-group">
            <legend className="group-label">Category</legend>
            <div className="chips cat-chips">
              {expense.map((c) => (
                <label key={c.id} className="account-choice">
                  <input type="radio" name="budget-cat" checked={draft.categoryIds[0] === c.id} onChange={() => set('categoryIds', [c.id])} />
                  <CategoryGlyph category={c} size={28} />
                  <span>{c.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div className="field-group">
          <label className="field">
            <span className="field-label">{amountLabel}</span>
            <span className="amount-input">
              <span aria-hidden="true">{SYMBOL[draft.currency]}</span>
              <input inputMode="decimal" value={amount} onChange={(e) => setAmount(formatTyping(e.target.value, draft.currency))} placeholder="0" />
            </span>
          </label>
          {!(trip && draft.kind !== 'daily') && (
            <label className="field toggle-field">
              <span className="field-label">{draft.kind === 'daily' ? 'Unspent rolls into tomorrow' : 'Roll over leftover'}</span>
              <input type="checkbox" role="switch" className="switch" checked={draft.rollover} onChange={(e) => set('rollover', e.target.checked)} />
            </label>
          )}
        </div>
        <p className="footnote">
          {trip && tripDays > 0 && value > 0
            ? draft.kind === 'daily'
              ? `${formatShort(value * tripDays, draft.currency)} for ${tripDays} days.`
              : `That's about ${formatShort(value / tripDays, draft.currency)} a day for ${tripDays} days.`
            : draft.kind === 'daily'
              ? draft.rollover
                ? `Spend less today and tomorrow gets more. Spend more and tomorrow gets less. It starts fresh each ${PERIOD_LABEL[draft.period].toLowerCase()}.`
                : 'Every day starts fresh.'
              : draft.rollover
                ? `What's left at the end of a ${per} adds to the next one, and overspending takes from it.`
                : `Every ${per} starts fresh.`}{' '}
          Saku warns you at 80% and 100%.
        </p>

        {!isNew && (
          <div className="field-group">
            {confirmDelete ? (
              <div className="confirm">
                <p>Delete this budget? Your transactions stay as they are.</p>
                <div className="confirm-actions">
                  <button type="button" className="btn-plain" onClick={() => setConfirmDelete(false)}>
                    Keep
                  </button>
                  <button
                    type="button"
                    className="btn-destructive"
                    onClick={() => {
                      actions.deleteBudget(draft.id)
                      onClose()
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="row-destructive" onClick={() => setConfirmDelete(true)}>
                Delete budget
              </button>
            )}
          </div>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
