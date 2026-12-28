import { FLOORS } from '../../../convex/lib/museum.ts'
import type {
  Additions,
  App,
  Beckoning,
  FeatureIcon,
  MapPin,
  Meter,
  Work,
} from './feature'
import type { Block, Place } from '../world/levels'
import type { Spot } from '../world/spot'
import type { ReactNode } from 'react'

export type Gathered = {
  spots: Array<Spot>
  alone: boolean
  scenes: Record<Place, Array<{ name: string; node: ReactNode }>>
  blocks: Record<Place, Array<Block>>
  pins: Array<MapPin>
  apps: Array<App>
  icons: Array<FeatureIcon>
  mood: NonNullable<Additions['mood']> | null
  inHand: NonNullable<Additions['inHand']> | null
  meter: Meter | null
  dash: ReactNode
  tricks: NonNullable<Additions['tricks']> | null
  work: Work | null
  panel: ReactNode
  call: ReactNode
  sheet: ReactNode
  lookout: ReactNode
  notice: string | null
  onPhone: (() => void) | null
  beckon: Beckoning | null
  chat: NonNullable<Additions['chat']> | null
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
  'bowling',
  ...FLOORS,
] as const

const perPlace = <T>(of: (place: Place) => Array<T>) =>
  Object.fromEntries(PLACES.map((place) => [place, of(place)])) as Record<
    Place,
    Array<T>
  >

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

function withMessage(
  apps: ReadonlyArray<App>,
  open: (() => void) | null,
): Array<App> {
  if (!open) return [...apps]
  return apps.map((app) => {
    if (app.id !== 'messages') return app
    const { count = 0, run } = app
    return { ...app, count: count + 1, run: count > 0 ? run : open }
  })
}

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
    apps: withMessage(
      list.flatMap(({ apps }) => apps ?? []),
      list.find((added) => added.strangersMessage)?.strangersMessage ?? null,
    ),
    icons: list.flatMap(({ icon }) => icon ?? []),
    mood: list.find(({ mood }) => mood)?.mood ?? null,
    inHand: list.find(({ inHand }) => inHand)?.inHand ?? null,
    meter: list.find(({ meter }) => meter)?.meter ?? null,
    dash: list.find(({ dash }) => dash)?.dash ?? null,
    tricks: list.find(({ tricks }) => tricks)?.tricks ?? null,
    work: list.find(({ work }) => work)?.work ?? null,
    panel: list.find(({ panel }) => panel)?.panel ?? null,
    call: list.find(({ call }) => call)?.call ?? null,
    sheet: list.find(({ sheet }) => sheet)?.sheet ?? null,
    lookout: list.find(({ lookout }) => lookout)?.lookout ?? null,
    notice: list.find(({ notice }) => notice)?.notice ?? null,
    onPhone: list.find(({ onPhone }) => onPhone)?.onPhone ?? null,
    beckon: list.find(({ beckon }) => beckon)?.beckon ?? null,
    chat: list.find(({ chat }) => chat)?.chat ?? null,
  }
}
