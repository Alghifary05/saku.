import type { RateCode } from '../rates'

/** Round flags drawn as SVG, so they look the same everywhere (Windows has no flag emoji). */
export function Flag({ code }: { code: RateCode }) {
  if (code === 'IDR') {
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="16" fill="#E70011" />
        <rect y="16" width="32" height="16" fill="#FFFFFF" />
      </svg>
    )
  }
  if (code === 'EUR') {
    const stars = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2
      return <circle key={i} cx={16 + 8 * Math.cos(a)} cy={16 + 8 * Math.sin(a)} r="1.3" fill="#FFCC00" />
    })
    return (
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" fill="#003399" />
        {stars}
      </svg>
    )
  }
  // US: 13 stripes and a blue canton with a few stars, simplified to read at 32px.
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" fill="#FFFFFF" />
      {Array.from({ length: 7 }, (_, i) => (
        <rect key={i} y={(i * 2 * 32) / 13} width="32" height={32 / 13} fill="#B22234" />
      ))}
      <rect width="15" height={(7 * 32) / 13} fill="#3C3B6E" />
      {[
        [3, 3], [7.5, 3], [12, 3],
        [5.2, 7], [9.8, 7],
        [3, 11], [7.5, 11], [12, 11],
        [5.2, 15], [9.8, 15],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1" fill="#FFFFFF" />
      ))}
    </svg>
  )
}
