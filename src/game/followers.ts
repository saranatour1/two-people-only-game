import { frameTime } from './clock'
import { newFollower } from './steps'
import type { Going, Spot } from './steps'

/** What the server says about somebody. Older pages do not say which way. */
type Said = { spot: Spot; going: Going | null }

/** Walks people on between two pieces of news about them. */
export function newFollowers() {
  let known = new Map<
    string,
    Said & { follower: ReturnType<typeof newFollower> }
  >()
  return {
    /** Everybody there is news about. Whoever is missing has gone. */
    hear(people: Iterable<readonly [id: string, said: Said]>) {
      const at = performance.timeOrigin + performance.now()
      const before = known
      known = new Map()
      for (const [id, { spot, going }] of people) {
        const last = before.get(id)
        const isSameKind = !last?.going === !going
        const follower = last && isSameKind ? last.follower : newFollower()
        // Without a time of their own, it was just now.
        const step = { spot, going: going ?? { at, x: 0, z: 0, turn: 0 } }
        if (last?.spot !== spot) follower.hear(step, at)
        known.set(id, { spot, going, follower })
      }
    },
    /** Where one of them is, the same for a whole frame. */
    now: (id: string) =>
      known.get(id)?.follower.at(performance.timeOrigin + frameTime()) ?? null,
  }
}
