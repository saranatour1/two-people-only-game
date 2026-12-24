import type { Seat } from '../world/seats'
import { SEATS } from '../world/seats'
import { air } from './air'
import { anger } from './anger'
import { bath } from './bath'
import { benefits } from './benefits'
import { calendar } from './calendar'
import { care } from './care'
import { closet } from './closet'
import { death } from './death'
import { doner } from './doner'
import { drinks } from './drinks'
import { driving } from './driving'
import { family } from './family'
import { favourite } from './favourite'
import type { Feature, FeatureGame } from './feature'
import { fishing } from './fishing'
import { forum } from './forum'
import { gather } from './gather'
import { heidepark } from './heidepark'
import { insurance } from './insurance'
import { kitchen } from './kitchen'
import { milestones } from './milestones'
import { museum } from './museum'
import { obsessions } from './obsessions'
import { offices } from './offices'
import { asNew, isAwake, isInside, offName, park } from './park'
import { people } from './people'
import { police } from './police'
import { rental } from './rental'
import { post } from './post'
import { settle } from './settle'
import { sleep } from './sleep'
import { sleepwalk } from './sleepwalk'
import { store } from './store'
import { tax } from './tax'
import { thread } from './thread'
import { tiergarten } from './tiergarten'
import { toes } from './toes'
import { trash } from './trash'
import { sound } from './sound'
import { treats } from './treats'
import { trick } from './trick'
import { trouble } from './trouble'
import { visits } from './visits'
import { walkies } from './walkies'

/** The most pressing first: only one sheet and two icons fit at a time. */
const FEATURES = {
  death,
  police,
  sleep,
  sleepwalk,
  store,
  bath,
  care,
  // Its hand and its hold on the pet are those of care.
  treats,
  trick,
  thread,
  // After care, which holds the pet that this one moves about.
  favourite,
  anger,
  settle,
  // Somebody waits at the door.
  visits,
  trouble,
  post,
  family,
  air,
  trash,
  doner,
  drinks,
  driving,
  rental,
  fishing,
  walkies,
  tiergarten,
  heidepark,
  benefits,
  offices,
  museum,
  tax,
  insurance,
  people,
  forum,
  obsessions,
  closet,
  calendar,
  kitchen,
  toes,
  milestones,
  sound,
} satisfies Record<string, Feature>
export type FeatureName = keyof typeof FEATURES

const all = () =>
  Object.entries(FEATURES) as Array<[name: FeatureName, feature: Feature]>
export const isFeature = (name: string | null): name is FeatureName =>
  name !== null && Object.hasOwn(FEATURES, name)

/**
 * Runs every feature's hook, always all of them and in the same order.
 * `gameFor` gives each its own view of the game.
 */
export const useFeatures = (
  gameFor: (name: FeatureName) => FeatureGame | null,
) =>
  gather(
    all().map(([name, { use }]) => {
      const game = gameFor(name)
      const off = offName(name, game && game.house)
      if (!off) {
        const added = use?.(game) ?? {}
        return [
          name,
          game?.house.fresh === name ? asNew(added) : added,
        ] as const
      }
      const added = use?.(game && isAwake(off, game) ? game : null) ?? {}
      return [name, park(off, added, game !== null && isInside(game))] as const
    }),
  )

let seats: Array<Seat> | undefined
/** Every seat in the game, with those of the features. */
export const allSeats = () =>
  (seats ??= [...SEATS, ...all().flatMap(([, feature]) => feature.seats ?? [])])

/** Something to carry that belongs to a feature and not to the shop. */
export const featureItem = (itemId: string) => {
  for (const [, { items, madeItem }] of all()) {
    if (items && Object.hasOwn(items, itemId)) return items[itemId]
    const made = madeItem?.(itemId)
    if (made) return made
  }
  return null
}
