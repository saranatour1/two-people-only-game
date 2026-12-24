import { useMutation } from 'convex/react'
import { featureItem } from './features'
import { usePay } from './features/family/use-pay'
import { api } from '../../convex/_generated/api'
import {
  FOODS,
  FULL_LEVEL,
  ITEMS,
  NEED_ALARM_LEVEL,
  STARTING_NEEDS,
  findItem,
  itemName,
  needLevel,
} from '../../convex/lib/catalog'
import { jobClosed } from '../../convex/lib/hours'
import { whereFood } from './goals'
import { surname } from './surname'
import type { House, Landing, Me } from './types'
import { formatMoney } from '~/lib/format'
import type { Run } from './use-action'
import {
  DRAWN_BY_FEATURES,
  SHARED_PLACES,
  FLAT,
  HALL,
  doorX,
  inFrontDoor,
  inHall,
  onLanding,
  parcelSpot,
} from './world/levels'
import type { Place } from './world/levels'
import type { Seat } from './world/seats'
import { showAtOnce } from './use-current'
import { useNow } from './use-now'
import type { Spot } from './world/spot'
import { catSpot } from './world/walker'
import { serve, tease, teaseAtToys } from './features/care/helping'
import { OPEN_SHIFTS } from '../../convex/lib/parked'
import { FRONT_DOOR, JOBS, homeStep } from './outdoors/places'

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
  /** What you sit or lie on. */
  seat: Seat | null
  /** False while the pet is out, lost or with grandma. */
  petHome: boolean
  run: Run
  /** Finds you a seat of a group, or null when none is free. */
  seatIn: (group: string) => Seat | null
  onSit: (seat: Seat) => void
  onGetUp: () => void
  go: (to: Place, at: { x: number; z: number; turn: number }) => void
  onCarry: (itemId: string | null) => void
  onComputer: () => void
  onPhone: () => void
  onCarrier: () => void
}

