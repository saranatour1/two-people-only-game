import { frameTime } from './clock'
import { newFollower } from './steps'
import type { Going, Spot } from './steps'

type Said = { spot: Spot; going: Going | null }

export function newFollowers() {
  let known = new Map<
    string,
    Said & { follower: ReturnType<typeof newFollower> }
  >()
  return {
    hear(people: Iterable<readonly [id: string, said: Said]>) {
      const at = performance.timeOrigin + performance.now()
      const before = known
      known = new Map()
      for (const [id, { spot, going }] of people) {
        const last = before.get(id)
        const isSameKind = !last?.going === !going
        const follower = last && isSameKind ? last.follower : newFollower()
        const step = { spot, going: going ?? { at, x: 0, z: 0, turn: 0 } }
        if (last?.spot !== spot) follower.hear(step, at)
        known.set(id, { spot, going, follower })
      }
    },
    now: (id: string) =>
      known.get(id)?.follower.at(performance.timeOrigin + frameTime()) ?? null,
  }
}
