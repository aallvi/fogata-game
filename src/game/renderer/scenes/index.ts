import type { SceneId } from '../../config/renderer.config'
import { beachScene } from './beach'
import { cityScene } from './city'
import { desertScene } from './desert'
import { forestScene } from './forest'
import { hillScene } from './hill'
import { lakeScene } from './lake'
import { snowScene } from './snow'
import { volcanoScene } from './volcano'
import type { SceneDef } from './types'

export const SCENES: Record<SceneId, SceneDef> = { forest: forestScene, beach: beachScene, hill: hillScene, city: cityScene, snow: snowScene, desert: desertScene, lake: lakeScene, volcano: volcanoScene }
export type { SceneDef } from './types'
