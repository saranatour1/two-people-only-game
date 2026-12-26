import type { Place } from '../../world/levels'

type EggSpot = {
  id: string
  place: Place
  x: number
  z: number
  y: number
  turn?: number
  after?: string
  atNight?: true
}

export const EGG_SPOTS: ReadonlyArray<EggSpot> = [
  { id: 'sign', place: 'stairs', x: -4.4, z: 0.35, y: 1.3 },
  { id: 'gnome', place: 'town', x: -51.4, z: 50.2, y: 0.9, turn: 1.1 },
  { id: 'pumpkin', place: 'town', x: -43.6, z: 74.4, y: 0.9, turn: 2.6 },
  { id: 'duck', place: 'town', x: 14.9, z: 31, y: 0.7, turn: 0.8 },
  { id: 'cone', place: 'town', x: -322.5, z: 212, y: 1.1, turn: 0.4 },
  { id: 'suitcase', place: 'town', x: -581.8, z: 256.6, y: 0.9, turn: 0.5 },
  { id: 'pawn', place: 'town', x: -105, z: -176.5, y: 1.3 },
  { id: 'bielefeld', place: 'town', x: -158, z: 142.4, y: 1.2, turn: 2.6 },
  {
    id: 'sheep',
    place: 'town',
    x: -82.8,
    z: 163.9,
    y: 1.35,
    turn: 0.7,
    atNight: true,
  },
  {
    id: 'lodger',
    place: 'stairs',
    x: 3.85,
    z: -0.3,
    y: 0.9,
    turn: -0.9,
    after: 'gnome',
  },
]

const NIGHT = { from: 22, to: 4 }

export const eggsOut = (found: ReadonlyArray<string>, hour: number) =>
  EGG_SPOTS.filter(
    ({ after, atNight }) =>
      (!after || found.includes(after)) &&
      (!atNight || hour >= NIGHT.from || hour < NIGHT.to),
  )

const SIZES: Record<string, number> = {
  pumpkin: 0.75,
  suitcase: 0.45,
  bielefeld: 0.2,
  sheep: 0.9,
}
export const blocksOf = (eggs: ReadonlyArray<EggSpot>) =>
  eggs.flatMap(({ id, x, z }) => {
    const size = SIZES[id]
    return size ? [{ x, z, w: size, d: size }] : []
  })
