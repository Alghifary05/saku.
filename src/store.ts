import { useSyncExternalStore } from 'react'
import { DEFAULT_CATEGORIES, type Category } from './categories'
import { convert } from './format'
import type { Transaction } from './transactions'
import type { Budget, SavingsGoal } from './plans'
import { type Account, type Settings, byOrder } from './types'
import { applyRules, learn, learnTitle, ruleKey, teaches, type Rule } from './rules'

export interface State {
  accounts: Account[]
  transactions: Transaction[]
  categories: Category[]
  goals: SavingsGoal[]
  budgets: Budget[]
  /** Categories and notes learned from your own edits, by title. */
  rules: Rule[]
  settings: Settings
}

const KEY = 'saku:v1'

const seed: State = {
  accounts: [{ id: 'cash', name: 'Cash', type: 'cash', currency: 'IDR', balance: 0, color: '#2E9E4F', icon: 'cash', includeInTotal: true }],
  transactions: [],
  categories: DEFAULT_CATEGORIES,
  goals: [],
  budgets: [],
  rules: [],
  settings: { displayCurrency: 'IDR', usdRate: 16700, eurRate: 19500, hideAmounts: false },
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as State
      return {
        accounts: parsed.accounts ?? seed.accounts,
        // Sample entries from older versions are dropped: Saku starts empty.
        transactions: (parsed.transactions ?? seed.transactions).filter((t) => !t.sample),
        categories: parsed.categories ?? seed.categories,
        goals: parsed.goals ?? [],
        budgets: parsed.budgets ?? [],
        rules: parsed.rules ?? [],
        settings: { ...seed.settings, ...parsed.settings },
      }
    }
  } catch {
    /* fall back to seed */
  }
  return seed
}

let state: State = load()
const listeners = new Set<() => void>()

/* ---------- Change tracking for the Google Sheet sync ---------- */
export type Table = 'accounts' | 'transactions' | 'categories' | 'goals' | 'budgets' | 'rules'
export const TABLES: Table[] = ['accounts', 'transactions', 'categories', 'goals', 'budgets', 'rules']
/** Settings that follow you between devices. The dollar rate and hidden amounts stay per device. */
export const SYNCED_SETTINGS = ['displayCurrency'] as const
/** Ids (and setting keys) changed since the last sync, with when they changed. */
export type Dirty = Record<Table | 'settings', Record<string, number>>
const DIRTY_KEY = 'saku:dirty'

function loadDirty(): Dirty {
  try {
    const raw = localStorage.getItem(DIRTY_KEY)
    if (raw) return { accounts: {}, transactions: {}, categories: {}, goals: {}, budgets: {}, rules: {}, settings: {}, ...JSON.parse(raw) }
  } catch {
    /* start clean */
  }
  return { accounts: {}, transactions: {}, categories: {}, goals: {}, budgets: {}, rules: {}, settings: {} }
}

let dirty: Dirty = loadDirty()
const changeListeners = new Set<() => void>()

/** Notes every record that differs from the previous state. Actions replace only the objects they change. */
function track(prev: State, next: State) {
  const now = Date.now()
  let changed = false
  for (const t of TABLES) {
    if (prev[t] === next[t]) continue
    const before = new Map<string, unknown>((prev[t] as { id: string }[]).map((r) => [r.id, r]))
    const after = new Set<string>()
    for (const r of next[t] as { id: string; sample?: boolean }[]) {
      after.add(r.id)
      if (r.sample) continue
      if (before.get(r.id) !== r) {
        dirty[t][r.id] = now
        changed = true
      }
    }
    for (const id of before.keys()) {
      if (!after.has(id) && !id.startsWith('sample-')) {
        dirty[t][id] = now
        changed = true
      }
    }
  }
  for (const k of SYNCED_SETTINGS) {
    if (prev.settings[k] !== next.settings[k]) {
      dirty.settings[k] = now
      changed = true
    }
  }
  if (changed) {
    localStorage.setItem(DIRTY_KEY, JSON.stringify(dirty))
    changeListeners.forEach((l) => l())
  }
}

