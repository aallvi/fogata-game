import { signIn, signOut } from '../services/cloud/sync'
import { supabase } from '../services/cloud/supabase'
import { useCloudStore } from '../store/cloudStore'

const STATUS = { idle: '', syncing: 'Sincronizando…', synced: 'Progreso sincronizado', error: 'Sin sincronizar, se reintentará' }

export function Account() {
  const user = useCloudStore((s) => s.user)
  const online = useCloudStore((s) => s.online)
  const status = useCloudStore((s) => s.status)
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
        </>
      ) : (
        <button className="setting-row" onClick={() => void signIn()} disabled={!online}>
          <span>Entrar con Google</span>
          <b>→</b>
        </button>
      )}
      <div className="account-status" role="status">
        {!online ? 'Sin conexión: se guarda en este dispositivo' : user ? STATUS[status] : 'Guarda tu progreso en la nube'}
      </div>
    </>
  )
}
