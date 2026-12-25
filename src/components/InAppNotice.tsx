import { useState } from 'react'
import { isIOS } from '../hooks/useInstall'
import { useInAppStore } from '../store/inAppStore'

export function InAppNotice() {
  const open = useInAppStore((s) => s.open)
  const [copy, setCopy] = useState<'idle' | 'done' | 'failed'>('idle')
  if (!open) return null

  const browser = isIOS() ? 'Safari' : 'Chrome'
  // keeps ?utm_source=... so the visit still counts for the same link
  const link = location.origin + location.pathname + location.search
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopy('done')
    } catch {
      setCopy('failed')
    }
  }

  return (
    <div className="install-guide">
      <div className="install-card in-app" role="dialog" aria-label={`Abrir en ${browser}`}>
        <h3>Ábrelo en {browser} para guardar tu partida</h3>
        <p>Aquí no se puede entrar con Google, y lo que avances no pasará a {browser}.</p>
        <ol>
          <li>Toca el menú <b>⋯</b> o <b>compartir</b> de esta app</li>
          <li>Elige <b>Abrir en el navegador</b></li>
        </ol>
        <p>¿No aparece? Copia el link y pégalo en {browser}.</p>
        {copy === 'failed' && <p className="in-app-link">{link}</p>}
        <button onClick={() => void onCopy()}>{copy === 'done' ? 'Link copiado ✓' : copy === 'failed' ? 'Mantén presionado el link para copiarlo' : 'Copiar link'}</button>
        <button className="plain" onClick={() => useInAppStore.setState({ open: false })}>Seguir aquí</button>
      </div>
    </div>
  )
}
