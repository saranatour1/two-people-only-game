import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { findItem, itemName } from '../../../../convex/lib/catalog'
import { cookedName, isForPet } from '../../../../convex/lib/cooking'
import {
  FOOD,
  FOOD_IDS,
  PET_FOOD,
  isFood,
  isThing,
  needsWashing,
  thingName,
} from '../../../../convex/lib/kitchen'
import { standAt } from '../../world/walker'
import { handsFree } from '../feature'
import type { Additions, FeatureGame } from '../feature'
import { BowlIcon } from '../../ui/icons'
import { useBowl } from '../death/use-bowl'
import { BAG } from '../store/use-store'
import { MAX_ARMFUL, MEAL, armfulOf, itemOf, thingsIn } from './items'
import { LookIn } from './look-in'
import {
  BAG_AT,
  DINING,
  OPEN_DOOR,
  PILES,
  STORES,
  STORE_IDS,
  TABLE_SPOT,
} from './places'
import type { StoreId } from './places'
import { putDown } from './sound'
import { useCooking } from './use-cooking'
import { RUMMAGE, openedBy, shelvesOf } from './view'
import { useHome } from '../../use-home'
import { onDemand } from '../../ui/on-demand'

const Cookbook = onDemand(async () => (await import('./cookbook')).Cookbook)

const Scene = lazy(() => import('./scene'))

/** How long the door is open while you put something in, and when it lands. */
const PUT_IN = { lands: 750, shuts: 1_350 }
const NOTICE_MS = 5_000
const listFormat = new Intl.ListFormat('en', { type: 'conjunction' })
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

