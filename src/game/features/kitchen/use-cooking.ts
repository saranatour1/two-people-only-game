import { useMutation } from 'convex/react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  STIRS_FOR_PERFECT,
  STIR_ONCE_TAKES_MS,
  cookedName,
  dishOf,
  isForPet,
  isRecipe,
  stageOf,
} from '../../../../convex/lib/cooking'
import { msUntilHungry } from '../../../../convex/lib/doner'
import { isBottled } from '../../../../convex/lib/drinks'
import { DIRTY_PAN_TEXT, isFood } from '../../../../convex/lib/kitchen'
import type { FoodId, Kitchen } from '../../../../convex/lib/kitchen'
import { addArmfulToPan, nextStepTip } from '../../../../convex/lib/recipes'
import { useNow } from '../../use-now'
import { isFull } from '../../spots'
import { SHARED_PLACES, FLAT } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { mover, standAt } from '../../world/walker'
import { serve as kneel } from '../care/helping'
import type { FeatureGame } from '../feature'
import { verdictOn } from '../fishing/words'
import { MEAL, armfulOf, thingsIn } from './items'
import {
  COOK_AT,
  DINING,
  DINING_SEATS,
  SINK_AT,
  STOVE_SPOT,
  TABLE_SPOT,
} from './places'
import { chew, putDown, scrub, stirred } from './sound'
import { useHome } from '../../use-home'

