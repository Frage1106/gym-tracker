import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { App } from './App'
import { isDemo } from './db/schema'
import './index.css'

if (import.meta.env.DEV && isDemo) {
  const { seedDemo } = await import('./demo')
  await seedDemo()
}
// Bittet den Browser, die Daten bei Speicherknappheit nicht zu verwerfen.
void navigator.storage?.persist?.()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
