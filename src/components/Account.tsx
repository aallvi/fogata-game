import { useState } from 'react'
import { deleteAccount, signIn, signOut } from '../services/cloud/sync'
import { IN_APP } from '../services/inApp'
import { supabase } from '../services/cloud/supabase'
import { useCloudStore } from '../store/cloudStore'
import { useInAppStore } from '../store/inAppStore'

const STATUS = { idle: '', syncing: 'Sincronizando…', synced: 'Progreso sincronizado', error: 'Sin sincronizar, se reintentará' }

export function Account() {
  const user = useCloudStore((s) => s.user)
  const online = useCloudStore((s) => s.online)
  const status = useCloudStore((s) => s.status)
  const [confirming, setConfirming] = useState(false)
  if (!supabase) return null

  return (
    <>
      <h3>Cuenta</h3>
      {user ? (
        <>
          <div className="account-name">{user.name}</div>
          <button className="setting-row" onClick={() => void signOut()} disabled={!online}>
            <span>Cerrar sesión</span>
          </button>
          {confirming ? (
            <div className="account-confirm" role="alertdialog" aria-label="Eliminar cuenta">
              <p>Se borran tu cuenta y la partida en la nube. No se puede deshacer. La partida de este dispositivo se conserva.</p>
              <button onClick={() => setConfirming(false)}>Cancelar</button>
              <button className="danger" onClick={() => { setConfirming(false); void deleteAccount() }} disabled={!online}>Eliminar</button>
            </div>
          ) : (
            <button className="setting-row" onClick={() => setConfirming(true)} disabled={!online}>
              <span>Eliminar cuenta</span>
            </button>
          )}
        </>
      ) : (
        <button className="setting-row" onClick={() => (IN_APP ? useInAppStore.setState({ open: true }) : void signIn())} disabled={!online}>
          <span>Entrar con Google</span>
          <b>→</b>
        </button>
      )}
      <div className="account-status" role="status">
        {!online ? 'Sin conexión: se guarda en este dispositivo' : user ? STATUS[status] : 'Guarda tu progreso'}
      </div>
    </>
  )
}
