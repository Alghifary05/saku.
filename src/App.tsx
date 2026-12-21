import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AccountSheet } from './components/AccountSheet'
import { BalanceHeader } from './components/BalanceHeader'
import { BudgetAlert } from './components/BudgetAlert'
import { SettingsSheet } from './components/SettingsSheet'
import { TransactionSheet, type TxPreset } from './components/TransactionSheet'
import { TabBar, type TabId } from './components/TabBar'
import { AccountsPage } from './pages/AccountsPage'
import { DebtPage } from './pages/DebtPage'
import { PlanPage, planView } from './pages/PlanPage'
import { TransactionsPage } from './pages/TransactionsPage'
import type { Transaction } from './transactions'
import type { Account } from './types'

const noop = () => {}

// Pages only re-render when their own props or the store change, not every time a sheet opens.
// That keeps the page and its two glass mirrors from rebuilding while an animation starts.
const Accounts = memo(AccountsPage)
const Transactions = memo(TransactionsPage)
const Plan = memo(PlanPage)
const Debt = memo(DebtPage)

const ADD_LABEL: Record<TabId, string> = {
  accounts: 'Add account',
  transactions: 'Add transaction',
  plan: 'Add budget or savings goal',
  debt: 'Add debt',
}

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
  const [preset, setPreset] = useState<TxPreset | null>(null)
  const mainRef = useRef<HTMLElement>(null)
  const scrolled = useScrolled(24)

  const openSettings = useCallback(() => setSettingsOpen(true), [])
  const closeSettings = useCallback(() => setSettingsOpen(false), [])
  const openAdd = useCallback(() => setSheet({ open: true, account: null }), [])
  const openEdit = useCallback((account: Account) => setSheet({ open: true, account }), [])
  const editTx = useCallback((t: Transaction) => {
    setEditing(t)
    setPreset(null)
    setTxOpen(true)
  }, [])
  // Pay and Borrow on a debt open the entry screen already filled in.
  const startTx = useCallback((p: TxPreset) => {
    setEditing(null)
    setPreset(p)
    // Let the debt sheet start closing first.
    window.setTimeout(() => setTxOpen(true), 120)
  }, [])
  // The bottom + adds whatever the current tab is about. Plan and Debt keep their own sheets, so they get a nudge.
  const [addNonce, setAddNonce] = useState({ plan: 0, debt: 0 })
  const onAdd = useCallback(() => {
    if (tab === 'accounts') openAdd()
    else if (tab === 'transactions') {
      setEditing(null)
      setPreset(null)
      setTxOpen(true)
    } else setAddNonce((n) => ({ ...n, [tab]: n[tab] + 1 }))
  }, [tab, openAdd])

  const selectTab = useCallback(
    (id: TabId) => {
    if (id === tab) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    setTab(id)
    window.scrollTo(0, 0)
  },
    [tab],
  )

  const openDebt = useCallback(() => selectTab('debt'), [selectTab])

  // The balance card is open on Accounts and floats up as a bubble everywhere else.
  const compact = tab !== 'accounts' || scrolled

  const render = (live: boolean) =>
    tab === 'accounts' ? (
      <Accounts onEdit={live ? openEdit : noop} onAdd={live ? openAdd : noop} onOpenDebt={live ? openDebt : noop} />
    ) : tab === 'transactions' ? (
      <Transactions onEdit={live ? editTx : noop} />
    ) : tab === 'plan' ? (
      <Plan live={live} addNonce={live ? addNonce.plan : 0} />
    ) : (
      <Debt live={live} addNonce={live ? addNonce.debt : 0} onTransaction={live ? startTx : undefined} />
    )
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const mirror = useMemo(() => <div className="page">{render(false)}</div>, [tab])

  return (
    <div className="app" data-tab={tab}>
      <BalanceHeader compact={compact} onOpenSettings={openSettings} />
      <main ref={mainRef} className="page">
        {render(true)}
      </main>
      <TabBar
        active={tab}
        onSelect={selectTab}
        onAdd={onAdd}
        addLabel={ADD_LABEL[tab]}
        sourceRef={mainRef}
        mirror={mirror}
      />
      <AccountSheet open={sheet.open} account={sheet.account} onClose={() => setSheet((s) => ({ ...s, open: false }))} />
      <TransactionSheet open={txOpen} editing={editing} preset={preset} onClose={() => setTxOpen(false)} />
      <BudgetAlert
        onOpen={() => {
          planView.set('budget')
          selectTab('plan')
        }}
      />
      <SettingsSheet open={settingsOpen} onClose={closeSettings} />
    </div>
  )
}
