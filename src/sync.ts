import { useSyncExternalStore } from 'react'
import { SYNCED_SETTINGS, syncStore, TABLES, type Dirty, type State, type Table } from './store'
import type { Transaction } from './transactions'
import { applyRules, CATEGORY_REPEATS, NOTE_REPEATS, progress, ruleKey, TITLE_REPEATS, type Rule } from './rules'
import type { Currency, Settings } from './types'

/** Saku keeps its data in the "Saku" Google Sheet through a small Apps Script web app. No API keys. */
export interface SyncConfig {
  url: string
  key: string
}

interface Row {
  id: string
  updated: number
  deleted: boolean
  data: unknown
}

interface InboxRow {
  'Gmail ID': string
  Date: number | string
  Merchant: string
  Amount: number | string
  Currency: string
  Type: string
  Category: string
  Account: string
  Sender: string
  Note: string
}

interface Response {
  ok: boolean
  error?: string
  /** A script from before learning has no rules tab: that table is missing, not empty. */
  tables: Partial<Record<Table, Row[]>>
  settings: { key: string; value: unknown; updated: number }[]
  inbox: InboxRow[]
}

const CONFIG_KEY = 'saku:sync'
const LAST_KEY = 'saku:lastSync'

export type SyncStatus = { state: 'off' | 'idle' | 'syncing' | 'error'; lastSync: number | null; error?: string; imported?: number }

function loadConfig(): SyncConfig | null {
  try {
    const raw = localStorage.getItem(CONFIG_KEY)
    return raw ? (JSON.parse(raw) as SyncConfig) : null
  } catch {
    return null
  }
}

let config = loadConfig()
let status: SyncStatus = { state: config ? 'idle' : 'off', lastSync: Number(localStorage.getItem(LAST_KEY)) || null }
const listeners = new Set<() => void>()
const emit = (patch: Partial<SyncStatus>) => {
  status = { ...status, ...patch }
  listeners.forEach((l) => l())
}

export function useSync() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => status,
  )
}

export function getSyncConfig() {
  return config
}

export async function connect(url: string, key: string): Promise<string | null> {
  const clean = url.trim()
  if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(clean)) return 'That doesn’t look like an Apps Script web app link.'
  try {
    const res = await fetch(`${clean}?key=${encodeURIComponent(key.trim())}`)
    const j = await res.json()
    if (!j.ok) return 'The link works, but the key doesn’t match. Run setup() again and copy the key.'
  } catch {
    return 'Couldn’t reach the script. Check the link and that access is set to Anyone.'
  }
  config = { url: clean, key: key.trim() }
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config))
  localStorage.removeItem(LAST_KEY)
  emit({ state: 'idle', lastSync: null, error: undefined })
  await syncNow()
  return null
}

/**
 * A connect link from the Sheet's Apps Script (getConnectLink) looks like
 * https://…/saku./#connect=<web app URL>&key=<key>. Returns the URL and key it holds, if any.
 */
export function parseConnectLink(text: string): SyncConfig | null {
  const hash = text.includes('#') ? text.slice(text.indexOf('#') + 1) : ''
  const p = new URLSearchParams(hash)
  const url = p.get('connect')
  const key = p.get('key')
  return url && key ? { url, key } : null
}

/** Opening Saku from a connect link connects it to that Sheet right away, then takes the link out of the address bar. */
export async function connectFromAddress(): Promise<void> {
  const found = parseConnectLink(window.location.href)
  if (!found) return
  history.replaceState(null, '', window.location.pathname + window.location.search)
  if (config?.url === found.url && config.key === found.key) return
  const err = await connect(found.url, found.key)
  if (err) emit({ state: config ? status.state : 'off', error: err })
}

export function disconnect() {
  config = null
  localStorage.removeItem(CONFIG_KEY)
  localStorage.removeItem(LAST_KEY)
  emit({ state: 'off', lastSync: null })
}

/* ---------- What goes into the readable Sheet columns ---------- */
const dateFmt = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })

