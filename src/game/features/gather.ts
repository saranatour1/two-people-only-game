import { FLOORS } from '../../../convex/lib/museum.ts'
import type { Additions, App, Beckoning, FeatureIcon, MapPin } from './feature'
import type { Block, Place } from '../world/levels'
import type { Spot } from '../world/spot'
import type { ReactNode } from 'react'

/** Everything the features add, put together. */
export type Gathered = {
  spots: Array<Spot>
  /** A feature keeps E for itself, so the game's own spots do not count either. */
  alone: boolean
  scenes: Record<Place, Array<{ name: string; node: ReactNode }>>
  blocks: Record<Place, Array<Block>>
  pins: Array<MapPin>
  apps: Array<App>
  icons: Array<FeatureIcon>
  mood: NonNullable<Additions['mood']> | null
  inHand: NonNullable<Additions['inHand']> | null
  panel: ReactNode
  call: ReactNode
  sheet: ReactNode
  lookout: ReactNode
  notice: string | null
  onPhone: (() => void) | null
  beckon: Beckoning | null
}

const PLACES = [
  'flat',
  'visit',
  'stairs',
  'town',
  'jail',
  'store',
  'permit-office',
  'work-office',
  ...FLOORS,
] as const

const perPlace = <T>(of: (place: Place) => Array<T>) =>
  Object.fromEntries(PLACES.map((place) => [place, of(place)])) as Record<
    Place,
    Array<T>
  >

/**
 * The one thing to do next, and everything else that waits. Trouble comes first,
 * then what you are in the middle of, then the goal. Chores only lead once there
 * is no goal left.
 */
export function toDo(
  icons: ReadonlyArray<FeatureIcon>,
  goal: FeatureIcon | null,
): { next: FeatureIcon | null; others: Array<FeatureIcon> } {
  const next =
    icons.find(({ urgent }) => urgent) ??
    icons.find(({ leads }) => leads) ??
    goal ??
    icons.at(0) ??
    null
  // Two of them can ask for the same, such as earning money.
  const seen = new Set([next?.label])
  return {
    next,
    others: [...(goal ? [goal] : []), ...icons].filter(({ label }) => {
      if (seen.has(label)) return false
      seen.add(label)
      return true
    }),
  }
}

/** Features come in order of importance, for what only one or a few can have. */
export function gather(
  all: ReadonlyArray<readonly [name: string, added: Additions]>,
): Gathered {
  const list = all.map(([, added]) => added)
  const only = list.find(({ alone }) => alone)
  return {
    spots: list.flatMap((added) =>
      (added.spots ?? []).filter(
        ({ aboard }) => !only || added === only || aboard,
      ),
    ),
    alone: only !== undefined,
    scenes: perPlace((place) =>
      all.flatMap(([name, { scenes }]) =>
        scenes?.[place] ? [{ name, node: scenes[place] }] : [],
      ),
    ),
    blocks: perPlace((place) =>
      list.flatMap(({ blocks }) => blocks?.[place] ?? []),
    ),
    pins: list.flatMap(({ pins }) => pins ?? []),
    apps: list.flatMap(({ apps }) => apps ?? []),
    icons: list.flatMap(({ icon }) => icon ?? []),
    mood: list.find(({ mood }) => mood)?.mood ?? null,
    inHand: list.find(({ inHand }) => inHand)?.inHand ?? null,
    panel: list.find(({ panel }) => panel)?.panel ?? null,
    call: list.find(({ call }) => call)?.call ?? null,
    sheet: list.find(({ sheet }) => sheet)?.sheet ?? null,
    lookout: list.find(({ lookout }) => lookout)?.lookout ?? null,
    notice: list.find(({ notice }) => notice)?.notice ?? null,
    onPhone: list.find(({ onPhone }) => onPhone)?.onPhone ?? null,
    beckon: list.find(({ beckon }) => beckon)?.beckon ?? null,
  }
}
