import { useEffect, useRef, useState } from 'react'
import {
  PHONES_POLICE_FOR_MS,
  LETS_GO_FOR_MS,
  STARES_FROM_SUSPICION,
  WONDERS_MS,
  howClearlySeen,
  isInView,
  keepsQuiet,
  suspicionAfter,
} from '../../../../convex/lib/witnesses'
import type { ShadyKind } from '../../../../convex/lib/witnesses'
import { FOLK, STRANGER } from '../../../../convex/lib/people'
import type { Known } from '../../../../convex/lib/people'
import { serverNow } from '../../clock'
import { loadTown } from '../../outdoors/town'
import type { Town } from '../../outdoors/town'
import { walker } from '../../world/walker'
import { bodyOf } from './folk'
import { WINDOW } from './grandma'
import { lastShady, shadyNow } from './shady'

type Mind = {
  /** How much they suspect you, from 0 to 1. */
  level: number
  /** What they think it is. */
  why: ShadyKind | null
  /** What they saw you do, and when. */
  saw: { kind: ShadyKind; at: number } | null
  /** Milliseconds left of their call to the police. Null without one. */
  call: number | null
  /** They do not mind anything until then. */
  calmUntil: number
}

/** How they look at you: with a raised eyebrow, or with a phone. */
export type Watching = Readonly<Record<string, 'looks' | 'calls'>>

const TICK_MS = 200
/** Her wall is no reason not to see the street. */
const PAST_WINDOW_WALL_M = 1.2

/** What everybody in the street thinks of you right now. */
const minds = new Map<string, Mind>()
const mindOf = (id: string): Mind => {
  const mind = minds.get(id) ?? {
    level: 0,
    why: null,
    saw: null,
    call: null,
    calmUntil: 0,
  }
  minds.set(id, mind)
  return mind
}

/** How far the badge over their head is filled, from 0 to 1. */
export const fillOf = (id: string) => {
  const { call, level } = mindOf(id)
  return call === null ? level : call / PHONES_POLICE_FOR_MS
}
export const suspicionOf = (id: string) => mindOf(id).why

const calmDown = (mind: Mind, until = 0) =>
  Object.assign(mind, {
    level: 0,
    why: null,
    saw: null,
    call: null,
    calmUntil: until,
  })

/** Lets people in the street watch you, and call the police if they have to. */
export function useWitnesses(options: {
  /** Whether anybody would tell on you now. */
  isOn: boolean
  isInTown: boolean
  known: Readonly<Record<string, Known>>
  /** Where grandma looks from. Null while she sees nothing. */
  grandma: 'window' | 'street' | null
  /** Somebody starts to look at you. */
  onLook: (id: string) => void
  onCall: (id: string) => void
  /** A friend saw it, and will never say so. */
  onQuiet: (id: string) => void
  /** They got through to the police. */
  onTold: (id: string, kind: ShadyKind) => void
}) {
  const [watching, setWatching] = useState<Watching>({})
  const latest = useRef(options)
  latest.current = options
  /** Whoever is listening to you, and says nothing into the phone meanwhile. */
  const listens = useRef<string | null>(null)
  const { isOn } = options

  useEffect(() => {
    if (!isOn) return
    let town: Town | undefined
    let before = serverNow()
    const shown: Record<string, 'looks' | 'calls'> = {}

    const eyesOf = (id: string) => {
      if (id !== 'grandma') {
        const { x, z, facing } = bodyOf(id)
        return { x, z, turn: facing }
      }
      const { grandma } = latest.current
      if (!grandma) return null
      if (grandma === 'street') {
        const { x, z, facing } = bodyOf(id)
        return { x, z, turn: facing }
      }
      return {
        x: WINDOW.x + Math.sin(WINDOW.turn) * PAST_WINDOW_WALL_M,
        z: WINDOW.z + Math.cos(WINDOW.turn) * PAST_WINDOW_WALL_M,
        turn: WINDOW.turn,
      }
    }
    const seesYou = (id: string) => {
      const eyes = eyesOf(id)
      if (!town || !eyes) return 0
      const { inBuilding } = town
      const clear = howClearlySeen(eyes, walker)
      return clear &&
        isInView(eyes, walker, (x, z) => inBuilding(x, z) !== undefined)
        ? clear
        : 0
    }

    const tick = () => {
      const now = serverNow()
      // A tab in the background is asked less often.
      const passed = Math.min(1_000, Math.max(0, now - before))
      const { isInTown, known, onLook, onCall, onQuiet, onTold } =
        latest.current
      if (isInTown && !town)
        void loadTown().then(
          (loaded) => (town = loaded),
          () => undefined,
        )
      const deed = lastShady()
      const did = deed && deed.at > before && deed.at <= now ? deed : null
      before = now
      const doing = isInTown ? shadyNow() : []
      const onPhone = Object.keys(FOLK).find((id) => mindOf(id).call !== null)

      for (const id of Object.keys(FOLK)) {
        const mind = mindOf(id)
        if (mind.call !== null) {
          // Running home does not hang up the phone.
          if (listens.current !== id) mind.call -= passed
          if (mind.call > 0) continue
          const kind = mind.why ?? 'sneaking'
          for (const everybody of Object.keys(FOLK)) calmDown(mindOf(everybody))
          onTold(id, kind)
          break
        }
        if (!isInTown) {
          calmDown(mind, mind.calmUntil)
          continue
        }
        if (now < mind.calmUntil) continue
        const isAtIt = did !== null || doing.length > 0 || mind.saw !== null
        if (!isAtIt && !mind.level) continue
        const sees = isAtIt ? seesYou(id) : 0
        if (did && sees) mind.saw = did
        if (mind.saw && now - mind.saw.at >= WONDERS_MS) mind.saw = null
        const thinks = known[id] ?? STRANGER
        mind.level = suspicionAfter(mind.level, {
          sees,
          seconds: passed / 1_000,
          doing,
          did: did?.kind,
          isWondering: mind.saw !== null,
          known: thinks,
        })
        if (sees) mind.why = mind.saw?.kind ?? doing[0] ?? mind.why
        if (mind.level < 1) continue
        if (keepsQuiet(thinks)) {
          calmDown(mind, now + LETS_GO_FOR_MS)
          onQuiet(id)
        } else if (!onPhone) {
          mind.call = PHONES_POLICE_FOR_MS
          onCall(id)
        }
      }

      let isNew = false
      for (const id of Object.keys(FOLK)) {
        const { call, level } = mindOf(id)
        const looks =
          call !== null
            ? 'calls'
            : level >= STARES_FROM_SUSPICION
              ? 'looks'
              : undefined
        if (shown[id] === looks) continue
        isNew = true
        if (looks === 'looks' && !shown[id]) onLook(id)
        if (looks) shown[id] = looks
        else delete shown[id]
      }
      if (isNew) setWatching({ ...shown })
    }
    const timer = setInterval(tick, TICK_MS)
    return () => {
      clearInterval(timer)
      minds.clear()
      setWatching({})
    }
  }, [isOn])

  return {
    watching,
    /** Whoever is on the phone with the police about you. */
    caller: Object.keys(watching).find((id) => watching[id] === 'calls'),
    /** Talks to them, which is rude to interrupt. True makes them hang up. */
    persuade: async (id: string, talk: () => Promise<boolean>) => {
      listens.current = id
      try {
        if (await talk()) calmDown(mindOf(id), serverNow() + LETS_GO_FOR_MS)
      } finally {
        listens.current = null
      }
    },
  }
}
