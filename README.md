# Ember

Juego casual y tranquilo para mantener viva una fogata. Webapp mobile-first instalable (PWA), jugable sin conexión. Login con Google opcional para sincronizar el progreso (Supabase).

Demo: https://aallvi.github.io/fogata-game/

## Cómo se juega
- Enciende la fogata con piedras y ramas; alimenta con ramas, troncos o cartón; sopla para avivarla.
- Cuidado con pasarte de combustible: te quemas y pierdes el ítem y energía. El tope sube con el nivel.
- Recolecta ramas y troncos en el bosque (cuesta energía, 12 s).
- Contempla el fuego: pantalla limpia con frases, recupera energía y da xp.
- Con la fogata encendida ganas xp e ítems, incluso con la app cerrada (el tiempo se calcula por timestamps).
- Animales y clima pueden llevarse o mojar tu leña; revisa el Historial.
- Sube de nivel para ganar ítems, más energía y más capacidad de combustible.
- Tres escenas (bosque, playa, cerro), zoom, sonido ambiente y fuego interactivo (swipe).

## Stack
React 19 · TypeScript · Vite · PixiJS v8 · Zustand · vite-plugin-pwa · Vitest · oxlint

## Desarrollo
```bash
npm install
npm run dev      # servidor local
npm test         # tests del engine
npm run lint
npm run build
npm run deploy   # publica dist en GitHub Pages
```

## Arquitectura
- `src/game/engine`: lógica pura (sin React/Pixi), testeada.
- `src/game/config`: todos los valores de balance y de render.
- `src/game/renderer`: fogata y escenas en Pixi; solo lee estado.
- `src/store`: Zustand (`gameStore` juego, `viewStore` vista).
- `src/services`: persistencia (localStorage), nube (Supabase) y audio.
- `src/components`: UI en React.

Más detalle de mecánicas y convenciones en [CLAUDE.md](./CLAUDE.md).
