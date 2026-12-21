import { Check, X } from 'lucide-react'
import { useMemo, useState, useLayoutEffect } from 'react'
import { CATEGORY_COLORS, CATEGORY_ICONS, type CategoryIcon } from '../categories'
import { SYMBOL, amountField, formatShort, formatTyping, parseAmount } from '../format'
import { averagePayGap, paydayCategories, paydays } from '../period'
import type { GoalPlan, SavingsGoal } from '../plans'
import { goalStatus, payEveryFor } from '../savings'
import { actions, newId, useStore } from '../store'
import { onDebtPage, type Currency } from '../types'
import { AccountGlyph } from './AccountGlyph'
import { Sheet } from './Sheet'

const GOAL_ICONS: CategoryIcon[] = ['sparkles', 'phone', 'car', 'plane', 'house', 'school', 'health', 'gift', 'game', 'shirt', 'baby', 'pet', 'coins', 'growth']

const pad = (n: number) => String(n).padStart(2, '0')
const inputDate = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const fromInput = (v: string) => {
  const [y, m, d] = v.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}
const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' })
const field = (n: number, c: Currency) => amountField(n, c)

type Mode = 'date' | 'fixed' | 'percent'

function blank(currency: Currency, mode: Mode): SavingsGoal {
  const d = new Date()
  const plan: GoalPlan = mode === 'date' ? { kind: 'date', date: new Date(d.getFullYear() + 1, d.getMonth(), 1).getTime() } : mode === 'fixed' ? { kind: 'fixed', amount: 0 } : { kind: 'percent', percent: 10 }
  return { id: newId(), name: '', icon: 'sparkles', color: CATEGORY_COLORS[5], target: 0, currency, alreadySaved: 0, plan, rhythm: 'payday', createdAt: Date.now() }
}

interface Props {
  open: boolean
  goal: SavingsGoal | null
  /** Starting formula for a new goal, from the empty state's ideas. */
  mode?: Mode
  onClose: () => void
}

