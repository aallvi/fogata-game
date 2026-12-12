# Ember

Juego casual/cozy de mantener una fogata. Webapp (React + TS + Vite + PixiJS), mobile-first, PWA desplegada en GitHub Pages (`/fogata-game/`). Posible React Native después.

## Principios
- Fogata visualmente excelente > cantidad de features.
- Lógica en `src/game/engine` pura (sin React/Pixi). Renderer solo lee estado.
- Tiempo vía timestamps (`lastUpdated`, `gatherEndsAt`, `lastEventAt`), nunca setInterval como fuente de verdad. El tick de 500 ms en `App.tsx` solo dispara `tick()`.
- Muerte del fuego no frustrante: nunca bloqueo total (energía regenera con fuego apagado), items iniciales, recompensas offline.
- Sin backend/login/tienda. Persistencia solo localStorage.

## Stack
React 19, TypeScript, Vite 8, PixiJS v8, Zustand 5, vite-plugin-pwa, Vitest, oxlint, gh-pages.

## Estructura
- `src/game/engine`: `GameEngine` (acciones, tick, recompensas), `FireSimulation` (fuego, tope de combustible), `Experience` (niveles), `LossEvents` (eventos de pérdida), `History`. Tests `*.test.ts` al lado.
- `src/game/config`: todo el balance (`fire`, `energy`, `xp`, `events`, `gather`, `contemplation`) + `renderer.config` (visual, escenas, zoom).
- `src/game/renderer`: `FireScene` (Pixi), `flameShader` (cuerpo del fuego = shader GLSL procedural), `props`, `textures`, `util`, `devTools`, `scenes/{forest,beach,hill}` (cada escena = `SceneDef`), `views/{front,tree,aerial}` (cada plano = `ViewDef`: cámara, props del suelo, backdrop propio, anclas de mascota).
- `src/components`: `FireCanvas`, `Inventory` (bolsa/acciones/estado), `EnergyBar`, `XpBar`, `Settings`, `History`, `Contemplation`, `FloatingText`.
- `src/store`: `gameStore` (estado de juego + acciones + floats/historial), `viewStore` (escena, zoom; solo UI).
- `src/services`: `persistence/storage` (save `ember:save:v1`, carga tolerante), `audio/AmbientAudio`.
- `src/types`: `Fire`, `Game`, `Inventory`, `History`.
- `public/`: iconos PWA, `assets/{backgrounds,fire,icons,particles,sounds,wood}`.

## Modelo
- `FireState { intensity 0-100, fuelSeconds, isBurning, lastUpdated, boostUntil, burnSeconds, totalBurnSeconds, bestBurnSeconds }`
- `GameState { level, experience, inventory{logs,branches,stones,cardboard}, fire, rewards{passive,watch}, gatherEndsAt, energy, lastEventAt, contemplating* }`
- Estados visuales: brasas (<0.2 k), estable, intenso (>0.7 k).

## Mecánicas
- Encender: 2 piedras + 1 rama. Agregar rama/tronco (combustible aleatorio en rango), soplar, cartón (boost corto).
- Tope de combustible por nivel (2 h base, ×1.25/nivel, máx 12 h). Pasarse = "quemadura": pierde item y 1 energía, sin combustible ni xp.
- Energía: cuesta recolectar (2) y contemplar (1). Regenera según fuego encendido/visible/fondo/apagado; contemplar regenera más rápido. Máx sube por nivel.
- Recolectar: 12 s, 50 % rama / 30 % tronco.
- Contemplar: pantalla limpia con frases; da energía y xp extra con energía llena.
- Recompensas de items por tiempo encendido: pasivas (incluye offline) y "watch" (pestaña visible).
- XP por tiempo encendido y acciones; nivel L→L+1 = 200·L xp; level-up da items y energía máx.
- Eventos de pérdida (zorro, viento, lluvia…) cada 30 min reales, menos probables si se mira el fuego; se registran en Historial.
- Escenas: bosque, playa, cerro; zoom de cámara; viento, estrellas fugaces, interacción con la mano (swipe/soplar).

## Planos (views) y dev visual
- Escena = lugar (bosque/playa/cerro); plano = encuadre (`front`, `tree`, `aerial`). `viewStore.view`, selector en Settings.
- `ViewDef`: `baseY`, `unitK`, `squash` (escorzo de llama/humo), `ring` (ry/rx del suelo), `drawBackdrop?`, `layoutProps` → devuelve `Anchors` (`pet`, `seat`) para futuras mascotas.
- Decorado (tronco, copa, rocas) se pinta en el canvas del backdrop (`views/paint.ts`) → la luz de la fogata lo ilumina gratis.
- Probar looks: URL `?view=aerial&scene=beach&fire=100&zoom=0.8&debug` o consola `ember.help()`; teclas V plano · B escena · F intensidad forzada. `debug` dibuja las anclas.

## Comandos
`npm run dev` | `build` | `test` | `lint` | `deploy` (gh-pages -d dist)

## Convenciones
- UI en español, código en inglés.
- Valores de balance solo en `game/config`.
- Tests Vitest para engine (funciones puras, `rng` inyectable).
- Cambios de forma del save: mantener `loadGame` tolerante a campos faltantes; subir `KEY` solo si rompe compat.
- Orden histórico: engine → store → fogata Pixi → UI → persistencia → audio → PWA (todo ya hecho).

## Pendiente / ideas
- `src/game/mechanics` vacío (placeholder).
- Más escenas, más eventos, audio por acción, notificaciones al apagarse, posible React Native.
