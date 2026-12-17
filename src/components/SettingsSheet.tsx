import { Check, ChevronLeft, ChevronRight, Plus, Shapes, Sheet as SheetIcon, Sparkles } from 'lucide-react'
import { useState, useLayoutEffect } from 'react'
import { convert, formatNumber } from '../format'
import { CurrencySelect } from './CurrencySelect'
import { actions, useStore } from '../store'
import { mainCategories, subcategories, type Category, type CategoryKind } from '../categories'
import { CategoryGlyph } from './CategoryGlyph'
import { CategorySheet } from './CategorySheet'
import { Sheet } from './Sheet'
import { SheetSyncPage } from './SheetSyncPage'
import { AppIconPage } from './AppIconPage'
import { LearnedPage } from './LearnedPage'
import { iconSrc, useAppIcon } from '../appIcon'
import { useSync } from '../sync'

/** Settings with an iOS-style push to sub-pages, starting with Categories. */
export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { settings, categories, rules } = useStore()
  const [page, setPage] = useState<'main' | 'categories' | 'learned' | 'sheet' | 'icon'>('main')
  const appIcon = useAppIcon()
  const sync = useSync()
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [editor, setEditor] = useState<{ open: boolean; category: Category | null; kind: CategoryKind; parent?: string }>({ open: false, category: null, kind: 'expense' })
  useLayoutEffect(() => {
    if (open) setPage('main')
  }, [open])

  const done = () => onClose()

  const shown = mainCategories(categories, kind)

  return (
    <>
      <Sheet
        open={open}
        onClose={done}
        title={page === 'main' ? 'Settings' : page === 'sheet' ? 'Google Sheet' : page === 'icon' ? 'App icon' : page === 'learned' ? 'Learned' : 'Categories'}
        leading={
          page !== 'main' && (
            <button type="button" className="glass-btn" onClick={() => setPage('main')} aria-label="Back to Settings">
              <ChevronLeft size={22} aria-hidden="true" />
            </button>
          )
        }
        trailing={
          <button type="button" className="glass-btn is-prominent" onClick={done} aria-label="Done">
            <Check size={20} aria-hidden="true" />
          </button>
        }
      >
        {page === 'main' ? (
          <div className="form push" data-dir="back" key="main">
            <h3 className="section-title">Currency</h3>
            <div className="field-group">
              <div className="field">
                <span className="field-label" id="show-in">
                  Show total in
                </span>
                <CurrencySelect value={settings.displayCurrency} labelledBy="show-in" onChange={(c) => actions.updateSettings({ displayCurrency: c })} />
              </div>
              <div className="field">
                <span className="field-label">1 US dollar</span>
                <span className="field-value">Rp{formatNumber(settings.usdRate, 'IDR')}</span>
              </div>
              <div className="field">
                <span className="field-label">1 euro</span>
                <span className="field-value">Rp{formatNumber(convert(1, 'EUR', 'IDR', settings), 'IDR')}</span>
              </div>
            </div>
            <p className="footnote">Saku updates the dollar and euro rates by itself from the market rate each day.</p>

            <ul className="list">
              <li>
                <button type="button" className="row row-compact" onClick={() => setPage('categories')}>
                  <span className="cat-glyph" style={{ width: 32, height: 32, background: '#7A4BC4' }} aria-hidden="true">
                    <Shapes size={16} />
                  </span>
                  <span className="row-main">
                    <span className="row-name">Categories</span>
                  </span>
                  <span className="row-count">{categories.length}</span>
                  <ChevronRight className="row-chevron" size={18} aria-hidden="true" />
                </button>
              </li>
              <li>
                <button type="button" className="row row-compact" onClick={() => setPage('learned')}>
                  <span className="cat-glyph" style={{ width: 32, height: 32, background: '#C99412' }} aria-hidden="true">
                    <Sparkles size={16} />
                  </span>
                  <span className="row-main">
                    <span className="row-name">Learned</span>
                  </span>
                  <span className="row-count">{rules.filter((r) => r.category.value || r.note.value).length}</span>
                  <ChevronRight className="row-chevron" size={18} aria-hidden="true" />
                </button>
              </li>
              <li>
                <button type="button" className="row row-compact" onClick={() => setPage('sheet')}>
                  <span className="cat-glyph" style={{ width: 32, height: 32, background: '#2E9E4F' }} aria-hidden="true">
                    <SheetIcon size={16} />
                  </span>
                  <span className="row-main">
                    <span className="row-name">Google Sheet</span>
                  </span>
                  <span className="row-count">{sync.state === 'off' ? 'Off' : sync.state === 'error' ? 'Error' : 'On'}</span>
                  <ChevronRight className="row-chevron" size={18} aria-hidden="true" />
                </button>
              </li>
              <li>
                <button type="button" className="row row-compact" onClick={() => setPage('icon')}>
                  <img className="settings-icon-thumb" src={iconSrc(appIcon)} alt="" width={32} height={32} />
                  <span className="row-main">
                    <span className="row-name">App icon</span>
                  </span>
                  <ChevronRight className="row-chevron" size={18} aria-hidden="true" />
                </button>
              </li>
            </ul>
          </div>
        ) : page === 'sheet' ? (
          <SheetSyncPage />
        ) : page === 'icon' ? (
          <AppIconPage />
        ) : page === 'learned' ? (
          <LearnedPage />
        ) : (
          <div className="form push" data-dir="forward" key="categories">
            <div className="segmented segmented-wide" role="radiogroup" aria-label="Category type">
              {(['expense', 'income'] as CategoryKind[]).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}>
                  {k === 'expense' ? 'Expense' : 'Income'}
                </button>
              ))}
            </div>
            <div className="cat-groups" key={kind}>
              {shown.map((c) => (
                <ul className="list cat-group" key={c.id}>
                  <li>
                    <button type="button" className="row row-compact" onClick={() => setEditor({ open: true, category: c, kind })}>
                      <CategoryGlyph category={c} size={32} />
                      <span className="row-main">
                        <span className="row-name">{c.name}</span>
                      </span>
                      <ChevronRight className="row-chevron" size={18} aria-hidden="true" />
                    </button>
                  </li>
                  {subcategories(categories, c.id).map((sc) => (
                    <li key={sc.id} className="cat-sub">
                      <button type="button" className="row row-compact" onClick={() => setEditor({ open: true, category: sc, kind })}>
                        <CategoryGlyph category={sc} size={26} />
                        <span className="row-main">
                          <span className="row-name">{sc.name}</span>
                        </span>
                        <ChevronRight className="row-chevron" size={18} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                  <li className="cat-sub">
                    <button type="button" className="row row-compact row-add" onClick={() => setEditor({ open: true, category: null, kind, parent: c.id })}>
                      <span className="row-add-icon row-add-icon-sm" aria-hidden="true">
                        <Plus size={16} />
                      </span>
                      <span className="row-main">
                        <span className="row-name">Add subcategory</span>
                      </span>
                    </button>
                  </li>
                </ul>
              ))}
              <ul className="list">
                <li>
                  <button type="button" className="row row-compact row-add" onClick={() => setEditor({ open: true, category: null, kind })}>
                    <span className="row-add-icon" aria-hidden="true">
                      <Plus size={18} />
                    </span>
                    <span className="row-main">
                      <span className="row-name">Add category</span>
                    </span>
                  </button>
                </li>
              </ul>
            </div>
          </div>
        )}
      </Sheet>
      <CategorySheet open={editor.open} category={editor.category} kind={editor.kind} parent={editor.parent} onClose={() => setEditor((e) => ({ ...e, open: false }))} />
    </>
  )
}
