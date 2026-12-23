import type { ErrandPlace } from '../../../../convex/lib/errands'

/** Where things wait and where they go. Apart from Gerlinde, it is open ground. */
export const ERRAND_SPOTS: Record<ErrandPlace, { x: number; z: number }> = {
  supermarket: { x: -326.2, z: 227.2 },
  station: { x: -592.5, z: 256.5 },
  museum: { x: -109, z: -180 },
  police: { x: 16.2, z: 60 },
  registry: { x: -3.2, z: 57 },
  doner: { x: -24.2, z: 29 },
  powerbox: { x: 16.3, z: 62.3 },
  bins: { x: 23.4, z: 50.9 },
  // Where the pumpkin is an easter egg too.
  patch: { x: -43.6, z: 74.4 },
}
