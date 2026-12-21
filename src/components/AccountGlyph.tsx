import { Banknote, ChartNoAxesColumnIncreasing, Coins, CreditCard, Landmark, PiggyBank, ShoppingBag, Smartphone, Wallet } from 'lucide-react'
import type { AccountIcon } from '../types'

export const ICON_COMPONENTS = {
  bank: Landmark,
  wallet: Wallet,
  phone: Smartphone,
  cash: Banknote,
  piggy: PiggyBank,
  chart: ChartNoAxesColumnIncreasing,
  card: CreditCard,
  coins: Coins,
  bag: ShoppingBag,
} as const

export function monogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) {
    const w = words[0]
    // Short all-caps names like BCA or BNI read best in full.
    return w.length <= 3 && w === w.toUpperCase() ? w : w[0].toUpperCase()
  }
  return (words[0][0] + words[1][0]).toUpperCase()
}

/** `round` draws a person's initials in a circle, like a contact photo. */
export function AccountGlyph({ icon, name, color, size = 44, round }: { icon: AccountIcon; name: string; color: string; size?: number; round?: boolean }) {
  const Icon = icon === 'monogram' ? null : ICON_COMPONENTS[icon]
  const text = monogram(name)
  return (
    <span className="glyph" style={{ background: color, width: size, height: size, borderRadius: round ? '50%' : undefined }} aria-hidden="true">
      {Icon ? <Icon size={size * 0.48} strokeWidth={2} /> : <span className="glyph-mono" style={{ fontSize: size * (text.length >= 3 ? 0.3 : 0.4) }}>{text}</span>}
    </span>
  )
}
