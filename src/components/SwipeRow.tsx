import { Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

/** How far the row slides to show the delete button. */
const REVEAL = 76

interface Props {
  open: boolean
  onOpen: () => void
  onClose: () => void
  onDelete: () => void
  label: string
  children: ReactNode
}

/** A list row that slides left to show a delete button. Tapping anywhere else slides it back. */
export function SwipeRow({ open, onOpen, onClose, onDelete, label, children }: Props) {
  const rowRef = useRef<HTMLLIElement>(null)
  const [drag, setDrag] = useState<number | null>(null)
  const [removing, setRemoving] = useState(false)
  const g = useRef({ id: -1, x: 0, y: 0, base: 0, horizontal: null as boolean | null, moved: 0 })

  // While open, any press outside this row's delete button closes it.
  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent) => {
      const btn = rowRef.current?.querySelector('.swipe-delete')
      if (btn && btn.contains(e.target as Node)) return
      onClose()
    }
    document.addEventListener('pointerdown', down, true)
    return () => document.removeEventListener('pointerdown', down, true)
  }, [open, onClose])

  const offset = drag ?? (open ? -REVEAL : 0)

  const remove = () => {
    const li = rowRef.current
    if (li) li.style.height = `${li.offsetHeight}px`
    requestAnimationFrame(() => setRemoving(true))
    window.setTimeout(onDelete, 260)
  }

  return (
    <li ref={rowRef} className="swipe-row" data-removing={removing || undefined} data-open={open || undefined}>
      <button type="button" className="swipe-delete" onClick={remove} onFocus={onOpen} aria-label={`Delete ${label}`}>
        <Trash2 size={20} aria-hidden="true" />
      </button>
      <div
        className="swipe-content"
        data-dragging={drag !== null || undefined}
        style={{ translate: `${offset}px 0` }}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return
          g.current = { id: e.pointerId, x: e.clientX, y: e.clientY, base: open ? -REVEAL : 0, horizontal: null, moved: 0 }
        }}
        onPointerMove={(e) => {
          const s = g.current
          if (s.id !== e.pointerId) return
          const dx = e.clientX - s.x
          const dy = e.clientY - s.y
          if (s.horizontal === null) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
            s.horizontal = Math.abs(dx) > Math.abs(dy)
            if (!s.horizontal) return
            e.currentTarget.setPointerCapture(e.pointerId)
          }
          if (!s.horizontal) return
          // Rubber-band past the button and when pulling right.
          let x = s.base + dx
          if (x > 0) x = x / 4
          if (x < -REVEAL) x = -REVEAL + (x + REVEAL) / 3
          s.moved = x
          setDrag(x)
        }}
        onPointerUp={(e) => {
          const s = g.current
          if (s.id !== e.pointerId) return
          s.id = -1
          if (!s.horizontal) return
          setDrag(null)
          if (s.moved < -REVEAL / 2) onOpen()
          else onClose()
        }}
        onPointerCancel={() => {
          g.current.id = -1
          setDrag(null)
        }}
      >
        {children}
      </div>
    </li>
  )
}
