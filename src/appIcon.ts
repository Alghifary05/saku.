import { useSyncExternalStore } from 'react'

/** Home Screen icon choices. The phone reads the icon when Saku is added to the Home Screen. */
export type AppIconId = 'original' | `${'logo' | 'word'}-${'light' | 'dark' | 'black' | 'white'}`

export const APP_ICONS: { group: string; icons: { id: AppIconId; label: string }[] }[] = [
  { group: 'Pocket', icons: (['light', 'dark', 'black', 'white'] as const).map((v) => ({ id: `logo-${v}` as AppIconId, label: v[0].toUpperCase() + v.slice(1) })) },
  { group: 'saku.', icons: (['light', 'dark', 'black', 'white'] as const).map((v) => ({ id: `word-${v}` as AppIconId, label: v[0].toUpperCase() + v.slice(1) })) },
]

const KEY = 'saku:icon'
const valid = (id: string | null): id is AppIconId => id === 'original' || APP_ICONS.some((g) => g.icons.some((i) => i.id === id))

export const iconSrc = (id: AppIconId, size: 180 | 192 | 512 = 180) =>
  id === 'original' ? (size === 180 ? './apple-touch-icon.png' : `./icon-${size}.png`) : `./icons/${id}-${size}.png`

let current: AppIconId = (() => {
  // A link like …/saku./?icon=logo-black picks the icon before Add to Home Screen.
  const fromUrl = new URLSearchParams(location.search).get('icon')
  if (valid(fromUrl)) {
    localStorage.setItem(KEY, fromUrl)
    history.replaceState(null, '', location.pathname + location.hash)
    return fromUrl
  }
  const saved = localStorage.getItem(KEY)
  return valid(saved) ? saved : 'original'
})()
const listeners = new Set<() => void>()

const setLink = (rel: string, href: string) => {
  let el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
  if (!el) {
    el = document.createElement('link')
    el.rel = rel
    document.head.appendChild(el)
  }
  el.href = href
}

/** Points the page's icon links at the chosen icon, so Add to Home Screen uses it. */
export function applyAppIcon() {
  setLink('apple-touch-icon', iconSrc(current))
  if (current === 'original') return
  // Android reads the icon from the manifest; swap in the one made for this icon.
  setLink('manifest', `./manifests/${current}.webmanifest`)
}

export function setAppIcon(id: AppIconId) {
  current = id
  localStorage.setItem(KEY, id)
  if (id === 'original') {
    const m = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
    if (m) m.href = './manifest.webmanifest'
  }
  applyAppIcon()
  listeners.forEach((l) => l())
}

export const useAppIcon = () =>
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => current,
  )

/** True when Saku runs from the Home Screen rather than in the browser. */
export const isInstalled = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
