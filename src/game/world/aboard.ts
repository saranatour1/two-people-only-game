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

const MOVES: ReadonlyArray<string> = ['coaster', 'coaster-up']
export const isAboard = (id: string | undefined) =>
  id !== undefined && MOVES.includes(id)

let carrier: ((spot: Spot) => Seated | null) | null = null
export function carries(seatedAt: (spot: Spot) => Seated | null) {
  carrier = seatedAt
  return () => {
    if (carrier === seatedAt) carrier = null
  }
}

export const aboard = (id: string | undefined, spot: Spot) =>
  isAboard(id) ? (carrier?.(spot) ?? null) : null
