/** Lines shown (one every `MEDITATION_PHRASE_SECONDS`) while meditating. */
export const MEDITATION_PHRASE_SECONDS = 10

export const MEDITATION_PHRASES = [
  // presencia
  'Respira. Estás aquí',
  'Este momento es suficiente',
  'Siente el aire entrar y salir',
  'Nada que lograr, nada que resolver',
  'Vuelve a tu respiración',
  'Aquí y ahora',
  'Observa sin juzgar',
  'Escucha el crepitar del fuego',
  'Suelta los hombros',
  'Deja que el cuerpo se afloje',
  // soltar
  'Fuera pensamientos negativos',
  'Deja ir lo que no puedes controlar',
  'Suelta el peso del día',
  'Los pensamientos pasan, tú permaneces',
  'No te aferres a lo que ya fue',
  'Cada exhalación libera tensión',
  'Lo que te preocupa mañana no existe hoy',
  'Déjalo flotar, como humo',
  'No tienes que tener todas las respuestas',
  'Suelta la prisa, nada te persigue',
  // impermanencia
  'Recuerda la impermanencia',
  'Todo cambia, incluso esto',
  'Las llamas nacen y se apagan, y está bien',
  'Nada dura, por eso es valioso',
  'Esta emoción también pasará',
  'Como el fuego, todo se transforma',
  'Cada instante es único',
  'Las nubes cruzan el cielo sin quedarse',
  // interior
  'La felicidad viene de adentro',
  'La calma ya vive en ti',
  'Tú eres el cielo, no la tormenta',
  'Tu paz no depende de nadie más',
  'Confía en tu silencio',
  'Lo que buscas ya está contigo',
  'Sé amable contigo mismo',
  'Eres suficiente tal como eres',
  // gratitud
  'Agradece este momento de calma',
  'Agradece el calor que te acompaña',
  'Agradece tu respiración',
  'Hay belleza en lo simple',
  'Agradece estar vivo hoy',
  'Un pequeño fuego, un gran descanso',
  // cuerpo y calma
  'Inhala calma, exhala tensión',
  'Siente el peso de tu cuerpo en el suelo',
  'Relaja la mandíbula y la frente',
  'Respira lento, sin prisa',
  'Siente el calor en tu piel',
  'Deja que la mente se aquiete',
  'El silencio también es un maestro',
  'Quédate un momento más, no hay apuro',
] as const

/** Deterministic phrase for a meditation: changes every step, never repeats back to back. */
export function meditationPhrase(startMs: number, nowMs: number): string {
  const n = MEDITATION_PHRASES.length
  const step = Math.max(0, Math.floor((nowMs - startMs) / (MEDITATION_PHRASE_SECONDS * 1000)))
  const seed = Math.floor(startMs / 1000) % n
  return MEDITATION_PHRASES[(seed + step * 7) % n] // 7 is coprime with 50
}
