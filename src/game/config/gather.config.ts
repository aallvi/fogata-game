/** Flavor lines shown (one every `GATHER_PHRASE_SECONDS`) while gathering. */
export const GATHER_PHRASE_SECONDS = 3

export const GATHER_PHRASES = [
  'Buscando ramas…',
  'No veo nada por acá…',
  'Quizás detrás de esta roca…',
  'Está muy fría la noche…',
  'Escucho algo entre los arbustos…',
  'Esta rama está muy húmeda…',
  'Creo que vi algo brillar…',
  'Qué silencio hay en el bosque…',
  'Tanteando entre las hojas…',
  'Más allá de los pinos quizás…',
  'Hay huellas por aquí…',
  'Un búho me observa…',
  'Se me están congelando los dedos…',
  'Esto parece un buen tronco…',
  'Mejor reviso junto al arroyo…',
  'El suelo cruje bajo mis botas…',
  'Huele a tierra mojada…',
  'Una luciérnaga me guía un momento…',
  'Me parece oír un río cerca…',
  'Las estrellas se ven enormes hoy…',
  'Esa sombra era solo un tronco caído…',
  'Cuidado con las raíces…',
  'Ojalá encuentre algo seco…',
  'El viento mueve las copas de los árboles…',
  'Juraría que algo se movió…',
  'Pisé un charco, qué lindo…',
  'Un poco más adentro, nomás…',
  'Esta ramita servirá de yesca…',
  'Se oye un grillo a lo lejos…',
  'Mi aliento se ve en el aire…',
  'Tengo que volver antes de que se apague…',
  'Qué espesa está la niebla…',
  'Hay musgo por todos lados…',
  'Revisando bajo los helechos…',
  'Eso parecía leña, pero no…',
  'Una lechuza canta entre los pinos…',
  'La luna ilumina un pequeño claro…',
  'Este tronco pesa un montón…',
  'Me llega olor a resina…',
  'Algo crujió detrás de mí…',
  'Sigo el rastro de ramas caídas…',
  'Qué oscuro está este rincón…',
  'Ya casi, siento que ya casi…',
  'Un zorro me mira y se va…',
  'El bosque respira despacito…',
  'Busco algo que no esté mojado…',
  'Me abrigo bien y sigo buscando…',
  'Escarbando entre la hojarasca…',
  'La fogata me espera, apurémonos…',
  'Qué paz se siente acá afuera…',
] as const

/** Deterministic phrase for a gathering run: changes every step, never repeats back to back. */
export function gatherPhrase(startMs: number, nowMs: number): string {
  const n = GATHER_PHRASES.length
  const step = Math.max(0, Math.floor((nowMs - startMs) / (GATHER_PHRASE_SECONDS * 1000)))
  const seed = Math.floor(startMs / 1000) % n
  return GATHER_PHRASES[(seed + step * 7) % n] // 7 is coprime with 50
}