/** For each thing in the sink. */
const SCRUB_EACH_MS = 1_600
const BITES = 4
const BITE_MS = 1_200
const SAID_MS = 7_000
const MINUTE = 60_000
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** The stove, dinner, and washing up afterwards. */
export function useCooking(
  game: FeatureGame | null,
  kitchen: Kitchen & { bowlIsDirty: boolean },
  tell: (text: string) => void,
  openCookbook: () => void,
): { spots: Array<Spot>; notice: string | null } {
  const now = useNow()
  const doner = useHome(
    'doner',
    game ? { householdId: game.house._id } : 'skip',
  )
  const addToPan = useMutation(api.kitchen.addToPan)
  const emptyPan = useMutation(api.kitchen.emptyPan)
  const turnOn = useMutation(api.kitchen.turnOn)
  const stir = useMutation(api.kitchen.stir)
  const takeOff = useMutation(api.kitchen.takeOff)
  const serve = useMutation(api.kitchen.serve)
  const scrape = useMutation(api.kitchen.scrape)
  const eat = useMutation(api.kitchen.eat)
  const serveToPet = useMutation(api.kitchen.serveToPet)
  const wash = useMutation(api.kitchen.wash)
  const [busy, setBusy] = useState(false)
  /** Whether you are at it, and whether you pressed again in the meantime. */
  const stirring = useRef({ now: false, again: false })
  const latest = useRef(game)
  latest.current = game

  const { pan, meal, dirty, greasy, bowlIsDirty, table = [], said } = kitchen
  const stage = stageOf(pan, now)
  const { place, carrying = null } = game ?? {}
  // Somebody else ate it, or scraped it out.
  const isGone = carrying === MEAL && !meal
  useEffect(() => {
    if (isGone) latest.current?.carry(null)
  }, [isGone])
  // The clock on the stove. Only for who is there to hear it.
  const isDone = stage === 'done' && place === 'flat'
  const dish = pan && cookedName(dishOf(pan.in))
  const latestTell = useRef({ tell, dish })
  latestTell.current = { tell, dish }
  useEffect(() => {
    const { tell, dish } = latestTell.current
    if (isDone) tell(`${dish}: done. Take the pan off the stove.`)
  }, [isDone])
  // Only for whoever has the spoon.
  const isStirred =
    stage === 'cooking' && (pan?.stirs ?? 0) >= STIRS_FOR_PERFECT
  useEffect(() => {
    if (isStirred && stirring.current.now)
      latestTell.current.tell(
        'That is enough stirring. Take it off when it is done.',
      )
  }, [isStirred])

  const notice = said && now - said.at < SAID_MS ? said.text : null
  const spots: Array<Spot> = []
  if (!game || place !== 'flat' || game.doing.state !== 'free')
    return { spots, notice }

  const { run, seat, partner, me } = game
  const things = thingsIn(carrying)
  const foods = things.filter(
    (id): id is FoodId => isFood(id) && !isBottled(id),
  )
  /** Once through the pan, and on for as long as you keep pressing. */
  const stirOn = async () => {
    if (stirring.current.now) {
      stirring.current.again = true
      return
    }
    standAt(COOK_AT)
    latest.current?.pose('stir')
    do {
      stirring.current = { now: true, again: false }
      stirred()
      await pause(STIR_ONCE_TAKES_MS)
      // Unless you walked away from it.
      if (mover.doing?.id !== 'stir') break
      void run(() => stir())
    } while (stirring.current.again)
    stirring.current.now = false
    if (mover.doing?.id === 'stir') latest.current?.pose(null)
  }

  const stove = (id: string, label: string, act: () => void) =>
    spots.push({
      ...STOVE_SPOT,
      id: `stove-${id}`,
      group: 'stove',
      name: 'Stove',
      label,
      // Grandma's bowl stands right beside it, and dinner does not wait.
      ...(stage !== 'cold' && !carrying && { rank: 1 as const }),
      run: () => {
        if (!busy) act()
      },
    })
  const onStove = meal && !meal.served && partner?.spot?.carrying !== MEAL
  /** Why there is no pan to cook in. */
  const tellOfMeal = () =>
    meal &&
    tell(
      `There is still ${cookedName(meal.dish)} in the pan${meal.served ? ', on the table' : ''}.`,
    )
  const inPan = pan?.in ?? []
  const stirs = pan?.stirs ?? 0
  if (seat) {
    // From a chair you reach the table, and nothing else.
  } else if (carrying === MEAL)
    stove('back', 'Put the pan back', () => {
      game.carry(null)
      putDown('')
    })
  else if (foods.length > 0) {
    if (greasy) stove('greasy', 'Put in the pan', () => tell(DIRTY_PAN_TEXT))
    else if (!meal && stage === 'cold')
      stove('add', 'Put in the pan', () => {
        const { added, why } = addArmfulToPan(kitchen, inPan, foods)
        if (added.length === 0) {
          if (why) tell(why)
          return
        }
        void run(async () => {
          const [food, ...more] = foods
          const { left, why } = await addToPan({ food, more })
          const kept: Array<string> = [...left]
          // Dishes and bottles stay in your hands, and so does what did not fit.
          latest.current?.carry(
            armfulOf(
              things.filter((id) => {
                if (!foods.some((one) => one === id)) return true
                const at = kept.indexOf(id)
                if (at >= 0) kept.splice(at, 1)
                return at >= 0
              }),
            ),
          )
          putDown('')
          tell(why ?? nextStepTip(kitchen, [...inPan, ...added]))
        })
      })
    else if (meal) stove('full', 'Put in the pan', tellOfMeal)
    else if (stage === 'cooking')
      stove('late', 'Put in the pan', () =>
        tell('It is cooking already. Nothing else goes in now.'),
      )
  } else if (carrying) {
    // Something else to put down first.
  } else if (onStove) {
    stove('take', 'Take the pan', () => game.carry(MEAL))
    stove('scrape', 'Scrape it out', () => void run(() => scrape()))
  } else if (meal) {
    stove('gone', 'Cook', tellOfMeal)
  } else if (greasy) {
    stove('greasy', 'Cook', () => tell(DIRTY_PAN_TEXT))
    stove('book', 'Look in the cookbook', openCookbook)
  } else if (stage === 'cold') {
    if (inPan.length > 0) {
      if (isRecipe(inPan))
        stove('on', `Cook ${dish}`, () => void run(() => turnOn()))
      else
        stove('hint', 'What is missing?', () =>
          tell(nextStepTip(kitchen, inPan)),
        )
      stove('empty', 'Take it out again', () => void run(() => emptyPan()))
      stove('book', 'Look in the cookbook', openCookbook)
    } else stove('book', 'Cook', openCookbook)
  } else if (stage === 'cooking')
    stove(
      'stir',
      stirs > 0 && !isStirred
        ? `Stir, ${stirs} of ${STIRS_FOR_PERFECT}`
        : 'Stir',
      () => {
        void stirOn()
      },
    )
  else
    stove(
      'off',
      'Take it off the stove',
      () =>
        void run(async () => {
          await takeOff()
          latest.current?.carry(MEAL)
        }),
    )

  const at = { ...TABLE_SPOT, group: DINING, name: 'Table' }
  if (!seat && carrying === MEAL)
    spots.push({
      ...at,
      id: 'table-serve',
      label: 'Put on the table',
      run: () =>
        void run(async () => {
          await serve({ served: true })
          latest.current?.carry(null)
          putDown('')
        }),
    })
  if (!seat && !carrying && meal?.served)
    spots.push({
      ...at,
      id: 'table-pan',
      label: 'Take the pan',
      run: () =>
        void run(async () => {
          await serve({ served: false })
          latest.current?.carry(MEAL)
        }),
    })

  const { house, petAt } = game
  if (carrying === MEAL && meal && petAt?.at === 'flat') {
    const name = cookedName(meal.dish)
    const full = isFull(house, now)
    const forPet = isForPet(meal.dish)
    spots.push({
      id: 'bowl-cooked',
      ...FLAT.bowl,
      y: 0.9,
      reach: 1.5,
      label: forPet && full ? `${house.petName} is full` : `Serve the ${name}`,
      off: forPet && full,
      run: () => {
        if (!forPet) {
          tell(
            `${name} is for people. The cookbook says what is for ${house.petName}.`,
          )
          return
        }
        void run(async () => {
          const verdict = await serveToPet()
          latest.current?.carry(null)
          kneel()
          tell(`${name}: ${verdictOn(house.petName, verdict)}`)
        })
      },
    })
  }

  const side = DINING_SEATS.findIndex(({ id }) => id === seat?.id)
  if (seat && side >= 0 && meal?.served && !meal.eaten?.includes(side)) {
    const full = msUntilHungry(doner?.players?.[me._id]?.ate, now)
    const dinner = async () => {
      setBusy(true)
      latest.current?.pose('sit-eat')
      for (let bite = 0; bite < BITES; bite++) {
        chew()
        await pause(BITE_MS)
      }
      // Unless the plate was left alone in the meantime.
      if (latest.current?.seat?.group === DINING) {
        await run(() => eat({ place: side === 0 ? 0 : 1 }))
        latest.current.pose(null)
      }
      setBusy(false)
    }
    spots.push({
      ...at,
      id: 'table-eat',
      x: seat.x,
      z: seat.z,
      y: 1.75,
      first: true,
      label: table.includes('plates') ? 'Eat' : 'Eat out of the pan',
      run: () => {
        if (busy) return
        if (full > 0)
          tell(`You are full for another ${Math.ceil(full / MINUTE)} min.`)
        else void dinner()
      },
    })
  }

  const washUp = async () => {
    setBusy(true)
    standAt(SINK_AT)
    latest.current?.pose('scrub')
    for (const _ of toWash) {
      scrub()
      await pause(SCRUB_EACH_MS)
      // Unless you walked away from it.
      if (mover.doing?.id !== 'scrub') {
        setBusy(false)
        return
      }
    }
    await run(() => wash())
    latest.current?.pose(null)
    if (bowlIsDirty)
      tell('Grandma’s bowl is clean. Bring it back to her, across the landing.')
    setBusy(false)
  }
  const partnerHasPlates = thingsIn(partner?.spot?.carrying).includes('plates')
  const toWash = [dirty && !partnerHasPlates, greasy, bowlIsDirty].filter(
    Boolean,
  )
  if (
    !seat &&
    toWash.length > 0 &&
    (!carrying || (things.includes('plates') && dirty))
  )
    spots.push({
      ...SHARED_PLACES.window,
      x: SINK_AT.x,
      y: 1.3,
      name: 'Dirty dishes',
      id: 'wash-up',
      first: true,
      label: 'Do the dishes',
      run: () => {
        if (busy) return
        void washUp()
      },
    })

  return { spots, notice }
}
