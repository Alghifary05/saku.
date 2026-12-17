import type { Category } from './categories'
import type { Transaction } from './transactions'

/** How many times in a row the same choice must be made before Saku uses it by itself. */
export const CATEGORY_REPEATS = 3
export const NOTE_REPEATS = 6

/** One thing Saku is learning for a title: what it uses now, and the choice it is counting toward. */
export interface Learning {
  /** What Saku fills in by itself. Unset until something has been picked enough times in a row. */
  value?: string
  /** The latest choice that differs from `value`, and how many times in a row it was made. */
  next?: string
  count: number
}

/**
 * What Saku learned from your own edits for one title, e.g. "Captain Barbershop" → Shopping, "potong rambut".
 * The id is the title in lower case with spaces tidied, so only the exact same title counts.
 */
export interface Rule {
  id: string
  /** The title as last typed, for showing. */
  title: string
  /** Category id. */
  category: Learning
  note: Learning
  updated: number
}

/** "  Captain   BarberShop " and "captain barbershop" are the same title. Nothing else is merged. */
export function ruleKey(title: string): string {
  return title.trim().replace(/\s+/g, ' ').toLowerCase()
}

const sameNote = (a: string, b: string) => ruleKey(a) === ruleKey(b)

/** Counts one more choice. The same choice again adds one; a different one starts counting from 1. */
function count(l: Learning, choice: string, need: number, same: (a: string, b: string) => boolean): Learning {
  if (l.value !== undefined && same(l.value, choice)) return { value: l.value, count: 0 }
  const n = l.next !== undefined && same(l.next, choice) ? l.count + 1 : 1
  if (n >= need) return { value: choice, count: 0 }
  return { value: l.value, next: choice, count: n }
}

const blank = (): Learning => ({ count: 0 })

/**
 * Records one choice you made for a title. `category` and `note` are left out when that part
 * wasn't chosen this time (e.g. only the note was changed). An empty note doesn't count.
 */
export function learn(rules: Rule[], title: string, choice: { category?: string; note?: string }, now = Date.now()): Rule[] {
  const id = ruleKey(title)
  if (!id) return rules
  const note = choice.note?.trim() || undefined
  if (!choice.category && !note) return rules
  const old = rules.find((r) => r.id === id)
  const rule: Rule = {
    id,
    title: title.trim().replace(/\s+/g, ' '),
    category: choice.category ? count(old?.category ?? blank(), choice.category, CATEGORY_REPEATS, (a, b) => a === b) : (old?.category ?? blank()),
    note: note ? count(old?.note ?? blank(), note, NOTE_REPEATS, sameNote) : (old?.note ?? blank()),
    updated: now,
  }
  return old ? rules.map((r) => (r.id === id ? rule : r)) : [...rules, rule]
}

/** The learned category and note for a title, if any. The category must still exist and fit money in or out. */
export function suggest(rules: Rule[], categories: Category[], title: string, income: boolean): { categoryId?: string; note?: string } {
  const rule = rules.find((r) => r.id === ruleKey(title))
  if (!rule) return {}
  const cat = categories.find((c) => c.id === rule.category.value && c.kind === (income ? 'income' : 'expense'))
  return { categoryId: cat?.id, note: rule.note.value }
}

/** Fills in what Saku learned on an entry. Learned choices win over the email check's guesses. */
export function applyRules(tx: Transaction, rules: Rule[], categories: Category[]): Transaction {
  if (tx.kind) return tx
  const s = suggest(rules, categories, tx.title, tx.amount > 0)
  if (!s.categoryId && !s.note) return tx
  return { ...tx, categoryId: s.categoryId ?? tx.categoryId, note: s.note ?? tx.note }
}

/** Only real spending and income teach Saku. Transfers and balance adjustments don't. */
export const teaches = (tx: Transaction) => !tx.kind && !tx.sample

/** Readable progress for the Sheet and Settings, e.g. "Food & Drinks 2/3". */
export function progress(l: Learning, need: number, show: (v: string) => string = (v) => v): string {
  return l.next !== undefined && l.count > 0 ? `${show(l.next)} ${l.count}/${need}` : ''
}
