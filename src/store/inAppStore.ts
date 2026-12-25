import { create } from 'zustand'
import { IN_APP } from '../services/inApp'

/** Notice to leave a social app's browser: shown on entry, and again when trying to sign in. */
export const useInAppStore = create<{ open: boolean }>(() => ({ open: IN_APP }))
