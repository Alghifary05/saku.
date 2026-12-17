import { Pencil, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

/** How far the row slides to show the delete button, and the edit button beside it when there is one. */
const REVEAL_ONE = 76
const REVEAL_TWO = 132

interface Props {
  open: boolean
  onOpen: () => void
  onClose: () => void
  onDelete: () => void
  /** Shows a pencil left of the trash, and makes a plain tap on the row open it for editing. */
  onEdit?: () => void
  label: string
  children: ReactNode
}

/** A list row that slides left to show edit and delete buttons. Tapping anywhere else slides it back. */
export function SwipeRow({ open, onOpen, onClose, onDelete, onEdit, label, children }: Props) {
  const REVEAL = onEdit ? REVEAL_TWO : REVEAL_ONE
  const rowRef = useRef<HTMLLIElement>(null)
  const [drag, setDrag] = useState<number | null>(null)
  const [removing, setRemoving] = useState(false)
  const g = useRef({ id: -1, x: 0, y: 0, base: 0, horizontal: null as boolean | null, moved: 0 })
  /** Set when a press only closed the open row, so its click doesn't also open the editor. */
  const closing = useRef(false)

  // While open, any press outside this row's buttons closes it.
  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent) => {
      const target = e.target as Element
      if (target.closest?.('.swipe-actions') && rowRef.current?.contains(target)) return
      if (rowRef.current?.contains(target)) closing.current = true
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
      <span className="swipe-actions">
        {onEdit && (
          <button type="button" className="swipe-btn swipe-edit" onClick={onEdit} onFocus={onOpen} aria-label={`Edit ${label}`}>
            <Pencil size={20} aria-hidden="true" />
          </button>
        )}
        <button type="button" className="swipe-btn swipe-delete" onClick={remove} onFocus={onOpen} aria-label={`Delete ${label}`}>
          <Trash2 size={20} aria-hidden="true" />
        </button>
      </span>
      <div
        className="swipe-content"
        data-dragging={drag !== null || undefined}
        data-editable={onEdit ? true : undefined}
        style={{ translate: `${offset}px 0` }}
        role={onEdit ? 'button' : undefined}
        tabIndex={onEdit ? 0 : undefined}
        aria-label={onEdit ? `Edit ${label}` : undefined}
        onClick={(e) => {
          // A plain tap edits. Not after a swipe, not when the tap only closed the row, not on the row's own buttons.
          const wasClosing = closing.current
          closing.current = false
          if (!onEdit || wasClosing || g.current.horizontal || (e.target as Element).closest('button')) return
          onEdit()
        }}
        onKeyDown={(e) => {
          if (onEdit && (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) {
            e.preventDefault()
            onEdit()
          }
        }}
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
