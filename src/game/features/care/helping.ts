import { FLAT, FLAT_EITHER_WAY } from '../../world/levels'
import { clutterBlocks } from '../../world/clutter'
import { AT_TOYS, ON_RUG } from '../../world/pet-places'
import { mover, standAt, stopWalking, strike, walker } from '../../world/walker'
import { hand } from './hand'
import { floorWith, kneelAt } from './kneel'

const KNEELS_FOR_MS = { serve: 5_000, tease: 5_600 }
const AT_BOWL = { x: FLAT.bowl.x + 0.12, z: -1.6 }
const BOWL = { x: FLAT.bowl.x, z: -2.2 }
const KNEELS_BESIDE_FROM_M = 2.6
const BOX_SCALE = 1.65
const PLAYS_FROM_M = 0.95

const facing = (from: { x: number; z: number }, to: typeof from) => ({
  ...from,
  turn: Math.atan2(to.x - from.x, to.z - from.z),
})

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

export const serve = () => getDown('serve', facing(AT_BOWL, BOWL))

export const tease = (hasBox: boolean) =>
  teaseAt(ON_RUG, hasBox ? floorWith(BOX_SCALE) : FLAT_EITHER_WAY)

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
