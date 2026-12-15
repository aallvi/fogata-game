/** Vertical swipe actions (down = contemplate, up = gather). The scene does not move. */
export const SWIPE = {
  /** vertical px to trigger */
  minDistance: 80,
  /** a short flick also triggers if it reaches this distance at `minVelocity` */
  minFlickDistance: 40,
  /** px/ms for a flick */
  minVelocity: 0.35,
  /** max deviation from vertical, degrees */
  maxAngleDeg: 30,
  /** px of vertical travel before the hand over the fire is muted */
  dragStart: 12,
}
