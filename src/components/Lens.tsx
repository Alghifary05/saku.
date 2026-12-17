import { useEffect, useId, useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react'

const MARGIN = 22

/** Builds a displacement map for a rounded rectangle: neutral in the middle, bending outward along the rim. */
function buildMap(w: number, h: number, radius: number, bezel: number): string {
  const W = Math.round(w + MARGIN * 2)
  const H = Math.round(h + MARGIN * 2)
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  const img = ctx.createImageData(W, H)
  const cx = w / 2
  const cy = h / 2
  const hx = w / 2 - radius
  const hy = h / 2 - radius
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const x = px - MARGIN + 0.5
      const y = py - MARGIN + 0.5
      const ax = Math.abs(x - cx) - hx
      const ay = Math.abs(y - cy) - hy
      const ox = Math.max(ax, 0)
      const oy = Math.max(ay, 0)
      const sd = Math.hypot(ox, oy) + Math.min(Math.max(ax, ay), 0) - radius
      let r = 128
      let g = 128
      if (sd < 0) {
        const d = -sd
        if (d < bezel) {
          let nx = 0
          let ny = 0
          if (ax > 0 && ay > 0) {
            const l = Math.hypot(ax, ay) || 1
            nx = (ax / l) * Math.sign(x - cx)
            ny = (ay / l) * Math.sign(y - cy)
          } else if (ax > ay) nx = Math.sign(x - cx)
          else ny = Math.sign(y - cy)
          const t = 1 - d / bezel
          // Convex lens profile: gentle in the middle, strongest at the very edge.
          const mag = 1 - Math.sqrt(1 - t * t)
          r = 128 + nx * mag * 127
          g = 128 + ny * mag * 127
        }
      }
      const i = (py * W + px) * 4
      img.data[i] = r
      img.data[i + 1] = g
      img.data[i + 2] = 128
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL('image/png')
}

interface LensProps {
  /** The live content element the glass sits over. */
  sourceRef: RefObject<HTMLElement | null>
  /** A copy of that content, rendered inside the lens and bent by the filter. */
  mirror: ReactNode
  width: number
  height: number
  radius: number
  className?: string
  children?: ReactNode
}

/**
 * Liquid glass that refracts what is behind it.
 * Browsers cannot bend backdrops everywhere (Safari ignores SVG backdrop filters),
 * so the lens keeps a live copy of the page aligned underneath and bends that instead.
 */
export function Lens({ sourceRef, mirror, width, height, radius, className, children }: LensProps) {
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, '')
  const lensRef = useRef<HTMLDivElement>(null)
  const mirrorRef = useRef<HTMLDivElement>(null)
  const bezel = Math.min(height * 0.42, 26)
  const map = useMemo(() => (typeof document === 'undefined' ? '' : buildMap(width, height, radius, bezel)), [width, height, radius, bezel])
  // Safari caches filter output by id, so a new map needs a new id.
  const filterId = `lens${rawId}${width}x${height}`
  const W = width + MARGIN * 2
  const H = height + MARGIN * 2

  useLayoutEffect(() => {
    const sync = () => {
      const src = sourceRef.current
      const lens = lensRef.current
      const m = mirrorRef.current
      if (!src || !lens || !m) return
      const s = src.getBoundingClientRect()
      const l = lens.getBoundingClientRect()
      // Only touch width when it really changes: a width write makes the whole mirror lay out again.
      const w = `${s.width}px`
      if (m.style.width !== w) m.style.width = w
      m.style.transform = `translate3d(${s.left - l.left + MARGIN}px, ${s.top - l.top + MARGIN}px, 0)`
    }
    sync()
    window.addEventListener('scroll', sync, { passive: true })
    window.addEventListener('resize', sync)
    const ro = new ResizeObserver(sync)
    if (sourceRef.current) ro.observe(sourceRef.current)
    return () => {
      window.removeEventListener('scroll', sync)
      window.removeEventListener('resize', sync)
      ro.disconnect()
    }
  }, [sourceRef])

  // Re-align after content changes size, for example when an account is added.
  useEffect(() => {
    window.dispatchEvent(new Event('scroll'))
  })

  return (
    <div ref={lensRef} className={`lens ${className ?? ''}`} style={{ width, height, borderRadius: radius }}>
      <svg className="lens-defs" width="0" height="0" aria-hidden="true">
        <filter id={filterId} x="0" y="0" width={W} height={H} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feImage href={map} x="0" y="0" width={W} height={H} preserveAspectRatio="none" result="map" />
          {/* No blur pass after the bend: it doubled the filter's cost on every scroll frame for a barely visible softening. */}
          <feDisplacementMap in="SourceGraphic" in2="map" scale={MARGIN * 1.9} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <div className="lens-stage" style={{ width: W, height: H, left: -MARGIN, top: -MARGIN, filter: `url(#${filterId})` }} aria-hidden="true" inert>
        <div ref={mirrorRef} className="lens-mirror">
          {mirror}
        </div>
      </div>
      <div className="lens-tint" aria-hidden="true" />
      <div className="lens-content">{children}</div>
    </div>
  )
}
