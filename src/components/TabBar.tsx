import { ArrowLeftRight, ChartPie, PiggyBank, Plus, WalletCards } from 'lucide-react'
import { memo, useEffect, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { Lens } from './Lens'

export type TabId = 'accounts' | 'transactions' | 'budget' | 'savings'

export const TABS: { id: TabId; label: string; Icon: typeof WalletCards }[] = [
  { id: 'accounts', label: 'Accounts', Icon: WalletCards },
  { id: 'transactions', label: 'Transactions', Icon: ArrowLeftRight },
  { id: 'budget', label: 'Budget', Icon: ChartPie },
  { id: 'savings', label: 'Savings', Icon: PiggyBank },
]

const BAR_H = 64
const GAP = 10

function useBarWidth(withAdd: boolean) {
  const calc = () => Math.min(window.innerWidth, 520) - 32 - (withAdd ? BAR_H + GAP : 0)
  const [w, setW] = useState(calc)
  useEffect(() => {
    const on = () => setW(calc())
    on()
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withAdd])
  return w
}

interface Props {
  active: TabId
  onSelect: (id: TabId) => void
  /** Omit when the current tab has nothing to add yet. */
  onAdd?: () => void
  addLabel?: string
  sourceRef: RefObject<HTMLElement | null>
  mirror: ReactNode
}

export const TabBar = memo(function TabBar({ active, onSelect, onAdd, addLabel, sourceRef, mirror }: Props) {
  const width = useBarWidth(!!onAdd)
  const index = TABS.findIndex((t) => t.id === active)
  return (
    <div className="tabbar">
      <Lens sourceRef={sourceRef} mirror={mirror} width={width} height={BAR_H} radius={BAR_H / 2} className="tabbar-pill">
        <nav aria-label="Main" className="tabs" style={{ '--count': TABS.length, '--index': index } as CSSProperties}>
          <span className="tab-indicator" aria-hidden="true" />
          {TABS.map(({ id, label, Icon }) => (
            <button key={id} type="button" className="tab" aria-current={active === id ? 'page' : undefined} onClick={() => onSelect(id)}>
              <Icon size={24} strokeWidth={2} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </Lens>
      {onAdd && (
        <Lens sourceRef={sourceRef} mirror={mirror} width={BAR_H} height={BAR_H} radius={BAR_H / 2} className="tabbar-add">
          <button type="button" className="add-btn" onClick={onAdd} aria-label={addLabel}>
            <Plus size={28} strokeWidth={2.25} aria-hidden="true" />
          </button>
        </Lens>
      )}
    </div>
  )
})
