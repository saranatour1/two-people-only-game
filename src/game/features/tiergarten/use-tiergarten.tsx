import { useMutation } from 'convex/react'
import { lazy, useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import {
  BENCHES,
  MINUTES,
  isRelaxed,
  nextMinute,
} from '../../../../convex/lib/tiergarten'
import { useNow } from '../../use-now'
import { beside } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { walker } from '../../world/walker'
import { TreeIcon } from '../../ui/icons'
import type { Additions, FeatureGame } from '../feature'
import { ALONE, THOUGHTS, TOGETHER } from './lines'
import { AREA, ARRIVAL, BLOCKS, CENTRE, groupOf } from './places'
import { birdsong } from './sounds'
import { useHome } from '../../use-home'

const Town = lazy(() => import('./scene'))

const TOLD_MS = 9_000
/** Long enough to read it, look up, and see what it is about. */
const NEXT_THOUGHT_EVERY_MS = 20_000
/** The server may not know yet that you sit here. */
const ASK_SERVER_AGAIN_MS = 4_000
const BIRDS_MS = 6_500

const isInGarden = ({ x, z }: { x: number; z: number }) =>
  x > AREA.minX && x < AREA.maxX && z > AREA.minZ && z < AREA.maxZ

export function useTiergarten(game: FeatureGame | null): Additions | null {
  const now = useNow()
  const rest = useHome(
    'tiergarten',
    game ? { householdId: game.house._id } : 'skip',
  )
  const sitDown = useMutation(api.tiergarten.sitDown)
  const breathe = useMutation(api.tiergarten.breathe)
  const [told, setTold] = useState<string | null>(null)
  useEffect(() => {
    if (!told) return
    const timer = setTimeout(() => setTold(null), TOLD_MS)
    return () => clearTimeout(timer)
  }, [told])

  const place = game?.place
  const group = game?.seat?.group
  const bench = BENCHES.find(({ id }) => groupOf(id) === group)
  const benchId = bench?.id
  const relaxed = isRelaxed(rest ?? undefined, now)

  /** When the server was last asked, or was told that you sat down. */
  const asked = useRef(0)
  useEffect(() => {
    if (!benchId) {
      setTold(null)
      return
    }
    asked.current = Date.now()
    // Without an answer you still sit here. It only does not count.
    sitDown().catch(() => undefined)
  }, [benchId, sitDown])
  useEffect(() => {
    if (!benchId || !rest || nextMinute(rest, now) !== 0) return
    if (Date.now() - asked.current < ASK_SERVER_AGAIN_MS) return
    asked.current = Date.now()
    breathe().then(
      (done) => {
        if (done)
          setTold((done.together ? TOGETHER : ALONE)[done.minutes - 1] ?? null)
      },
      () => undefined,
    )
  }, [benchId, rest, now, breathe])

  // Nobody notices the birds until everything else is quiet.
  const seated = benchId !== undefined
  useEffect(() => {
    if (place !== 'town') return
    const timer = setInterval(() => {
      if (isInGarden(walker) && !document.hidden)
        birdsong(seated ? 0.03 : 0.015)
    }, BIRDS_MS)
    return () => clearInterval(timer)
  }, [place, seated])

  if (!game) return null
  const { seat, outfit } = game
  const free = game.doing.state === 'free'

  const spots: Array<Spot> = []
  if (free && place === 'town') {
    if (bench && seat)
      spots.push({
        id: 'tiergarten-up',
        x: seat.x,
        z: seat.z,
        // On the back of the bench, or it would hide what you came to see.
        y: 0.62,
        label: 'Get up',
        run: () => game.getUp(),
      })
    else if (!seat)
      for (const { id, x, z } of BENCHES)
        spots.push({
          id: groupOf(id),
          x,
          z,
          y: 1.25,
          reach: 2,
          label: 'Sit down and relax',
          run: () => game.sit(groupOf(id)),
        })
  }

  let notice = null
  if (bench) {
    const thoughts = THOUGHTS[bench.sees]
    // By the clock, so that two people on one bench think the same.
    const thought =
      thoughts[Math.floor(now / NEXT_THOUGHT_EVERY_MS) % thoughts.length]
    const minutes = relaxed ? MINUTES : (rest?.minutes ?? 0)
    notice =
      told ??
      (minutes < MINUTES
        ? `${thought} (${minutes} of ${MINUTES} min)`
        : thought)
  }

  return {
    spots,
    blocks: { town: BLOCKS },
    scenes: { town: <Town /> },
    pins: [
      {
        id: 'tiergarten',
        name: 'Tiergarten',
        Icon: TreeIcon,
        ...CENTRE,
        y: 7,
        run: () => game.go('town', beside(ARRIVAL, outfit)),
      },
    ],
    notice,
  }
}
