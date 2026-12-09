# Ember

Juego casual/cozy de mantener una fogata. Webapp (React + TS + Vite + PixiJS), mobile-first, PWA. Posible React Native después.

## Principios
- Fogata visualmente excelente > cantidad de features.
- Lógica en `src/game/engine` pura (sin React/Pixi). Renderer solo lee estado.
- Tiempo vía timestamps (`lastUpdated`), nunca setInterval como fuente de verdad.
- Muerte del fuego no frustrante: brasas recuperables al volver.
- MVP sin backend/login/tienda/multi-escenario.

## Stack
React, TypeScript, Vite, PixiJS v8, Zustand, localStorage, vite-plugin-pwa, Vitest.

## Estructura
`src/game/{engine,mechanics,config,renderer}` · `src/components` · `src/store` · `src/services/{persistence,audio}` · `src/types`

## Modelo
- `FireState { intensity 0-100, fuelSeconds, isBurning, lastUpdated }`
- `GameState { level, experience, inventory{logs,branches,stones}, fire }`
- Estados visuales: brasas (<20), estable, intenso (>70).

## Comandos
`npm run dev` | `build` | `test` | `lint`

## Convenciones
- UI en español, código en inglés.
- Valores de balance solo en `game/config`.
- Tests Vitest para engine.
- Orden: engine → store → fogata Pixi → UI → persistencia → audio → PWA.
