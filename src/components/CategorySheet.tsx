import { Check, X } from 'lucide-react'
import { useState, useLayoutEffect } from 'react'
import { CATEGORY_COLORS, CATEGORY_ICONS, mainCategories, subcategories, type Category, type CategoryIcon, type CategoryKind } from '../categories'
import { isPaydayCategory } from '../period'
import { actions, newId, useStore } from '../store'
import { CategoryGlyph } from './CategoryGlyph'
import { Sheet } from './Sheet'

const ICON_NAMES = Object.keys(CATEGORY_ICONS) as CategoryIcon[]

function blank(kind: CategoryKind, parent?: Category): Category {
  // A new subcategory starts with its main category's look.
  if (parent) return { id: newId(), name: '', kind: parent.kind, icon: parent.icon, color: parent.color, parent: parent.id }
  return { id: newId(), name: '', kind, icon: kind === 'income' ? 'banknote' : 'bag', color: CATEGORY_COLORS[0] }
}

interface Props {
  open: boolean
  /** Null to add a new one. */
  category: Category | null
  /** Starting type for a new category. */
  kind: CategoryKind
  /** For a new subcategory: the main category it goes under. */
  parent?: string
  onClose: () => void
}

export function CategorySheet({ open, category, kind, parent, onClose }: Props) {
  const { categories } = useStore()
  const isNew = !category
  const parentCat = categories.find((c) => c.id === parent)
  const [draft, setDraft] = useState<Category>(category ?? blank(kind, parentCat))
  const [confirmDelete, setConfirmDelete] = useState(false)

  useLayoutEffect(() => {
    if (!open) return
    setDraft(category ?? blank(kind, categories.find((c) => c.id === parent)))
    setConfirmDelete(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, category, kind, parent])

  // Main categories this one can go under. One that has subcategories of its own stays a main category.
  const hasSubs = !isNew && subcategories(categories, draft.id).length > 0
  const groups = mainCategories(categories, draft.kind).filter((c) => c.id !== draft.id)
  const isPayday = draft.kind === 'income' && (draft.payday ?? isPaydayCategory(draft.id, categories))
  const set = <K extends keyof Category>(k: K, v: Category[K]) => setDraft((d) => ({ ...d, [k]: v }))
  const canSave = draft.name.trim().length > 0

  const save = () => {
    if (!canSave) return
    actions.saveCategory({ ...draft, name: draft.name.trim() })
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isNew ? (draft.parent ? 'New subcategory' : 'New category') : draft.parent ? 'Edit subcategory' : 'Edit category'}
      leading={
        <button type="button" className="glass-btn" onClick={onClose} aria-label="Cancel">
          <X size={20} aria-hidden="true" />
        </button>
      }
      trailing={
        <button type="button" className="glass-btn is-prominent" onClick={save} disabled={!canSave} aria-label={isNew ? 'Add category' : 'Save changes'}>
          <Check size={20} aria-hidden="true" />
        </button>
      }
    >
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="preview">
          <CategoryGlyph category={draft} size={72} />
        </div>

        <div className="field-group">
          <label className="field">
            <span className="field-label">Name</span>
            <input value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="Groceries, Parking, Phone credit" autoComplete="off" required />
          </label>
          <div className="field">
            <span className="field-label" id="cat-kind">
              Type
            </span>
            <div className="segmented" role="radiogroup" aria-labelledby="cat-kind">
              {(['expense', 'income'] as CategoryKind[]).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={draft.kind === k} onClick={() => setDraft((d) => ({ ...d, kind: k, parent: k === d.kind ? d.parent : undefined }))}>
                  {k === 'expense' ? 'Expense' : 'Income'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {!hasSubs && groups.length > 0 && (
          <fieldset className="field-group">
            <legend className="group-label">Under</legend>
            <div className="chips cat-chips">
              <label className="account-choice">
                <input type="radio" name="cat-parent" checked={!draft.parent} onChange={() => set('parent', undefined)} />
                <span>None, main category</span>
              </label>
              {groups.map((g) => (
                <label key={g.id} className="account-choice">
                  <input type="radio" name="cat-parent" checked={draft.parent === g.id} onChange={() => set('parent', g.id)} />
                  <CategoryGlyph category={g} size={28} />
                  <span>{g.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {draft.kind === 'income' && (
          <>
            <div className="field-group">
              <label className="field toggle-field">
                <span className="field-label">Payday</span>
                <input type="checkbox" role="switch" className="switch" checked={isPayday} onChange={(e) => set('payday', e.target.checked)} />
              </label>
              {isPayday && (
                <div className="field">
                  <span className="field-label" id="cat-every">
                    Paid
                  </span>
                  <div className="segmented" role="radiogroup" aria-labelledby="cat-every">
                    {(['week', 'month'] as const).map((r) => (
                      <button key={r} type="button" role="radio" aria-checked={(draft.payEvery ?? 'month') === r} onClick={() => set('payEvery', r)}>
                        {r === 'week' ? 'Weekly' : 'Monthly'}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <p className="footnote">
              {isPayday
                ? 'Logging this income starts a new payday period. The date can move: after 3 paydays Saku learns the real gap.'
                : 'Turn on for pay like a salary, so logging it starts a new payday period.'}
            </p>
          </>
        )}

        <fieldset className="field-group">
          <legend className="group-label">Color</legend>
          <div className="swatches">
            {CATEGORY_COLORS.map((c) => (
              <label key={c} className="swatch" style={{ background: c }}>
                <input type="radio" name="cat-color" checked={draft.color === c} onChange={() => set('color', c)} aria-label={`Color ${CATEGORY_COLORS.indexOf(c) + 1}`} />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="field-group">
          <legend className="group-label">Icon</legend>
          <div className="icons cat-icons">
            {ICON_NAMES.map((name) => {
              const Icon = CATEGORY_ICONS[name]
              return (
                <label key={name} className="icon-choice cat-icon-choice">
                  <input type="radio" name="cat-icon" checked={draft.icon === name} onChange={() => set('icon', name)} aria-label={name.replace('-', ' ')} />
                  <span className="cat-icon-cell" aria-hidden="true">
                    <Icon size={22} />
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        {!isNew && (
          <div className="field-group">
            {confirmDelete ? (
              <div className="confirm">
                <p>Delete {draft.name || 'this category'}? Past transactions stay, without a category.{hasSubs ? ' Its subcategories become main categories.' : ''}</p>
                <div className="confirm-actions">
                  <button type="button" className="btn-plain" onClick={() => setConfirmDelete(false)}>
                    Keep
                  </button>
                  <button
                    type="button"
                    className="btn-destructive"
                    onClick={() => {
                      actions.deleteCategory(draft.id)
                      onClose()
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="row-destructive" onClick={() => setConfirmDelete(true)}>
                Delete category
              </button>
            )}
          </div>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  )
}
