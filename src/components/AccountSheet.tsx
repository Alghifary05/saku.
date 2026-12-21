import { Check, Star, X } from 'lucide-react'
import { useState, useLayoutEffect } from 'react'
import { SYMBOL, amountField, formatTyping, parseAmount } from '../format'
import { CurrencySelect } from './CurrencySelect'
import { actions, newId } from '../store'
import { ACCOUNT_COLORS, MONEY_TYPES, TYPE_LABEL, isDebt, type Account, type AccountIcon, type AccountType, type Currency } from '../types'
import { AccountGlyph } from './AccountGlyph'
import { Sheet } from './Sheet'

const ICONS: AccountIcon[] = ['monogram', 'bank', 'wallet', 'phone', 'cash', 'piggy', 'chart', 'card', 'coins', 'bag']
const ICON_LABEL: Record<AccountIcon, string> = {
  monogram: 'Initials',
  bank: 'Bank',
  wallet: 'Wallet',
  phone: 'Phone',
  cash: 'Cash',
  piggy: 'Piggy bank',
  chart: 'Chart',
  card: 'Card',
  coins: 'Coins',
  bag: 'Bag',
}
const DEFAULT_ICON: Record<AccountType, AccountIcon> = {
  bank: 'monogram',
  ewallet: 'phone',
  cash: 'cash',
  savings: 'piggy',
  investment: 'chart',
  credit: 'card',
  paylater: 'bag',
  loan: 'bank',
  person: 'monogram',
  owed: 'monogram',
}

function blank(): Account {
  return { id: newId(), name: '', type: 'bank', currency: 'IDR', balance: 0, color: ACCOUNT_COLORS[0], icon: 'monogram', includeInTotal: true }
}

const toField = amountField

interface Props {
  open: boolean
  account: Account | null
  onClose: () => void
}

export function AccountSheet({ open, account, onClose }: Props) {
  const isNew = !account
  const [draft, setDraft] = useState<Account>(account ?? blank())
  const [amount, setAmount] = useState('')
  const [iconTouched, setIconTouched] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useLayoutEffect(() => {
    if (!open) return
    const a = account ?? blank()
    setDraft(a)
    setAmount(toField(a.balance, a.currency))
    setIconTouched(!!account)
    setConfirmDelete(false)
  }, [open, account])

  const set = <K extends keyof Account>(k: K, v: Account[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const canSave = draft.name.trim().length > 0

  const save = () => {
    if (!canSave) return
    actions.saveAccount({ ...draft, name: draft.name.trim(), balance: parseAmount(amount, draft.currency) })
    // Only one account can be the main one.
    if (draft.main) actions.setMainAccount(draft.id)
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isNew ? 'New account' : 'Edit account'}
      leading={
        <button type="button" className="glass-btn" onClick={onClose} aria-label="Cancel">
          <X size={20} aria-hidden="true" />
        </button>
      }
      trailing={
        <button type="button" className="glass-btn is-prominent" onClick={save} disabled={!canSave} aria-label={isNew ? 'Add account' : 'Save changes'}>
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
          <AccountGlyph icon={draft.icon} name={draft.name || '?'} color={draft.color} size={72} />
        </div>

        <div className="field-group">
          <label className="field">
            <span className="field-label">Name</span>
            <input value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="BCA, GoPay, Cash" autoComplete="off" required />
          </label>
        </div>

        <fieldset className="field-group">
          <legend className="group-label">Type</legend>
          <div className="choice-grid">
            {MONEY_TYPES.map((t) => (
              <label key={t} className="choice">
                <input
                  type="radio"
                  name="type"
                  checked={draft.type === t}
                  onChange={() => {
                    setDraft((d) => ({ ...d, type: t, icon: iconTouched ? d.icon : DEFAULT_ICON[t] }))
                  }}
                />
                <span>{TYPE_LABEL[t]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="field-group">
          <div className="field">
            <span className="field-label" id="cur-label">
              Currency
            </span>
            <CurrencySelect
              value={draft.currency}
              labelledBy="cur-label"
              onChange={(c: Currency) => {
                if (c === draft.currency) return
                const n = parseAmount(amount, draft.currency)
                set('currency', c)
                setAmount(toField(n, c))
              }}
            />
          </div>
          <label className="field">
            <span className="field-label">{isDebt(draft.type) ? 'Amount owed' : 'Balance'}</span>
            <span className="amount-input">
              <span aria-hidden="true">{SYMBOL[draft.currency]}</span>
              <input inputMode="decimal" value={amount} onChange={(e) => setAmount(formatTyping(e.target.value, draft.currency))} placeholder="0" />
            </span>
          </label>
        </div>

        <fieldset className="field-group">
          <legend className="group-label">Color</legend>
          <div className="swatches">
            {ACCOUNT_COLORS.map((c) => (
              <label key={c} className="swatch" style={{ background: c }}>
                <input type="radio" name="color" checked={draft.color === c} onChange={() => set('color', c)} aria-label={`Color ${c}`} />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="field-group">
          <legend className="group-label">Icon</legend>
          <div className="icons">
            {ICONS.map((i) => (
              <label key={i} className="icon-choice" title={ICON_LABEL[i]}>
                <input
                  type="radio"
                  name="icon"
                  checked={draft.icon === i}
                  onChange={() => {
                    set('icon', i)
                    setIconTouched(true)
                  }}
                  aria-label={ICON_LABEL[i]}
                />
                <AccountGlyph icon={i} name={draft.name || 'A'} color={draft.color} size={40} />
              </label>
            ))}
          </div>
        </fieldset>

        <div className="field-group">
          <label className="field toggle-field">
            <span className="field-label field-label-icon">
              <Star size={18} className="main-star" fill={draft.main ? 'currentColor' : 'none'} aria-hidden="true" />
              Main account
            </span>
            <input type="checkbox" role="switch" className="switch" checked={!!draft.main} onChange={(e) => set('main', e.target.checked || undefined)} />
          </label>
        </div>
        <p className="footnote">New transactions you add yourself start on the main account. Imported purchases still pick their own.</p>

        <div className="field-group">
          <label className="field toggle-field">
            <span className="field-label">Include in total balance</span>
            <input type="checkbox" role="switch" className="switch" checked={draft.includeInTotal} onChange={(e) => set('includeInTotal', e.target.checked)} />
          </label>
        </div>

        {!isNew && (
          <div className="field-group">
            {confirmDelete ? (
              <div className="confirm">
                <p>Delete {draft.name || 'this account'}? This can't be undone.</p>
                <div className="confirm-actions">
                  <button type="button" className="btn-plain" onClick={() => setConfirmDelete(false)}>
                    Keep account
                  </button>
                  <button
                    type="button"
                    className="btn-destructive"
                    onClick={() => {
                      actions.deleteAccount(draft.id)
                      onClose()
                    }}
                  >
                    Delete account
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="row-destructive" onClick={() => setConfirmDelete(true)}>
                Delete account
              </button>
            )}
          </div>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
