import { Check, CreditCard, Landmark, ShoppingBag, Split, User, X } from 'lucide-react'
import { useLayoutEffect, useState } from 'react'
import { mainCategories, subcategories } from '../categories'
import { personColor } from '../debts'
import { SYMBOL, amountField, formatMoney, formatTyping, parseAmount } from '../format'
import { actions, newId, useStore } from '../store'
import type { Transaction } from '../transactions'
import { MONEY_TYPES, byOrder, type Account, type AccountIcon, type AccountType, type Currency } from '../types'
import { AccountGlyph } from './AccountGlyph'
import { CurrencySelect } from './CurrencySelect'
import { PillSelect } from './PillSelect'
import { Sheet } from './Sheet'

/** What the chips offer. 'split' is not an account type: it makes one "owes you" per person. */
export type DebtKind = 'credit' | 'paylater' | 'loan' | 'person' | 'owed' | 'split'

const OWE_KINDS: { id: DebtKind; label: string; Icon: typeof CreditCard }[] = [
  { id: 'credit', label: 'Credit card', Icon: CreditCard },
  { id: 'paylater', label: 'PayLater', Icon: ShoppingBag },
  { id: 'loan', label: 'Loan', Icon: Landmark },
  { id: 'person', label: 'Person', Icon: User },
]
const OWED_KINDS: { id: DebtKind; label: string; Icon: typeof CreditCard }[] = [
  { id: 'owed', label: 'Person', Icon: User },
  { id: 'split', label: 'Split a bill', Icon: Split },
]

const ICON: Record<Exclude<DebtKind, 'split'>, AccountIcon> = { credit: 'card', paylater: 'bag', loan: 'bank', person: 'monogram', owed: 'monogram' }
const COLOR: Record<Exclude<DebtKind, 'split'>, string> = { credit: '#1F5FBF', paylater: '#D2572B', loan: '#16325C', person: '#7A4BC4', owed: '#2E9E4F' }
const PLACEHOLDER: Record<DebtKind, string> = {
  credit: 'BCA Credit Card',
  paylater: 'Shopee PayLater',
  loan: 'KTA Mandiri',
  person: 'Budi',
  owed: 'Rani',
  split: 'Dinner at Sate Khas',
}

const pad = (n: number) => String(n).padStart(2, '0')
const inputDate = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const fromInput = (v: string) => {
  const [y, m, d] = v.split('-').map(Number)
  return new Date(y, m - 1, d).getTime()
}

const DAYS = [{ value: '', label: 'No due date' }, ...Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: ordinal(i + 1) }))]
const REMIND = [
  { value: '', label: 'Off' },
  { value: '0', label: 'On the day' },
  { value: '1', label: '1 day before' },
  { value: '3', label: '3 days before' },
  { value: '7', label: '7 days before' },
]
const MIN_PERCENT = [5, 10, 15, 20, 100].map((p) => ({ value: String(p), label: p === 100 ? 'Pay in full' : `${p}%` }))

function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')
  return `${n}${s}`
}

interface Props {
  open: boolean
  /** The debt to edit, or null for a new one. */
  account: Account | null
  /** For a new one: start on this choice. */
  startKind?: DebtKind
  onClose: () => void
}

