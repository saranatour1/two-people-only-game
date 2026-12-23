import { FLOORS } from '../../../convex/lib/museum.ts'
import type { Additions, App, FeatureIcon, MapPin } from './feature'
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
}

const MAX_ICONS = 4
const PLACES = [
  'flat',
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

/** What there is room for in the list of things to do, the pressing ones first. */
export const toDo = (icons: ReadonlyArray<FeatureIcon>) =>
  [
    ...icons.filter(({ urgent }) => urgent),
    ...icons.filter(({ urgent }) => !urgent),
  ].slice(0, MAX_ICONS)

/** Features come in order of importance, for what only one or a few can have. */
export function gather(
  all: ReadonlyArray<readonly [name: string, added: Additions]>,
): Gathered {
  const list = all.map(([, added]) => added)
  const only = list.find(({ alone }) => alone)
  return {
    spots: (only ? [only] : list).flatMap(({ spots }) => spots ?? []),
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
    icons: toDo(list.flatMap(({ icon }) => icon ?? [])),
    mood: list.find(({ mood }) => mood)?.mood ?? null,
    inHand: list.find(({ inHand }) => inHand)?.inHand ?? null,
    panel: list.find(({ panel }) => panel)?.panel ?? null,
    call: list.find(({ call }) => call)?.call ?? null,
    sheet: list.find(({ sheet }) => sheet)?.sheet ?? null,
    lookout: list.find(({ lookout }) => lookout)?.lookout ?? null,
    notice: list.find(({ notice }) => notice)?.notice ?? null,
    onPhone: list.find(({ onPhone }) => onPhone)?.onPhone ?? null,
  }
}
