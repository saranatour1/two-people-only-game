import { useMutation, useQuery } from 'convex/react'
import { lazy, useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { NEED_ALARM_LEVEL, needLevel } from '../../../../convex/lib/catalog'
import { cookedName } from '../../../../convex/lib/cooking'
import { FOOD, stockOf } from '../../../../convex/lib/kitchen'
import { defaultLook } from '../../../../convex/lib/look'
import { isBig } from '../../../../convex/lib/petLooks'
import { SNACK_IDS, isWaiting } from '../../../../convex/lib/visits'
import type { SnackId } from '../../../../convex/lib/visits'
import { newFollowers } from '../../followers'
import { staysInHandsOutside } from '../../spots'
import { surname } from '../../surname'
import { DoorIcon } from '../../ui/icons'
import { useHome } from '../../use-home'
import { useNow } from '../../use-now'
import { clutterBlocks } from '../../world/clutter'
import {
  SHARED_PLACES,
  FLAT_EITHER_WAY,
  inHall,
  onLanding,
} from '../../world/levels'
import type { Block } from '../../world/levels'
import { thought } from '../../world/mood'
import { petTraits } from '../../world/pet-body'
import { boxBlock } from '../../world/pet-places'
import { petSpot } from '../../world/pet-spot'
import { SEATS, seatAt } from '../../world/seats'
import type { Spot } from '../../world/spot'
import type { Neighbour } from '../../world/stage'
import { catSpot, mover, standAt, walker } from '../../world/walker'
import { blocksOf } from '../air/places'
import { tubScene } from '../bath/places'
import { hand, heldScene } from '../care/hand'
import type { Bond } from '../care/hand'
import { kneelAt } from '../care/kneel'
import type { Additions, FeatureGame } from '../feature'
import { MEAL } from '../kitchen/items'
import { STORES, TABLE_SPOT } from '../kitchen/places'
import { RUMMAGE } from '../kitchen/view'
import { isResting } from '../moves/moves'
import { allSeats } from '..'
import { AtTheDoor } from './at-the-door'

const Room = lazy(() => import('./scene'))
const Guests = lazy(() =>
  import('./scene').then(({ Guests }) => ({ default: Guests })),
)

const NOTE_MS = 5_000
/** Nobody has to go because the hosts look out of the door for a moment. */
const LEAVES_WHEN_ALONE_MS = 5_000
/** How long you stay down with the pet, and how long that shows. */
const GUEST_STROKES_MS = 2_600
/** With your hands in their fridge. */
const TAKES_SNACK_MS = 900
const LIES = { gesture: { id: 'lie', count: 0 }, carrying: null }

export function useVisits(game: FeatureGame | null): Additions | null {
  const now = useNow()
  const state = useHome(
    'visits',
    game ? { householdId: game.house._id } : 'skip',
  )
  const letIn = useMutation(api.visits.letIn)
  const sendOut = useMutation(api.visits.sendOut)
  const leave = useMutation(api.visits.leave)
  const greet = useMutation(api.visits.greet)
  const snack = useMutation(api.visits.snack)
  const dine = useMutation(api.visits.dine)
  const [note, setNote] = useState<string | null>(null)
  /** The ring you did not want to answer. */
  const [ignored, setIgnored] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!note) return
    const timer = setTimeout(() => setNote(null), NOTE_MS)
    return () => clearTimeout(timer)
  }, [note])

  const latest = useRef(game)
  latest.current = game
  const place = game?.place
  const nameOf = (flat: number) => surname(game?.house.building ?? 0, flat)

  // In through the door once they have opened, and out again when it is over.
  const mine = state?.mine ?? null
  const isKnown = Boolean(state)
  const isFree = game?.doing.state === 'free'
  /** The visit you walked in for, and where that was. */
  const entered = useRef<{ at: number; flat: number } | null>(null)
  useEffect(() => {
    const game = latest.current
    if (!game || !isKnown) return
    if (mine && place === 'visit') return
    if (
      mine &&
      place === 'stairs' &&
      isFree &&
      entered.current?.at !== mine.at
    ) {
      entered.current = mine
      if (!staysInHandsOutside(game.carrying)) game.carry(null)
      game.go('visit', inHall(game.outfit))
      setNote(`${nameOf(mine.flat)} let you in. Help yourself in the kitchen.`)
    } else if (mine) {
      // Off to somewhere else, or back after a reload.
      void leave().catch(() => undefined)
    } else if (place === 'visit') {
      const flat = entered.current?.flat ?? game.house.flat ?? 0
      game.go('stairs', onLanding(flat, game.outfit))
    }
  }, [isKnown, mine?.at, place, isFree, leave])

  // Whoever else is in the same flat.
  const flat =
    place === 'visit'
      ? mine?.flat
      : place === 'flat' && state?.guests.length
        ? game?.house.flat
        : undefined
  const at = flat === undefined || flat === null ? 'skip' : { flat }
  const people = useQuery(api.visits.people, at)
  const steps = useQuery(api.visits.steps, people?.length ? at : 'skip')
  const room = useQuery(api.visits.room, place === 'visit' ? at : 'skip')
  const [followers] = useState(newFollowers)
  const inside = useMemo(() => {
    const stepOf = new Map(steps?.map((one) => [one.userId, one]))
    return (people ?? []).flatMap((one) => {
      const step = stepOf.get(one.userId)
      return one.inBed || step ? [{ ...one, step }] : []
    })
  }, [people, steps])
  useEffect(
    () =>
      followers.hear(
        inside.flatMap(({ userId, inBed, step }) =>
          step && !inBed ? [[userId, step] as const] : [],
        ),
      ),
    [followers, inside],
  )
  const bodies = inside.flatMap(
    ({ userId, flat, resident, look: worn, inBed, step }): Array<Neighbour> => {
      const look = worn ?? defaultLook(resident ? 1 : 0)
      const tag = { name: nameOf(flat), second: resident === 1 }
      if (inBed) {
        const bed = SEATS.find(({ id }) => id === `bed-${resident}`)
        return bed
          ? [
              {
                id: userId,
                spot: { ...bed, ...LIES },
                look: { ...look, glasses: null },
                tag,
                carrying: null,
                inBed,
              },
            ]
          : []
      }
      return step
        ? [
            {
              id: userId,
              spot: step.spot,
              live: () => followers.now(userId),
              look,
              tag,
              carrying: step.spot.carrying,
            },
          ]
        : []
    },
  )

  // Nobody stays in a flat without the people who live there.
  const isAlone =
    place === 'visit' &&
    people !== undefined &&
    (people?.length === 0 || steps !== undefined) &&
    !inside.some(({ isHost, inBed }) => isHost && !inBed)
  useEffect(() => {
    if (!isAlone) return
    const timer = setTimeout(() => {
      setNote('Your hosts have gone, so you left too.')
      void leave().catch(() => undefined)
    }, LEAVES_WHEN_ALONE_MS)
    return () => clearTimeout(timer)
  }, [isAlone, leave])

  // The pet, as far as a guest gets to know it.
  const pet = room?.pet
  const stroke = pet?.stroke
  const isCross = (pet?.crossUntil ?? 0) > now
  const bond: Bond = isCross
    ? 'cross'
    : stroke && now - stroke.at < GUEST_STROKES_MS && stroke.feels !== 'enough'
      ? stroke.feels
      : null

  if (!game || !state) return null
  const { house, carrying, run, pose } = game
  const free = isFree && !busy
  const { knock, guests, rang } = state

  if (place === 'stairs')
    return {
      notice:
        note ??
        (rang && !mine && isWaiting(rang, now)
          ? `You rang at ${nameOf(rang.flat)}. Wait at the door.`
          : null),
    }

  if (place === 'flat') {
    const isThere = knock && isWaiting(knock, now) && isFree ? knock : null
    const open = () => void run(() => letIn())
    const names = [...new Set(guests.map(({ flat }) => nameOf(flat)))]
    const spots: Array<Spot> = []
    if (isThere)
      spots.push({
        ...SHARED_PLACES.door,
        id: 'let-in',
        first: true,
        label: `Let ${nameOf(isThere.flat)} in`,
        run: open,
      })
    if (guests.length && isFree)
      spots.push({
        ...SHARED_PLACES.door,
        id: 'goodbye',
        label: 'Say goodbye to your guests',
        run: () => void run(() => sendOut()),
      })
    return {
      spots,
      scenes: bodies.length ? { flat: <Guests list={bodies} /> } : undefined,
      icon: guests.length
        ? {
            label: `${names.join(' and ')} ${names.length > 1 ? 'are' : 'is'} here`,
            detail: 'Say goodbye at your front door.',
            Icon: DoorIcon,
          }
        : null,
      call: isThere && isThere.at !== ignored && (
        <AtTheDoor
          name={nameOf(isThere.flat)}
          onLetIn={open}
          onIgnore={() => setIgnored(isThere.at)}
        />
      ),
      notice: note,
    }
  }
  if (place !== 'visit') return { notice: note }
  if (!room || !pet) return {}

  const seatOf = ({ spot }: (typeof bodies)[number]) =>
    isResting(spot.gesture?.id) ? seatAt(allSeats(), 'flat', spot) : null
  const seats = bodies.map(seatOf).filter((seat) => seat !== null)
  const holder = bodies.find(({ id }) => id === pet.lapOf)
  const traits = petTraits(pet.look)
  const inBath = (pet.bathUntil ?? 0) > now
  const chair = room.chairAside ? 'aside' : 'front'
  const blocks: Array<Block> = [
    ...blocksOf(chair, room.window),
    ...clutterBlocks({ boxes: room.boxes, parcels: [], lovedToys: [] }),
    ...(room.floorBox ? [boxBlock(traits.box)] : []),
  ]
  const isLow = (need: 'food' | 'fun') =>
    needLevel(need, pet.needs[need], now) <= NEED_ALARM_LEVEL
  const mood = isLow('food') ? 'hungry' : isLow('fun') ? 'bored' : 'content'
  const held = pet.held && pet.held.until > now ? heldScene(pet.held) : null

  /** Down on your knees, unless it lies on something. */
  const stroking = async () => {
    const { x, z, turn, on } = hand.at
    const isUp = catSpot.y > 0.1 && on !== 'box'
    const at =
      !isUp &&
      kneelAt(FLAT_EITHER_WAY, hand.at, {
        you: walker,
        partner: null,
        away: on === 'box' ? 0.9 : isBig(pet.look) ? 0.68 : 0.6,
      })
    standAt(at || { ...walker, turn: Math.atan2(x - walker.x, z - walker.z) })
    if (at) pose('kneel')
    const { doing } = mover
    hand.doing.own.stroke = { place: 'back', at: performance.now() }
    setTimeout(() => {
      if (at && mover.doing === doing) latest.current?.pose(null)
    }, GUEST_STROKES_MS)
    await run(async () => {
      const feels = await greet({
        x,
        z,
        turn,
        ...((on === 'bed' || on === 'sofa' || on === 'box') && { on }),
      })
      if (feels) setNote(SAYS[feels](pet.name))
    })
  }

  const help = async (id: SnackId) => {
    const store = FOOD[id].at
    setBusy(true)
    standAt(STORES[store].front)
    pose(RUMMAGE)
    await new Promise((done) => setTimeout(done, TAKES_SNACK_MS))
    if (await run(() => snack({ food: id })))
      setNote(`You ate some of their ${FOOD[id].name.toLowerCase()}.`)
    latest.current?.pose(null)
    setBusy(false)
  }

  const spots: Array<Spot> = [
    {
      ...SHARED_PLACES.door,
      id: 'leave',
      label: 'Say goodbye',
      run: () => void run(() => leave()),
    },
  ]
  const { meal } = room.kitchen
  if (free && !carrying) {
    if (pet.isHere && !inBath && !isCross)
      spots.push(
        petSpot(pet.name, {
          id: 'greet',
          label: 'Stroke',
          run: () => void stroking(),
        }),
      )
    for (const id of SNACK_IDS) {
      const { name, at } = FOOD[id]
      const { spot, name: store } = STORES[at]
      if (stockOf(room.kitchen, id) < 1) continue
      spots.push({
        ...spot,
        reach: 1.15,
        group: `their-${at}`,
        name: `Their ${store}`,
        id: `snack-${id}`,
        label: `Eat ${name.toLowerCase()}`,
        run: () => void help(id),
      })
    }
    if (meal?.served)
      spots.push({
        ...TABLE_SPOT,
        id: 'dine',
        name: 'Table',
        label: `Eat ${cookedName(meal.dish)}`,
        run: () =>
          void run(async () => {
            await dine()
            setNote(`You ate a portion of their ${cookedName(meal.dish)}.`)
          }),
      })
  }
  return {
    spots,
    blocks: { visit: blocks },
    scenes: {
      visit: (
        <Room
          boxes={room.boxes}
          hasBox={room.floorBox !== null}
          window={room.window}
          chair={chair}
          kitchen={room.kitchen}
          panIsOut={bodies.some(({ carrying }) => carrying === MEAL)}
          seats={seats}
          people={bodies}
          pet={
            pet.isHere
              ? {
                  look: pet.look,
                  mood,
                  lap: holder ? seatOf(holder) : null,
                  box: room.floorBox,
                  strange: {
                    bond,
                    held: inBath ? tubScene(traits.climbs) : held,
                  },
                }
              : null
          }
          thinks={thought(mood, bond, null, house.species)}
          blocks={blocks}
        />
      ),
    },
    notice: note,
  }
}

const SAYS = {
  loves: (pet: string) => `${pet} likes you. Do not tell your hosts.`,
  likes: (pet: string) => `${pet} puts up with you.`,
  hates: (pet: string) => `${pet} does not know you, and shows it.`,
  enough: (pet: string) => `${pet} wants to be left alone.`,
}
