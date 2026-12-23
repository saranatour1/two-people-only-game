import { FLAT, FLAT_EITHER_WAY } from '../../world/levels'
import { ON_RUG } from '../../world/pet-places'
import { mover, standAt, stopWalking, strike, walker } from '../../world/walker'
import { hand } from './hand'
import { floorWith, kneelAt } from './kneel'

/** How long you stay on your knees for it, in milliseconds. */
const STAYS = { serve: 5_000, tease: 5_600 }
/** In front of the bowl, on the side that the pet leaves free. */
const AT_BOWL = { x: FLAT.bowl.x + 0.12, z: -1.6 }
const BOWL = { x: FLAT.bowl.x, z: -2.2 }
/** From here you get down beside it. From further away it has to come to you. */
const NEAR = 2.6
/** The open box, as big as any pet needs it. */
const BIGGEST = 1.65
/** Room for its jumps. */
const PLAYS_AT = 0.95

const facing = (from: { x: number; z: number }, to: typeof from) => ({
  ...from,
  turn: Math.atan2(to.x - from.x, to.z - from.z),
})

/** Gets down for a moment, unless you do something else meanwhile. */
function getDown(id: keyof typeof STAYS, at: Parameters<typeof standAt>[0]) {
  stopWalking()
  standAt(at)
  strike(id)
  const { doing } = mover
  setTimeout(() => {
    if (mover.doing === doing) strike(null)
  }, STAYS[id])
}

/** Puts its food in front of it, and watches what it thinks of that. */
export const serve = () => getDown('serve', facing(AT_BOWL, BOWL))

/** Moves your fingers over the floor, which no pet can resist. */
export function tease(hasBox: boolean) {
  const { x, z } = walker
  const isNear = Math.hypot(ON_RUG.x - x, ON_RUG.z - z) < NEAR
  const at =
    isNear &&
    kneelAt(hasBox ? floorWith(BIGGEST) : FLAT_EITHER_WAY, ON_RUG, {
      you: walker,
      partner: hand.partner,
      away: PLAYS_AT,
    })
  getDown('tease', at || facing({ x, z }, ON_RUG))
}
