import { Check, X } from 'lucide-react'
import { convert, formatMoney, hiddenMoney } from '../format'
import { useStore } from '../store'
import { GROUP_LABEL, TYPE_ORDER, byOrder, isDebt as debtType, type Account } from '../types'
import { AccountGlyph } from './AccountGlyph'
import { Sheet } from './Sheet'

interface Props {
  open: boolean
  title: string
  selectedId?: string
  /** Accounts that can't be picked here, such as the source of a transfer. */
  excludeId?: string
  onPick: (a: Account) => void
  onClose: () => void
}

/** Accounts grouped like the Accounts tab, with each group's total, for choosing where money comes from or goes to. */
export function AccountPickerSheet({ open, title, selectedId, excludeId, onPick, onClose }: Props) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      leading={
        <button type="button" className="glass-btn" onClick={onClose} aria-label="Close">
          <X size={20} aria-hidden="true" />
        </button>
      }
    >
      <AccountGroups selectedId={selectedId} excludeId={excludeId} onPick={onPick} />
    </Sheet>
  )
}

export function AccountGroups({ selectedId, excludeId, onPick }: Pick<Props, 'selectedId' | 'excludeId' | 'onPick'>) {
  const { accounts, settings } = useStore()
  const hidden = settings.hideAmounts
  const list = byOrder(accounts).filter((a) => a.id !== excludeId)
  const groups = TYPE_ORDER.map((type) => ({ type, items: list.filter((a) => a.type === type) })).filter((g) => g.items.length)

  return (
      <div className="picker">
        {groups.map(({ type, items }) => {
          const isDebt = debtType(type)
          const subtotal = items.reduce((s, a) => s + convert(a.balance, a.currency, settings.displayCurrency, settings), 0)
          return (
            <div className="group" key={type}>
              <div className="group-head">
                <h3>{GROUP_LABEL[type]}</h3>
                <span className="group-total">{hidden ? hiddenMoney(settings.displayCurrency) : formatMoney(isDebt ? -subtotal : subtotal, settings.displayCurrency)}</span>
              </div>
              <ul className="list">
                {items.map((a) => {
                  const shown = isDebt ? -a.balance : a.balance
                  return (
                    <li key={a.id}>
                      <button type="button" className="row" aria-pressed={a.id === selectedId} onClick={() => onPick(a)}>
                        <AccountGlyph icon={a.icon} name={a.name} color={a.color} />
                        <span className="row-main">
                          <span className="row-name">{a.name}</span>
                          <span className="row-meta picker-balance" data-negative={shown < 0 || undefined}>
                            {hidden ? hiddenMoney(a.currency) : formatMoney(shown, a.currency)}
                          </span>
                        </span>
                        {a.id === selectedId && <Check className="picker-check" size={22} strokeWidth={2.5} aria-hidden="true" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>
  )
}
