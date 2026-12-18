import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// TEMP debug (iOS viewport): remove once fixed
{
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)'
  document.body.appendChild(probe)
  const box = document.createElement('div')
  box.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:4px;z-index:99;font:10px monospace;color:#0f0;background:rgba(0,0,0,.7);padding:2px 6px;pointer-events:none;white-space:pre'
  document.body.appendChild(box)
  const upd = () => {
    const cs = getComputedStyle(probe)
    const app = document.querySelector('.app')?.getBoundingClientRect()
    box.textContent = `inner ${innerWidth}x${innerHeight} screen ${screen.width}x${screen.height}\nvv ${Math.round(visualViewport?.height ?? 0)} safe ${cs.paddingTop}/${cs.paddingBottom}\napp ${Math.round(app?.top ?? 0)}..${Math.round(app?.bottom ?? 0)} sa=${(navigator as Navigator & { standalone?: boolean }).standalone}`
  }
  setInterval(upd, 700)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
