import '@fontsource-variable/inter'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { refreshRates } from './rates'
import { startSync } from './sync'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Each time Saku opens: fresh exchange rates and a sync with the Google Sheet.
void refreshRates()
startSync()
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') void refreshRates()
})
