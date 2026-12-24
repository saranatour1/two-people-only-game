import { FLAT, FLAT_EITHER_WAY } from '../../world/levels'
import { clutterBlocks } from '../../world/clutter'
import { AT_TOYS, ON_RUG } from '../../world/pet-places'
import { mover, standAt, stopWalking, strike, walker } from '../../world/walker'
import { hand } from './hand'
import { floorWith, kneelAt } from './kneel'

/** How long you stay on your knees for it, in milliseconds. */
const KNEELS_FOR_MS = { serve: 5_000, tease: 5_600 }
/** In front of the bowl, on the side that the pet leaves free. */
const AT_BOWL = { x: FLAT.bowl.x + 0.12, z: -1.6 }
const BOWL = { x: FLAT.bowl.x, z: -2.2 }
/** From here you get down beside it. From further away it has to come to you. */
const KNEELS_BESIDE_FROM_M = 2.6
/** The open box, as big as any pet needs it. */
const BOX_SCALE = 1.65
/** Room for its jumps. */
const PLAYS_FROM_M = 0.95

const facing = (from: { x: number; z: number }, to: typeof from) => ({
  ...from,
  turn: Math.atan2(to.x - from.x, to.z - from.z),
})

/** Gets down for a moment, unless you do something else meanwhile. */
function getDown(
  id: keyof typeof KNEELS_FOR_MS,
  at: Parameters<typeof standAt>[0],
) {
  stopWalking()
  standAt(at)
  strike(id)
  const { doing } = mover
  setTimeout(() => {
    if (mover.doing === doing) strike(null)
  }, KNEELS_FOR_MS[id])
}

/** Puts its food in front of it, and watches what it thinks of that. */
export const serve = () => getDown('serve', facing(AT_BOWL, BOWL))

/** Moves your fingers over the floor on the rug, which no pet can resist. */
export const tease = (hasBox: boolean) =>
  teaseAt(ON_RUG, hasBox ? floorWith(BOX_SCALE) : FLAT_EITHER_WAY)

/** The same in front of the toys that it loves. */
export const teaseAtToys = (lovedToys: ReadonlyArray<string>) =>
  teaseAt(AT_TOYS, {
    bounds: FLAT_EITHER_WAY.bounds,
    blocks: [
      ...FLAT_EITHER_WAY.blocks,
      ...clutterBlocks({ boxes: 0, parcels: [], lovedToys }),
    ],
  })

function teaseAt(
  pet: { x: number; z: number },
  floor: Parameters<typeof kneelAt>[0],
) {
  const { x, z } = walker
  const isNear = Math.hypot(pet.x - x, pet.z - z) < KNEELS_BESIDE_FROM_M
  const at =
    isNear &&
    kneelAt(floor, pet, {
      you: walker,
      partner: hand.partner,
      away: PLAYS_FROM_M,
    })
  getDown('tease', at || facing({ x, z }, pet))
}
