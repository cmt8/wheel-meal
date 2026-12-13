import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { loadSettings } from './core/storage'
import { themeInfo } from './core/types'
import './styles.css'

// Set the mode before the first paint so the page never flashes the wrong look.
const startTheme = themeInfo(loadSettings().theme)
document.documentElement.dataset.theme = startTheme.family
document.documentElement.dataset.skin = startTheme.id

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
