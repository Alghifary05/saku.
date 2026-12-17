import { convert } from './format'
import type { Account, Settings } from './types'

export function computeTotals(accounts: Account[], settings: Settings) {
  let own = 0
  let owe = 0
  for (const a of accounts) {
    if (!a.includeInTotal) continue
    const v = convert(a.balance, a.currency, settings.displayCurrency, settings.usdRate)
    if (a.type === 'credit') owe += v
    else own += v
  }
  return { own, owe, net: own - owe }
}