export function DebtSheet({ open, account, startKind = 'credit', onClose }: Props) {
  const { accounts, categories, settings } = useStore()
  const isNew = !account
  const money = byOrder(accounts).filter((a) => MONEY_TYPES.includes(a.type))
  const defaultFrom = (accounts.find((a) => a.main && MONEY_TYPES.includes(a.type)) ?? money[0])?.id ?? ''

  const [kind, setKind] = useState<DebtKind>(startKind)
  const [name, setName] = useState('')
  const [currency, setCurrency] = useState<Currency>('IDR')
  const [amount, setAmount] = useState('')
  const [limit, setLimit] = useState('')
  const [monthly, setMonthly] = useState('')
  const [installments, setInstallments] = useState('')
  const [dueDay, setDueDay] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [minPercent, setMinPercent] = useState('10')
  const [remind, setRemind] = useState('3')
  const [payFrom, setPayFrom] = useState('')
  const [note, setNote] = useState('')
  const [inTotal, setInTotal] = useState(true)
  // Split a bill
  const [people, setPeople] = useState('')
  const [withMe, setWithMe] = useState(true)
  const [categoryId, setCategoryId] = useState('food')
  const [confirmDelete, setConfirmDelete] = useState(false)

  useLayoutEffect(() => {
    if (!open) return
    const a = account
    const k: DebtKind = a ? (a.type as DebtKind) : startKind
    setKind(k)
    setName(a?.name ?? '')
    const c = a?.currency ?? settings.displayCurrency
    setCurrency(c)
    setAmount(a ? amountField(a.balance, c) : '')
    setLimit(a?.limit ? amountField(a.limit, c) : '')
    setMonthly(a?.monthly ? amountField(a.monthly, c) : '')
    setInstallments(a?.installments ? String(a.installments) : '')
    setDueDay(a?.dueDay ? String(a.dueDay) : '')
    setDueDate(a?.dueDate ? inputDate(a.dueDate) : '')
    setMinPercent(String(a?.minPercent ?? 10))
    setRemind(a ? (a.remindDays === undefined ? '' : String(a.remindDays)) : '3')
    setPayFrom(a?.payFromId ?? defaultFrom)
    setNote(a?.note ?? '')
    setInTotal(a?.includeInTotal ?? true)
    setPeople('')
    setWithMe(true)
    setCategoryId(mainCategories(categories, 'expense')[0]?.id ?? '')
    setConfirmDelete(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, account, startKind])

  const owedSide = kind === 'owed' || kind === 'split'
  const isPerson = kind === 'person' || kind === 'owed'
  const split = kind === 'split'
  const value = parseAmount(amount, currency)
  const names = people
    .split(/[,\n]/)
    .map((n) => n.trim())
    .filter(Boolean)
  const shares = names.length + (withMe ? 1 : 0)
  const share = shares ? value / shares : 0
  const canSave = split ? value > 0 && names.length > 0 && !!payFrom && !!categoryId : name.trim().length > 0

  const switchSide = (owed: boolean) => setKind(owed ? 'owed' : 'credit')

  const save = () => {
    if (!canSave) return
    if (split) {
      saveSplit()
      onClose()
      return
    }
    const type = kind as AccountType
    const base: Account = account ?? {
      id: newId(),
      name: '',
      type,
      currency,
      balance: 0,
      color: isPerson ? personColor(name) : COLOR[kind as Exclude<DebtKind, 'split'>],
      icon: ICON[kind as Exclude<DebtKind, 'split'>],
      includeInTotal: true,
      since: Date.now(),
    }
    const n = (v: string) => (v ? parseAmount(v, currency) || undefined : undefined)
    const next: Account = {
      ...base,
      name: name.trim(),
      currency,
      balance: value,
      includeInTotal: inTotal,
      limit: kind === 'credit' || kind === 'paylater' ? n(limit) : undefined,
      monthly: kind === 'paylater' || kind === 'loan' ? n(monthly) : undefined,
      installments: (kind === 'paylater' || kind === 'loan') && Number(installments) > 0 ? Math.round(Number(installments)) : undefined,
      dueDay: isPerson ? undefined : Number(dueDay) || undefined,
      dueDate: isPerson && dueDate ? fromInput(dueDate) : undefined,
      minPercent: kind === 'credit' ? Number(minPercent) : undefined,
      remindDays: remind === '' ? undefined : Number(remind),
      payFromId: payFrom || undefined,
      note: note.trim() || undefined,
    }
    // What it started at, so paid-back progress has something to measure against.
    if (isNew) next.borrowed = value
    // A new person keeps the color of their name, even if typed after the circle was drawn.
    if (isNew && isPerson) next.color = personColor(next.name)
    actions.saveAccount(next)
    onClose()
  }

  /** Your share is spending; each friend's share is money they now owe you. */
  const saveSplit = () => {
    const from = accounts.find((a) => a.id === payFrom)
    const cat = categories.find((c) => c.id === categoryId)
    if (!from || !cat) return
    const title = name.trim() || cat.name
    const at = Date.now()
    if (withMe) {
      const mine: Transaction = {
        id: newId(),
        title,
        note: `Split ${shares} ways`,
        amount: -share,
        currency,
        account: from.name,
        accountId: from.id,
        categoryId: cat.id,
        at,
      }
      actions.addTransaction(mine)
    }
    for (const person of names) {
      const key = person.toLowerCase()
      let acc = accounts.find((a) => a.type === 'owed' && a.name.trim().toLowerCase() === key)
      if (!acc) {
        acc = {
          id: newId(),
          name: person,
          type: 'owed',
          currency,
          balance: 0,
          color: personColor(person),
          icon: 'monogram',
          includeInTotal: true,
          since: at - 1,
          borrowed: 0,
          payFromId: from.id,
          note: `${title} · split ${shares}`,
        }
        actions.saveAccount(acc)
      }
      const lend: Transaction = {
        id: newId(),
        kind: 'transfer',
        title,
        note: `Split ${shares} ways`,
        amount: share,
        currency,
        account: from.name,
        accountId: from.id,
        toAccount: acc.name,
        toAccountId: acc.id,
        at,
      }
      actions.addTransaction(lend)
    }
  }

  const expenseCats = mainCategories(categories, 'expense').flatMap((c) => [
    { value: c.id, label: c.name },
    ...subcategories(categories, c.id).map((s) => ({ value: s.id, label: `${c.name} › ${s.name}` })),
  ])
  const accountOptions = money.map((a) => ({ value: a.id, label: a.name }))
  const kinds = owedSide ? OWED_KINDS : OWE_KINDS
  const title = isNew ? (owedSide ? 'Owed to you' : 'New debt') : 'Edit'
  const amountLabel = split ? 'Total bill' : owedSide ? 'They owe you' : kind === 'credit' ? 'You owe right now' : 'Left to pay'

  const amountField_ = (label: string, v: string, set: (v: string) => void, placeholder = '0') => (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className="amount-input">
        <span aria-hidden="true">{SYMBOL[currency]}</span>
        <input inputMode="decimal" value={v} onChange={(e) => set(formatTyping(e.target.value, currency))} placeholder={placeholder} />
      </span>
    </label>
  )

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      leading={
        <button type="button" className="glass-btn" onClick={onClose} aria-label="Cancel">
          <X size={20} aria-hidden="true" />
        </button>
      }
      trailing={
        <button type="button" className="glass-btn is-prominent" onClick={save} disabled={!canSave} aria-label={isNew ? 'Add' : 'Save changes'}>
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
        {isNew && (
          <div className="segmented segmented-wide" role="radiogroup" aria-label="Who owes">
            <button type="button" role="radio" aria-checked={!owedSide} onClick={() => switchSide(false)}>
              I owe
            </button>
            <button type="button" role="radio" aria-checked={owedSide} onClick={() => switchSide(true)}>
              Owed to me
            </button>
          </div>
        )}

        {isNew && (
          <div className="chips debt-kinds" role="radiogroup" aria-label="Kind">
            {kinds.map(({ id, label, Icon }) => (
              <button key={id} type="button" role="radio" className="chip-choice" aria-checked={kind === id} onClick={() => setKind(id)}>
                <Icon size={16} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        )}

        {!isNew && (
          <div className="preview">
            <AccountGlyph icon={account.icon} name={name || '?'} color={account.color} size={72} round={isPerson} />
          </div>
        )}

        <div className="field-group">
          <label className="field">
            <span className="field-label">{split ? 'What for' : isPerson ? 'Who' : 'Name'}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={PLACEHOLDER[kind]} autoComplete="off" />
          </label>
          {amountField_(amountLabel, amount, setAmount)}
          <div className="field">
            <span className="field-label" id="debt-cur">
              Currency
            </span>
            <CurrencySelect
              value={currency}
              labelledBy="debt-cur"
              onChange={(c) => {
                setCurrency(c)
                setAmount((v) => amountField(parseAmount(v, currency), c))
              }}
            />
          </div>
        </div>

        {split && (
          <>
            <div className="field-group">
              <label className="field field-stack">
                <span className="field-label">Split with</span>
                <input value={people} onChange={(e) => setPeople(e.target.value)} placeholder="Rani, Dimas" autoComplete="off" />
              </label>
              <label className="field toggle-field">
                <span className="field-label">Include my share</span>
                <input type="checkbox" role="switch" className="switch" checked={withMe} onChange={(e) => setWithMe(e.target.checked)} />
              </label>
              <div className="field">
                <span className="field-label" id="split-from">
                  Paid from
                </span>
                <PillSelect value={payFrom} options={accountOptions} onChange={setPayFrom} labelledBy="split-from" />
              </div>
              {withMe && (
                <div className="field">
                  <span className="field-label" id="split-cat">
                    Category
                  </span>
                  <PillSelect value={categoryId} options={expenseCats} onChange={setCategoryId} labelledBy="split-cat" />
                </div>
              )}
            </div>
            <p className="footnote">
              {names.length && value > 0
                ? `Everyone pays ${formatMoney(share, currency)}. ${names.join(', ')} ${names.length === 1 ? 'is' : 'are'} added under Owed to you${withMe ? ', and your share counts as spending' : ''}.`
                : 'Write names with commas between them. Each person is added under Owed to you.'}
            </p>
          </>
        )}

        {!split && (
          <div className="field-group">
            {(kind === 'credit' || kind === 'paylater') && amountField_('Credit limit', limit, setLimit, 'Optional')}
            {(kind === 'paylater' || kind === 'loan') && amountField_(kind === 'paylater' ? 'Installment a month' : 'Payment a month', monthly, setMonthly, 'Optional')}
            {(kind === 'paylater' || kind === 'loan') && (
              <label className="field">
                <span className="field-label">Installments in all</span>
                <input inputMode="numeric" className="short-input" value={installments} onChange={(e) => setInstallments(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder="6" />
              </label>
            )}
            {isPerson ? (
              <label className="field">
                <span className="field-label">{owedSide ? 'Pay back by' : 'Pay back by'}</span>
                <input type="date" className="date-input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </label>
            ) : (
              <div className="field">
                <span className="field-label" id="debt-due">
                  Due every month on
                </span>
                <PillSelect value={dueDay} options={DAYS} onChange={setDueDay} labelledBy="debt-due" />
              </div>
            )}
            {kind === 'credit' && (
              <div className="field">
                <span className="field-label" id="debt-min">
                  Minimum payment
                </span>
                <PillSelect value={minPercent} options={MIN_PERCENT} onChange={setMinPercent} labelledBy="debt-min" />
              </div>
            )}
            <div className="field">
              <span className="field-label" id="debt-from">
                {owedSide ? 'Pay back into' : 'Pay from'}
              </span>
              <PillSelect value={payFrom} options={accountOptions} onChange={setPayFrom} labelledBy="debt-from" />
            </div>
            <div className="field">
              <span className="field-label" id="debt-remind">
                Remind me
              </span>
              <PillSelect value={remind} options={REMIND} onChange={setRemind} labelledBy="debt-remind" />
            </div>
            {isPerson && (
              <label className="field">
                <span className="field-label">Note</span>
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" autoComplete="off" />
              </label>
            )}
            <label className="field toggle-field">
              <span className="field-label">Counts in total balance</span>
              <input type="checkbox" role="switch" className="switch" checked={inTotal} onChange={(e) => setInTotal(e.target.checked)} />
            </label>
          </div>
        )}
        {!split && (
          <p className="footnote">
            {owedSide
              ? 'Lending more is a transfer into this. When they pay you back, it is a transfer out of it into your account.'
              : kind === 'credit' || kind === 'paylater'
                ? 'Spending with it adds to what you owe. A transfer into it pays it off.'
                : 'A transfer out of it into your account is borrowing. A transfer into it pays it back.'}
            {remind !== '' && ' The reminder shows at the top of the Debt tab.'}
          </p>
        )}

        {!isNew && (
          <div className="field-group">
            {confirmDelete ? (
              <div className="confirm">
                <p>Delete {name || 'this'}? Its past transactions stay.</p>
                <div className="confirm-actions">
                  <button type="button" className="btn-plain" onClick={() => setConfirmDelete(false)}>
                    Keep it
                  </button>
                  <button
                    type="button"
                    className="btn-destructive"
                    onClick={() => {
                      actions.deleteAccount(account.id)
                      onClose()
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="row-destructive" onClick={() => setConfirmDelete(true)}>
                Delete
              </button>
            )}
          </div>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