/** Everything E can do right now, given where you are and what you hold. */
export function useSpots(hands: Hands): Array<Spot> {
  const feed = useMutation(api.house.feed)
  const play = useMutation(api.house.play)
  const playWithBox = useMutation(api.house.playWithBox)
  const takeBoxFromTrash = useMutation(api.house.takeBoxFromTrash)
  const pickUpBox = useMutation(api.house.pickUpBox).withOptimisticUpdate(
    (store) =>
      showAtOnce(store, ({ house }) =>
        house
          ? { house: { ...house, floorBox: null, boxes: house.boxes + 1 } }
          : {},
      ),
  )
  const ring = useMutation(api.neighbours.ring)
  const leaveBox = useMutation(api.neighbours.leaveBox)
  const takeBox = useMutation(api.neighbours.takeBox)
  const startShift = useMutation(api.house.startShift)
  const payOf = usePay(hands.house)
  const now = useNow()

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
  const use = (move: () => Promise<unknown>, then?: () => void) => async () => {
    if (!(await run(move))) return
    onCarry(null)
    then?.()
  }
  const pickUp = (move: () => Promise<unknown>) => async () => {
    if (await run(move)) onCarry('box')
  }

  const { seat } = hands
  const withIt = () => tease(Boolean(house.floorBox))
  /** Getting up works from the seat itself, sitting down from beside it. */
  const rest = (
    group: string,
    at: { x: number; z: number; y: number; name?: string; reach?: number },
  ): Array<Spot> => {
    if (seat?.group === group)
      return [
        {
          ...at,
          id: `up-${group}`,
          group,
          x: seat.x,
          z: seat.z,
          // Above their head, not in front of their face.
          y: seat.pose === 'lie' ? 1.8 : 1.75,
          label: 'Get up',
          run: hands.onGetUp,
        },
      ]
    const free = hands.seatIn(group)
    if (!free) return []
    const label = free.pose === 'lie' ? 'Lie down' : 'Sit'
    const run = () => hands.onSit(free)
    return [{ ...at, id: `rest-${group}`, group, label, run }]
  }

  // The feature that draws it says what there is to do.
  if (DRAWN_BY_FEATURES.includes(place)) return []

  if (place === 'jail')
    return [
      ...rest('bunk-0', { x: 1.2, z: -0.7, y: 2.1, name: 'Bunk' }),
      ...rest('bunk-1', { x: -1.2, z: -0.7, y: 2.1, name: 'Bunk' }),
    ]

  if (place === 'stairs') {
    if (!landing) return []
    const doors = landing.flats.flatMap(({ flat, boxOnMat }): Array<Spot> => {
      const at = {
        id: `door-${flat}`,
        group: `door-${flat}`,
        name: surname(landing.building, flat),
        x: doorX(flat),
        z: -1.5,
        y: 2.45,
      }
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
        ...HALL.door,
        y: HALL.floor + 1.6,
        label: 'Town',
        run: () => go('town', homeStep(hands.outfit)),
      },
    ]
  }

  if (place === 'town')
    return [
      {
        id: 'home',
        ...FRONT_DOOR,
        y: 1.6,
        reach: 3.2,
        label: 'Go in',
        run: () => go('stairs', inFrontDoor(hands.outfit)),
      },
      ...OPEN_SHIFTS.map((job): Spot => {
        const closed = jobClosed(job.id, now)
        return {
          id: `job-${job.id}`,
          x: JOBS[job.id].x,
          z: JOBS[job.id].z,
          y: 1.5,
          reach: 3,
          label: `${job.name}${closed ? `. ${closed}` : `, ${formatMoney(payOf(job.pay))}`}`,
          off: closed !== null,
          // Pressing it anyway makes the server say the same.
          run: () => void run(() => startShift({ shiftId: job.id })),
        }
      }),
    ]

  const spots: Array<Spot> = [
    {
      id: 'computer',
      ...SHARED_PLACES.computer,
      label: 'Computer',
      run: hands.onComputer,
    },
    { id: 'phone', ...SHARED_PLACES.phone, label: 'Phone', run: hands.onPhone },
    ...rest('sofa', SHARED_PLACES.sofa),
    ...rest('bed', SHARED_PLACES.bed),
    // It stands by the rug, where things in your hands go first.
    ...(carrying
      ? []
      : rest('easy-chair', { x: 3.75, z: 3.1, y: 2.15, name: 'Chair' })),
  ]
  // A brand new flat waits a moment for its address.
  const { flat: myDoor } = house
  if (myDoor !== null)
    spots.push({
      id: 'door',
      ...SHARED_PLACES.door,
      label: 'Go out',
      run: () => {
        // Of what the shop sells, only the cardboard is worth taking along.
        if (carrying !== 'box' && !staysInHandsOutside(carrying)) onCarry(null)
        go('stairs', onLanding(myDoor, hands.outfit))
      },
    })
  const item = carrying ? findItem(carrying) : undefined
  if (item?.kind === 'food') {
    const full = isFull(house, Date.now())
    spots.push({
      id: 'bowl',
      ...FLAT.bowl,
      y: 0.9,
      reach: 1.5,
      label: full ? `${house.petName} is full` : 'Serve',
      // Pressing it anyway makes the server say the same.
      off: full,
      run: use(() => feed({ itemId: item.id }), serve),
    })
  } else if (item?.kind === 'treat') {
    // See features/treats.
  } else if (item || carrying === 'box') {
    spots.push({
      id: 'rug',
      ...FLAT.floorBox,
      y: 1.1,
      reach: 1.5,
      label: item ? 'Unbox' : 'Put down',
      run: item
        ? use(() => play({ itemId: item.id }), withIt)
        : use(() => playWithBox()),
    })
  } else if (!carrying && !seat) {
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
        ...SHARED_PLACES.trash,
        label: 'Take box',
        run: pickUp(() => takeBoxFromTrash()),
      })
    if (house.floorBox)
      spots.push({
        id: 'floor-box',
        ...FLAT.floorBox,
        y: 0.9,
        // Nobody takes a box from under a pet.
        get reach() {
          return hands.petHome && catSpot.on === 'box' ? 0 : 1.2
        },
        label: 'Take box',
        run: pickUp(() => pickUpBox()),
      })
    const toys = house.learned.flatMap(({ itemId, verdict }) =>
      verdict === 'loves' &&
      findItem(itemId)?.kind === 'toy' &&
      house.inventory[itemId]
        ? [itemId]
        : [],
    )
    if (toys.length > 0)
      spots.push({
        id: 'toy',
        ...FLAT.toys,
        y: 1.1,
        label: 'Play',
        run: async () => {
          if (await run(() => play({ itemId: toys[0] }))) teaseAtToys(toys)
        },
      })
  }
  return spots
}

