import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import {
  FOODS,
  ITEMS,
  SHIFTS,
  STARTING_NEEDS,
  findItem,
  itemName,
} from '../../convex/lib/catalog'
import type { House, Landing, Me } from './types'
import { formatMoney } from '~/lib/format'
import type { Run } from './use-action'
import { FLAT, STAIRS, inHall, doorX, parcelSpot } from './world/levels'
import type { Place } from './world/levels'
import type { Spot } from './world/stage'
import { catSpot } from './world/walker'
import { HOME, JOBS, homeStep } from './outdoors/places'

/** What still waits by the door: everything owned, minus what is being carried. */
export function parcelsOf(
  house: House | undefined,
  carried: Array<string | null>,
): Array<[string, number]> {
  if (!house) return []
  return ITEMS.flatMap(({ id, kind }): Array<[string, number]> => {
    const loved =
      kind === 'toy' &&
      house.learned.some((one) => one.itemId === id && one.verdict === 'loves')
    if (loved) return []
    const left =
      (house.inventory[id] ?? 0) - carried.filter((one) => one === id).length
    return left > 0 ? [[id, left]] : []
  })
}

type Hands = {
  house: House | null
  landing: Landing | null
  place: Place
  outfit: 0 | 1
  carrying: string | null
  parcels: Array<[string, number]>
  run: Run
  go: (to: Place, at: { x: number; z: number; turn: number }) => void
  onCarry: (itemId: string | null) => void
  onShop: () => void
  onPet: () => void
  onCarrier: () => void
}

/** Everything E can do right now, given where you are and what you hold. */
export function useSpots(hands: Hands): Array<Spot> {
  const feed = useMutation(api.house.feed)
  const play = useMutation(api.house.play)
  const playWithBox = useMutation(api.house.playWithBox)
  const takeBoxFromTrash = useMutation(api.house.takeBoxFromTrash)
  const ring = useMutation(api.neighbours.ring)
  const leaveBox = useMutation(api.neighbours.leaveBox)
  const takeBox = useMutation(api.neighbours.takeBox)
  const startShift = useMutation(api.house.startShift)

  const { house, landing, place, carrying, parcels, run, go, onCarry } = hands
  if (!house) {
    return [
      {
        id: 'carrier',
        ...FLAT.carrier,
        y: 1,
        reach: 1.7,
        label: 'Open',
        run: hands.onCarrier,
      },
    ]
  }

  /** Does something with what you hold, and empties your hands if it worked. */
  const use = (move: () => Promise<unknown>) => async () => {
    if (await run(move)) onCarry(null)
  }
  const pickUp = (move: () => Promise<unknown>) => async () => {
    if (await run(move)) onCarry('box')
  }

  if (place === 'stairs') {
    if (!landing) return []
    const doors = landing.flats.flatMap(({ flat, boxOnMat }): Array<Spot> => {
      const at = { id: `door-${flat}`, x: doorX(flat), z: -1.5, y: 2.45 }
      if (flat === landing.myFlat) {
        return boxOnMat && !carrying
          ? [{ ...at, label: 'Take box', run: pickUp(() => takeBox()) }]
          : [
              {
                ...at,
                label: 'Home',
                run: () => go('flat', inHall(hands.outfit)),
              },
            ]
      }
      return carrying === 'box'
        ? [{ ...at, label: 'Give box', run: use(() => leaveBox({ flat })) }]
        : [{ ...at, label: 'Ring', run: () => void run(() => ring({ flat })) }]
    })
    return [
      ...doors,
      {
        id: 'street',
        ...STAIRS,
        y: 1.6,
        label: 'Town',
        run: () => {
          onCarry(null)
          go('town', homeStep(hands.outfit))
        },
      },
    ]
  }

  if (place === 'town')
    return [
      {
        id: 'home',
        ...HOME,
        y: 1.6,
        reach: 3.2,
        label: 'Go in',
        run: () =>
          go('stairs', { x: STAIRS.x - 1, z: 0.9, turn: -Math.PI / 2 }),
      },
      ...SHIFTS.map((job) => ({
        id: `job-${job.id}`,
        ...JOBS[job.id],
        y: 1.5,
        reach: 3,
        label: `${job.name}, ${formatMoney(job.pay)}`,
        run: () => void run(() => startShift({ shiftId: job.id })),
      })),
    ]

  const spots: Array<Spot> = [
    {
      id: 'computer',
      ...FLAT.computer,
      y: 1.75,
      label: 'Shop',
      run: hands.onShop,
    },
  ]
  // A brand new flat waits a moment for its address.
  const { flat: myDoor } = house
  if (myDoor !== null)
    spots.push({
      id: 'door',
      ...FLAT.door,
      y: 2.3,
      label: 'Go out',
      run: () => {
        // Only a cardboard box is worth taking to the neighbours.
        if (carrying !== 'box') onCarry(null)
        go('stairs', { x: doorX(myDoor), z: -1.2, turn: 0 })
      },
    })
  const item = carrying ? findItem(carrying) : undefined
  if (item?.kind === 'food') {
    spots.push({
      id: 'bowl',
      ...FLAT.bowl,
      y: 0.9,
      reach: 1.5,
      label: 'Serve',
      run: use(() => feed({ itemId: item.id })),
    })
  } else if (carrying) {
    spots.push({
      id: 'rug',
      ...FLAT.rug,
      y: 1.1,
      reach: 1.5,
      label: item ? 'Unbox' : 'Put down',
      run: use(() => (item ? play({ itemId: item.id }) : playWithBox())),
    })
  } else {
    parcels.forEach(([itemId], index) => {
      const parcel = findItem(itemId)
      spots.push({
        id: `parcel-${itemId}`,
        ...parcelSpot(index),
        y: 0.95,
        label: parcel ? itemName(parcel, house.species) : 'Parcel',
        run: () => onCarry(itemId),
      })
    })
    if (house.boxes > 0)
      spots.push({
        id: 'boxes',
        ...FLAT.boxes,
        y: 1.2,
        label: 'Box',
        run: () => onCarry('box'),
      })
    else
      spots.push({
        id: 'trash',
        ...FLAT.trash,
        y: 1.25,
        label: 'Take box',
        run: pickUp(() => takeBoxFromTrash()),
      })
    const toy = house.learned.find(
      ({ itemId, verdict }) =>
        verdict === 'loves' &&
        findItem(itemId)?.kind === 'toy' &&
        house.inventory[itemId],
    )
    if (toy)
      spots.push({
        id: 'toy',
        ...FLAT.toys,
        y: 1.1,
        label: 'Play',
        run: () => void run(() => play({ itemId: toy.itemId })),
      })
    // Read when it is needed, because the cat walks about on its own.
    spots.push({
      id: 'cat',
      get x() {
        return catSpot.x
      },
      get z() {
        return catSpot.z
      },
      y: 0.05,
      reach: 0.95,
      label: 'Pet',
      run: hands.onPet,
    })
  }
  return spots
}

