import { useEffect, useRef } from 'react'

const HOLD_MS = 420
/** Moving further than this before the hold finishes means the finger is scrolling, not picking up a row. */
const SLOP = 8

/**
 * Long-press a row of a list to lift it, drag it up or down, and let go to drop it in its new place.
 * The rows only move with transforms while dragging; `onMove(from, to)` is called once, on release.
 */
export function useReorder<T extends HTMLElement>(onMove: (from: number, to: number) => void, enabled = true) {
  const ref = useRef<T>(null)
  const onMoveRef = useRef(onMove)
  useEffect(() => {
    onMoveRef.current = onMove
  })

  useEffect(() => {
    const list = ref.current
    if (!list || !enabled) return
    let timer = 0
    let startX = 0
    let startY = 0
    let row: HTMLElement | null = null
    let rows: HTMLElement[] = []
    let from = -1
    let to = -1
    let h = 0
    let dragging = false
    let swallowClick = false

    // While a row is lifted the page must not scroll under the finger.
    const block = (e: TouchEvent) => e.preventDefault()

    const reset = () => {
      window.clearTimeout(timer)
      document.removeEventListener('touchmove', block)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      for (const r of rows) {
        r.style.translate = ''
        r.classList.remove('is-lifted')
      }
      list.classList.remove('is-sorting')
      rows = []
      row = null
      dragging = false
    }

    const lift = () => {
      if (!row) return
      rows = [...list.children] as HTMLElement[]
      from = to = rows.indexOf(row)
      h = row.offsetHeight
      dragging = true
      list.classList.add('is-sorting')
      row.classList.add('is-lifted')
      navigator.vibrate?.(8)
      document.addEventListener('touchmove', block, { passive: false })
    }

    const down = (e: PointerEvent) => {
      if (e.button > 0 || rows.length) return
      const li = (e.target as Element).closest('li')
      if (!li || li.parentElement !== list || list.children.length < 2) return
      row = li as HTMLElement
      startX = e.clientX
      startY = e.clientY
      timer = window.setTimeout(lift, HOLD_MS)
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', cancel)
    }

    const move = (e: PointerEvent) => {
      if (!row) return
      if (!dragging) {
        if (Math.hypot(e.clientX - startX, e.clientY - startY) > SLOP) reset()
        return
      }
      const dy = e.clientY - startY
      row.style.translate = `0 ${dy}px`
      to = Math.max(0, Math.min(rows.length - 1, from + Math.round(dy / h)))
      rows.forEach((r, i) => {
        if (r === row) return
        const shift = from < to && i > from && i <= to ? -h : from > to && i < from && i >= to ? h : 0
        r.style.translate = shift ? `0 ${shift}px` : ''
      })
    }

    const up = () => {
      const was = dragging
      const a = from
      const b = to
      reset()
      if (!was) return
      // The release would also count as a tap on the row and open it.
      swallowClick = true
      window.setTimeout(() => (swallowClick = false), 400)
      if (a !== b) onMoveRef.current(a, b)
    }

    const cancel = () => reset()

    const click = (e: MouseEvent) => {
      if (!swallowClick) return
      swallowClick = false
      e.preventDefault()
      e.stopPropagation()
    }
    // iOS opens its own menu on a long press of a link or text; the lift replaces it.
    const menu = (e: Event) => {
      if (row) e.preventDefault()
    }

    list.addEventListener('pointerdown', down)
    list.addEventListener('click', click, true)
    list.addEventListener('contextmenu', menu)
    return () => {
      reset()
      list.removeEventListener('pointerdown', down)
      list.removeEventListener('click', click, true)
      list.removeEventListener('contextmenu', menu)
    }
  }, [enabled])

  return ref
}
