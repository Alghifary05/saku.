import { RefreshCw } from 'lucide-react'
import { useEffect } from 'react'
import { Flag } from './Flag'
import { rateIn, refreshRates, useRates, type RateCode } from '../rates'
import { useStore } from '../store'

const NAME: Record<RateCode, string> = { USD: 'US dollar', EUR: 'Euro', IDR: 'Rupiah' }
const ORDER: RateCode[] = ['USD', 'EUR', 'IDR']

const updatedFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

function formatRate(v: number, main: RateCode) {
  if (main === 'IDR') return `Rp${new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)}`
  const sym = main === 'USD' ? '$' : '€'
  return `${sym}${new Intl.NumberFormat(main === 'EUR' ? 'de-DE' : 'en-US', { minimumFractionDigits: v < 1 ? 4 : 2, maximumFractionDigits: v < 1 ? 4 : 2 }).format(v)}`
}

/** Exchange rates under the Report: each other currency, priced in the main (display) currency. */
export function RatesCard() {
  const { settings } = useStore()
  const { rates, status } = useRates()
  useEffect(() => {
    refreshRates()
  }, [])
  const main = settings.displayCurrency as RateCode
  const rows = ORDER.filter((c) => c !== main)

  return (
    <section className="rates" aria-labelledby="rates-title">
      <div className="report-head">
        <h2 id="rates-title" className="report-title">
          Exchange rates
        </h2>
        <button
          type="button"
          className="glass-btn rates-refresh"
          onClick={() => refreshRates(true)}
          disabled={status === 'loading'}
          data-spin={status === 'loading' || undefined}
          aria-label="Refresh rates"
        >
          <RefreshCw size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="card rates-card">
        <div className="rates-row rates-headrow">
          <span>Currency</span>
          <span>Rate in {main === 'IDR' ? 'Rupiah' : main === 'EUR' ? 'euros' : 'US dollars'}</span>
        </div>
        {rates ? (
          rows.map((c) => {
            // A single rupiah is worth too little to read in dollars, so show 1.000 rupiah instead.
            const unit = c === 'IDR' ? 1000 : 1
            return (
              <div className="rates-row" key={c}>
                <span className="rates-cur">
                  <span className="rates-flag" aria-hidden="true">
                    <Flag code={c} />
                  </span>
                  <span>
                    <span className="rates-code">{unit > 1 ? `${new Intl.NumberFormat('id-ID').format(unit)} ${c}` : c}</span>
                    <span className="rates-name">{NAME[c]}</span>
                  </span>
                </span>
                <span className="rates-value">{formatRate(rateIn(rates, c, main, unit), main)}</span>
              </div>
            )
          })
        ) : (
          <p className="card-empty">{status === 'error' ? "Couldn't load rates. Check your connection." : 'Loading rates…'}</p>
        )}
        {rates && (
          <p className="rates-foot">
            Market rate, updated {updatedFmt.format(rates.updatedAt)}
            {status === 'error' && ' · offline'}
            <br />
            Banks buy and sell a little either side of it.{' '}
            <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">
              Rates by Exchange Rate API
            </a>
          </p>
        )}
      </div>
    </section>
  )
}
