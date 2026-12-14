import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { loadSettings } from './core/storage'
import { themeInfo } from './core/types'
import './styles.css'

// Set the mode before the first paint so the page never flashes the wrong look.
const startTheme = themeInfo(loadSettings().theme)
document.documentElement.dataset.theme = startTheme.family
document.documentElement.dataset.skin = startTheme.id

function loadAgain() {
  location.replace(location.pathname + '?fresh=' + Date.now() + location.hash)
}

// If something breaks while drawing, show a plain message instead of a blank page.
class StartGuard extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  componentDidCatch(error: unknown) {
    console.error('Wheel Meal stopped drawing', error)
  }
  render() {
    if (!this.state.broken) return this.props.children
    return (
      <div className="start-broken" role="alert">
        <p>Wheel Meal ran into a problem and stopped.</p>
        <button type="button" onClick={loadAgain}>
          Load again
        </button>
      </div>
    )
  }
}

const root = document.getElementById('root')
// Without the root the page arrived incomplete; the guard in index.html loads a fresh copy.
if (root) {
  createRoot(root).render(
    <StrictMode>
      <StartGuard>
        <App />
      </StartGuard>
    </StrictMode>,
  )
  // Tidy the address after a fresh load, and let the next blank page try a fresh copy again.
  if (/[?&]fresh=/.test(location.search)) {
    history.replaceState(history.state, '', location.pathname + location.hash)
  }
  window.setTimeout(() => {
    try {
      sessionStorage.removeItem('wheel-meal-fresh-load')
    } catch {
      // Storage can be off; nothing to tidy then.
    }
  }, 6000)
}
