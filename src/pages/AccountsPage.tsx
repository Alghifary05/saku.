import { ChevronRight, Plus, Star } from 'lucide-react'
import { flushSync } from 'react-dom'
import { AccountGlyph } from '../components/AccountGlyph'
import { RatesCard } from '../components/RatesCard'
import { Report } from '../components/Report'
import { convert, formatMoney, hiddenMoney } from '../format'
import { actions, useStore } from '../store'
import { useReorder } from '../useReorder'
import { GROUP_LABEL, TYPE_LABEL, TYPE_ORDER, byOrder, type Account } from '../types'

interface Props {
  onEdit: (a: Account) => void
  onAdd: () => void
}

export function AccountsPage({ onEdit, onAdd }: Props) {
  const { accounts, settings } = useStore()
  const hidden = settings.hideAmounts
  const sorted = byOrder(accounts)
  const groups = TYPE_ORDER.map((type) => ({ type, items: sorted.filter((a) => a.type === type) })).filter((g) => g.items.length)

  return (
    <section aria-labelledby="accounts-title" className="accounts">
      <div className="page-head">
        <h1 id="accounts-title" className="page-title">
          Accounts
        </h1>
        <button type="button" className="icon-btn" onClick={onAdd} aria-label="Add account">
          <Plus size={22} strokeWidth={2.25} aria-hidden="true" />
        </button>
      </div>

      {accounts.length === 0 && (
        <div className="empty">
          <p className="empty-title">No accounts yet</p>
          <p className="empty-body">Add your bank accounts, e-wallets and cash to see your total balance in one place.</p>
          <button type="button" className="btn-prominent" onClick={onAdd}>
            Add account
          </button>
        </div>
      )}

      {groups.map(({ type, items }) => {
        const subtotal = items
          .filter((a) => a.includeInTotal)
          .reduce((s, a) => s + convert(a.balance, a.currency, settings.displayCurrency, settings), 0)
        const isDebt = type === 'credit'
        return (
          <div className="group" key={type}>
            <div className="group-head">
              <h2>{GROUP_LABEL[type]}</h2>
              <span className="group-total">
                {hidden ? hiddenMoney(settings.displayCurrency) : formatMoney(isDebt ? -subtotal : subtotal, settings.displayCurrency)}
              </span>
            </div>
            <AccountList items={items} isDebt={isDebt} onEdit={onEdit} />
          </div>
        )
      })}

      <Report />
      <RatesCard />
    </section>
  )
}

/** One group's accounts. Long-press a row to lift it and drag it to a new place. */
function AccountList({ items, isDebt, onEdit }: { items: Account[]; isDebt: boolean; onEdit: (a: Account) => void }) {
  const { settings } = useStore()
  const hidden = settings.hideAmounts
  const listRef = useReorder<HTMLUListElement>((from, to) => {
    const ids = items.map((a) => a.id)
    const [moved] = ids.splice(from, 1)
    ids.splice(to, 0, moved)
    // Render the new order in the same frame the drag styles come off, so nothing jumps back first.
    flushSync(() => actions.reorderAccounts(ids))
  })
  return (
    <ul className="list sortable" ref={listRef}>
      {items.map((a) => (
        <li key={a.id}>
          <button type="button" className="row" onClick={() => onEdit(a)} data-excluded={!a.includeInTotal || undefined}>
            <AccountGlyph icon={a.icon} name={a.name} color={a.color} />
            <span className="row-main">
              <span className="row-name">
                {a.name}
                {a.main && <Star className="main-star" size={14} fill="currentColor" strokeWidth={0} aria-label="Main account" />}
              </span>
              <span className="row-meta">
                {TYPE_LABEL[a.type]}
                {a.currency !== 'IDR' && <span className="tag">{a.currency}</span>}
                {!a.includeInTotal && <span className="tag">Not in total</span>}
              </span>
            </span>
            <span className="row-amounts">
              <span className="row-balance">{hidden ? hiddenMoney(a.currency) : formatMoney(isDebt ? -a.balance : a.balance, a.currency)}</span>
              {a.currency !== settings.displayCurrency && !hidden && (
                <span className="row-converted">
                  ≈ {formatMoney(convert(isDebt ? -a.balance : a.balance, a.currency, settings.displayCurrency, settings), settings.displayCurrency)}
                </span>
              )}
            </span>
            <ChevronRight className="row-chevron" size={18} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  )
}