function view(table: Table, r: Record<string, unknown>, s: State): Record<string, unknown> {
  if (table === 'transactions') {
    const t = r as unknown as Transaction
    const cat = s.categories.find((c) => c.id === t.categoryId)
    return {
      Date: dateFmt.format(t.at).replace(',', ''),
      Title: t.title,
      Amount: t.amount,
      Currency: t.currency,
      Account: t.account,
      Category: cat?.name ?? '',
      Type: t.kind === 'transfer' ? 'Transfer' : t.kind === 'adjustment' ? 'Adjustment' : t.amount < 0 ? 'Expense' : 'Income',
      'To account': t.toAccount ?? '',
      Note: t.note,
      Source: t.imported ? 'Email' : 'App',
      Reviewed: t.imported ? !!t.imported.reviewed : '',
      'Gmail ID': t.imported?.gmailId ?? '',
    }
  }
  if (table === 'rules') {
    const rule = r as unknown as Rule
    const catName = (id: string) => s.categories.find((c) => c.id === id)?.name ?? ''
    const learning = [
      rule.rename && progress(rule.rename, TITLE_REPEATS, (t) => `title “${t}”`),
      progress(rule.category, CATEGORY_REPEATS, catName),
      progress(rule.note, NOTE_REPEATS, (n) => `“${n}”`),
    ].filter(Boolean)
    const renameTo = rule.rename?.value && ruleKey(rule.rename.value) !== rule.id ? rule.rename.value : ''
    return {
      Title: rule.title,
      Category: rule.category.value ? catName(rule.category.value) : '',
      Note: rule.note.value ?? '',
      'Rename to': renameTo,
      Learning: learning.join(', '),
    }
  }
  if (table === 'accounts') return { Name: r.name, Type: r.type, Currency: r.currency, Balance: r.balance, 'In total': r.includeInTotal }
  return { Name: r.name ?? '' }
}

function buildPush(s: State, d: Dirty) {
  const push: Record<string, unknown[]> = {}
  for (const t of TABLES) {
    const list = s[t] as unknown as { id: string }[]
    push[t] = Object.entries(d[t]).map(([id, updated]) => {
      const rec = list.find((r) => r.id === id)
      return rec ? { id, updated, deleted: false, data: rec, view: view(t, rec as Record<string, unknown>, s) } : { id, updated, deleted: true }
    })
  }
  push.settings = Object.entries(d.settings).map(([key, updated]) => ({ key, updated, value: s.settings[key as keyof Settings] }))
  return push
}

/* ---------- Purchases from the email check ---------- */
const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '')

function parseDate(v: number | string): number {
  if (typeof v === 'number') return v
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(v)
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 12), +(m[5] ?? 0)).getTime()
  const t = Date.parse(v)
  return Number.isFinite(t) ? t : Date.now()
}

function fromInbox(row: InboxRow, s: State): Transaction | null {
  const gmailId = String(row['Gmail ID'])
  const raw = Math.abs(Number(String(row.Amount).replace(/[^\d.-]/g, '')))
  if (!gmailId || !raw) return null
  const income = String(row.Type).toLowerCase() === 'income'
  // A bank's email goes to the account with the same name, e.g. Mandiri email to the Mandiri account.
  const want = norm(String(row.Account || ''))
  const sender = norm(String(row.Sender || ''))
  const account =
    (want && s.accounts.find((a) => norm(a.name) === want)) ||
    s.accounts.find((a) => norm(a.name).length >= 3 && sender.includes(norm(a.name))) ||
    undefined
  const catName = norm(String(row.Category || ''))
  const category = s.categories.find((c) => c.kind === (income ? 'income' : 'expense') && norm(c.name) === catName)
  let currency = String(row.Currency || '').toUpperCase()
  let amount = raw
  const note = String(row.Note || '')
  if (currency !== 'IDR' && currency !== 'USD' && currency !== 'EUR') {
    // Currencies Saku doesn't keep yet come in as rupiah.
    currency = 'IDR'
  }
  return {
    id: `mail-${gmailId}`,
    title: String(row.Merchant || 'Purchase'),
    note,
    amount: income ? amount : -amount,
    currency: currency as Currency,
    account: account?.name ?? 'Pick an account',
    accountId: account?.id,
    categoryId: category?.id,
    at: parseDate(row.Date),
    imported: { gmailId, sender: String(row.Sender || ''), merchant: String(row.Merchant || 'Purchase') },
  }
}

/* ---------- The sync itself ---------- */
let running: Promise<void> | null = null
let again = false

export function syncNow(): Promise<void> {
  if (!config) return Promise.resolve()
  if (running) {
    again = true
    return running
  }
  running = run().finally(() => {
    running = null
    if (again) {
      again = false
      void syncNow()
    }
  })
  return running
}

