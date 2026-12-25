import { create } from 'zustand'

export interface CloudUser { id: string; name: string }

interface CloudStore {
  user: CloudUser | null
  online: boolean
  status: 'idle' | 'syncing' | 'synced' | 'error'
}

/** Account + sync status, UI only (written by services/cloud/sync). */
export const useCloudStore = create<CloudStore>(() => ({
  user: null,
  online: navigator.onLine,
  status: 'idle',
}))
