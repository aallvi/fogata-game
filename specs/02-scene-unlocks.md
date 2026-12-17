# SPEC 02 — Escenarios desbloqueables por nivel y swipe horizontal

**Estado:** aprobado
**Depende de:** SPEC 01 (swipe vertical; este spec extiende `useSwipeActions` y `Gesture.ts`)
**Fecha:** 2026-12-15
**Objetivo:** Reducir los escenarios a bosque, playa, cerro y ciudad, desbloquearlos según el nivel del jugador y permitir cambiarlos con swipe horizontal o con el selector de Settings.

## Alcance

**Dentro:**
- Eliminar las escenas `snow`, `desert`, `lake`, `volcano` y el código que solo ellas usan (`terrain.ts`, `noise.ts`), con sus entradas en config (`SCENE_IDS`, `stones`, etiquetas), `scenes/index.ts`, `devTools` y `Settings`.
- Nueva config de desbloqueo: bosque y playa (nivel 1), cerro (nivel 3), ciudad (nivel 4).
- El desbloqueo se deriva del nivel actual (sin lista guardada): `level >= unlockLevel`. Niveles superiores a 4 no desbloquean nada nuevo.
- Swipe horizontal sobre la escena: izquierda = siguiente, derecha = anterior, en orden bosque → playa → cerro → ciudad.
- Bordes: no cicla. Si la siguiente está bloqueada, aviso "Cerro: nivel 3"; en los extremos no ocurre nada.
- Selector de escenario en Settings (el existente, `scene-picker`) mostrando todas las escenas; las bloqueadas con 🔒 y "Nivel N", no seleccionables.
- Fundido corto (~300 ms) al cambiar de escena, por swipe o menú.
- Al subir de nivel y desbloquear una escena: float "Desbloqueaste: <escena>" y entrada en Historial.
- Fallback: si la escena guardada/pedida está bloqueada o ya no existe, usar bosque.

**Fuera:**
- Nuevas escenas o escenas adicionales a las 4 indicadas.
- Desbloqueos para niveles > 4 (queda para otra spec).
- Cambios en el save del juego (`ember:save:v1`) o en reglas de XP/niveles.
- Notificación retroactiva al cargar con nivel ya alto (solo se avisa al subir de nivel en vivo).
- Cambiar de escena durante la contemplación.

## Modelo de datos

Sin datos nuevos en el save. Solo config:

`src/game/config/scenes.config.ts`
```ts
export const SCENES = [
  { id: 'forest', label: 'Bosque', unlockLevel: 1 },
  { id: 'beach',  label: 'Playa',  unlockLevel: 1 },
  { id: 'hill',   label: 'Cerro',  unlockLevel: 3 },
  { id: 'city',   label: 'Ciudad', unlockLevel: 4 },
] as const
export type SceneId = (typeof SCENES)[number]['id']
```
El orden del arreglo define el orden del swipe. `SCENE_IDS`/`SceneId` de `renderer.config.ts` pasan a derivarse de aquí (o se re-exportan). Funciones puras en `src/game/engine/Scenes.ts`: `isUnlocked(id, level)`, `neighbor(id, dir)`, `unlockedAt(level)`, `resolveScene(id, level)` (fallback a bosque). `gesture.config.ts` suma el umbral horizontal reutilizando `minDistance`/`maxAngleDeg`.

La escena elegida sigue persistiendo en `ember:scene` (`viewStore`, solo UI); un valor inválido o bloqueado cae a bosque.

## Plan de implementación

