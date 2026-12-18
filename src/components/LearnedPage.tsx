import { useCallback, useState } from 'react'
import { actions, useStore } from '../store'
import { CATEGORY_REPEATS, NOTE_REPEATS, progress, ruleKey, TITLE_REPEATS } from '../rules'
import { CategoryGlyph } from './CategoryGlyph'
import { SwipeRow } from './SwipeRow'

/** Settings > Learned: categories and notes Saku picked up from your edits, one row per title. Swipe left to forget one. */
export function LearnedPage() {
  const { rules, categories } = useStore()
  const [openId, setOpenId] = useState<string | null>(null)
  const close = useCallback(() => setOpenId(null), [])
  const catName = (id: string) => categories.find((c) => c.id === id)?.name ?? 'Deleted category'
  const shown = [...rules].sort((a, b) => a.title.localeCompare(b.title))

  return (
    <div className="form push" data-dir="forward" key="learned">
      <p className="footnote learned-intro">
        When you pick the same category for a title {CATEGORY_REPEATS} times in a row, or write the same note {NOTE_REPEATS} times, Saku fills it in
        for you next time, including on imported purchases. Rename an imported purchase the same way {TITLE_REPEATS} times and later ones from that shop
        get the new title. Pick something else that many times and it switches. Only the exact same title counts.
      </p>
      {shown.length === 0 ? (
        <p className="footnote">Nothing yet. Saku learns as you add, edit and confirm transactions.</p>
      ) : (
        <ul className="list">
          {shown.map((r) => {
            const cat = categories.find((c) => c.id === r.category.value)
            const learning = [
              r.rename && progress(r.rename, TITLE_REPEATS, (t) => `title “${t}”`),
              progress(r.category, CATEGORY_REPEATS, catName),
              progress(r.note, NOTE_REPEATS, (n) => `“${n}”`),
            ].filter(Boolean)
            const renameTo = r.rename?.value && ruleKey(r.rename.value) !== r.id ? r.rename.value : ''
            const learned = [renameTo && `Renamed to “${renameTo}”`, cat?.name, r.note.value && `“${r.note.value}”`].filter(Boolean).join(', ')
            return (
              <SwipeRow key={r.id} label={`what Saku learned for ${r.title}`} open={openId === r.id} onOpen={() => setOpenId(r.id)} onClose={close} onDelete={() => actions.forgetRule(r.id)}>
                <div className="row row-compact learned-row">
                  <CategoryGlyph category={cat} size={32} />
                  <span className="row-main">
                    <span className="row-name">{r.title}</span>
                    <span className="row-meta learned-meta">{learned || 'Still learning'}</span>
                    {learning.length > 0 && <span className="row-meta learned-meta">Counting: {learning.join(', ')}</span>}
                  </span>
                </div>
              </SwipeRow>
            )
          })}
        </ul>
      )}
    </div>
  )
}
