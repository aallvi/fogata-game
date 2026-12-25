# Ember

Juego casual/cozy de mantener una fogata. Webapp (React + TS + Vite + PixiJS), mobile-first, PWA desplegada en GitHub Pages (`/fogata-game/`). Posible React Native después.

## Principios
- Fogata visualmente excelente > cantidad de features.
- Lógica en `src/game/engine` pura (sin React/Pixi). Renderer solo lee estado.
- Tiempo vía timestamps (`lastUpdated`, `gatherEndsAt`, `lastEventAt`), nunca setInterval como fuente de verdad. El tick de 500 ms en `App.tsx` solo dispara `tick()`.
- Muerte del fuego no frustrante: nunca bloqueo total (energía regenera con fuego apagado), items iniciales, recompensas offline.
- Local-first: el juego funciona entero sin conexión ni cuenta (localStorage). Login con Google opcional (Supabase) solo para sincronizar el save. Nada del juego puede depender de la red. Tienda con moneda del juego (Ember), sin dinero real.

## Stack
React 19, TypeScript, Vite 8, PixiJS v8, Zustand 5, Supabase (`@supabase/supabase-js`: auth + Postgres), vite-plugin-pwa, Vitest, oxlint, gh-pages.

## Estructura
- `src/game/engine`: `GameEngine` (acciones, tick, recompensas), `FireSimulation` (fuego, tope de combustible), `Experience` (niveles), `LossEvents` (eventos de pérdida), `History`, `Scenes` (desbloqueo/vecinos), `SaveMerge` (decisión de sync y fusión de saves). Tests `*.test.ts` al lado.
- `src/game/config`: todo el balance (`fire`, `energy`, `xp`, `events`, `gather`, `contemplation`) + `audio` (volúmenes fuego/ambiente) + `renderer.config` (visual, escenas, zoom).
- `src/game/renderer`: `FireScene` (Pixi), `flameShader` (cuerpo del fuego = shader GLSL procedural), `props` (rocas, troncos teepee, cenizas; trazo suave con `FillGradient`), `textures`, `util`, `devTools`, `scenes/*` (20 escenas, cada una = `SceneDef`: fondo canvas 2D + ambiente Pixi con eventos raros; helpers compartidos en `scenes/common` y `scenes/kit` (`rare()` = evento con espera/duración aleatoria); `scenes.smoke.test` corre cada ambiente 10 min simulados). La fogata (anillo de rocas apretado + troncos en teepee) se arma en `FireScene.layoutPyre`.
- `src/components`: `FireCanvas`, `Inventory` (bolsa/acciones/estado), `EnergyBar`, `XpBar`, `Settings`, `History`, `Contemplation`, `FloatingText`, `Account` (login/estado de sync, dentro de Settings).
- `src/store`: `gameStore` (estado de juego + acciones + floats/historial), `viewStore` (escena, zoom, sonido/ambiente; solo UI), `cloudStore` (usuario, online, estado de sync; solo UI).
- Sonido: switch "Sonido" apaga todo; "Ambiente" apaga solo ambiente. Nunca fuego apagado con ambiente sonando.
- `src/services`: `persistence/storage` (save `ember:save:v1`, carga tolerante), `audio/{GameAudio (archivos WAV en `public/assets/sounds`, generados con `node scripts/gen-sounds.mjs`; buses master←fuego+ambiente; sfx rama/tronco), useAudioSync (montado en App)}`, `cloud/{supabase (cliente, null sin env), sync (motor de sync + signIn/signOut, arranca en main.tsx)}`.
- `supabase/migrations`: SQL aplicado al proyecto remoto.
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
- Tienda (`shop.config`, `engine/Shop`, `components/Shop`): moneda Ember derivada (2 por nivel + 1 cada 24 h encendida acumuladas + 5 % de hallar 1 al recolectar (`shop.bonus`), menos `shop.spent`); cada ítem tiene precio y `minLevel`. Ítems cosméticos: skins de llama (mezcla de canales en shader + tints, `tip` = color de puntas), rocas/leña/cenizas (props), atmósfera (luciérnagas, chispas doradas, humo de color, aura de luna), estilo pintado (ghibli) y de temporada (`SEASONS`, solo se venden en su ventana, se conservan). Save: `shop {owned, spent, equipped{kind:value}}`. Dev: `?skin=azure`, `?look=rocks:moss,aura:on`, `?shop=all` (tienda con todo desbloqueado, solo visual; `?shop=0` o botón Salir).
- Tutorial (`tutorial.config`, `engine/Tutorial`, `tutorialStore`, `components/Tutorial`): pasos encender → alimentar → recolectar → fin, avanzan con la acción real; después consejos únicos (quemadura, contemplar, escenas, tienda) cuando aplican. Solo saves sin progreso; repetible desde Settings. Progreso en `ember:tutorial:v1`, por dispositivo, fuera del save.
- Escenas (config `scenes.config`, lógica en `engine/Scenes`): 20 escenas, una por nivel: bosque 1, playa 2 … hongos 19, "Sobre las nubes" 20; sin categorías; menú muestra solo la próxima bloqueada, resto "???"; desbloqueo derivado del nivel; vista previa (`viewStore.preview`, `sceneLevel()`) abre todas sin tocar el save; swipe horizontal cambia de escena (derecha = siguiente, sin ciclar) y selector en Settings; zoom de cámara; viento, estrellas fugaces, interacción con la mano (swipe/soplar).

