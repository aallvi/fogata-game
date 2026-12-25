import { create } from 'zustand'
import type { HintId } from '../game/config/tutorial.config'
import { advanceTutorial, createTutorial, isNewGame, nextHint, nextStep, parseTutorial, type TutorialState } from '../game/engine/Tutorial'
import { isHydrating, useGameStore } from './gameStore'

const KEY = 'ember:tutorial:v1'

function load(): TutorialState {
  const g = useGameStore.getState()
  try {
    return parseTutorial(JSON.parse(localStorage.getItem(KEY) ?? 'null'), g)
  } catch {
    return createTutorial(g)
  }
}

interface TutorialStore extends TutorialState {
  /** tip on screen; stays until dismissed even if it stops being relevant */
  hint: HintId | null
  /** started from Settings: steps can also be advanced by hand (the action may not be possible now) */
  replay: boolean
  next: () => void
  skip: () => void
  dismissHint: () => void
  restart: () => void
}

/** Tutorial progress: per device, not part of the game save. */
export const useTutorialStore = create<TutorialStore>((set, get) => ({
  ...load(),
  hint: null,
  replay: false,
  next: () => {
    const { step } = get()
    if (step) set({ step: nextStep(step) })
  },
  skip: () => set({ step: null }),
  dismissHint: () => {
    const { hint, seen } = get()
    if (hint) set({ hint: null, seen: [...seen, hint] })
  },
  restart: () => set({ step: useGameStore.getState().fire.isBurning ? 'feed' : 'ignite', seen: [], hint: null, replay: true }),
}))

const persist = ({ step, seen }: TutorialState) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ step, seen }))
  } catch {
    // ignore
  }
}
persist(useTutorialStore.getState())
useTutorialStore.subscribe((s, prev) => {
  if (s.step !== prev.step || s.seen !== prev.seen) persist(s)
})

useGameStore.subscribe((g, prev) => {
  const t = useTutorialStore.getState()
  if (isHydrating()) {
    // a returning player signed in on a new device: they already know how to play
    if (t.step && !t.replay && !isNewGame(g) && g.experience !== prev.experience) useTutorialStore.setState(createTutorial(g))
    return
  }
  if (t.step) {
    const step = advanceTutorial(t.step, prev, g)
    if (step !== t.step) useTutorialStore.setState({ step })
  } else if (!t.hint) {
    const hint = nextHint(g, t.seen)
    if (hint) useTutorialStore.setState({ hint })
  }
})
