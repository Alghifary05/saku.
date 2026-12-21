import { ChevronsUpDown } from 'lucide-react'

/** A native dropdown shown as a pill, like the currency picker. */
export function PillSelect({
  value,
  options,
  onChange,
  labelledBy,
}: {
  value: string
  options: { value: string; label: string }[]
  onChange: (v: string) => void
  labelledBy?: string
}) {
  const shown = options.find((o) => o.value === value)?.label ?? ''
  return (
    <span className="select-pill">
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-labelledby={labelledBy}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <span className="select-pill-text" aria-hidden="true">
        {shown}
      </span>
      <ChevronsUpDown size={16} aria-hidden="true" />
    </span>
  )
}
