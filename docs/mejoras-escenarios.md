# Mejoras de escenarios

Ideas para que valga más la pena quedarse mirando la fogata. Principio: el fuego sigue siendo el protagonista; todo lo del escenario es sutil, lejano y tenue.

## Hecho
- [x] Escena **Ciudad** (`src/game/renderer/scenes/city.ts`): cerro con vista a la ciudad, skyline, carretera lejana, avenida con autos/buses/camiones. Ajustes en `RENDER_CONFIG.traffic`.
- [x] Escena **Montaña** (`src/game/renderer/scenes/snow.ts`): campamento adentro de los Andes, cumbres alrededor, laguna congelada, viento levantando nieve de las cumbres, nevazón. Ajustes en `RENDER_CONFIG.snow`.
- [x] Montaña rehecha con terreno 3D procedural (`renderer/terrain.ts` + `noise.ts`): nieve suave por pendiente, roca en lo empinado, sombras, laguna congelada, rocas semienterradas, destellos en la nieve.
- [x] Escena **Desierto** (`desert.ts`): dunas con cara de avalancha, Vía Láctea intensa, luna creciente, cardones, volcanes lejanos, domos de observatorio con láser ocasional (`RENDER_CONFIG.desert`).
- [x] Escena **Lago** (`lake.ts`): lago austral con reflejo exacto (segunda pasada con cámara espejada), agujas de granito, aurora austral animada reflejada en el agua (`RENDER_CONFIG.lake`).
- [x] Escena **Volcán** (`volcano.ts`): araucarias, volcán nevado con cráter incandescente, fumarola y pequeñas erupciones de chispas, niebla en el valle (`RENDER_CONFIG.volcano`).
- Idea descartada por ahora: centro de ski con andarivel y esquiadores (podría volver como escena aparte).

## 1. Sonido por escenario (prioridad alta: más impacto por esfuerzo)
Hoy el ambiente es global (`ambient-night.wav` en `audio.config.ts`).
- Ciudad: tráfico lejano, algún bocinazo o sirena muy lejana, perro ladrando.
- Playa: olas, viento suave.
- Bosque: grillos, búho (ya existe), hojas.
- Cerro: viento, grillos lejanos.
- Implementación: mapa escena → archivos en `audio.config.ts`; generar en `scripts/gen-sounds.mjs`; `GameAudio.setScene()` con crossfade; suscribir `scene` en `useAudioSync`.

## 2. Eventos raros (premian al que se queda mirando)
- Ciudad: avión con luces parpadeantes cruzando el cielo, tren cruzando la ciudad, fuegos artificiales lejanos de vez en cuando.
- Bosque: zorro/gato que se acerca al fuego y se sienta un rato, ciervo a lo lejos.
- Playa: barco con luces en el horizonte, faro girando.
- Cerro: búho volando, aurora tenue (muy rara).
- Patrón: igual que la estrella fugaz en `createSky` (`common.ts`): cuenta regresiva + animación con `t` 0..1.

## 3. Escenario que cambia con el tiempo
- Ciclo según hora real: atardecer → noche → madrugada → amanecer.
- Ciudad: de madrugada se apagan ventanas y baja el tráfico (escalar `traffic.gap`).
- Amanecer tras varias horas con el fuego encendido (recompensa visual).
- Clima: lluvia (gotas, sonido), niebla, nieve; podría enlazar con los eventos de pérdida (lluvia ya existe como evento).

## 4. Progreso
- Escenarios desbloqueables por nivel (meta de progreso sin tienda).
- Detalles que aparecen con el tiempo acumulado (banca, carpa, tetera junto al fuego).

## 5. Nuevos escenarios
- Cabaña nevada.
- Desierto con cielo muy estrellado.
- Ribera de río (agua con reflejos del fuego).
- Azotea urbana.

## Notas técnicas
- Escenas con terreno: `cachedTerrain` comparte un render entre `drawBackdrop` y `createAmbient`; cuesta ~150–250 ms (solo al cambiar escena/tamaño/zoom). `terrainRes` limita columnas en pantallas anchas.
- Cada escena = `SceneDef` (`drawBackdrop` estático + `createAmbient` animado). Registrar en `SCENE_IDS`, `SCENES`, `RENDER_CONFIG.stones`, `SCENE_LABEL` (Settings).
- Con 5+ escenas revisar `.scene-picker` en móvil (`src/index.css`).
- Pools fijos de sprites, sin crear objetos por frame.
