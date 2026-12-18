import { useState } from 'react'
import { useInstall } from '../hooks/useInstall'

export function InstallButton() {
  const { available, ios, canPrompt, install } = useInstall()
  const [guide, setGuide] = useState(false)
  if (!available) return null

  const onClick = () => (canPrompt ? void install() : ios && setGuide(true))

  return (
    <>
      <button className="setting-row install" onClick={onClick}>
        <span>Instalar app</span>
        <b>↓</b>
      </button>
      {guide && (
        <div className="install-guide" onClick={() => setGuide(false)}>
          <div className="install-card" onClick={(e) => e.stopPropagation()}>
            <h3>Instalar Ember</h3>
            <ol>
              <li>Toca <b>Compartir</b> (□↑) en Safari</li>
              <li>Elige <b>Añadir a pantalla de inicio</b></li>
              <li>Toca <b>Añadir</b></li>
            </ol>
            <button onClick={() => setGuide(false)}>Entendido</button>
          </div>
        </div>
      )}
    </>
  )
}