function set(next: State) {
  track(state, next)
  write(next)
}

function write(next: State) {
  state = next
  localStorage.setItem(KEY, JSON.stringify(state))
  listeners.forEach((l) => l())
}

export const syncStore = {
  get: () => state,
  dirty: () => dirty,
  /** Replaces data with what came from the Sheet without marking it as a local change. */
  replace(next: State) {
    write(next)
  },
  /** Forgets changes that were sent, unless they changed again while sending. */
  clearDirty(sent: Dirty) {
    for (const t of Object.keys(sent) as (keyof Dirty)[]) {
      for (const [id, ts] of Object.entries(sent[t])) if (dirty[t][id] === ts) delete dirty[t][id]
    }
    localStorage.setItem(DIRTY_KEY, JSON.stringify(dirty))
  },
  /** Marks everything (or one table) as changed, for the first sync into an empty Sheet. */
  markAll(only?: Table) {
    const now = Date.now()
    for (const t of only ? [only] : TABLES) for (const r of state[t] as { id: string; sample?: boolean }[]) if (!r.sample) dirty[t][r.id] = now
    if (!only) for (const k of SYNCED_SETTINGS) dirty.settings[k] = now
    localStorage.setItem(DIRTY_KEY, JSON.stringify(dirty))
  },
  onChange(l: () => void) {
    changeListeners.add(l)
    return () => changeListeners.delete(l)
  },
  /** Adds imported purchases as normal changes, so they move balances and go back to the Sheet. */
  addImported(txs: Transaction[]) {
    let accounts = state.accounts
    for (const tx of txs) accounts = applyToAccounts(accounts, tx, 1)
    set({ ...state, transactions: [...txs, ...state.transactions], accounts })
  },
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useStore(): State {
  return useSyncExternalStore(subscribe, () => state)
}

/** Moves account balances by a transaction (sign 1) or takes it back out (sign -1). Samples never move balances. */
function applyToAccounts(accounts: Account[], tx: Transaction, sign: 1 | -1): Account[] {
  if (tx.sample) return accounts
  const move = (a: Account, delta: number) => ({ ...a, balance: a.type === 'credit' ? a.balance - sign * delta : a.balance + sign * delta })
  // A transaction can be in another currency than its account: the account moves by the converted amount.
  const inAccount = (a: Account, v: number) => convert(v, tx.currency, a.currency, state.settings)
  return accounts.map((a) => {
    if (tx.kind === 'transfer') {
      if (a.id === tx.accountId) a = move(a, -inAccount(a, tx.amount))
      if (a.id === tx.toAccountId) a = move(a, tx.toAmount !== undefined && tx.toCurrency === a.currency ? tx.toAmount : inAccount(a, tx.amount))
      return a
    }
    return a.id === tx.accountId ? move(a, inAccount(a, tx.amount)) : a
  })
}

/* ---------- Edits, for anything that learns from how the person corrects entries ---------- */
type EditListener = (before: Transaction, after: Transaction) => void
const editListeners = new Set<EditListener>()
/** Called after every saved edit of a transaction, with the version before and after. Returns an unsubscribe. */
export function onTransactionEdited(l: EditListener) {
  editListeners.add(l)
  return () => {
    editListeners.delete(l)
  }
}

export const actions = {
  /** Editing an existing account's balance by hand also records the difference as an Adjustment transaction. */
  saveAccount(account: Account) {
    const old = state.accounts.find((a) => a.id === account.id)
    let transactions = state.transactions
    if (old) {
      // What each version adds to the total, in the account's (new) currency. Card debt counts against it.
      const worth = (a: Account) => (a.type === 'credit' ? -1 : 1) * convert(a.balance, a.currency, account.currency, state.settings)
      const diff = worth(account) - worth(old)
      if (Math.abs(diff) >= (account.currency === 'IDR' ? 0.5 : 0.005)) {
        const adjustment: Transaction = {
          id: newId(),
          kind: 'adjustment',
          title: 'Adjustment',
          note: '',
          amount: diff,
          currency: account.currency,
          account: account.name,
          accountId: account.id,
          at: Date.now(),
        }
        transactions = [adjustment, ...transactions]
      }
    }
    set({
      ...state,
      transactions,
      accounts: old ? state.accounts.map((a) => (a.id === account.id ? account : a)) : [...state.accounts, account],
    })
  },
  /** Puts one group's accounts in the given order (ids of that group, first to last). */
  reorderAccounts(ids: string[]) {
    const sorted = byOrder(state.accounts)
    const pos = new Map(sorted.map((a, i) => [a.id, i]))
    // The group keeps the same slots in the overall list, filled in the new order.
    const slots = ids.map((id) => pos.get(id)!).sort((a, b) => a - b)
    const next = [...sorted]
    ids.forEach((id, i) => (next[slots[i]] = sorted[pos.get(id)!]))
    set({ ...state, accounts: next.map((a, i) => (a.order === i ? a : { ...a, order: i })) })
  },
  /** Stars one account as the main one (or none). */
  setMainAccount(id: string | null) {
    set({
      ...state,
      accounts: state.accounts.map((a) => {
        const main = a.id === id
        return !!a.main === main ? a : { ...a, main: main || undefined }
      }),
    })
  },
  /** Records a transaction and moves the account's balance by the same amount. Transfers move both accounts. */
  addTransaction(tx: Transaction) {
    set(teach({ ...state, transactions: [tx, ...state.transactions], accounts: applyToAccounts(state.accounts, tx, 1) }, tx, true, true))
  },
  /** Removes a transaction and takes its effect back out of the account balances. Returns it so it can be restored. */
  deleteTransaction(id: string): Transaction | undefined {
    const tx = state.transactions.find((t) => t.id === id)
    if (!tx) return undefined
    set({ ...state, transactions: state.transactions.filter((t) => t.id !== id), accounts: applyToAccounts(state.accounts, tx, -1) })
    return tx
  },
  /** Saves an edited transaction: takes the old version out of the balances and puts the new one in. */
  updateTransaction(tx: Transaction) {
    const old = state.transactions.find((t) => t.id === tx.id)
    if (!old) return
    // An import remembers the merchant name its email gave, so a rename can be learned from it.
    if (tx.imported && !tx.imported.merchant) tx = { ...tx, imported: { ...tx.imported, merchant: old.imported?.merchant ?? old.title } }
    const accounts = applyToAccounts(applyToAccounts(state.accounts, old, -1), tx, 1)
    const next = { ...state, transactions: state.transactions.map((t) => (t.id === tx.id ? tx : t)), accounts }
    // An import still waiting for ✓ is learned from when it's confirmed, so it counts once.
    // Otherwise only what changed counts: a new title counts as a fresh choice of both.
    const waiting = tx.imported && !tx.imported.reviewed
    const retitled = ruleKey(old.title) !== ruleKey(tx.title)
    let taught = waiting ? next : teach(next, tx, retitled || old.categoryId !== tx.categoryId, retitled || ruleKey(old.note) !== ruleKey(tx.note))
    if (!waiting && retitled && tx.imported) taught = teachTitle(taught, tx)
    set(taught)
    editListeners.forEach((l) => l(old, tx))
  },
  /** The ✓ on an imported entry: hides its Edit and ✓ buttons. Balances already moved on import. */
  confirmImported(id: string) {
    const tx = state.transactions.find((t) => t.id === id && t.imported)
    if (!tx) return
    const next = { ...state, transactions: state.transactions.map((t) => (t === tx ? { ...t, imported: { ...t.imported!, reviewed: true } } : t)) }
    // ✓ means "this is right": it counts as choosing this title, category and note.
    set(teachTitle(teach(next, tx, true, true), tx))
  },
  /** Settings > Learned: forget what Saku learned for one title. */
  forgetRule(id: string) {
    set({ ...state, rules: state.rules.filter((r) => r.id !== id) })
  },
  /** Undo for deleteTransaction. */
  restoreTransaction(tx: Transaction) {
    if (state.transactions.some((t) => t.id === tx.id)) return
    set({ ...state, transactions: [tx, ...state.transactions], accounts: applyToAccounts(state.accounts, tx, 1) })
  },
  saveCategory(category: Category) {
    const exists = state.categories.some((c) => c.id === category.id)
    set({
      ...state,
      categories: exists ? state.categories.map((c) => (c.id === category.id ? category : c)) : [...state.categories, category],
    })
  },
  /** Past transactions keep their id and show as uncategorized. */
  deleteCategory(id: string) {
    // Its subcategories stay, as main categories.
    set({ ...state, categories: state.categories.filter((c) => c.id !== id).map((c) => (c.parent === id ? { ...c, parent: undefined } : c)) })
  },
  deleteAccount(id: string) {
    set({ ...state, accounts: state.accounts.filter((a) => a.id !== id) })
  },
  saveGoal(goal: SavingsGoal) {
    const exists = state.goals.some((g) => g.id === goal.id)
    set({ ...state, goals: exists ? state.goals.map((g) => (g.id === goal.id ? goal : g)) : [...state.goals, goal] })
  },
  deleteGoal(id: string) {
    set({ ...state, goals: state.goals.filter((g) => g.id !== id) })
  },
  saveBudget(budget: Budget) {
    const exists = state.budgets.some((b) => b.id === budget.id)
    set({ ...state, budgets: exists ? state.budgets.map((b) => (b.id === budget.id ? budget : b)) : [...state.budgets, budget] })
  },
  deleteBudget(id: string) {
    set({ ...state, budgets: state.budgets.filter((b) => b.id !== id) })
  },
  updateSettings(patch: Partial<Settings>) {
    set({ ...state, settings: { ...state.settings, ...patch } })
  },
}

/**
 * Counts this entry's category and note toward what Saku learns for its title. When that makes
 * Saku learn something new, imports with the same title that still wait for ✓ get it too.
 */
function teach(s: State, tx: Transaction, category: boolean, note: boolean): State {
  if (!teaches(tx) || (!category && !note)) return s
  const rules = learn(s.rules, tx.title, { category: category ? tx.categoryId : undefined, note: note ? tx.note : undefined })
  if (rules === s.rules) return s
  const key = ruleKey(tx.title)
  const before = s.rules.find((r) => r.id === key)
  const after = rules.find((r) => r.id === key)!
  const changed = before?.category.value !== after.category.value || before?.note.value !== after.note.value
  return { ...s, rules, transactions: changed ? reapply(s.transactions, tx.id, rules, s.categories, key) : s.transactions }
}

/** Counts the title you gave an import toward renaming its email merchant name (3 times in a row). */
function teachTitle(s: State, tx: Transaction): State {
  if (!teaches(tx) || !tx.imported) return s
  const merchant = tx.imported.merchant ?? tx.title
  const rules = learnTitle(s.rules, merchant, tx.title)
  if (rules === s.rules) return s
  const key = ruleKey(merchant)
  const before = s.rules.find((r) => r.id === key)?.rename?.value
  const after = rules.find((r) => r.id === key)?.rename?.value
  return { ...s, rules, transactions: before !== after ? reapply(s.transactions, tx.id, rules, s.categories, key) : s.transactions }
}

/** Gives imports still waiting for ✓ (other than `skip`) what Saku just learned for `key`, by title or email merchant name. */
function reapply(transactions: Transaction[], skip: string, rules: Rule[], categories: Category[], key: string): Transaction[] {
  return transactions.map((t) =>
    t.id !== skip && t.imported && !t.imported.reviewed && (ruleKey(t.title) === key || ruleKey(t.imported.merchant ?? t.title) === key)
      ? applyRules(t, rules, categories)
      : t,
  )
}

export function newId(): string {
  return crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)
}
