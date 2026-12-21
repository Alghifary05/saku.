import { ChevronRight, Plus, ReceiptText, Star } from 'lucide-react'
import { flushSync } from 'react-dom'
import { AccountGlyph } from '../components/AccountGlyph'
import { RatesCard } from '../components/RatesCard'
import { Report } from '../components/Report'
import { convert, formatMoney, hiddenMoney } from '../format'
import { actions, useStore } from '../store'
import { useReorder } from '../useReorder'
import { debtTotals } from '../debts'
import { GROUP_LABEL, MONEY_TYPES, TYPE_LABEL, byOrder, isDebt as debtType, onDebtPage, type Account } from '../types'

interface Props {
  onEdit: (a: Account) => void
  onAdd: () => void
  onOpenDebt: () => void
}

export function AccountsPage({ onEdit, onAdd, onOpenDebt }: Props) {
  const { accounts, settings } = useStore()
  const hidden = settings.hideAmounts
  const sorted = byOrder(accounts)
  const groups = MONEY_TYPES.map((type) => ({ type, items: sorted.filter((a) => a.type === type) })).filter((g) => g.items.length)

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
        const isDebt = debtType(type)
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

      {accounts.some((a) => onDebtPage(a.type)) && <DebtLink onOpen={onOpenDebt} />}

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

/** Debts live on their own tab. This row shows where they stand and opens it. */
function DebtLink({ onOpen }: { onOpen: () => void }) {
  const { accounts, settings } = useStore()
  const hidden = settings.hideAmounts
  const t = debtTotals(accounts, settings)
  const money = (v: number) => (hidden ? hiddenMoney(settings.displayCurrency) : formatMoney(v, settings.displayCurrency))
  return (
    <div className="group">
      <div className="group-head">
        <h2>Debt</h2>
        <span className="group-total">{money(t.owed - t.owe)}</span>
      </div>
      <ul className="list">
        <li>
          <button type="button" className="row" onClick={onOpen}>
            <span className="glyph debt-link-glyph" style={{ width: 44, height: 44 }} aria-hidden="true">
              <ReceiptText size={21} />
            </span>
            <span className="row-main">
              <span className="row-name">You owe {money(t.owe)}</span>
              <span className="row-meta">{t.owed > 0 ? `Owed to you ${money(t.owed)}` : `${t.debts} ${t.debts === 1 ? 'debt' : 'debts'}`}</span>
            </span>
            <ChevronRight className="row-chevron" size={18} aria-hidden="true" />
          </button>
        </li>
      </ul>
    </div>
  )
}