export function GoalSheet({ open, goal, mode = 'date', onClose }: Props) {
  const { accounts, settings, transactions, categories } = useStore()
  const isNew = !goal
  const [draft, setDraft] = useState<SavingsGoal>(() => goal ?? blank(settings.displayCurrency, mode))
  const [target, setTarget] = useState('')
  const [saved, setSaved] = useState('')
  const [fixed, setFixed] = useState('')
  const [percent, setPercent] = useState('10')
  const [date, setDate] = useState('')
  const [byDate, setByDate] = useState(true)
  const [other, setOther] = useState<'fixed' | 'percent'>('fixed')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useLayoutEffect(() => {
    if (!open) return
    const g = goal ?? blank(settings.displayCurrency, mode)
    setDraft(g)
    setTarget(field(g.target, g.currency))
    setSaved(field(g.alreadySaved, g.currency))
    setFixed(g.plan.kind === 'fixed' ? field(g.plan.amount, g.currency) : '')
    setPercent(g.plan.kind === 'percent' ? String(g.plan.percent) : '10')
    const d = new Date()
    setDate(inputDate(g.plan.kind === 'date' ? g.plan.date : new Date(d.getFullYear() + 1, d.getMonth(), 1).getTime()))
    setByDate(g.plan.kind === 'date')
    setOther(g.plan.kind === 'percent' ? 'percent' : 'fixed')
    setConfirmDelete(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, goal, mode])

  const set = <K extends keyof SavingsGoal>(k: K, v: SavingsGoal[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const pays = useMemo(() => paydays(transactions, categories, draft.payCategoryId), [transactions, categories, draft.payCategoryId])
  const learned = averagePayGap(pays) !== null
  const payCats = paydayCategories(categories)
  const followed = payCats.find((c) => c.id === draft.payCategoryId) ?? (payCats.length === 1 ? payCats[0] : undefined)
  const payName = followed?.name ?? 'payday'

  const plan: GoalPlan = byDate
    ? { kind: 'date', date: date ? fromInput(date) : Date.now() }
    : other === 'fixed'
      ? { kind: 'fixed', amount: parseAmount(fixed, draft.currency) }
      : { kind: 'percent', percent: Math.min(100, Number(percent) || 0) }
  const built: SavingsGoal = {
    ...draft,
    name: draft.name.trim(),
    target: parseAmount(target, draft.currency),
    alreadySaved: parseAmount(saved, draft.currency),
    plan,
  }
  const today = new Date().setHours(0, 0, 0, 0)
  const planOk = plan.kind === 'date' ? plan.date > today : plan.kind === 'fixed' ? plan.amount > 0 : plan.percent > 0
  const canSave = built.name.length > 0 && built.target > 0 && planOk

  // Live preview of what the plan means, using the same maths as the goal card.
  const preview = canSave ? goalStatus({ ...built, createdAt: isNew ? Date.now() : built.createdAt }, transactions, categories, settings) : null
  const every = draft.rhythm === 'month' ? 'month' : 'payday period'
  let hint = ''
  if (preview && plan.kind === 'date') hint = preview.perPeriod ? `Save about ${formatShort(preview.perPeriod, draft.currency)} per ${every} to make it by ${monthYear.format(plan.date)}.` : 'Already there.'
  else if (preview && preview.finish) hint = `At this pace you'll get there around ${monthYear.format(preview.finish)}.`
  else if (preview && plan.kind === 'percent') hint = `Saku sets each amount when your ${payName} comes in.`

  const save = () => {
    if (!canSave) return
    actions.saveGoal(built)
    onClose()
  }

  const Icon = CATEGORY_ICONS[draft.icon]

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isNew ? 'New goal' : 'Edit goal'}
      leading={
        <button type="button" className="glass-btn" onClick={onClose} aria-label="Cancel">
          <X size={20} aria-hidden="true" />
        </button>
      }
      trailing={
        <button type="button" className="glass-btn is-prominent" onClick={save} disabled={!canSave} aria-label={isNew ? 'Add goal' : 'Save changes'}>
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
        <div className="preview">
          <span className="cat-glyph" style={{ width: 72, height: 72, background: draft.color }} aria-hidden="true">
            <Icon size={36} />
          </span>
        </div>

        <div className="field-group">
          <label className="field">
            <span className="field-label">Name</span>
            <input value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="Laptop, Emergency fund" autoComplete="off" required />
          </label>
          <label className="field">
            <span className="field-label">Target</span>
            <span className="amount-input">
              <span aria-hidden="true">{SYMBOL[draft.currency]}</span>
              <input inputMode="decimal" value={target} onChange={(e) => setTarget(formatTyping(e.target.value, draft.currency))} placeholder="0" />
            </span>
          </label>
          <label className="field">
            <span className="field-label">Already saved</span>
            <span className="amount-input">
              <span aria-hidden="true">{SYMBOL[draft.currency]}</span>
              <input inputMode="decimal" value={saved} onChange={(e) => setSaved(formatTyping(e.target.value, draft.currency))} placeholder="0" />
            </span>
          </label>
        </div>
        <p className="footnote">What you already have counts as the first deposit.</p>

        <fieldset className="field-group">
          <legend className="group-label">Kept in</legend>
          <div className="account-choices">
            {accounts.filter((a) => !onDebtPage(a.type) || a.id === draft.accountId).map((a) => (
              <label key={a.id} className="account-choice">
                <input type="radio" name="goal-account" checked={draft.accountId === a.id} onChange={() => set('accountId', a.id)} />
                <AccountGlyph icon={a.icon} name={a.name} color={a.color} size={28} />
                <span>{a.name}</span>
              </label>
            ))}
            <label className="account-choice">
              <input type="radio" name="goal-account" checked={!draft.accountId} onChange={() => set('accountId', undefined)} />
              <span>No account</span>
            </label>
          </div>
        </fieldset>
        <p className="footnote">Transfers into this account fill the goal. Moving money out of it takes from the goal.</p>

        <div className="field-group">
          <div className="field field-stack">
            <span className="field-label" id="goal-rhythm">
              Save every
            </span>
            <div className="segmented segmented-wide" role="radiogroup" aria-labelledby="goal-rhythm">
              {(['payday', 'month'] as const).map((r) => (
                <button key={r} type="button" role="radio" aria-checked={draft.rhythm === r} onClick={() => set('rhythm', r)}>
                  {r === 'payday' ? 'Payday period' : 'Month'}
                </button>
              ))}
            </div>
          </div>
          {draft.rhythm === 'payday' && payCats.length > 1 && (
            <div className="field field-stack">
              <span className="field-label">Follows</span>
              <div className="chips" role="radiogroup" aria-label="Which pay this goal follows">
                {[undefined, ...payCats].map((c) => (
                  <button key={c?.id ?? 'any'} type="button" role="radio" className="chip-choice" aria-checked={draft.payCategoryId === c?.id} onClick={() => set('payCategoryId', c?.id)}>
                    {c ? c.name : 'Any pay'}
                  </button>
                ))}
              </div>
            </div>
          )}
          {draft.rhythm === 'payday' && !learned && followed && (
            <div className="field">
              <span className="field-label" id="pay-every">
                You're paid
              </span>
              <div className="segmented" role="radiogroup" aria-labelledby="pay-every">
                {(['week', 'month'] as const).map((r) => (
                  <button key={r} type="button" role="radio" aria-checked={(payEveryFor(draft.payCategoryId, categories) ?? 'month') === r} onClick={() => followed && actions.saveCategory({ ...followed, payEvery: r })}>
                    {r === 'week' ? 'Weekly' : 'Monthly'}
                  </button>
                ))}
              </div>
            </div>
          )}
          <label className="field toggle-field">
            <span className="field-label">Target date</span>
            <input type="checkbox" role="switch" className="switch" checked={byDate} onChange={(e) => setByDate(e.target.checked)} />
          </label>
          {byDate ? (
            <label className="field">
              <span className="field-label">Reach it by</span>
              <input type="date" className="date-input" value={date} min={inputDate(Date.now() + 86400000)} onChange={(e) => setDate(e.target.value)} />
            </label>
          ) : (
            <>
              <div className="field field-stack">
                <span className="field-label" id="goal-how">
                  Each time
                </span>
                <div className="segmented segmented-wide" role="radiogroup" aria-labelledby="goal-how">
                  {(['fixed', 'percent'] as const).map((k) => (
                    <button key={k} type="button" role="radio" aria-checked={other === k} onClick={() => setOther(k)}>
                      {k === 'fixed' ? 'Fixed amount' : '% of pay'}
                    </button>
                  ))}
                </div>
              </div>
              {other === 'fixed' ? (
                <label className="field">
                  <span className="field-label">Amount</span>
                  <span className="amount-input">
                    <span aria-hidden="true">{SYMBOL[draft.currency]}</span>
                    <input inputMode="decimal" value={fixed} onChange={(e) => setFixed(formatTyping(e.target.value, draft.currency))} placeholder="0" />
                  </span>
                </label>
              ) : (
                <label className="field">
                  <span className="field-label">Share of each {payName}</span>
                  <span className="amount-input">
                    <input inputMode="numeric" value={percent} onChange={(e) => setPercent(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="10" />
                    <span aria-hidden="true">%</span>
                  </span>
                </label>
              )}
            </>
          )}
        </div>
        {hint && <p className="footnote goal-hint">{hint}</p>}
        {!learned && draft.rhythm === 'payday' && <p className="footnote">After 3 paydays Saku learns your real rhythm, even when the date moves.</p>}

        <fieldset className="field-group">
          <legend className="group-label">Color</legend>
          <div className="swatches">
            {CATEGORY_COLORS.map((c) => (
              <label key={c} className="swatch" style={{ background: c }}>
                <input type="radio" name="goal-color" checked={draft.color === c} onChange={() => set('color', c)} aria-label={`Color ${CATEGORY_COLORS.indexOf(c) + 1}`} />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="field-group">
          <legend className="group-label">Icon</legend>
          <div className="icons cat-icons">
            {GOAL_ICONS.map((name) => {
              const I = CATEGORY_ICONS[name]
              return (
                <label key={name} className="icon-choice cat-icon-choice">
                  <input type="radio" name="goal-icon" checked={draft.icon === name} onChange={() => set('icon', name)} aria-label={name.replace('-', ' ')} />
                  <span className="cat-icon-cell" aria-hidden="true">
                    <I size={22} />
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        {!isNew && (
          <div className="field-group">
            {confirmDelete ? (
              <div className="confirm">
                <p>Delete {draft.name || 'this goal'}? Your accounts and transfers stay as they are.</p>
                <div className="confirm-actions">
                  <button type="button" className="btn-plain" onClick={() => setConfirmDelete(false)}>
                    Keep
                  </button>
                  <button
                    type="button"
                    className="btn-destructive"
                    onClick={() => {
                      actions.deleteGoal(draft.id)
                      onClose()
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="row-destructive" onClick={() => setConfirmDelete(true)}>
                Delete goal
              </button>
            )}
          </div>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
