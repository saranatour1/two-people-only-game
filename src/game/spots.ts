import { useMutation } from 'convex/react'
import { timeAtHome } from './clock'
import { featureItem } from './features'
import { PIECE } from './features/trash/use-trash'
import { usePay } from './features/family/use-pay'
import { api } from '~/lib/api'
import {
  FULL_LEVEL,
  ITEMS,
  NEED_ALARM_LEVEL,
  findItem,
  itemName,
  leftToPickUp,
  needLevel,
  SHIFTS,
} from '../../convex/lib/catalog'
import { jobClosed, timeAt } from '../../convex/lib/hours'
import { hasFreeBox } from '../../convex/lib/trash'
import { FOOD_IS, whereFood } from './goals'
import { surname } from './surname'
import type { House, Landing } from './types'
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
import { useHome } from './use-home'
import { useNow } from './use-now'
import type { Spot } from './world/spot'
import { catSpot } from './world/walker'
import { serve, tease, teaseAtToys } from './features/care/helping'
import { FRONT_DOOR, JOBS, homeStep } from './outdoors/places'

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
    const left = leftToPickUp(house.inventory, id, carried)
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
  seat: Seat | null
  petHome: boolean
  run: Run
  seatIn: (group: string) => Seat | null
  onSit: (seat: Seat) => void
  onGetUp: () => void
  go: (to: Place, at: { x: number; z: number; turn: number }) => void
  onCarry: (itemId: string | null) => void
  onComputer: () => void
  onPhone: () => void
  onCarrier: () => void
}

export function useSpots(hands: Hands): Array<Spot> {
  const feed = useMutation(api.house.feed)
  const pickUpParcel = useMutation(api.house.pickUp)
  const play = useMutation(api.house.play)
  const playWithBox = useMutation(api.house.playWithBox)
  const takeBoxFromTrash = useMutation(api.house.takeBoxFromTrash)
  const pickUpBox = useMutation(api.house.pickUpBox).withOptimisticUpdate(
    (store) =>
      showAtOnce(store, ({ house }) =>
        house ? { house: { ...house, floorBox: null } } : {},
      ),
  )
  const ring = useMutation(api.neighbours.ring)
  const leaveBox = useMutation(api.neighbours.leaveBox)
  const takeBox = useMutation(api.neighbours.takeBox)
  const startShift = useMutation(api.house.startShift)
  const payOf = usePay(hands.house)
  const now = useNow()
  const trash = useHome(
    'trash',
    hands.house ? { householdId: hands.house._id } : 'skip',
  )
  const isBoxThere = hasFreeBox(trash, now)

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

  const use = (move: () => Promise<unknown>, then?: () => void) => async () => {
    if (!(await run(move))) return
    onCarry(null)
    then?.()
  }
  const pickUp =
    (move: () => Promise<unknown>, as = 'box') =>
    async () => {
      if (await run(move)) onCarry(as)
    }

  const takeParcel = async (itemId: string) => {
    onCarry(itemId)
    if (!(await run(() => pickUpParcel({ itemId })))) onCarry(null)
  }

  const { seat } = hands
  const withIt = () => tease(Boolean(house.floorBox))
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
        label: 'Go in',
        run: () => go('stairs', inFrontDoor(hands.outfit)),
      },
      ...SHIFTS.map((job): Spot => {
        const closed = jobClosed(job.id, timeAtHome(now))
        return {
          id: `job-${job.id}`,
          x: JOBS[job.id].x,
          z: JOBS[job.id].z,
          y: 1.5,
          reach: 3,
          label: `${job.name}${closed ? `. ${closed}` : `, ${formatMoney(payOf(job.pay))}`}`,
          off: closed !== null,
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
    ...(carrying
      ? []
      : rest('easy-chair', { x: 3.75, z: 3.1, y: 2.15, name: 'Chair' })),
  ]
  const { flat: myDoor } = house
  if (myDoor !== null)
    spots.push({
      id: 'door',
      ...SHARED_PLACES.door,
      label: 'Go out',
      run: () => {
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
      off: full,
      run: use(() => feed({ itemId: item.id }), serve),
    })
  } else if (item?.kind === 'treat') {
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
        run: () => void takeParcel(itemId),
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
        label: isBoxThere
          ? 'Take box'
          : `No box until ${timeAt(timeAtHome(trash?.boxFrom ?? 0))}`,
        off: !isBoxThere,
        run: pickUp(() => takeBoxFromTrash()),
      })
    if (house.floorBox)
      spots.push({
        id: 'floor-box',
        ...FLAT.floorBox,
        y: 0.9,
        get reach() {
          return hands.petHome && catSpot.on === 'box' ? 0 : 1.2
        },
        label: 'Throw box away',
        run: pickUp(() => pickUpBox(), `${PIECE}cardboard`),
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

export const isFull = (house: House, now: number) =>
  needLevel('food', house.needs.food, now) >= FULL_LEVEL

export const staysInHandsOutside = (carrying: string | null) =>
  carrying !== null && featureItem(carrying) !== null

export function complaints(
  house: House,
  parcels: Array<[string, number]>,
  away: Readonly<Record<string, number>>,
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
const STARVING_BELOW_FOOD = 15
