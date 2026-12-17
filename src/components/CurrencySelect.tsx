import { ChevronsUpDown } from 'lucide-react'
import { CURRENCIES, CURRENCY_INFO } from '../format'
import type { Currency } from '../types'

/** A native dropdown (the iPhone shows its own wheel), so the list can grow as more currencies come. */
export function CurrencySelect({ value, onChange, labelledBy }: { value: Currency; onChange: (c: Currency) => void; labelledBy?: string }) {
  return (
    <span className="select-pill">
      <select value={value} onChange={(e) => onChange(e.target.value as Currency)} aria-labelledby={labelledBy}>
        {CURRENCIES.map((c) => (
          <option key={c} value={c}>
            {CURRENCY_INFO[c].name} ({CURRENCY_INFO[c].symbol})
          </option>
        ))}
      </select>
      <span className="select-pill-text" aria-hidden="true">
        {CURRENCY_INFO[value].name}
      </span>
      <ChevronsUpDown size={16} aria-hidden="true" />
    </span>
  )
}
