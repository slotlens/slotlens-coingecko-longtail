import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { loadDashboardWindow } from './api'
import { applyWalletWindows } from './wallets'
// Fonts are bundled from @fontsource (latin subset, weights the design uses),
// so the dashboard makes no request to a font CDN.
import '@fontsource/red-hat-display/latin-400.css'
import '@fontsource/red-hat-display/latin-600.css'
import '@fontsource/red-hat-display/latin-700.css'
import '@fontsource/commissioner/latin-400.css'
import '@fontsource/commissioner/latin-500.css'
import '@fontsource/commissioner/latin-600.css'
import '@fontsource/red-hat-mono/latin-400.css'
import '@fontsource/red-hat-mono/latin-500.css'
import '@fontsource/red-hat-mono/latin-600.css'
import './tokens.css'
import './styles.css'

// Fetch the live windows and download the app in parallel; the pages read
// DASHBOARD and the wallet windows when they render, so the app only renders
// once both are in. Keep it that way: a module-level read of DASHBOARD would
// see the built-in fallback window.
Promise.all([loadDashboardWindow().then(applyWalletWindows), import('./App')])
  .then(([, { default: App }]) => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    )
  })
