/** Lines shown (one every `CONTEMPLATION_PHRASE_SECONDS`) while contemplating the fire. */
export const CONTEMPLATION_PHRASE_SECONDS = 10

export const CONTEMPLATION_PHRASES = [
  // calma
  'Respira. Aquí estás bien',
  'Este momento es suficiente',
  'Nada que lograr por ahora',
  'Deja que el fuego marque el ritmo',
  'No hay prisa',
  'Escucha el crepitar de las llamas',
  'Suelta los hombros',
  'Deja que el cuerpo se afloje',
  'Respira lento, sin apuro',
  'Todo está en calma',
  // soltar
  'Deja el día afuera, junto a la noche',
  'Lo que pesa, el fuego lo derrite',
  'Suelta lo que no puedes controlar',
  'Los pensamientos pasan como humo',
  'Mañana será mañana',
  'Cada exhalación te alivia un poco',
  'No tienes que resolverlo todo hoy',
  'Descansa de ti mismo un rato',
  'Nadie te espera, nada te persigue',
  'Deja que la mente se aquiete',
  // fuego
  'Mira cómo bailan las llamas',
  'Cada chispa tiene su propio camino',
  'El fuego no tiene prisa y aun así calienta',
  'Las brasas guardan el calor para ti',
  'Una luz pequeña basta en la oscuridad',
  'Siente el calor en tu piel',
  'Las llamas cambian y nunca cansan',
  'La noche es más suave con fuego',
  // paz interior
  'La calma ya vive en ti',
  'Tu paz es tuya',
  'Sé amable contigo mismo',
  'Eres suficiente tal como eres',
  'Confía en el silencio',
  'Lo simple también es hermoso',
  'Mereces este descanso',
  'Está bien no hacer nada',
  // gratitud
  'Agradece este momento de calma',
  'Agradece el calor que te acompaña',
  'Un pequeño fuego, un gran descanso',
  'Qué bueno tener un rincón tranquilo',
  'Hay belleza en lo sencillo',
  'Disfruta cada respiración',
  // cuerpo
  'Siente el peso de tu cuerpo apoyado',
  'Relaja la mandíbula y la frente',
  'Inhala calma, exhala tensión',
  'Deja que los ojos descansen en la luz',
  'El silencio también acompaña',
  'Quédate un momento más, no hay apuro',
  'Todo lo que necesitas está aquí',
  'Quédate. El fuego te cuida',
] as const

/** Deterministic phrase for a contemplation: changes every step, never repeats back to back. */
export function contemplationPhrase(startMs: number, nowMs: number): string {
  const n = CONTEMPLATION_PHRASES.length
  const step = Math.max(0, Math.floor((nowMs - startMs) / (CONTEMPLATION_PHRASE_SECONDS * 1000)))
  const seed = Math.floor(startMs / 1000) % n
  return CONTEMPLATION_PHRASES[(seed + step * 7) % n] // 7 is coprime with 50
}

export type BreathPhase = { label: string; seconds: number; scale: number }
export type BreathPattern = { id: string; name: string; phases: readonly BreathPhase[] }

const IN = 'Inhala', HOLD = 'Sostén', OUT = 'Exhala'
export const BREATH_PATTERNS: readonly BreathPattern[] = [
  { id: '478', name: '4-7-8', phases: [
    { label: IN, seconds: 4, scale: 1 },
    { label: HOLD, seconds: 7, scale: 1 },
    { label: OUT, seconds: 8, scale: 0.45 },
  ] },
  { id: '44', name: '4-4', phases: [
    { label: IN, seconds: 4, scale: 1 },
    { label: OUT, seconds: 4, scale: 0.45 },
  ] },
]

/** Phase index + seconds into it for elapsed time within a looping pattern. */
export function breathPhaseAt(p: BreathPattern, elapsedMs: number): { index: number; into: number } {
  const total = p.phases.reduce((a, x) => a + x.seconds, 0) * 1000
  let t = ((elapsedMs % total) + total) % total
  for (let i = 0; i < p.phases.length; i++) {
    const d = p.phases[i].seconds * 1000
    if (t < d) return { index: i, into: t / 1000 }
    t -= d
  }
  return { index: 0, into: 0 }
}
