import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  leading?: ReactNode
  trailing?: ReactNode
  children: ReactNode
}

const CLOSE_MS = 280
const OPEN_MS = 520
/** How far, or how fast, a downward swipe has to go to close the sheet. */
const SWIPE_DISTANCE = 110
const SWIPE_SPEED = 0.6 // px per ms

// Safari doesn't focus buttons on tap, so remember the last pressed control to grow from and shrink back into.
let lastPressed: HTMLElement | null = null
if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    (e) => {
      lastPressed = (e.target as Element | null)?.closest<HTMLElement>('button, [role="button"], label') ?? null
    },
    true,
  )
  // Liquid switch: the highlight stretches for a moment while it travels to the new segment.
  document.addEventListener('click', (e) => {
    const target = e.target as Element | null
    const seg = target?.closest<HTMLElement>('.segmented')
    if (!seg || !target?.closest('[role="radio"]')) return
    seg.classList.remove('is-moving')
    void seg.offsetWidth
    seg.classList.add('is-moving')
    window.setTimeout(() => seg.classList.remove('is-moving'), 200)
  })
}

/** iOS-style bottom sheet on the native dialog element. It grows out of the control that opened it, shrinks back into it on close, and can be swiped down to close. */
export function Sheet({ open, onClose, title, leading, trailing, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const innerRef = useRef<HTMLDivElement>(null)
  const originRef = useRef<HTMLElement | null>(null)
  const closeTimer = useRef(0)
  const openTimer = useRef(0)
  const swiped = useRef(false)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useLayoutEffect(() => {
    const d = ref.current
    const body = bodyRef.current
    if (!d || !body) return
    // Point the grow and shrink animations at the control that opened the sheet, or the + button's corner.
    const aim = () => {
      // Measure the untransformed box: by now the grow animation may already be scaling the body itself,
      // which made the sheet aim at the wrong spot and look like it came from the middle.
      const dr = d.getBoundingClientRect()
      const left = dr.left + body.offsetLeft
      const bottom = dr.top + body.offsetTop + body.offsetHeight
      const b = { left, bottom, width: body.offsetWidth }
      const o = originRef.current
      const r = o && o.isConnected ? o.getBoundingClientRect() : null
      const x = r && r.width ? r.left + r.width / 2 : window.innerWidth - 48
      const y = r && r.height ? r.top + r.height / 2 : window.innerHeight - 48
      body.style.setProperty('--ox', `${x - b.left}px`)
      // Measured from the bottom edge, which stays put while the sheet changes height, so the origin never drifts.
      body.style.setProperty('--oy', `calc(100% - ${b.bottom - y}px)`)
      // Start and end at the size of the button itself, so the sheet reads as coming out of it.
      body.style.setProperty('--s0', String(Math.min(0.3, Math.max(0.06, (r && r.width ? r.width : 56) / b.width))))
    }
    const fit = () => {
      const inner = innerRef.current
      if (!inner) return
      const cs = getComputedStyle(body)
      body.style.height = `${inner.offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)}px`
    }
    if (open) {
      window.clearTimeout(closeTimer.current)
      if (d.classList.contains('is-closing')) {
        d.classList.remove('is-closing', 'is-sliding')
        d.close()
      }
      if (!d.open) {
        const active = document.activeElement as HTMLElement | null
        originRef.current = lastPressed ?? (active && active !== document.body ? active : null)
        body.style.translate = ''
        // Open at the right height straight away: no height animation while it grows out of the button.
        body.classList.add('is-opening')
        d.showModal()
        fit()
        aim()
        window.clearTimeout(openTimer.current)
        openTimer.current = window.setTimeout(() => body.classList.remove('is-opening'), OPEN_MS)
        // Focus the sheet itself so no control shows a focus ring when it opens.
        body.focus({ preventScroll: true })
      }
    } else if (d.open && !d.classList.contains('is-closing')) {
      aim()
      d.classList.add('is-closing')
      if (swiped.current) d.classList.add('is-sliding')
      closeTimer.current = window.setTimeout(() => {
        d.classList.remove('is-closing', 'is-sliding')
        body.style.translate = ''
        swiped.current = false
        d.close()
        // Closing hands focus back to the row that opened the sheet, and Safari then draws a glowing focus ring
        // around it. After a tap that ring is only noise, so let go of focus on page rows.
        const back = document.activeElement as HTMLElement | null
        if (back?.closest('.page')) back.blur()
      }, CLOSE_MS)
    }
  }, [open])

  // Grow and shrink smoothly when the content changes height, such as switching tabs.
  useEffect(() => {
    const inner = innerRef.current
    const body = bodyRef.current
    if (!inner || !body) return
    const ro = new ResizeObserver(() => {
      // A closed dialog measures 0: keep the last height instead of collapsing, or the next open starts from a sliver.
      if (!inner.offsetHeight) return
      const cs = getComputedStyle(body)
      body.style.height = `${inner.offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)}px`
    })
    ro.observe(inner)
    return () => ro.disconnect()
  }, [])

  // Swipe down to close, from anywhere in the sheet once it is scrolled to the top.
  useEffect(() => {
    const body = bodyRef.current
    if (!body) return
    let startY = 0
    let startScroll = 0
    let dy = 0
    let t0 = 0
    let dragging = false
    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1) return
      startY = e.touches[0].clientY
      startScroll = body.scrollTop
      dragging = false
      dy = 0
    }
    const move = (e: TouchEvent) => {
      const y = e.touches[0].clientY
      if (!dragging) {
        if (startScroll > 0 || body.scrollTop > 0 || y - startY < 10) return
        dragging = true
        startY = y
        t0 = performance.now()
        body.classList.add('is-dragging')
      }
      e.preventDefault()
      dy = Math.max(0, y - startY)
      body.style.translate = `0 ${dy}px`
    }
    const end = () => {
      if (!dragging) return
      dragging = false
      body.classList.remove('is-dragging')
      const speed = dy / Math.max(1, performance.now() - t0)
      if (dy > SWIPE_DISTANCE || (speed > SWIPE_SPEED && dy > 40)) {
        swiped.current = true
        onCloseRef.current()
      } else {
        body.style.translate = ''
      }
    }
    body.addEventListener('touchstart', start, { passive: true })
    body.addEventListener('touchmove', move, { passive: false })
    body.addEventListener('touchend', end)
    body.addEventListener('touchcancel', end)
    return () => {
      body.removeEventListener('touchstart', start)
      body.removeEventListener('touchmove', move)
      body.removeEventListener('touchend', end)
      body.removeEventListener('touchcancel', end)
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="sheet-title"
      onClose={() => {
        if (open) onClose()
      }}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="sheet-body" ref={bodyRef} tabIndex={-1}>
        <div className="sheet-inner" ref={innerRef}>
          <div className="sheet-grabber" aria-hidden="true" />
          <div className="sheet-head">
            <div className="sheet-lead">{leading}</div>
            <h2 id="sheet-title">{title}</h2>
            <div className="sheet-trail">{trailing}</div>
          </div>
          {children}
        </div>
      </div>
    </dialog>
  )
}
