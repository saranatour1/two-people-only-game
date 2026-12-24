import { useMutation } from 'convex/react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import type { Answer, Beckon } from '../../../../convex/lib/care'
import { serverNow } from '../../clock'
import { whistle } from '../../sounds/calls'
import { play } from '../../sounds/play'
import { mover, strike, walker } from '../../world/walker'
import type { Beckoning, FeatureGame } from '../feature'
import { setCalled } from './come'
import { heard } from '../sound/room'

/** One breath. Calling faster than that is not heard. */
const CALL_EVERY_MS = 1_300
/** A call from before you came in is not heard any more. */
const OLD_CALL_AFTER_MS = 4_000
const SAYS_MS = 4_000
/** How long you stay on your knees with your fingers out. */
const KNEELS_MS = 12_000
/** How far away somebody's call is half as loud, in metres. */
const HALF_AS_LOUD_AT_M = 5

/** Why it does not come. */
const says = (
  answer: Answer,
  petName: string,
  partnerName: string | undefined,
) => {
  switch (answer) {
    case 'comes':
      return null
    case 'lap':
      return `${petName} is too comfortable on that lap.`
    case 'cross':
      return `${petName} heard you, and wants to be left alone.`
    case 'stroked':
      return `${petName} is being stroked.`
    case 'partner':
      return `${petName} would rather go to ${partnerName ?? 'someone else'}.`
  }
}

/** Calling the pet: what you hear and do, and where it goes on both screens. */
export function useBeckon(
  game: FeatureGame | null,
  beckon: Beckon | null,
  { isHere, canCall }: { isHere: boolean; canCall: boolean },
): { beckon: Beckoning | null; notice: string | null } {
  const call = useMutation(api.care.beckon)
  const [answer, setAnswer] = useState<Answer | null>(null)
  const calledAt = useRef(-Infinity)
  const { me, partner, place, house, doing } = game ?? {}
  const isDog = house?.species === 'dog'
  const latest = useRef(partner)
  latest.current = partner

  const isMine = beckon !== null && beckon.by === me?._id
  useEffect(() => {
    if (!beckon || !isHere) return setCalled(null)
    setCalled({
      ...beckon,
      now: () => {
        if (isMine) return walker
        const spot = latest.current?.now() ?? latest.current?.spot
        return spot?.place === 'flat' ? spot : null
      },
    })
  }, [beckon, isMine, isHere])
  useEffect(() => () => setCalled(null), [])

  const at = beckon?.at
  useEffect(() => {
    if (!beckon || isMine || place !== 'flat' || !heard()) return
    if (serverNow() - beckon.at > OLD_CALL_AFTER_MS) return
    const away = Math.hypot(beckon.x - walker.x, beckon.z - walker.z)
    play(isDog ? whistle : 'psps', {
      volume: HALF_AS_LOUD_AT_M / (HALF_AS_LOUD_AT_M + away),
    })
    // Once for each call.
  }, [at])

  useEffect(() => {
    if (!answer) return
    const timer = setTimeout(() => setAnswer(null), SAYS_MS)
    return () => clearTimeout(timer)
  }, [answer])

  if (!game || !canCall || doing?.state !== 'free')
    return { beckon: null, notice: null }
  const { petName } = game.house
  const run = () => {
    const now = performance.now()
    if (now - calledAt.current < CALL_EVERY_MS) return
    calledAt.current = now
    setAnswer(null)
    play(isDog ? whistle : 'psps')
    const letGo = holdOutHand(game)
    let comes = false
    void game
      .run(async () => {
        const said = await call()
        setAnswer(said)
        comes = said === 'comes'
      })
      .then(() => comes || letGo())
  }
  return {
    beckon: {
      name: isDog ? 'Whistle' : 'Psps',
      label: `Call ${petName}`,
      run,
    },
    notice: answer && says(answer, petName, partner?.name),
  }
}

/** Down on your knees with your fingers out, unless you are busy or on your way. */
function holdOutHand({ seat, carrying }: FeatureGame) {
  if (seat || carrying || walker.walking || mover.busy || mover.doing)
    return () => undefined
  strike('tease')
  const { doing } = mover
  const letGo = () => {
    if (mover.doing === doing) strike(null)
  }
  setTimeout(letGo, KNEELS_MS)
  return letGo
}
