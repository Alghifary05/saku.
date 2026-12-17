import '@fontsource-variable/inter'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { applyAppIcon } from './appIcon'
import { refreshRates } from './rates'
import { connectFromAddress, startSync } from './sync'
import './styles.css'

applyAppIcon()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Each time Saku opens: fresh exchange rates and a sync with the Google Sheet.
// Opened from a connect link? Connect to that Sheet first.
void refreshRates()
void connectFromAddress().finally(startSync)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void refreshRates()
})
