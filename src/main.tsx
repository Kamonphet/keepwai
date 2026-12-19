import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { ConfirmHost } from './components/ConfirmHost'
import { AccountRoot } from './sync/account'
import { startDayTheme } from './lib/dayTheme'

// Before the first render, so the app never flashes the default colour.
startDayTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AccountRoot>
      <App />
    </AccountRoot>
    <ConfirmHost />
  </StrictMode>,
)

// Only the production build gets a service worker; in dev it would serve stale modules.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
