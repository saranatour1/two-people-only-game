import type { Infer } from 'convex/values'
import type { goingValidator } from './spot'

type Going = Infer<typeof goingValidator>
type SpeedName = 'speed' | 'speed.sideways' | 'speed.turning'

const SLOWEST_SLIDE = 0.04

const round = (value: number) => Math.round(value * 100) / 100

export const speedsFrom = (
  turn: number,
  going: Going,
): Array<{ name: SpeedName; amount: number }> => {
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
  const sideways = going.x * cos - going.z * sin
  return [
    { name: 'speed', amount: going.x * sin + going.z * cos },
    {
      name: 'speed.sideways',
      amount: Math.abs(sideways) < SLOWEST_SLIDE ? 0 : sideways,
    },
    { name: 'speed.turning', amount: going.turn },
  ]
}

export function goingFrom(
  turn: number,
  speeds: ReadonlyArray<{
    name: string
    amount?: number
    measuredAt?: number
  }>,
): Going | null {
  const at = speeds.find(({ name }) => name === 'speed')?.measuredAt
  if (at === undefined) return null
  const amountOf = (wanted: SpeedName) =>
    speeds.find(({ name }) => name === wanted)?.amount ?? 0
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
  const ahead = amountOf('speed')
  const sideways = amountOf('speed.sideways')
  return {
    at,
    x: round(ahead * sin + sideways * cos),
    z: round(ahead * cos - sideways * sin),
    turn: amountOf('speed.turning'),
  }
}
