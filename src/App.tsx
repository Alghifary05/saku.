import { useEffect, useRef, useState } from 'react'
import { AccountSheet } from './components/AccountSheet'
import { BalanceHeader } from './components/BalanceHeader'
import { BudgetAlert } from './components/BudgetAlert'
import { SettingsSheet } from './components/SettingsSheet'
import { TransactionSheet } from './components/TransactionSheet'
import { TabBar, type TabId } from './components/TabBar'
import { AccountsPage } from './pages/AccountsPage'
import { BudgetPage } from './pages/BudgetPage'
import { SavingsPage } from './pages/SavingsPage'
import { TransactionsPage } from './pages/TransactionsPage'
import type { Transaction } from './transactions'
import type { Account } from './types'

const noop = () => {}

function useScrolled(threshold: number) {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > threshold)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [threshold])
  return scrolled
}

export default function App() {
  const [tab, setTab] = useState<TabId>('accounts')
  const [sheet, setSheet] = useState<{ open: boolean; account: Account | null }>({ open: false, account: null })
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [txOpen, setTxOpen] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const mainRef = useRef<HTMLElement>(null)
  const scrolled = useScrolled(24)

  const openAdd = () => setSheet({ open: true, account: null })
  const openEdit = (account: Account) => setSheet({ open: true, account })

  const selectTab = (id: TabId) => {
    if (id === tab) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    setTab(id)
    window.scrollTo(0, 0)
  }

  // The balance card is open on Accounts and floats up as a bubble everywhere else.
  const compact = tab !== 'accounts' || scrolled

  const render = (live: boolean) =>
    tab === 'accounts' ? (
      <AccountsPage onEdit={live ? openEdit : noop} onAdd={live ? openAdd : noop} />
    ) : tab === 'transactions' ? (
      <TransactionsPage
        onEdit={
          live
            ? (t) => {
                setEditing(t)
                setTxOpen(true)
              }
            : noop
        }
      />
    ) : tab === 'budget' ? (
      <BudgetPage live={live} />
    ) : (
      <SavingsPage live={live} />
    )

  return (
    <div className="app" data-tab={tab}>
      <BalanceHeader compact={compact} onOpenSettings={() => setSettingsOpen(true)} />
      <main ref={mainRef} className="page">
        {render(true)}
      </main>
      <TabBar
        active={tab}
        onSelect={selectTab}
        onAdd={() => {
          setEditing(null)
          setTxOpen(true)
        }}
        addLabel="Add transaction"
        sourceRef={mainRef}
        mirror={<div className="page">{render(false)}</div>}
      />
      <AccountSheet open={sheet.open} account={sheet.account} onClose={() => setSheet((s) => ({ ...s, open: false }))} />
      <TransactionSheet open={txOpen} editing={editing} onClose={() => setTxOpen(false)} />
      <BudgetAlert onOpen={() => selectTab('budget')} />
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  )
}
