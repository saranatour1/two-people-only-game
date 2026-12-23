import { useMutation } from 'convex/react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  canStir,
  cookedName,
  dishOf,
  ideaFor,
  stageOf,
} from '../../../../convex/lib/cooking'
import { fullFor } from '../../../../convex/lib/doner'
import { FOOD, isFood, stockOf } from '../../../../convex/lib/kitchen'
import type { Kitchen } from '../../../../convex/lib/kitchen'
import { serverNow } from '../../clock'
import { useNow } from '../../use-now'
import { FIXED } from '../../world/levels'
import type { Spot } from '../../world/spot'
import type { FeatureGame } from '../feature'
import { MEAL, thingIn } from './items'
import { DINING, DINING_SEATS, STOVE_SPOT, TABLE_SPOT } from './places'
import { chew, putDown, scrub } from './sound'
import { useHome } from '../../use-home'

const STIR_MS = 1_800
const listFormat = new Intl.ListFormat('en', { type: 'conjunction' })
const BITES = 4
const BITE_MS = 1_200
const SAID_MS = 7_000
const MINUTE = 60_000
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** The stove, dinner, and washing up afterwards. */
export function useCooking(
  game: FeatureGame | null,
  kitchen: Kitchen,
  tell: (text: string) => void,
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
  const wash = useMutation(api.kitchen.wash)
  const [busy, setBusy] = useState(false)
  const latest = useRef(game)
  latest.current = game

  const { pan, meal, dirty, table = [], said } = kitchen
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

  const notice = said && now - said.at < SAID_MS ? said.text : null
  const spots: Array<Spot> = []
  if (!game || place !== 'flat' || game.doing.state !== 'free')
    return { spots, notice }

  const { run, seat, partner, me } = game
  const food = thingIn(carrying)
  /** Keeps your hands busy for a while, for both to see. */
  const work = async (move: 'stir', ms: number) => {
    setBusy(true)
    latest.current?.pose(move)
    await pause(ms)
    latest.current?.pose(null)
    setBusy(false)
  }

  const stove = (id: string, label: string, act: () => void) =>
    spots.push({
      ...STOVE_SPOT,
      id: `stove-${id}`,
      group: 'stove',
      name: 'Stove',
      label,
      run: () => {
        if (!busy) act()
      },
    })
  const onStove = meal && !meal.served && partner?.spot?.carrying !== MEAL
  const inPan = pan?.in ?? []
  /** What to put in next, such as "Add tomato for Nudeln mit Tomatensoße." */
  const hintFor = (foods: ReadonlyArray<string>) => {
    const idea = ideaFor(foods, (id) => isFood(id) && stockOf(kitchen, id) > 0)
    if (!idea) return null
    const missing = listFormat.format(
      idea.missing.map((id) => (isFood(id) ? FOOD[id].name.toLowerCase() : id)),
    )
    const verb = foods.length > 0 ? 'Add' : 'Put in'
    return `${verb} ${missing} for ${cookedName(idea.id)}.`
  }
  if (seat) {
    // From a chair you reach the table, and nothing else.
  } else if (carrying === MEAL)
    stove('back', 'Put the pan back', () => {
      game.carry(null)
      putDown('')
    })
  else if (food && isFood(food)) {
    if (!meal && (stage === 'cold' || stage === 'cooking'))
      stove('add', 'Put in the pan', () => {
        void run(async () => {
          await addToPan({ food })
          latest.current?.carry(null)
          putDown('')
          const hint = hintFor([...inPan, food])
          if (hint) tell(hint)
        })
      })
  } else if (carrying) {
    // Something else to put down first.
  } else if (onStove) {
    stove('take', 'Take the pan', () => game.carry(MEAL))
    stove('scrape', 'Scrape it out', () => void run(() => scrape()))
  } else if (meal) {
    // The pan is on the table, or in the other one's hands.
  } else if (stage === 'cold') {
    if (inPan.length > 0) {
      stove('on', `Cook ${dish}`, () => void run(() => turnOn()))
      stove('empty', 'Take it out again', () => void run(() => emptyPan()))
    } else
      stove('hint', 'Cook', () =>
        tell(
          hintFor([]) ??
            'Get something from the fridge or the cupboard for the pan.',
        ),
      )
  } else if (stage === 'cooking')
    stove('stir', 'Stir', () => {
      if (pan && canStir(pan, serverNow())) void run(() => stir())
      void work('stir', STIR_MS)
    })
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

  const side = DINING_SEATS.findIndex(({ id }) => id === seat?.id)
  if (seat && side >= 0 && meal?.served && !meal.eaten?.includes(side)) {
    const full = fullFor(doner?.players?.[me._id]?.ate, now)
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

  if (!seat && food === 'plates' && dirty)
    spots.push({
      ...FIXED.window,
      id: 'wash-up',
      first: true,
      label: 'Wash up',
      run: () => {
        if (busy) return
        scrub()
        void work('stir', STIR_MS).then(() => run(() => wash()))
      },
    })

  return { spots, notice }
}
