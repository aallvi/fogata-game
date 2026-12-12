import type { ViewId } from '../../config/renderer.config'
import { aerialView } from './aerial'
import { frontView } from './front'
import { treeView } from './tree'
import type { ViewDef } from './types'

export const VIEWS: Record<ViewId, ViewDef> = { front: frontView, tree: treeView, aerial: aerialView }
export type { Anchor, Anchors, ViewDef } from './types'
