import { ChartPie, PiggyBank, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Sheet } from '../components/Sheet'
import { createShared } from '../period'
import { BudgetPage } from './BudgetPage'
import { SavingsPage } from './SavingsPage'

export type PlanView = 'all' | 'budget' | 'savings'
const VIEWS: { id: PlanView; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'budget', label: 'Budget' },
  { id: 'savings', label: 'Savings' },
]

/** Which part of Plan is showing. Shared so the budget alert can jump straight to Budget. */
export const planView = createShared<PlanView>('all')

/** Budget and Savings on one tab. */
export function PlanPage({ live = true, addNonce = 0 }: { live?: boolean; /** Goes up each time the bottom + is pressed on this tab. */ addNonce?: number }) {
  const view = planView.use()
  const [nonce, setNonce] = useState({ budget: 0, savings: 0 })
  const [choose, setChoose] = useState(false)
  const handled = useRef(addNonce)
  useEffect(() => {
    if (addNonce === handled.current) return
    handled.current = addNonce
    // On All, the + asks which one; otherwise it adds to what's showing.
    if (view === 'all') setChoose(true)
    else setNonce((n) => ({ ...n, [view]: n[view] + 1 }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addNonce])

  const addTo = (k: 'budget' | 'savings') => {
    setChoose(false)
    // Let the chooser start closing before the next sheet grows.
    window.setTimeout(() => setNonce((n) => ({ ...n, [k]: n[k] + 1 })), 120)
  }

  return (
    <section aria-labelledby="plan-title" className="plan">
      <div className="page-head">
        <h1 id="plan-title" className="page-title">
          Plan
        </h1>
      </div>
      <div className="segmented segmented-wide plan-switch" role="radiogroup" aria-label="Show">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" role="radio" aria-checked={view === v.id} onClick={() => planView.set(v.id)}>
            {v.label}
          </button>
        ))}
      </div>
      {view !== 'savings' && <BudgetPage live={live} addNonce={nonce.budget} embedded />}
      {view !== 'budget' && <SavingsPage live={live} addNonce={nonce.savings} embedded />}

      {live && (
        <Sheet
          open={choose}
          onClose={() => setChoose(false)}
          title="Add to Plan"
          leading={
            <button type="button" className="glass-btn" onClick={() => setChoose(false)} aria-label="Close">
              <X size={20} aria-hidden="true" />
            </button>
          }
        >
          <ul className="ideas plan-choose">
            <li>
              <button type="button" className="idea" onClick={() => addTo('budget')}>
                <span className="idea-icon" aria-hidden="true">
                  <ChartPie size={18} />
                </span>
                <span className="row-main">
                  <span className="idea-title">Budget</span>
                  <span className="idea-body">A limit, a daily allowance or a trip</span>
                </span>
              </button>
            </li>
            <li>
              <button type="button" className="idea" onClick={() => addTo('savings')}>
                <span className="idea-icon" aria-hidden="true">
                  <PiggyBank size={18} />
                </span>
                <span className="row-main">
                  <span className="idea-title">Savings goal</span>
                  <span className="idea-body">Put money aside every payday</span>
                </span>
              </button>
            </li>
          </ul>
        </Sheet>
      )}
    </section>
  )
}
