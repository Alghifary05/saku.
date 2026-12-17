import { Check, Copy, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { APP_ICONS, iconSrc, isInstalled, setAppIcon, useAppIcon, type AppIconId } from '../appIcon'

function Tile({ id, label, chosen }: { id: AppIconId; label: string; chosen: boolean }) {
  return (
    <button type="button" className="icon-tile" role="radio" aria-checked={chosen} onClick={() => setAppIcon(id)}>
      <span className="icon-tile-img">
        <img src={iconSrc(id)} alt="" width={64} height={64} />
        {chosen && (
          <span className="icon-tile-check" aria-hidden="true">
            <Check size={14} strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="icon-tile-label">{label}</span>
    </button>
  )
}

/** Settings > App icon: pick the icon the phone uses when Saku is added to the Home Screen. */
export function AppIconPage() {
  const icon = useAppIcon()
  const installed = isInstalled()
  const [copied, setCopied] = useState(false)
  const link = `${location.origin}${location.pathname}?icon=${icon}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard blocked; the link is still shown below */
    }
  }

  return (
    <div className="form push" data-dir="forward" key="icon">
      <div className="icon-groups" role="radiogroup" aria-label="App icon">
        <div className="icon-group">
          <h3 className="section-title">Original</h3>
          <div className="icon-grid">
            <Tile id="original" label="Saku" chosen={icon === 'original'} />
          </div>
        </div>
        {APP_ICONS.map((g) => (
          <div className="icon-group" key={g.group}>
            <h3 className="section-title">{g.group}</h3>
            <div className="icon-grid">
              {g.icons.map((i) => (
                <Tile key={i.id} id={i.id} label={i.label} chosen={icon === i.id} />
              ))}
            </div>
          </div>
        ))}
      </div>

      <h3 className="section-title">Put it on your Home Screen</h3>
      {installed ? (
        <>
          <ol className="steps">
            <li>Open Saku in Safari (or Chrome on Android) with the button below.</li>
            <li>Tap Share, then Add to Home Screen.</li>
            <li>Remove the old Saku from your Home Screen.</li>
            <li>On iPhone the new Saku starts empty, so connect your Google Sheet again in Settings.</li>
          </ol>
          <div className="icon-actions">
            <a className="pill-btn" href={link} target="_blank" rel="noopener">
              <ExternalLink size={16} aria-hidden="true" /> Open in browser
            </a>
            <button type="button" className="pill-btn" onClick={copy}>
              <Copy size={16} aria-hidden="true" /> {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
        </>
      ) : (
        <ol className="steps">
          <li>Tap Share, then Add to Home Screen. On Android, tap ⋮, then Add to Home screen.</li>
          <li>Already have Saku on your Home Screen? Remove the old one.</li>
        </ol>
      )}
      <p className="footnote">Phones read the icon only when Saku is added, so changing it here doesn't touch an icon that's already there.</p>
    </div>
  )
}