/** A pet that has had enough refuses its bowl. */
export const isFull = (house: House, now: number) =>
  needLevel('food', house.needs.food, now) >= FULL_LEVEL

/** Things that belong to a feature stay in your hands when you go out. */
export const staysInHandsOutside = (carrying: string | null) =>
  carrying !== null && featureItem(carrying) !== null

const FOOD_IS = {
  door: 'The food is by the front door.',
  fridge: 'There is food in the fridge.',
  cupboard: 'There is food in the kitchen cupboard.',
  pantry: 'There is food in the pantry.',
}

/** What the pet lacks, for the list of things to do. Nothing while it is out. */
export function complaints(
  house: House,
  parcels: Array<[string, number]>,
  /** Pet food that was put away in the kitchen. */
  away: Readonly<Record<string, number>>,
  /** What waits at the post office. */
  atPost: ReadonlyArray<string>,
  now: number,
): Array<{
  need: 'food' | 'fun'
  label: string
  detail: string
  opens?: 'shop' | 'map'
  urgent?: true
}> {
  const { petName, needs } = house
  const food = needLevel('food', needs.food, now)
  const { learned } = house
  const at = whereFood({ learned, parcels: parcels.map(([id]) => id), away })
  const comes = whereFood({
    learned,
    parcels: house.deliveries.map(({ itemId }) => itemId),
    away: {},
  })
  const isAtPost = whereFood({ learned, parcels: atPost, away: {} }) !== null
  return [
    ...(food <= NEED_ALARM_LEVEL && !comes
      ? [
          {
            need: 'food' as const,
            label: `Feed ${petName}`,
            ...(at
              ? { detail: FOOD_IS[at] }
              : isAtPost
                ? {
                    detail: 'The food is at the post office.',
                    opens: 'map' as const,
                  }
                : { detail: 'Buy some food.', opens: 'shop' as const }),
            ...(food < STARVING_BELOW_FOOD && { urgent: true as const }),
          },
        ]
      : []),
    ...(needLevel('fun', needs.fun, now) <= NEED_ALARM_LEVEL
      ? [
          {
            need: 'fun' as const,
            label: `Play with ${petName}`,
            detail: 'Put down a box, or go for a walk.',
          },
        ]
      : []),
  ]
}
/** Below this, food goes before everything else. */
const STARVING_BELOW_FOOD = 15

/** Something to do next: where to stand, and how the list says it. */
export type Step = {
  x: number
  z: number
  label: string
  detail?: string
  /** The shop is what it needs, and that opens from anywhere. */
  opens?: 'shop'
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
}): Step | null {
  const at = (id: string, label: string, detail?: string): Step | null => {
    const spot = spots.find((one) => one.id === id)
    return spot ? { x: spot.x, z: spot.z, label, detail } : null
  }
  if (!home) return at('carrier', 'Open the carrier', 'Your pet is inside.')
  if (place !== 'flat') return null
  const { me, house } = home
  const fed = house.learned.some(
    ({ itemId, verdict }) =>
      verdict !== 'no' && findItem(itemId)?.kind === 'food',
  )
  const played = house.needs.fun.level !== STARTING_NEEDS.fun
  if (fed && played) return null
  const { petName } = house
  if (carrying)
    return at('bowl', `Feed ${petName}`) ?? at('rug', `Play with ${petName}`)

  const isFood = (id: string) => findItem(id)?.kind === 'food'
  const open: Array<Step> = []
  if (!fed) {
    const waiting = parcels.find(([itemId]) => isFood(itemId))
    const coming = house.deliveries.some(({ itemId }) => isFood(itemId))
    const step = waiting
      ? at(`parcel-${waiting[0]}`, 'Pick up the food', FOOD_IS.door)
      : !coming && house.wallet >= FOODS[0].price
        ? at('computer', 'Buy some food', 'Use the computer, or click here.')
        : null
    if (step) open.push(waiting ? step : { ...step, opens: 'shop' })
  }
  if (!played) {
    const step =
      at('boxes', `Play with ${petName}`, 'There is a box in the kitchen.') ??
      at('trash', `Play with ${petName}`, 'Take the box out of the trash.')
    if (step) open.push(step)
  }
  const both = house.players.filter((player) => player.online && !player.shift)
  const turn = both.findIndex((player) => player._id === me._id)
  return open[Math.min(Math.max(turn, 0), open.length - 1)] ?? null
}