## Nube (Supabase)
- Proyecto `darxtslqtkmjzqygbhcc`; MCP `supabase` en `.mcp.json`. `.env` versionado: solo URL y publishable key (públicas). Nunca secret/service_role. Sin esas variables = juego solo local.
- Tabla `game_saves {user_id PK, data jsonb (save + history), revision, updated_at}`, máx 64 KB, RLS: cada usuario solo lee/crea/actualiza su fila; `anon` sin acceso.
- Auth: Google OAuth (PKCE), vuelve a `origin + BASE_URL`. Cada origen (prod, localhost) debe estar en Redirect URLs de Supabase.
- Sync al: iniciar sesión, volver internet, cambiar visibilidad, 5 s tras una acción, cada 60 s visible. Nunca durante contemplación.
- `revision` = concurrencia optimista (`update ... where revision = base`; si falla, relee y reintenta). Meta local `ember:sync:v1 {userId, revision, dirty}`; `dirty` = hubo acción del jugador (tiempo pasivo no cuenta).
- `decideSync`: misma revisión → sube; nube más nueva y sin dirty → adopta nube; ambos cambiaron o invitado que entra por primera vez → `mergeGames`.
- `mergeGames`: gana el save con más xp total (empate: local); no se suman items; compras unidas sin dejar deuda; historial unido.
- Cambio de cuenta en el mismo dispositivo: el save anterior se aparta en `ember:stash:v1:<userId>`, no se mezcla. Cerrar sesión conserva el save local.
- Reemplazar estado siempre con `gameStore.hydrate` (sin floats; `isHydrating()` para suscriptores).
- `deleteAccount` (Settings): RPC `delete_account` borra usuario y save (cascade); la partida local queda como invitado.
- Estadísticas (`services/stats`): tabla `daily_visits` (1 fila por dispositivo y día), solo escribible vía RPC `track_visit`. Id aleatorio `ember:stats:v1`, enviado sin sesión: nunca vincularlo a la cuenta. Origen = `?utm_source=tiktok&utm_content=video1`. Switch en Settings; no envía en localhost. Consultas en `docs/estadisticas.sql`.
- Navegadores internos (TikTok, Instagram…; `services/inApp`, `InAppNotice`): Google bloquea el login ahí; aviso al entrar y al tocar «Entrar con Google» para abrir en Safari/Chrome.
- `public/privacidad.html`: actualizarla si cambia qué datos se guardan.
- Preferencias visuales (escena, zoom, sonido) no se sincronizan. Cliente autoritativo: sin anti-trampas.
- Cambio de esquema: nueva migración en `supabase/migrations` + aplicarla al remoto + revisar advisors.

## Dev visual
- Un solo encuadre frontal (los planos árbol/aéreo se eliminaron para enfocarse en el fuego).
- Tonos de roca por escena en `RENDER_CONFIG.stones`.
- Probar looks: URL `?scene=beach&fire=100&zoom=0.8` o consola `ember.help()`; teclas B escena · P vista previa · F intensidad forzada.
- Ver todas las escenas sin subir nivel: `?preview=1` (persiste; `?preview=0` o botón "Salir" en el menú). Eventos de escena seguidos: `?events=fast`.

## Comandos
`npm run dev` | `build` | `test` | `lint` | `deploy` (gh-pages -d dist)

## Convenciones
- UI en español, código en inglés.
- Valores de balance solo en `game/config`.
- Tests Vitest para engine (funciones puras, `rng` inyectable).
- Cambios de forma del save: mantener `parseGame` tolerante a campos faltantes (lo usan local y nube); campo nuevo → agregarlo a `serializeGame` y revisar `mergeGames`; subir `KEY` solo si rompe compat.
- Orden histórico: engine → store → fogata Pixi → UI → persistencia → audio → PWA → nube (todo ya hecho).

## Pendiente / ideas
- `src/game/mechanics` vacío (placeholder).
- Más escenas, más eventos, audio por acción, notificaciones al apagarse, posible React Native.
