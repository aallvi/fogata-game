import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// iOS standalone PWA: innerHeight/100vh can miss the status-bar band, leaving a strip at the bottom.
// Use the physical screen size instead (iOS keeps screen.width/height in portrait values).
const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
if (standalone) {
  const fit = () => {
    const portrait = window.innerHeight >= window.innerWidth
    const h = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height)
    document.documentElement.style.setProperty('--app-h', `${Math.max(h, window.innerHeight)}px`)
  }
  fit()
  window.addEventListener('resize', fit)
  window.addEventListener('orientationchange', () => setTimeout(fit, 150))
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
