import { ArrowUpDown, CalendarDays, Check, ChevronLeft, ChevronRight, ChevronsUpDown, Delete, NotebookPen, Pencil, Plane, Plus, Shapes, X } from 'lucide-react'
import { Fragment, useEffect, useRef, useState, useLayoutEffect } from 'react'
import { mainCategories, mainCategoryId, subcategories, type Category, type CategoryKind } from '../categories'
import { CURRENCIES, CURRENCY_INFO, SYMBOL, convert, formatCanonical, formatMoney, hiddenMoney } from '../format'
import { actions, newId, useStore } from '../store'
import type { Transaction } from '../transactions'
import { byOrder, type Account, type Currency } from '../types'
import { AccountGlyph } from './AccountGlyph'
import { AccountGroups } from './AccountPickerSheet'
import { CategoryGlyph } from './CategoryGlyph'
import { CategorySheet } from './CategorySheet'
import { Sheet } from './Sheet'
import { suggest } from '../rules'

type Mode = CategoryKind | 'transfer'
/** Which chooser sheet is open over the entry screen. 'target' is the right box: a category, or another account for a transfer. */
type Panel = 'keypad' | 'account' | 'target' | 'to' | 'details'

const MODES: { id: Mode; label: string }[] = [
  { id: 'expense', label: 'Expense' },
  { id: 'income', label: 'Income' },
  { id: 'transfer', label: 'Transfer' },
]

const DAY = 86400000

const startOfDay = (t: number) => {
  const d = new Date(t)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}
const pad = (n: number) => String(n).padStart(2, '0')
const inputDate = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
const shortDay = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

function timeLabel(t: number) {
  const diff = Math.round((startOfDay(Date.now()) - startOfDay(t)) / DAY)
  const day = diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : shortDay.format(t)
  return `${day}, ${clock.format(t)}`
}

