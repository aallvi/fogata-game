import { HINTS, TUTORIAL_LOGIN, TUTORIAL_ORDER, TUTORIAL_TEXT } from '../game/config/tutorial.config'
import { supabase } from '../services/cloud/supabase'
import { useCloudStore } from '../store/cloudStore'
import { useTutorialStore } from '../store/tutorialStore'

/** Guided first steps, then one-time tips. Never blocks the game: the button to use glows (`.tut-*` in index.css). */
export function Tutorial() {
  const { step, hint, replay, next, skip, dismissHint } = useTutorialStore()

  const guest = useCloudStore((s) => !s.user) && supabase !== null

  if (step) {
    const { title, text } = TUTORIAL_TEXT[step]
    const last = step === 'end'
    return (
      <section className="tutorial" aria-label="Tutorial">
        <div key={step} role="status">
          <b>{title}</b>
          <p>{text}</p>
          {last && guest && <p className="tutorial-login">{TUTORIAL_LOGIN}</p>}
        </div>
        <footer>
          <span className="tutorial-dots" aria-hidden="true">
            {TUTORIAL_ORDER.map((s) => <i key={s} className={s === step ? 'on' : ''} />)}
          </span>
          {!last && <button onClick={skip}>Saltar</button>}
          {(last || replay) && <button className="main" onClick={next}>{last ? 'Entendido' : 'Siguiente'}</button>}
        </footer>
      </section>
    )
  }

  const tip = HINTS.find((h) => h.id === hint)
  if (!tip) return null
  return (
    <section className="tutorial" aria-label="Consejo">
      <div key={tip.id} role="status">
        <b>{tip.title}</b>
        <p>{tip.text}</p>
      </div>
      <footer><button className="main" onClick={dismissHint}>Entendido</button></footer>
    </section>
  )
}
