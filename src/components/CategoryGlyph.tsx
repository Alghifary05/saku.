import { ArrowLeftRight, Shapes, Wrench } from 'lucide-react'
import { CATEGORY_ICONS, type Category } from '../categories'

/** Categories are rounded squares; accounts are their own glyphs. Transfers and uncategorized entries get a neutral mark. */
export function CategoryGlyph({ category, transfer, adjustment, size = 40 }: { category?: Category; transfer?: boolean; adjustment?: boolean; size?: number }) {
  const Icon = adjustment ? Wrench : transfer ? ArrowLeftRight : category ? CATEGORY_ICONS[category.icon] : Shapes
  return (
    <span
      className="cat-glyph"
      data-neutral={!category || transfer || undefined}
      style={{ width: size, height: size, background: category && !transfer ? category.color : undefined }}
      aria-hidden="true"
    >
      <Icon size={size * 0.5} strokeWidth={2} />
    </span>
  )
}