const inputDateTime = (t: number) => {
  const d = new Date(t)
  return `${inputDate(t)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const MAX_DIGITS = 12

/** Keypad text is kept as plain digits with "." for decimals, e.g. "45000" or "11.9". */
function press(raw: string, key: string): string {
  const [whole, frac] = raw.split('.')
  if (key === 'back') return raw.slice(0, -1)
  if (key === 'dec') return raw.includes('.') ? raw : `${raw || '0'}.`
  if (frac !== undefined) return frac.length >= 2 || key === '000' ? raw : raw + key
  if (key === '000') return !whole || whole === '0' ? raw : (whole + '000').slice(0, MAX_DIGITS)
  if (whole === '0') return key
  return whole.length >= MAX_DIGITS ? raw : raw + key
}

function showAmount(raw: string, currency: Currency) {
  return formatCanonical(raw || '0', currency)
}

/** A new entry started from somewhere else, such as Pay on a debt. Transfers open straight on the entry screen. */
export interface TxPreset {
  mode: Mode
  accountId: string
  toId?: string
  amount?: number
  title?: string
}

/** With `editing`, opens straight on the entry screen filled in from that transaction, and saving replaces it. */
export function TransactionSheet({
  open,
  onClose,
  editing = null,
  preset = null,
}: {
  open: boolean
  onClose: () => void
  editing?: Transaction | null
  preset?: TxPreset | null
}) {
  const { accounts, categories, settings, budgets, rules } = useStore()
  const [step, setStep] = useState<'pick' | 'enter'>('pick')
  const [mode, setMode] = useState<Mode>('expense')
  const [panel, setPanel] = useState<Panel>('keypad')
  /** The category side to return to when a transfer is switched back. */
  const [catKind, setCatKind] = useState<CategoryKind>('expense')
  const [targetTab, setTargetTab] = useState<'category' | 'account'>('category')
  const [sourceTab, setSourceTab] = useState<'income' | 'account'>('account')
  const [categoryId, setCategoryId] = useState('')
  const [accountId, setAccountId] = useState('')
  const [toId, setToId] = useState('')
  const [raw, setRaw] = useState('')
  const [note, setNote] = useState('')
  const [title, setTitle] = useState('')
  /** A note Saku filled in from what it learned for the title, taken back out if the title changes. */
  const autoNote = useRef('')
  /** Null means "now": the time is taken when saving. */
  const [when, setWhen] = useState<number | null>(null)
  /** A currency picked for this transaction; null follows the account's currency. */
  const [curPick, setCurPick] = useState<Currency | null>(null)
  /** Trips this entry was taken out of with the chip. */
  const [offTrips, setOffTrips] = useState<string[]>([])
  const [editor, setEditor] = useState<{ open: boolean; category: Category | null; kind?: CategoryKind }>({ open: false, category: null })
  /** The main category whose subcategories are showing in a picker. '' = all closed. */
  const [openParent, setOpenParent] = useState<string | null>(null)

  useLayoutEffect(() => {
    if (!open) return
    setStep('pick')
    setPanel('keypad')
    setOpenParent(null)
    setCategoryId('')
    setToId('')
    setRaw('')
    setNote('')
    setTitle('')
    autoNote.current = ''
    setWhen(null)
    setCurPick(null)
    setOffTrips([])
    // A new entry starts on the starred main account, if there is one.
    const main = accounts.find((a) => a.main)
    setAccountId((id) => main?.id ?? (accounts.some((a) => a.id === id) ? id : (byOrder(accounts)[0]?.id ?? '')))
    if (editing) {
      const t = editing
      const m: Mode = t.kind === 'transfer' ? 'transfer' : t.amount > 0 ? 'income' : 'expense'
      setMode(m)
      if (m !== 'transfer') setCatKind(m)
      setStep('enter')
      setCategoryId(t.categoryId ?? '')
      if (t.accountId && accounts.some((a) => a.id === t.accountId)) setAccountId(t.accountId)
      setToId(t.toAccountId ?? '')
      setRaw(String(Math.abs(t.amount)))
      setNote(t.note)
      // A title that was just the category's name stays empty, so it follows a new category.
      const named = t.kind === 'transfer' ? 'Transfer' : categories.find((c) => c.id === t.categoryId)?.name
      setTitle(t.title === named ? '' : t.title)
      setWhen(t.at)
      setCurPick(t.currency)
      setOffTrips(t.notTrips ?? [])
    } else if (preset) {
      setMode(preset.mode)
      if (preset.mode !== 'transfer') setCatKind(preset.mode)
      setAccountId(preset.accountId)
      setToId(preset.toId ?? '')
      if (preset.amount) setRaw(String(Math.round(preset.amount * 100) / 100))
      if (preset.title) setTitle(preset.title)
      if (preset.mode === 'transfer') setStep('enter')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const category = categories.find((c) => c.id === categoryId)
  const account = accounts.find((a) => a.id === accountId)
  const toAccount = accounts.find((a) => a.id === toId)
  const isTransfer = mode === 'transfer'
  const currency: Currency = curPick ?? account?.currency ?? 'IDR'
  const value = Number.parseFloat(raw) || 0
  const toValue = toAccount ? convert(value, currency, toAccount.currency, settings) : 0
  const canSave = !!account && value > 0 && (isTransfer ? !!toAccount && toAccount.id !== account.id : !!category)

  const key = (k: string) => setRaw((r) => press(r, k))

  // Spending dated inside a trip is tagged with it automatically, following the entry's date, not today's.
  const entryAt = when ?? Date.now()
  const trips = mode === 'expense' ? budgets.filter((b) => b.period === 'trip' && b.from !== undefined && b.to !== undefined && entryAt >= b.from && entryAt < b.to + DAY) : []
  const notTrips = trips.filter((t) => offTrips.includes(t.id)).map((t) => t.id)

  const save = () => {
    if (!canSave || !account) return
    const at = when ?? Date.now()
    // Editing keeps the entry's id and email link. Only ✓ marks an import as reviewed.
    const id = editing?.id ?? newId()
    const keep = editing?.imported ? { imported: editing.imported } : {}
    const commit = (tx: Transaction) => (editing ? actions.updateTransaction(tx) : actions.addTransaction(tx))
    if (isTransfer && toAccount) {
      // An edit that leaves the money untouched keeps what actually arrived, instead of reconverting at today's rate.
      const same =
        editing?.kind === 'transfer' &&
        editing.toAmount !== undefined &&
        editing.accountId === account.id &&
        editing.toAccountId === toAccount.id &&
        editing.amount === value &&
        editing.currency === currency &&
        editing.toCurrency === toAccount.currency
      commit({
        ...keep,
        id,
        kind: 'transfer',
        title: title.trim() || 'Transfer',
        note: note.trim(),
        amount: value,
        currency,
        account: account.name,
        accountId: account.id,
        toAccount: toAccount.name,
        toAccountId: toAccount.id,
        toAmount: same && editing?.toAmount !== undefined ? editing.toAmount : toValue,
        toCurrency: toAccount.currency,
        at,
      })
    } else if (category) {
      commit({
        ...keep,
        id,
        title: title.trim() || category.name,
        note: note.trim(),
        amount: mode === 'income' ? value : -value,
        currency,
        account: account.name,
        accountId: account.id,
        categoryId: category.id,
        at,
        ...(notTrips.length ? { notTrips } : {}),
      })
    }
    onClose()
  }

  // A hardware keyboard works on the keypad too.
  useEffect(() => {
    if (!open || step !== 'enter' || panel !== 'keypad') return
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT' || e.metaKey || e.ctrlKey) return
      if (/^\d$/.test(e.key)) key(e.key)
      else if (e.key === 'Backspace') key('back')
      else if (e.key === ',' || e.key === '.') key('dec')
      else if (e.key === 'Enter') save()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  })

  // Typing a title Saku has learned a note for fills the note in, unless you already wrote one.
  const changeTitle = (text: string) => {
    setTitle(text)
    if (isTransfer) return
    const learned = suggest(rules, categories, text, mode === 'income').note ?? ''
    if (note.trim() && note !== autoNote.current) return
    autoNote.current = learned
    setNote(learned)
  }

  const pickCategory = (c: Category) => {
    setCategoryId(c.id)
    setPanel('keypad')
    setStep('enter')
  }

  const pickFrom = (a: Account) => {
    setAccountId(a.id)
    setToId((id) => (id && id !== a.id ? id : (accounts.find((x) => x.id !== a.id)?.id ?? '')))
    setPanel('keypad')
    setStep('enter')
  }

  const money = (v: number, c: Currency) => (settings.hideAmounts ? hiddenMoney(c) : formatMoney(v, c))
  const isIncome = mode === 'income'
  // Left box: where the money comes from (an account, or an income category). Right box: where it goes.
  const openSource = () => {
    setSourceTab(isIncome ? 'income' : 'account')
    setPanel('account')
  }
  const openTarget = () => {
    if (isIncome) {
      setPanel('to')
      return
    }
    setTargetTab(isTransfer ? 'account' : 'category')
    setPanel('target')
  }
  const kindName = isTransfer ? 'Transfer' : mode === 'income' ? 'Income' : 'Expense'
  const heading = step === 'pick' ? (editing ? 'Edit transaction' : 'New transaction') : editing ? `Edit ${kindName.toLowerCase()}` : kindName

  // The real date input sits invisibly on top of each Time button, so the tap lands on it
  // directly. iPhone Safari ignores showPicker()/focus() on a hidden input, which left the
  // Time card and the keypad calendar key doing nothing.
  const timeInput = (
    <input
      className="time-overlay"
      type="datetime-local"
      aria-label="Pick date and time"
      value={inputDateTime(when ?? Date.now())}
      max={inputDateTime(Date.now())}
      onClick={(e) => {
        try {
          e.currentTarget.showPicker()
        } catch {
          // Browsers without showPicker open their own picker on tap.
        }
      }}
      onChange={(e) => {
        if (!e.target.value) return
        const [d, t] = e.target.value.split('T')
        const [y, m, dd] = d.split('-').map(Number)
        const [h, min] = (t ?? '00:00').split(':').map(Number)
        setWhen(Math.min(new Date(y, m - 1, dd, h, min).getTime(), Date.now()))
      }}
    />
  )

  const accountTiles = (list: Account[], onPick: (a: Account) => void, selected?: string) => (
    <div className="tile-grid">
      {list.map((a) => (
        <button key={a.id} type="button" className="tile" aria-pressed={selected ? a.id === selected : undefined} onClick={() => onPick(a)}>
          <AccountGlyph icon={a.icon} name={a.name} color={a.color} size={36} />
          <span className="tile-text">
            <span className="tile-name">{a.name}</span>
            <span className="tile-sub">{money(a.balance, a.currency)}</span>
          </span>
        </button>
      ))}
    </div>
  )

  /**
   * Category picker. Main categories are tiles; one with subcategories opens a row of them right
   * below it (the main category itself is the first choice there).
   */
  const categoryTiles = (onPick: (c: Category) => void, selected?: string, kind?: CategoryKind) => {
    const k = kind ?? (isTransfer ? catKind : (mode as CategoryKind))
    const mains = mainCategories(categories, k)
    const selMain = selected ? mainCategoryId(categories, selected) : undefined
    const expanded = openParent ?? (selMain && subcategories(categories, selMain).length ? selMain : '')
    return (
      <div className="tile-grid tile-grid-cats">
        {mains.map((c) => {
          const subs = subcategories(categories, c.id)
          const isOpen = subs.length > 0 && expanded === c.id
          return (
            <Fragment key={c.id}>
              <button
                type="button"
                className="tile"
                aria-pressed={selected ? selMain === c.id : undefined}
                aria-expanded={subs.length ? isOpen : undefined}
                onClick={() => (subs.length ? setOpenParent(isOpen ? '' : c.id) : onPick(c))}
              >
                <CategoryGlyph category={c} size={36} />
                <span className="tile-text">
                  <span className="tile-name">{c.name}</span>
                  {subs.length > 0 && <span className="tile-sub">{subs.map((x) => x.name).join(', ')}</span>}
                </span>
              </button>
              {isOpen && (
                <div className="sub-tiles" role="group" aria-label={`${c.name} subcategories`}>
                  {[c, ...subs].map((sc) => (
                    <button key={sc.id} type="button" className="sub-tile" aria-pressed={selected ? selected === sc.id : undefined} onClick={() => onPick(sc)}>
                      <CategoryGlyph category={sc} size={26} />
                      <span>{sc.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </Fragment>
          )
        })}
        <button type="button" className="tile tile-add" onClick={() => setEditor({ open: true, category: null, kind })}>
          <span className="tile-add-icon" aria-hidden="true">
            <Plus size={20} />
          </span>
          <span className="tile-name">New category</span>
        </button>
      </div>
    )
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={heading}
        leading={
          step === 'pick' ? (
            <button type="button" className="glass-btn" onClick={onClose} aria-label="Cancel">
              <X size={20} aria-hidden="true" />
            </button>
          ) : (
            <button type="button" className="glass-btn" onClick={() => setStep('pick')} aria-label={isTransfer ? 'Back to accounts' : 'Back to categories'}>
              <ChevronLeft size={22} aria-hidden="true" />
            </button>
          )
        }
      >
        {step === 'pick' ? (
          <div className="form step" data-dir="back" key="pick">
            <div className="segmented segmented-wide" role="radiogroup" aria-label="Kind of transaction">
              {MODES.map((m) => (
                <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} onClick={() => {
                    setMode(m.id)
                    if (m.id !== 'transfer') setCatKind(m.id)
                  }}>
                  {m.label}
                </button>
              ))}
            </div>

            {accounts.length === 0 ? (
              <p className="footnote">Add an account first on the Accounts tab.</p>
            ) : isTransfer ? (
              <section aria-labelledby="from-label">
                <h3 className="section-title tile-heading" id="from-label">
                  Move money from
                </h3>
                {accounts.length < 2 ? <p className="footnote">Transfers need at least two accounts.</p> : accountTiles(accounts, pickFrom)}
              </section>
            ) : (
              <section key={mode} aria-label={mode === 'income' ? 'Income categories' : 'Expense categories'}>
                {categoryTiles(pickCategory)}
                <p className="footnote tile-foot">Edit categories in Settings.</p>
              </section>
            )}
          </div>
        ) : (
          <div className="entry step" data-dir="forward" key="enter">
            <div className="entry-boxes">
              <button type="button" className="entry-box" aria-haspopup="dialog" onClick={openSource}>
                <span className="entry-box-label">{isIncome ? 'Income' : 'Account'}</span>
                <span className="entry-box-value">
                  {isIncome ? <CategoryGlyph category={category} size={26} /> : account && <AccountGlyph icon={account.icon} name={account.name} color={account.color} size={26} />}
                  <span>{(isIncome ? category?.name : account?.name) ?? 'Choose'}</span>
                </span>
              </button>
              <button type="button" className="entry-box" aria-haspopup="dialog" onClick={openTarget}>
                <span className="entry-box-label">{isTransfer || isIncome ? 'Account' : 'Category'}</span>
                <span className="entry-box-value">
                  {isTransfer ? (
                    toAccount && <AccountGlyph icon={toAccount.icon} name={toAccount.name} color={toAccount.color} size={26} />
                  ) : isIncome ? (
                    account && <AccountGlyph icon={account.icon} name={account.name} color={account.color} size={26} />
                  ) : (
                    <CategoryGlyph category={category} size={26} />
                  )}
                  <span>{(isTransfer ? toAccount?.name : isIncome ? account?.name : category?.name) ?? 'Choose'}</span>
                </span>
              </button>
            </div>

            <div className="entry-amount" data-kind={mode}>
              <button
                type="button"
                className="entry-currency"
                onClick={() => setCurPick(CURRENCIES[(CURRENCIES.indexOf(currency) + 1) % CURRENCIES.length])}
                aria-label={`Currency: ${CURRENCY_INFO[currency].name}. Tap to switch`}
              >
                {SYMBOL[currency]}
                <ChevronsUpDown size={14} aria-hidden="true" />
              </button>
              <output className="entry-amount-value" data-empty={!raw || undefined} aria-live="polite" aria-label="Amount">
                {showAmount(raw, currency)}
              </output>
            </div>
            {account && currency !== account.currency && value > 0 && (
              <p className="entry-convert">
                {account.name} {isIncome ? 'gets' : 'pays'} {formatMoney(convert(value, currency, account.currency, settings), account.currency)} at your rate
              </p>
            )}
            {isTransfer && toAccount && toAccount.currency !== currency && value > 0 && (
              <p className="entry-convert">
                {toAccount.name} receives {formatMoney(toValue, toAccount.currency)}
              </p>
            )}

            <div className="entry-cards">
              <button type="button" className="entry-card" onClick={() => setPanel('details')}>
                <span className="entry-card-label">
                  <Pencil size={16} aria-hidden="true" />
                  Details
                  <ChevronRight className="entry-card-chev" size={18} aria-hidden="true" />
                </span>
                <span className="entry-card-value" data-empty={!note || undefined}>
                  {note || 'Add a note'}
                </span>
              </button>
              <span className="entry-card-wrap">
                <button type="button" className="entry-card" tabIndex={-1} aria-hidden="true">
                  <span className="entry-card-label">
                    <CalendarDays size={16} aria-hidden="true" />
                    Time
                    <ChevronRight className="entry-card-chev" size={18} aria-hidden="true" />
                  </span>
                  <span className="entry-card-value">{timeLabel(when ?? Date.now())}</span>
                </button>
                {timeInput}
              </span>
            </div>

            {trips.length > 0 && (
              <div className="trip-chips">
                {trips.map((t) => {
                  const off = offTrips.includes(t.id)
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className="trip-chip"
                      data-off={off || undefined}
                      onClick={() => setOffTrips((o) => (off ? o.filter((x) => x !== t.id) : [...o, t.id]))}
                      aria-label={off ? `Count toward ${t.name}` : `Take out of ${t.name}`}
                    >
                      <Plane size={15} aria-hidden="true" />
                      {off ? `Not in ${t.name}` : t.name}
                      {off ? <Plus size={15} aria-hidden="true" /> : <X size={15} aria-hidden="true" />}
                    </button>
                  )
                })}
              </div>
            )}

            <label className="entry-title">
              <Pencil size={18} aria-hidden="true" />
              <span className="visually-hidden">Title</span>
              <input
                value={title}
                onChange={(e) => changeTitle(e.target.value)}
                placeholder={`Title, e.g. ${isTransfer ? 'Savings top-up' : isIncome ? 'December salary' : 'Nasi padang'}`}
                autoComplete="off"
                enterKeyHint="done"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                }}
              />
            </label>


            <div className="keypad" role="group" aria-label="Number pad">
              <button type="button" className="key key-fn" onClick={() => setRaw('')} aria-label="Clear amount">
                C
              </button>
              {['7', '8', '9'].map((n) => (
                <button key={n} type="button" className="key" onClick={() => key(n)}>
                  {n}
                </button>
              ))}
              <button type="button" className="key key-fn" onClick={() => key('back')} aria-label="Delete">
                <Delete size={26} aria-hidden="true" />
              </button>
              <span className="key-wrap">
                <span className="key key-fn" aria-hidden="true">
                  <CalendarDays size={24} aria-hidden="true" />
                </span>
                {timeInput}
              </span>
              {['4', '5', '6'].map((n) => (
                <button key={n} type="button" className="key" onClick={() => key(n)}>
                  {n}
                </button>
              ))}
              <button type="button" className="key key-save" onClick={save} disabled={!canSave} aria-label="Save transaction">
                <Check size={30} strokeWidth={2.5} aria-hidden="true" />
              </button>
              <button type="button" className="key key-fn" onClick={() => setPanel('details')} aria-label="Add a note" aria-pressed={!!note}>
                <NotebookPen size={24} aria-hidden="true" />
              </button>
              {['1', '2', '3'].map((n) => (
                <button key={n} type="button" className="key" onClick={() => key(n)}>
                  {n}
                </button>
              ))}
              {isTransfer ? (
                <button
                  type="button"
                  className="key key-fn"
                  onClick={() => {
                    if (!toId) return
                    setAccountId(toId)
                    setToId(accountId)
                  }}
                  aria-label="Swap from and to"
                >
                  <ArrowUpDown size={24} aria-hidden="true" />
                </button>
              ) : (
                <button type="button" className="key key-fn" onClick={isIncome ? openSource : openTarget} aria-label="Change category">
                  <Shapes size={24} aria-hidden="true" />
                </button>
              )}
              <button type="button" className="key" onClick={() => key('000')}>
                000
              </button>
              <button type="button" className="key" onClick={() => key('0')}>
                0
              </button>
              <button type="button" className="key" onClick={() => key('dec')} aria-label="Decimal point">
                {CURRENCY_INFO[currency].decimal}
              </button>
            </div>
          </div>
        )}
      </Sheet>
      <Sheet
        open={open && step === 'enter' && panel === 'account'}
        onClose={() => setPanel('keypad')}
        title="Take from"
        leading={
          <button type="button" className="glass-btn" onClick={() => setPanel('keypad')} aria-label="Close">
            <X size={20} aria-hidden="true" />
          </button>
        }
      >
        <div className="form">
          <div className="segmented segmented-wide" role="radiogroup" aria-label="Take from">
            <button type="button" role="radio" aria-checked={sourceTab === 'income'} onClick={() => setSourceTab('income')}>
              Income
            </button>
            <button type="button" role="radio" aria-checked={sourceTab === 'account'} onClick={() => setSourceTab('account')}>
              Accounts
            </button>
          </div>
          {sourceTab === 'income' ? (
            <>
              {categoryTiles(
                (c) => {
                  // Income lands in the account that was the source; a transfer's destination works too.
                  if (isTransfer && toAccount) setAccountId(toAccount.id)
                  setCategoryId(c.id)
                  setCatKind('income')
                  setMode('income')
                  setPanel('keypad')
                },
                isIncome ? categoryId : undefined,
                'income',
              )}
              <p className="footnote tile-foot">Add more income categories in Settings.</p>
            </>
          ) : (
            <AccountGroups
              selectedId={isIncome ? undefined : accountId}
              onPick={(a) => {
                if (isIncome) {
                  // The right box already holds an account, so this becomes a transfer into it.
                  if (a.id !== accountId) {
                    setToId(accountId)
                    setMode('transfer')
                  } else {
                    setMode('expense')
                    setCatKind('expense')
                    setCategoryId('')
                  }
                } else if (isTransfer && a.id === toId) {
                  setToId(accountId)
                }
                setAccountId(a.id)
                setPanel('keypad')
              }}
            />
          )}
        </div>
      </Sheet>
      <Sheet
        open={open && step === 'enter' && panel === 'to'}
        onClose={() => setPanel('keypad')}
        title="Put into"
        leading={
          <button type="button" className="glass-btn" onClick={() => setPanel('keypad')} aria-label="Close">
            <X size={20} aria-hidden="true" />
          </button>
        }
      >
        <AccountGroups
          selectedId={accountId}
          onPick={(a) => {
            setAccountId(a.id)
            setPanel('keypad')
          }}
        />
      </Sheet>
      <Sheet
        open={open && step === 'enter' && panel === 'target'}
        onClose={() => setPanel('keypad')}
        title="Add to"
        leading={
          <button type="button" className="glass-btn" onClick={() => setPanel('keypad')} aria-label="Close">
            <X size={20} aria-hidden="true" />
          </button>
        }
      >
        <div className="form">
          <div className="segmented segmented-wide" role="radiogroup" aria-label="Add to">
            <button type="button" role="radio" aria-checked={targetTab === 'category'} onClick={() => setTargetTab('category')}>
              Expenses
            </button>
            <button type="button" role="radio" aria-checked={targetTab === 'account'} onClick={() => setTargetTab('account')}>
              Accounts
            </button>
          </div>
          {targetTab === 'category' ? (
            categoryTiles(
              (c) => {
                setCategoryId(c.id)
                setCatKind('expense')
                setMode('expense')
                setPanel('keypad')
              },
              isTransfer ? undefined : categoryId,
              'expense',
            )
          ) : accounts.length < 2 ? (
            <p className="footnote">Add a second account to move money between them.</p>
          ) : (
            <>
              <AccountGroups
                selectedId={isTransfer ? toId : undefined}
                excludeId={accountId}
                onPick={(a) => {
                  setToId(a.id)
                  setMode('transfer')
                  setPanel('keypad')
                }}
              />
              <p className="footnote">Picking an account moves the money there. It won't count as spending.</p>
            </>
          )}
        </div>
      </Sheet>
      <Sheet
        open={open && step === 'enter' && panel === 'details'}
        onClose={() => setPanel('keypad')}
        title="Details"
        trailing={
          <button type="button" className="glass-btn is-prominent" onClick={() => setPanel('keypad')} aria-label="Done">
            <Check size={20} aria-hidden="true" />
          </button>
        }
      >
        <label className="details-note">
          <span className="group-label">Note</span>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything to remember about this, like who it was with" rows={4} />
        </label>
      </Sheet>
      <CategorySheet
        open={editor.open}
        category={editor.category}
        kind={editor.kind ?? (isTransfer ? catKind : mode)}
        onClose={() => setEditor((e) => ({ ...e, open: false }))}
      />
    </>
  )
}
