export type TutorialStep = 'ignite' | 'feed' | 'gather' | 'end'
export type HintId = 'burn' | 'contemplate' | 'scenes' | 'shop'

export const TUTORIAL_ORDER: readonly TutorialStep[] = ['ignite', 'feed', 'gather', 'end']

export const TUTORIAL_TEXT: Record<TutorialStep, { title: string; text: string }> = {
  ignite: { title: 'Hace frío esta noche…', text: 'Toca «Encender fogata» para empezar.' },
  feed: { title: 'Aliméntala', text: 'Se apaga si se queda sin leña. Abre tu bolsa y echa una rama o un tronco.' },
  gather: { title: 'Busca más leña', text: 'Abre las acciones y toca «Recolectar», o desliza hacia arriba. Gasta energía ⚡ y no siempre hay suerte.' },
  end: { title: 'La fogata es tuya', text: 'Mientras tenga leña seguirá ardiendo aunque cierres el juego, y te dará recompensas. Vuelve a cuidarla.' },
}

/** Added to the last step for players without a session. */
export const TUTORIAL_LOGIN = 'Recuerda iniciar sesión en Configuración (arriba a la derecha) para que tu partida quede guardada.'

/** One-time tips shown when they become relevant, in priority order. */
export const HINTS: readonly { id: HintId; title: string; text: string }[] = [
  { id: 'burn', title: 'Cuidado, quema', text: 'El fuego está cerca de tu límite. Si echas lo que sale en rojo en la bolsa, pierdes el ítem y energía. Al subir de nivel controlas más fuego.' },
  { id: 'contemplate', title: 'Te queda poca energía', text: 'Contempla el fuego para recuperarla más rápido: está en acciones, o desliza hacia abajo.' },
  { id: 'scenes', title: 'Nuevo escenario', text: 'Desliza hacia la derecha para visitarlo. Cada nivel abre otro.' },
  { id: 'shop', title: 'Tienes Ember', text: 'Es la moneda del juego. Úsala en la tienda, arriba, para cambiar el aspecto de tu fogata.' },
]

/** Energy fraction under which the contemplation tip appears. */
export const LOW_ENERGY = 0.25