export function useKitchen(game: FeatureGame | null): Additions {
  const state = useHome(
    'kitchen',
    game ? { householdId: game.house._id } : 'skip',
  )
  const putAway = useMutation(api.kitchen.putAway)
  const unpack = useMutation(api.kitchen.unpack)
  const put = useMutation(api.kitchen.put)
  const clear = useMutation(api.kitchen.clear)
  const [store, setStore] = useState<StoreId | 'cookbook'>('fridge')
  const [busy, setBusy] = useState(false)
  const [told, setTold] = useState<string | null>(null)
  /** Why something stayed on its shelf. The notice does not show over them. */
  const [refused, setRefused] = useState<string | null>(null)
  useEffect(() => {
    if (!told) return
    const timer = setTimeout(() => setTold(null), NOTICE_MS)
    return () => clearTimeout(timer)
  }, [told])
  const latest = useRef(game)
  latest.current = game

  // Butter and plates stay at home, whatever it was that took you out.
  const { place, carrying = null } = game ?? {}
  const things = thingsIn(carrying)
  const staysHome = things.length > 0 || carrying === MEAL
  useEffect(() => {
    if (place !== 'flat' && staysHome) latest.current?.carry(null)
  }, [place, staysHome])

  const kitchen = state ?? {}
  const bowlIsDirty = useBowl(game) === 'dirty'
  const cooking = useCooking(
    state ? game : null,
    { ...kitchen, bowlIsDirty },
    setTold,
    () => {
      setStore('cookbook')
      game?.open()
    },
  )
  const partner = game?.partner ?? null
  const shelves = shelvesOf(kitchen, [carrying, partner?.spot?.carrying])
  const table = kitchen.table ?? []
  const hasBag = Object.keys(kitchen.bag ?? {}).length > 0
  const free = game?.doing.state === 'free'
  const opened =
    game && state && game.isOpen && free && place === 'flat' ? store : null
  const looking = opened === 'cookbook' ? null : opened
  const { meal, dirty } = kitchen
  const added: Additions = {
    scenes: {
      flat: (
        <Scene
          kitchen={kitchen}
          shelves={shelves}
          bagWaits={
            hasBag && carrying !== BAG && partner?.spot?.carrying !== BAG
          }
          panIsOut={carrying === MEAL || partner?.spot?.carrying === MEAL}
          platesAreOut={[carrying, partner?.spot?.carrying].some((one) =>
            thingsIn(one).includes('plates'),
          )}
          bowlIsDirty={bowlIsDirty}
          partner={partner}
          here={game !== null && place === 'flat'}
          looking={looking}
        />
      ),
    },
    notice: cooking.notice ?? told,
    inHand:
      carrying === MEAL && meal
        ? {
            name: cookedName(meal.dish),
            ...(isForPet(meal.dish) && {
              hint: `Take it to the bowl of ${game?.house.petName}.`,
            }),
          }
        : carrying === itemOf('plates') && dirty
          ? { name: 'Dirty plates', hint: 'Wash them up at the sink.' }
          : null,
    icon:
      free && needsWashing(kitchen)
        ? {
            label: 'Do the dishes',
            detail: 'At the sink, under the kitchen window.',
            Icon: BowlIcon,
          }
        : null,
  }
  if (!game || !state || !free || place !== 'flat') return added

  const { run, carry, pose, seat, house } = game
  const partnerOpens = openedBy(
    partner?.spot?.place === 'flat' ? partner.spot : undefined,
  )
  if (partnerOpens === 'fridge') added.blocks = { flat: [OPEN_DOOR] }

  const nameOf = (id: string) => {
    const item = findItem(id)
    return isThing(id)
      ? thingName(id)
      : item
        ? itemName(item, house.species)
        : id
  }

  /** What of the shopping belongs behind another door, so nobody looks for it here. */
  const goesElsewhere = (into: StoreId) => {
    const told = STORE_IDS.filter((id) => id !== into).flatMap((other) => {
      const names = [
        ...FOOD_IDS.filter((id) => kitchen.bag?.[id] && FOOD[id].at === other),
        ...Object.keys(PET_FOOD).filter(
          (id) => house.inventory[id] && PET_FOOD[id] === other,
        ),
      ].map((id) => nameOf(id).toLowerCase())
      return names.length > 0
        ? [`In the ${STORES[other].name}: ${listFormat.format(names)}.`]
        : []
    })
    return told.length > 0 ? told.join(' ') : null
  }

  /** Opens the door, puts it in, and shuts the door again. */
  const putIn = async (
    into: StoreId,
    move: () => Promise<unknown>,
    /** What belongs behind the other door and stays in your hands. */
    left: string | null = null,
  ) => {
    if (busy) return
    setBusy(true)
    standAt(STORES[into].front)
    pose(RUMMAGE)
    await pause(PUT_IN.lands)
    if (await run(move)) {
      latest.current?.carry(left)
      putDown('')
    }
    await pause(PUT_IN.shuts - PUT_IN.lands)
    latest.current?.pose(null)
    setBusy(false)
  }

  /** What the thing in your hands does at the fridge or the cupboard. */
  const putInSpot = (
    into: StoreId,
  ): { label: string; run: () => void } | null => {
    const label = `Put in the ${STORES[into].name}`
    if (things.length > 0) {
      const left = things.filter(
        (id) => (isFood(id) ? FOOD[id].at : 'cupboard') !== into,
      )
      return left.length < things.length
        ? {
            label,
            run: () => void putIn(into, async () => null, armfulOf(left)),
          }
        : null
    }
    if (carrying === BAG)
      return {
        label: 'Put the shopping away',
        run: () => {
          const elsewhere = goesElsewhere(into)
          void putIn(into, async () => {
            await unpack()
            if (elsewhere) setTold(elsewhere)
          })
        },
      }
    if (carrying && PET_FOOD[carrying] === into)
      return {
        label,
        run: () => void putIn(into, () => putAway({ itemId: carrying })),
      }
    return null
  }

  const { spots } = cooking
  if (!seat)
    for (const id of STORE_IDS) {
      const { spot, name } = STORES[id]
      const at = {
        ...spot,
        reach: 1.15,
        group: `kitchen-${id}`,
        name: name[0].toUpperCase() + name.slice(1),
      }
      const own = putInSpot(id)
      if (own) spots.push({ ...at, ...own, id: `kitchen-${id}-put` })
      // The shopping goes in first. Anything else can be swapped.
      if (carrying !== BAG)
        spots.push({
          ...at,
          id: `kitchen-${id}`,
          label:
            things.length > 0
              ? `Take more from the ${name}`
              : own
                ? 'Swap for something else'
                : `Open the ${name}`,
          run: () => {
            if (busy) return
            setRefused(null)
            setStore(id)
            game.open()
          },
        })
    }

  if (!seat && !carrying && hasBag && partner?.spot?.carrying !== BAG)
    spots.push({
      id: 'kitchen-bag',
      ...BAG_AT,
      y: 0.9,
      label: 'Take the shopping',
      run: () => carry(BAG),
    })

  const at = { ...TABLE_SPOT, group: DINING, name: 'Table' }
  if (seat?.group === DINING)
    spots.push({
      ...at,
      id: 'table-up',
      x: seat.x,
      z: seat.z,
      y: 1.75,
      label: 'Get up',
      run: game.getUp,
    })
  else if (!seat && things.length > 0)
    spots.push({
      ...at,
      id: 'table-put',
      label: 'Put on the table',
      run: () =>
        void run(async () => {
          const [thing, ...more] = things
          const { left, why } = await put({ thing, more })
          latest.current?.carry(armfulOf(left.filter(isThing)))
          putDown(thing)
          if (why) setTold(why)
        }),
    })
  else if (!seat && !carrying) {
    spots.push({
      ...at,
      id: 'table-sit',
      first: true,
      label: 'Sit',
      run: () => game.sit(DINING),
    })
    // The last thing that got there is the first to leave.
    for (const id of [...table].reverse())
      if (isThing(id))
        spots.push({
          ...at,
          id: `table-take-${id}`,
          label: `Take ${id === 'plates' && kitchen.dirty ? 'dirty ' : ''}${nameOf(id).toLowerCase()}`,
          run: () =>
            void run(async () => {
              await clear({ thing: id })
              latest.current?.carry(itemOf(id))
            }),
        })
  }

  const take = (id: string) => {
    // What came out of here goes back. Anything else has to go first.
    const petFood = carrying && PET_FOOD[carrying] ? carrying : null
    if (!handsFree(carrying) && things.length === 0 && !petFood) {
      // The notice does not show over the shelves.
      game.close()
      setTold('Your hands are full. Put that down first.')
      return
    }
    const home = petFood && PET_FOOD[petFood]
    // Or it would be gone, behind a door that nobody opened.
    if (home && home !== looking) {
      setRefused(
        `Your hands are full. What you hold goes in the ${STORES[home].name}.`,
      )
      return
    }
    if (isThing(id) && !petFood) {
      // The door stays open, for as many more as you can hold.
      const isFull = things.length >= MAX_ARMFUL
      setRefused(isFull ? 'You cannot hold any more.' : null)
      if (!isFull) carry(armfulOf([...things, id]))
    } else if (things.length > 0)
      setRefused('Pet food goes on its own. Put the rest back first.')
    else
      void run(async () => {
        if (petFood) {
          await putAway({ itemId: petFood })
          latest.current?.carry(null)
        }
        if (!isThing(id)) await putAway({ itemId: id, back: true })
        latest.current?.carry(isThing(id) ? itemOf(id) : id)
        if (!isThing(id)) latest.current?.close()
      })
  }

  return {
    ...added,
    spots,
    sheet:
      opened === 'cookbook' ? (
        <Cookbook
          kitchen={kitchen}
          petName={house.petName}
          onClose={game.close}
        />
      ) : (
        looking && (
          <LookIn
            game={game}
            store={looking}
            things={Object.entries(PILES).flatMap(([id, pile]) =>
              pile.store === looking && shelves[id] > 0
                ? [{ id, name: nameOf(id), count: shelves[id] }]
                : [],
            )}
            held={things.map((id) => nameOf(id))}
            refused={refused}
            onTake={take}
            onPutBack={(index) => {
              setRefused(null)
              carry(armfulOf(things.filter((_, at) => at !== index)))
            }}
            onClose={game.close}
          />
        )
      ),
  }
}
