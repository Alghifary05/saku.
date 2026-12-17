import { useState } from 'react'
import { connect, disconnect, getSyncConfig, parseConnectLink, syncNow, useSync } from '../sync'

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  return h < 24 ? `${h} h ago` : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(t)
}

/** Settings > Google Sheet: connect Saku to the Apps Script link that keeps its data in the Sheet. */
export function SheetSyncPage() {
  const sync = useSync()
  const [url, setUrl] = useState('')
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const connected = sync.state !== 'off'

  const submit = async () => {
    setBusy(true)
    setError(await connect(url, key))
    setBusy(false)
  }

  // Pasting the whole connect link from getConnectLink() fills in both the link and the key.
  const changeUrl = (text: string) => {
    const found = parseConnectLink(text)
    if (found) {
      setUrl(found.url)
      setKey(found.key)
    } else setUrl(text)
  }

  if (connected) {
    return (
      <div className="form push" data-dir="forward" key="sheet">
        <div className="field-group">
          <div className="field">
            <span className="field-label">Status</span>
            <span className="field-value">
              {sync.state === 'syncing' ? 'Syncing…' : sync.state === 'error' ? 'Couldn’t sync' : sync.lastSync ? `Synced ${ago(sync.lastSync)}` : 'Waiting'}
            </span>
          </div>
          <div className="field">
            <span className="field-label">Script</span>
            <span className="field-value sync-url">{getSyncConfig()?.url.replace(/^https:\/\//, '')}</span>
          </div>
        </div>
        {sync.error && <p className="footnote sync-error">{sync.error}</p>}
        <p className="footnote">Saku syncs each time you open it and a moment after every change. Purchases from the email check arrive in Transactions with an Imported tag.</p>
        <button type="button" className="btn-prominent" onClick={() => void syncNow()} disabled={sync.state === 'syncing'}>
          Sync now
        </button>
        <button type="button" className="btn-plain sync-disconnect" onClick={disconnect}>
          Disconnect
        </button>
      </div>
    )
  }

  return (
    <div className="form push" data-dir="forward" key="sheet">
      <p className="footnote">Keep Saku’s data in your own Google Sheet. Paste the connect link from the Sheet’s Apps Script (run getConnectLink), or the web app link and key separately.</p>
      <div className="field-group">
        <label className="field">
          <span className="field-label">Link</span>
          <input type="url" placeholder="Connect link or https://script.google.com/…/exec" value={url} onChange={(e) => changeUrl(e.target.value)} autoCapitalize="off" autoCorrect="off" />
        </label>
        <label className="field">
          <span className="field-label">Key</span>
          <input type="text" placeholder="From setup()" value={key} onChange={(e) => setKey(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        </label>
      </div>
      {(error ?? sync.error) && <p className="footnote sync-error">{error ?? sync.error}</p>}
      <button type="button" className="btn-prominent" onClick={submit} disabled={busy || !url || !key}>
        {busy ? 'Connecting…' : 'Connect'}
      </button>
    </div>
  )
}
