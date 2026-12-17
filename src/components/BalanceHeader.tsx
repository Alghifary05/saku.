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

/** Card and bubble geometry, matching .balance-card in styles.css (both sit below the safe area). */
const CARD_TOP = 64
const BUBBLE_TOP = 10
const BUBBLE_H = 44
const BUBBLE_FONT = 17

export function BalanceHeader({ compact, onOpenSettings }: Props) {
  const { accounts, settings } = useStore()
  const { net } = computeTotals(accounts, settings)
  const cur = settings.displayCurrency
  const hidden = settings.hideAmounts
  const number = hidden ? '••••••' : formatNumber(net, cur)

  // The bubble hugs its amount. Work out, from the full-size layout, how far the background and the amount
  // have to move and shrink to become the bubble, so the morph needs only transforms.
  const cardRef = useRef<HTMLElement>(null)
  const amountRef = useRef<HTMLParagraphElement>(null)
  const [morph, setMorph] = useState<Record<string, string>>({})
  useLayoutEffect(() => {
    const measure = () => {
      const card = cardRef.current
      const amt = amountRef.current
      if (!card || !amt) return
      const W = card.offsetWidth
      const H = card.offsetHeight
      const fontPx = parseFloat(getComputedStyle(amt).fontSize) || 46
      const s = BUBBLE_FONT / fontPx
      const bw = Math.min(W, Math.ceil(amt.offsetWidth * s) + 36)
      const dy = BUBBLE_TOP - CARD_TOP
      setMorph({
        '--dy': `${dy}px`,
        '--sx': String(bw / W),
        '--sy': String(BUBBLE_H / H),
        '--s': String(s),
        '--tx': `${18 - amt.offsetLeft * s}px`,
        '--ty': `${dy + (BUBBLE_H - amt.offsetHeight * s) / 2 - amt.offsetTop * s}px`,
      })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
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

      <section ref={cardRef} className={`balance-card ${compact ? 'is-compact' : ''}`} style={morph as CSSProperties} aria-label="Total balance" aria-live="polite">
        <div className="bc-bg" aria-hidden="true">
          <span className="bc-bg-card" />
          <span className="bc-bg-pill" />
        </div>
        <div className="bc-content">
          <p className="bc-label">Total balance</p>
          <p ref={amountRef} className="bc-amount">
            {net < 0 && '−'}
            <span className="bc-symbol">{SYMBOL[cur]}</span>
            {number}
          </p>
        </div>
      </section>
    </>
  )
}
