# SPEC 01 — Acciones por swipe vertical (estilo TikTok)

**Estado:** implementado
**Depende de:** ninguna
**Fecha:** 2026-12-15
**Objetivo:** Deslizar hacia abajo inicia "contemplar" y hacia arriba inicia "recolectar" (y arriba sale de contemplar), sin mover la escena, manteniendo los botones actuales.

## Alcance

**Dentro:**
- Detector de gesto vertical (pointer events) sobre la escena.
- Swipe abajo → `contemplate()`; swipe arriba → `gather()`; swipe arriba durante contemplación → `endContemplation()`.
- La escena no se mueve durante el gesto: la acción se dispara al soltar, sin arrastre ni animación.
- Si la acción no es posible: aviso breve con el motivo (float), sin cambio de estado.
- Umbrales en config (valores de balance/UX solo en `game/config`).
- Coexistir con la mano (swipe sobre el fuego) y el zoom por pinch/rueda.

**Fuera:**
- Eliminar o modificar los botones de la UI (se mantienen tal cual).
- Cambios en reglas del engine (costos, duración, energía).
- Swipes horizontales (cambio de escena, etc.), hint permanente en pantalla, haptics.
- Arrastre/seguimiento visual del dedo y animación de rebote (descartados tras la primera implementación).
- Cambios de persistencia / save.

## Modelo de datos

Sin datos nuevos en el estado de juego ni en el save. Solo config nueva:

`src/game/config/gesture.config.ts`
```ts
export const SWIPE = {
  minDistance: 80,       // px verticales para disparar
  minFlickDistance: 40,  // distancia mínima de un flick rápido
  minVelocity: 0.35,     // px/ms para que el flick dispare
  maxAngleDeg: 30,       // desviación máxima respecto de la vertical
  dragStart: 12,         // px de recorrido vertical antes de silenciar la mano
}
```
La lógica pura vive en `src/game/engine/Gesture.ts` (`classifySwipe`, `swipeAction`, `blockReason`).

## Plan de implementación

1. Crear `gesture.config.ts` con `SWIPE`.
2. Crear hook `useSwipeActions` (en `src/components/`) que escucha pointer events sobre el contenedor raíz y dispara las acciones del store. Reglas: ignora gestos con >1 puntero (pinch), ignora gestos que empiezan sobre botones/paneles de UI, clasifica como swipe solo si es mayormente vertical (`maxAngleDeg`) y supera `minDistance` o `minVelocity`.
3. Marcar el contenedor con `touch-action: none` (CSS) para evitar scroll/pull-to-refresh del navegador durante el gesto.
4. Resolver conflicto con la mano en `FireScene`: un swipe clasificado como acción (largo, vertical) no debe contar como "swipe sobre el fuego"; swipes cortos/lentos siguen interactuando con la mano como hoy. Exponer en `FireScene` un flag `handSuppressed` (vía `viewStore.swipeDragging`) para suprimir la mano mientras el recorrido vertical supera `dragStart`.
5. Conectar acciones: abajo → `contemplate()`, arriba → `gather()`, arriba en contemplación → `endContemplation()` (reiniciando el modo de respiración local al remontar `Contemplation` con `key`). Previamente validar posibilidad con las mismas condiciones del engine (`gatherEndsAt`, `contemplatingSince`, `energy` vs `ENERGY.*Cost`).
6. Feedback: si no es posible, float con motivo vía `notice()` del store (p. ej. "Sin energía", "Ya estás recolectando", "Ya estás contemplando"). Sin movimiento de la escena.
7. Tests Vitest para la lógica pura de clasificación del gesto (función extraída, sin DOM): vertical vs diagonal, umbral de distancia, flick rápido, multi-puntero ignorado.
8. Verificación manual en móvil (o emulación táctil) y `npm run lint && npm test && npm run build`.

## Criterios de aceptación

- [ ] Deslizar hacia arriba (≥80 px, vertical) con energía suficiente inicia recolección (`gatherEndsAt > 0`, energía −2).
- [ ] Deslizar hacia abajo con energía suficiente inicia contemplación (`contemplatingSince > 0`, energía −1).
- [ ] Durante contemplación, deslizar hacia arriba la termina y registra el resultado igual que el botón ✕.
- [ ] Sin energía, o ya recolectando/contemplando, el swipe muestra un aviso con el motivo; el estado no cambia.
- [ ] Durante el gesto la escena no se mueve.
- [ ] Un swipe diagonal (>30° de la vertical) o menor al umbral no dispara acción.
- [ ] Pinch de 2 dedos y rueda siguen haciendo zoom sin disparar acciones.
- [ ] Swipe corto/lento sobre el fuego sigue activando la mano como antes; un swipe de acción no la activa.
- [ ] Los botones de recolectar/contemplar siguen funcionando igual.
- [ ] No hay scroll ni pull-to-refresh del navegador durante el gesto en móvil.
- [ ] `npm run lint`, `npm test` y `npm run build` pasan; hay tests de la clasificación del gesto.

## Decisiones tomadas y descartadas

- **Solo swipe vertical largo** para evitar conflicto con la mano/zoom. Descartado: restringir a zona fuera del fuego (el fuego ocupa gran parte de la pantalla en móvil); descartado: reemplazar el swipe de mano (pierde interacción valorada).
- **Sin arrastre ni movimiento de escena** (cambio posterior pedido por el usuario). Descartado: arrastre con seguimiento y rebote (propuesto originalmente).
- **Direcciones invertidas** (cambio posterior pedido por el usuario): abajo = contemplar, arriba = recolectar. Descartado: abajo = recolectar, arriba = contemplar.
- **Aviso con motivo** cuando no es posible. Descartado: fallar en silencio (el usuario no sabe por qué).
- **Swipe arriba sale de contemplar**, opuesto al gesto de entrada (abajo); el botón ✕ se conserva. Alternativa no elegida: salir con el mismo gesto que entra.
- **Sin comprobación de fuego encendido**: el engine hoy permite recolectar/contemplar con fuego apagado; el swipe respeta las mismas reglas que los botones.
- Dirección: "abajo/arriba" se refiere al movimiento del dedo.
- Botones se mantienen por ahora (decisión explícita del usuario); su retiro sería otra spec.

## Riesgos

- Conflicto con listeners de pointer existentes en `FireScene` (mano y zoom): requiere coordinar para no disparar ambos.
- Paneles abiertos (inventario, ajustes, historial) cierran con `pointerdown` global; un swipe iniciado sobre ellos debe ignorarse.
- Sin feedback visual durante el gesto, el usuario solo percibe el resultado al soltar.
- Pull-to-refresh / scroll del navegador móvil si falta `touch-action: none`.
- En desktop, el mouse con drag vertical podría disparar acciones sin querer; considerar limitar a `pointerType` táctil/pen o aceptarlo.