/**
 * The next thing a new pair has not done yet, worked out from the house itself.
 * With two people home, each is sent to something different.
 */
export function nextStep({
  home,
  place,
  carrying,
  parcels,
  spots,
}: {
  home: { me: Me; house: House } | null
  place: Place
  carrying: string | null
  parcels: Array<[string, number]>
  spots: Array<Spot>
}): { x: number; z: number } | null {
  const at = (id: string) => spots.find((spot) => spot.id === id) ?? null
  if (!home) return at('carrier')
  if (place !== 'flat') return null
  const { me, house } = home
  const fed = house.learned.some(
    ({ itemId, verdict }) =>
      verdict !== 'no' && findItem(itemId)?.kind === 'food',
  )
  const played = house.needs.fun.level !== STARTING_NEEDS.fun
  if (fed && played) return null
  if (carrying) return at('bowl') ?? at('rug')

  const isFood = (id: string) => findItem(id)?.kind === 'food'
  const open: Array<{ x: number; z: number }> = []
  if (!fed) {
    const waiting = parcels.find(([itemId]) => isFood(itemId))
    const coming = house.deliveries.some(({ itemId }) => isFood(itemId))
    const step = waiting
      ? at(`parcel-${waiting[0]}`)
      : !coming && house.wallet >= FOODS[0].price
        ? at('computer')
        : null
    if (step) open.push(step)
  }
  if (!played) {
    const step = at('boxes') ?? at('trash')
    if (step) open.push(step)
  }
  const both = house.players.filter((player) => player.online && !player.shift)
  const turn = both.findIndex((player) => player._id === me._id)
  return open[Math.min(Math.max(turn, 0), open.length - 1)] ?? null
}
