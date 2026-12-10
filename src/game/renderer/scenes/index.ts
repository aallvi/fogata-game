import type { SceneId } from '../../config/renderer.config'
import { beachScene } from './beach'
import { forestScene } from './forest'
import { hillScene } from './hill'
import type { SceneDef } from './types'

export const SCENES: Record<SceneId, SceneDef> = { forest: forestScene, beach: beachScene, hill: hillScene }
export type { SceneDef } from './types'
