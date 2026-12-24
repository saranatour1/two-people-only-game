/**
 * Things that carry people around and are drawn by a feature, such as a roller
 * coaster. The scene says where its seats are while it is loaded, so that the
 * rest of the game does not have to know about it.
 */
type Spot = { x: number; z: number }
type Seated = {
  x: number
  z: number
  turn: number
  floor: number
  lean: { pitch: number; roll: number }
  speed: number
  seat: { y: number; pose: 'sit' }
}

/** What somebody does in there: hold on, or put their hands up. */
const MOVES: ReadonlyArray<string> = ['coaster', 'coaster-up']
export const isAboard = (id: string | undefined) =>
  id !== undefined && MOVES.includes(id)

let carrier: ((spot: Spot) => Seated) | null = null
/** `seatedAt` tells from where somebody got on where they are right now. */
export function carries(seatedAt: (spot: Spot) => Seated) {
  carrier = seatedAt
  return () => {
    if (carrier === seatedAt) carrier = null
  }
}

/** Where somebody in there is, or nothing if they are not in it. */
export const aboard = (id: string | undefined, spot: Spot) =>
  isAboard(id) ? (carrier?.(spot) ?? null) : null
