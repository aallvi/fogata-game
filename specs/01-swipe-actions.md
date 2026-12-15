# SPEC 01 — Acciones por swipe vertical (estilo TikTok)

**Estado:** aprobado
**Depende de:** ninguna
**Fecha:** 2026-12-15
**Objetivo:** Deslizar hacia abajo inicia "recolectar" y hacia arriba inicia "contemplar" (y abajo sale de contemplar), con arrastre que sigue el dedo, manteniendo los botones actuales.

## Alcance

**Dentro:**
- Detector de gesto vertical (pointer events) sobre la escena.
- Swipe abajo → `gather()`; swipe arriba → `contemplate()`; swipe abajo durante contemplación → `endContemplation()`.
- Feedback de arrastre: la escena/capa sigue el dedo (con resistencia) y al soltar pasado el umbral dispara la acción con transición; si no, rebota.
- Si la acción no es posible: rebote + aviso breve con el motivo (float).
- Umbrales y animación en config (valores de balance/UX solo en `game/config`).
- Coexistir con la mano (swipe sobre el fuego) y el zoom por pinch/rueda.

**Fuera:**
- Eliminar o modificar los botones de la UI (se mantienen tal cual).
- Cambios en reglas del engine (costos, duración, energía).
- Swipes horizontales (cambio de escena, etc.), hint permanente en pantalla, haptics.
- Cambios de persistencia / save.

## Modelo de datos

Sin datos nuevos en el estado de juego ni en el save. Solo config nueva:

`src/game/config/gesture.config.ts`
```ts
export const SWIPE = {
  minDistance: 80,      // px verticales para disparar
  maxAngleDeg: 30,      // desviación máxima respecto de la vertical
  minVelocity: 0.35,    // px/ms alternativo: flick corto y rápido también dispara
  resistance: 0.5,      // factor de seguimiento del dedo durante el arrastre
  maxDrag: 140,         // px máx de desplazamiento visual
  settleMs: 220,        // duración de rebote / transición
}
```
(Nombres y valores son propuesta; ajustables en implementación.)

## Plan de implementación

1. Crear `gesture.config.ts` con `SWIPE`.
2. Crear hook `useSwipeActions` (en `src/components/` o `src/hooks/`) que escucha pointer events y expone `dragY` y callbacks `onSwipeDown` / `onSwipeUp`. Reglas: ignora gestos con >1 puntero (pinch), ignora gestos que empiezan sobre botones/paneles de UI, clasifica como swipe solo si es mayormente vertical (`maxAngleDeg`) y supera `minDistance` o `minVelocity`.
3. Marcar el contenedor con `touch-action: none` (CSS) para evitar scroll/pull-to-refresh del navegador durante el gesto.
4. Resolver conflicto con la mano en `FireScene`: un swipe clasificado como acción (largo, vertical) no debe contar como "swipe sobre el fuego"; swipes cortos/lentos siguen interactuando con la mano como hoy. Exponer en `FireScene` un modo/flag para suprimir la mano mientras `dragY` supera un umbral pequeño.
5. Conectar acciones: abajo → `gather()`, arriba → `contemplate()`, abajo en contemplación → `endContemplation()` (limpiando `breath` local como hace hoy el botón ✕). Previamente validar posibilidad con las mismas condiciones del engine (`gatherEndsAt`, `contemplatingSince`, `energy` vs `ENERGY.*Cost`) para decidir entre acción y rebote.
6. Feedback visual: aplicar `translateY(dragY)` al canvas/capa con resistencia; al disparar, transición de `settleMs`; si no es posible, rebote a 0 y float con motivo (p. ej. "Sin energía", "Ya estás recolectando", "Ya estás contemplando").
7. Tests Vitest para la lógica pura de clasificación del gesto (función extraída, sin DOM): vertical vs diagonal, umbral de distancia, flick rápido, multi-puntero ignorado.
8. Verificación manual en móvil (o emulación táctil) y `npm run lint && npm test && npm run build`.

## Criterios de aceptación

- [ ] Deslizar hacia abajo (≥80 px, vertical) con energía suficiente inicia recolección (`gatherEndsAt > 0`, energía −2).
- [ ] Deslizar hacia arriba con energía suficiente inicia contemplación (`contemplatingSince > 0`, energía −1).
- [ ] Durante contemplación, deslizar hacia abajo la termina y registra el resultado igual que el botón ✕.
- [ ] Sin energía, o ya recolectando/contemplando, el swipe rebota y muestra un aviso con el motivo; el estado no cambia.
- [ ] Mientras se arrastra, la escena sigue el dedo con resistencia y vuelve a 0 al soltar sin disparar.
- [ ] Un swipe diagonal (>30° de la vertical) o menor al umbral no dispara acción.
- [ ] Pinch de 2 dedos y rueda siguen haciendo zoom sin disparar acciones.
- [ ] Swipe corto/lento sobre el fuego sigue activando la mano como antes; un swipe de acción no la activa.
- [ ] Los botones de recolectar/contemplar siguen funcionando igual.
- [ ] No hay scroll ni pull-to-refresh del navegador durante el gesto en móvil.
- [ ] `npm run lint`, `npm test` y `npm run build` pasan; hay tests de la clasificación del gesto.

## Decisiones tomadas y descartadas

- **Solo swipe vertical largo** para evitar conflicto con la mano/zoom. Descartado: restringir a zona fuera del fuego (el fuego ocupa gran parte de la pantalla en móvil); descartado: reemplazar el swipe de mano (pierde interacción valorada).
- **Arrastre con seguimiento** para sensación TikTok. Descartado: disparo solo al soltar (se siente menos natural).
- **Rebote + mensaje** cuando no es posible. Descartado: rebote silencioso (el usuario no sabe por qué).
- **Swipe abajo sale de contemplar**, por simetría con el gesto de entrada; el botón ✕ se conserva.
- **Sin comprobación de fuego encendido**: el engine hoy permite recolectar/contemplar con fuego apagado; el swipe respeta las mismas reglas que los botones.
- Dirección: "abajo/arriba" se refiere al movimiento del dedo.
- Botones se mantienen por ahora (decisión explícita del usuario); su retiro sería otra spec.

## Riesgos

- Conflicto con listeners de pointer existentes en `FireScene` (mano y zoom): requiere coordinar para no disparar ambos.
- Paneles abiertos (inventario, ajustes, historial) cierran con `pointerdown` global; un swipe iniciado sobre ellos debe ignorarse.
- Pull-to-refresh / scroll del navegador móvil si falta `touch-action: none`.
- En desktop, el mouse con drag vertical podría disparar acciones sin querer; considerar limitar a `pointerType` táctil/pen o aceptarlo.