async function call(body: unknown): Promise<Response> {
  const res = await fetch(config!.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
  const j = (await res.json()) as Response
  if (!j.ok) throw new Error(j.error === 'wrong-key' ? 'The Saku key no longer matches the script.' : 'The script returned an error.')
  return j
}

async function run() {
  emit({ state: 'syncing', error: undefined })
  try {
    const first = !localStorage.getItem(LAST_KEY)
    let res: Response
    if (first) {
      // First sync on this device: an empty Sheet takes this device's data, otherwise the Sheet wins.
      res = await call({ key: config!.key, push: {} })
      // A Sheet with only the template's categories counts as empty, so nothing you entered before connecting is lost.
      // The template's starting Cash account (still at zero) doesn't count either.
      const starter = (r: { id: string; deleted: boolean; data: unknown }) => r.deleted || (r.id === 'cash' && !(r.data as { balance?: number } | null)?.balance)
      const empty = !res.tables.transactions?.length && (res.tables.accounts ?? []).every(starter)
      if (empty) syncStore.markAll()
      else syncStore.clearDirty(JSON.parse(JSON.stringify(syncStore.dirty())))
    }
    const sent: Dirty = JSON.parse(JSON.stringify(syncStore.dirty()))
    const s = syncStore.get()
    res = await call({ key: config!.key, push: buildPush(s, sent) })
    syncStore.clearDirty(sent)
    merge(res)
    const { count: imported, ids } = takeInbox(res.inbox)
    localStorage.setItem(LAST_KEY, String(Date.now()))
    emit({ state: 'idle', lastSync: Date.now(), imported: imported || status.imported })
    if (ids.length) {
      // Send the new entries and their moved balances back, and mark the emails as taken in.
      const d: Dirty = JSON.parse(JSON.stringify(syncStore.dirty()))
      await call({ key: config!.key, push: buildPush(syncStore.get(), d), inboxDone: ids })
      syncStore.clearDirty(d)
    }
  } catch (e) {
    emit({ state: 'error', error: e instanceof Error ? e.message : 'Sync failed' })
  }
}

/** Takes in what the Sheet has. Anything changed here since sending stays as it is. */
function merge(res: Response) {
  const s = syncStore.get()
  const d = syncStore.dirty()
  const next = { ...s } as State
  for (const t of TABLES) {
    const local = s[t] as unknown as { id: string; sample?: boolean }[]
    const rows = res.tables[t]
    if (!rows) {
      // Older script without this tab: keep what this device has, and send it again once the script is updated.
      syncStore.markAll(t)
      continue
    }
    const server = new Map(rows.map((r) => [r.id, r]))
    const out: unknown[] = []
    // Keep local order where possible, so lists don't jump around.
    for (const r of local) {
      if (r.sample || d[t][r.id]) out.push(r)
      else {
        const row = server.get(r.id)
        if (row && !row.deleted) out.push(row.data)
      }
      server.delete(r.id)
    }
    for (const row of server.values()) if (!row.deleted && !d[t][row.id]) out.push(row.data)
    ;(next as unknown as Record<string, unknown>)[t] = t === 'transactions' ? (out as Transaction[]).sort((a, b) => b.at - a.at) : out
  }
  const settings = { ...s.settings }
  for (const row of res.settings) {
    if ((SYNCED_SETTINGS as readonly string[]).includes(row.key) && !d.settings[row.key]) (settings as Record<string, unknown>)[row.key] = row.value
  }
  next.settings = settings
  syncStore.replace(next)
}

/** Adds new purchases from the Inbox tab. Returns how many were added and which emails can be marked as taken in. */
function takeInbox(rows: InboxRow[]): { count: number; ids: string[] } {
  if (!rows.length) return { count: 0, ids: [] }
  const s = syncStore.get()
  const have = new Set(s.transactions.map((t) => t.id))
  const parsed = rows.map((r) => fromInbox(r, s)).filter((t): t is Transaction => !!t)
  // What Saku learned from your edits wins over the email check's guess.
  const fresh = parsed.filter((t) => !have.has(t.id)).map((t) => applyRules(t, s.rules, s.categories))
  if (fresh.length) syncStore.addImported(fresh)
  return { count: fresh.length, ids: parsed.map((t) => t.imported!.gmailId) }
}

/** Syncs when Saku opens or comes back to the front, and shortly after each change. */
export function startSync() {
  void syncNow()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow()
  })
  let timer = 0
  syncStore.onChange(() => {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => void syncNow(), 1500)
  })
}
