import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { loadSettings } from './core/storage'
import './styles.css'

// Set the mode before the first paint so the page never flashes the wrong look.
document.documentElement.dataset.theme = loadSettings().theme

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
