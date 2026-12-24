/** Scenes in swipe order, with the level that unlocks each one. `thumb` = CSS gradient for the menu card. */
export const SCENES = [
  { id: 'forest', label: 'Bosque', unlockLevel: 1, thumb: 'linear-gradient(#0b1a14, #1f3d2a 70%, #2b2418)' },
  { id: 'beach', label: 'Playa', unlockLevel: 2, thumb: 'linear-gradient(#10203a, #2b4a6b 55%, #c9a66b 56%, #8f774a)' },
  { id: 'hill', label: 'Cerro', unlockLevel: 3, thumb: 'linear-gradient(#1a1630, #4a3a5c 60%, #3a3326)' },
  { id: 'city', label: 'Ciudad', unlockLevel: 4, thumb: 'linear-gradient(#0e1020, #2a2a45 65%, #1a1a24)' },
  { id: 'lake', label: 'Orilla del lago', unlockLevel: 5, thumb: 'linear-gradient(#06101e, #1b3550 50%, #0d2232 52%, #14231a)' },
  { id: 'wheat', label: 'Trigal', unlockLevel: 6, thumb: 'linear-gradient(#0a0f22, #2c3352 55%, #6b5a2e 60%, #3a2e16)' },
  { id: 'pier', label: 'Muelle', unlockLevel: 7, thumb: 'linear-gradient(#060c18, #1a2c44 55%, #0c1a28 58%, #2a2018)' },
  { id: 'dunes', label: 'Dunas', unlockLevel: 8, thumb: 'linear-gradient(#05050f, #1c1a3a 50%, #6a4a32 62%, #3a2618)' },
  { id: 'snowwood', label: 'Bosque nevado', unlockLevel: 9, thumb: 'linear-gradient(#0a1224, #2a3c5a 55%, #b8c8dc 62%, #6a7c94)' },
  { id: 'rooftop', label: 'Azotea', unlockLevel: 10, thumb: 'linear-gradient(#0a0a1a, #3a2a40 60%, #1a1620 62%, #26222a)' },
  { id: 'cave', label: 'Cueva', unlockLevel: 11, thumb: 'radial-gradient(ellipse at 50% 30%, #1c2a4a 0 25%, #120e0c 45%, #2a1e16)' },
  { id: 'mistwood', label: 'Bosque de niebla', unlockLevel: 12, thumb: 'linear-gradient(#0c1416, #3a4c4c 50%, #1e2c26 70%, #0e1612)' },
  { id: 'island', label: 'Isla', unlockLevel: 13, thumb: 'linear-gradient(#040a1c, #123a5a 52%, #1ec8d0 55%, #0a2a3a 57%, #c2a878)' },
  { id: 'tundra', label: 'Tundra', unlockLevel: 14, thumb: 'linear-gradient(#020812, #1a6a5a 35%, #142a44 60%, #c8d8e8 66%, #7a8ca4)' },
  { id: 'station', label: 'Estación abandonada', unlockLevel: 15, thumb: 'linear-gradient(#0a0c16, #24243a 55%, #2a2420 62%, #16120e)' },
  { id: 'saltflat', label: 'Salar', unlockLevel: 16, thumb: 'linear-gradient(#03040c, #1a1c3a 48%, #1a1c3a 52%, #03040c)' },
  { id: 'volcano', label: 'Volcán', unlockLevel: 17, thumb: 'linear-gradient(#0e0406, #5a1a10 50%, #ff6a1a 54%, #1a0c08 60%, #0c0806)' },
  { id: 'ruins', label: 'Ruinas', unlockLevel: 18, thumb: 'linear-gradient(#060a18, #2a3456 55%, #4a4a52 62%, #1a1c1e)' },
  { id: 'fungi', label: 'Bosque de hongos', unlockLevel: 19, thumb: 'linear-gradient(#080414, #2a1450 50%, #1ae0c0 58%, #140a24 62%)' },
  { id: 'summit', label: 'Sobre las nubes', unlockLevel: 20, thumb: 'linear-gradient(#010210, #1a1a4a 45%, #8a90b8 60%, #d8dcf0 66%, #4a4c5a)' },
] as const

export type SceneId = (typeof SCENES)[number]['id']
export const SCENE_IDS = SCENES.map((s) => s.id) as readonly SceneId[]
export const DEFAULT_SCENE: SceneId = 'forest'
