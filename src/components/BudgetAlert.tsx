import { TriangleAlert } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { budgetStatus } from '../budgets'
import { useStore } from '../store'
import type { Budget } from '../plans'

/** In-app heads-up when a new entry takes a budget past 80% or 100%. Saku has no server, so there are no push notifications. */
export function BudgetAlert({ onOpen }: { onOpen: () => void }) {
  const { budgets, transactions, categories, settings } = useStore()
  const prev = useRef<{ count: number; ratios: Map<string, number> } | null>(null)
  const [alert, setAlert] = useState<{ id: number; text: string; over: boolean } | null>(null)
  const timer = useRef(0)

  useEffect(() => {
    const ratios = new Map(budgets.map((b) => [b.id, budgetStatus(b, transactions, categories, settings).ratio]))
    const before = prev.current
    prev.current = { count: transactions.length, ratios }
    // Only react to a newly added entry, not to deletes, edits to budgets, or the first render.
    if (!before || transactions.length <= before.count) return
    const name = (b: Budget) => (b.kind === 'total' || b.period === 'trip' ? b.name : categories.find((c) => c.id === b.categoryIds[0])?.name ?? 'A budget')
    let hit: { text: string; over: boolean } | null = null
    for (const b of budgets) {
      const was = before.ratios.get(b.id) ?? 0
      const now = ratios.get(b.id) ?? 0
      const what = b.kind === 'daily' ? `${name(b)}'s allowance for today` : name(b)
      if (was <= 1 && now > 1) {
        hit = { text: `${what} is over budget`, over: true }
        break
      }
      if (was < 0.8 && now >= 0.8 && !hit) hit = { text: `${what} is at ${Math.round(now * 100)}%`, over: false }
    }
    if (!hit) return
    setAlert({ id: Date.now(), ...hit })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setAlert(null), 5000)
  }, [budgets, transactions, categories, settings])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  if (!alert) return null
  return (
    <div className="toast budget-alert" role="status" key={alert.id} data-over={alert.over || undefined}>
      <span className="budget-alert-text">
        <TriangleAlert size={18} aria-hidden="true" />
        {alert.text}
      </span>
      <button
        type="button"
        className="toast-action"
        onClick={() => {
          setAlert(null)
          onOpen()
        }}
      >
        View
      </button>
    </div>
  )
}
