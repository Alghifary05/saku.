import { Eye, EyeOff, Settings } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { SYMBOL, formatNumber } from '../format'
import { actions, useStore } from '../store'
import { computeTotals } from '../totals'

interface Props {
  /** Collapsed into the floating bubble: on every tab but Accounts, and once Accounts scrolls. */
  compact: boolean
  onOpenSettings: () => void
}

export function BalanceHeader({ compact, onOpenSettings }: Props) {
  const { accounts, settings } = useStore()
  const { net } = computeTotals(accounts, settings)
  const cur = settings.displayCurrency
  const hidden = settings.hideAmounts
  const number = hidden ? '••••••' : formatNumber(net, cur)

  // The bubble hugs its amount, so measure the amount at bubble size.
  const measureRef = useRef<HTMLSpanElement>(null)
  const [bubbleW, setBubbleW] = useState(160)
  useLayoutEffect(() => {
    if (measureRef.current) setBubbleW(Math.ceil(measureRef.current.getBoundingClientRect().width) + 36)
  }, [number, cur, net])

  return (
    <>
      <div className={`topbar ${compact ? 'is-compact' : ''}`}>
        <span className="wordmark" aria-hidden={compact}>
          saku<span>.</span>
        </span>
        <div className="header-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => actions.updateSettings({ hideAmounts: !hidden })}
            aria-label={hidden ? 'Show amounts' : 'Hide amounts'}
            aria-pressed={hidden}
          >
            {hidden ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
          </button>
          <button type="button" className="icon-btn" onClick={onOpenSettings} aria-label="Settings">
            <Settings size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      <section className={`balance-card ${compact ? 'is-compact' : ''}`} style={{ '--bubble-w': `${bubbleW}px` } as CSSProperties} aria-label="Total balance" aria-live="polite">
        <p className="bc-label">Total balance</p>
        <p className="bc-amount">
          {net < 0 && '−'}
          <span className="bc-symbol">{SYMBOL[cur]}</span>
          {number}
        </p>
        <span ref={measureRef} className="bc-measure" aria-hidden="true">
          {net < 0 && '−'}
          <span className="bc-symbol">{SYMBOL[cur]}</span>
          {number}
        </span>
      </section>
    </>
  )
}