1. Crear `scenes.config.ts` y `Scenes.ts` con tests Vitest (desbloqueo por nivel, vecinos, bordes, fallback a bosque, ids inexistentes).
2. Eliminar escenas snow/desert/lake/volcano, `terrain.ts`, `noise.ts` y sus referencias (`renderer.config`, `scenes/index.ts`, `devTools`, `Settings`, tonos de roca). El proyecto debe compilar y pasar tests; actualizar `CLAUDE.md` (lista de escenas y estructura).
3. Hacer que `viewStore` valide la escena contra el nivel: `setScene` rechaza bloqueadas; la carga inicial y `?scene=` aplican `resolveScene` con el nivel del `gameStore`. Reaplicar si el nivel cambia.
4. Settings: selector con las 4 escenas, bloqueadas con 🔒 y "Nivel N", deshabilitadas.
5. Fundido corto al cambiar de escena en `FireScene`/`FireCanvas` (la nueva se arma y se funde sobre la actual).
6. Extender `classifySwipe` (en `Gesture.ts`) para gestos horizontales y `useSwipeActions` para despacharlos: izquierda → siguiente, derecha → anterior; aviso si bloqueada; ignorado durante contemplación; la mano se silencia igual que en el swipe vertical. Tests de clasificación horizontal.
7. Aviso de desbloqueo al subir de nivel en `gameStore` (float + Historial) cuando un nivel ganado coincide con `unlockLevel`.
8. Verificación manual (móvil/emulación táctil) y `npm run lint && npm test && npm run build`.

## Criterios de aceptación

- [ ] Solo existen las escenas bosque, playa, cerro y ciudad; `terrain.ts`, `noise.ts` y las otras 4 escenas no están en el repo y el build pasa.
- [ ] Con nivel 1 solo se pueden elegir bosque y playa; cerro y ciudad se ven bloqueadas con su nivel requerido.
- [ ] Con nivel 3 se desbloquea el cerro; con nivel 4, la ciudad; subir a niveles > 4 no cambia nada.
- [ ] Swipe horizontal a la izquierda (≥80 px, casi horizontal) avanza a la siguiente escena desbloqueada; a la derecha retrocede.
- [ ] Swipe izquierda con la siguiente bloqueada no cambia de escena y muestra el aviso con el nivel requerido; en los extremos no cambia ni cicla.
- [ ] El swipe horizontal no hace nada durante la contemplación.
- [ ] El cambio de escena (swipe o selector) se hace con fundido corto, sin parpadeo ni escena en blanco.
- [ ] Una escena guardada en `ember:scene` que es eliminada o está bloqueada carga bosque.
- [ ] Al subir de nivel a 3 y a 4 aparece "Desbloqueaste: …" y queda en el Historial; cargar la app con nivel ≥ 4 no muestra avisos.
- [ ] El swipe vertical (SPEC 01), el zoom por pinch y los botones siguen funcionando igual.
- [ ] `npm run lint`, `npm test` y `npm run build` pasan; hay tests de `Scenes.ts` y de clasificación horizontal.

## Decisiones tomadas y descartadas

- **Desbloqueo derivado del nivel** (sin lista en el save). Descartado: guardar escenas desbloqueadas (agrega estado y migración sin beneficio mientras no haya desbloqueos por otra vía).
- **Eliminar `terrain`/`noise`** junto con las escenas, porque solo las usaban ellas (ciudad y cerro no). Descartado: dejarlos como código muerto.
- **Bordes sin ciclar + aviso** si la siguiente está bloqueada. Descartado: ciclar (pierde la noción de progresión) y fallar en silencio.
- **Selector existente en Settings con candados** como "mini menú". Descartado: ocultar bloqueadas (no se ve qué viene) y un menú flotante nuevo (más UI sobre la fogata).
- **Fundido corto + aviso de desbloqueo.** Descartado: corte directo.
- **Dirección:** izquierda = avanzar, derecha = volver, según el movimiento del dedo (invertido a pedido del usuario tras la primera versión).
- **Sin cambio de escena durante la contemplación** (pantalla limpia); supuesto por consistencia con el estado actual, ajustable.
- **Sin avisos retroactivos** al cargar con nivel alto; solo al subir de nivel en vivo.

## Riesgos

- Orden de inicialización: `viewStore` necesita el nivel de `gameStore` al cargar; cuidar dependencias circulares entre stores.
- Borrar `terrain`/`noise` puede dejar referencias sueltas en `devTools` o `renderer.config`; el build lo detecta.
- El swipe horizontal comparte detector con el vertical y con la mano/zoom: ángulos y umbrales deben evitar disparos cruzados.
- Fundido: armar la escena nueva (`layout`) puede causar un tirón en móviles lentos.
- Con el SPEC 01 aún sin pruebas en dispositivo real, un fallo en el detector afecta a ambos specs.
