import type { SceneId } from '../../config/renderer.config'
import { beachScene } from './beach'
import { caveScene } from './cave'
import { cityScene } from './city'
import { dunesScene } from './dunes'
import { forestScene } from './forest'
import { fungiScene } from './fungi'
import { hillScene } from './hill'
import { islandScene } from './island'
import { lakeScene } from './lake'
import { mistwoodScene } from './mistwood'
import { pierScene } from './pier'
import { rooftopScene } from './rooftop'
import { ruinsScene } from './ruins'
import { saltflatScene } from './saltflat'
import { snowwoodScene } from './snowwood'
import { stationScene } from './station'
import { summitScene } from './summit'
import { tundraScene } from './tundra'
import { volcanoScene } from './volcano'
import { wheatScene } from './wheat'
import type { SceneDef } from './types'

export const SCENES: Record<SceneId, SceneDef> = {
  forest: forestScene,
  beach: beachScene,
  hill: hillScene,
  city: cityScene,
  lake: lakeScene,
  wheat: wheatScene,
  pier: pierScene,
  dunes: dunesScene,
  snowwood: snowwoodScene,
  rooftop: rooftopScene,
  cave: caveScene,
  mistwood: mistwoodScene,
  island: islandScene,
  tundra: tundraScene,
  station: stationScene,
  saltflat: saltflatScene,
  volcano: volcanoScene,
  ruins: ruinsScene,
  fungi: fungiScene,
  summit: summitScene,
}
export type { SceneDef } from './types'
