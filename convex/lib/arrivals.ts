export type ArrivalId =
  | 'offices'
  | 'doner'
  | 'tiergarten'
  | 'heidepark'
  | 'trouble'
  | 'favours'
  | 'driving'
  | 'police'
  | 'death'
  | 'family'
export type Arrival = {
  id: ArrivalId
  name: string
  says: string
  /** The map shows where it is. */
  onMap?: true
}

/**
 * What is not there on the first evening. Each time the pet has picked a lap,
 * the first of these that a flat does not have yet arrives, one an evening. To
 * change the order, move the lines.
 */
export const ARRIVALS: ReadonlyArray<Arrival> = [
  {
    id: 'offices',
    name: 'The offices',
    says: 'Get a better job at the Agentur für Arbeit, and file your taxes.',
    onMap: true,
  },
  {
    id: 'doner',
    name: 'Döner',
    says: 'Three shops in town sell it.',
    onMap: true,
  },
  {
    id: 'tiergarten',
    name: 'The Tiergarten',
    says: 'Look at the animals and sit on a bench.',
    onMap: true,
  },
  {
    id: 'heidepark',
    name: 'The Heide Park',
    says: 'Ride the big wooden roller coaster side by side.',
    onMap: true,
  },
  {
    id: 'trouble',
    name: 'Bike thieves',
    says: 'Lock your bike in front of the house.',
  },
  {
    id: 'favours',
    name: 'Favours',
    says: 'Talk to people in town. They pay for help.',
  },
  {
    id: 'driving',
    name: 'Grandma’s car',
    says: 'Drive it from the car park by the Böhme.',
    onMap: true,
  },
  {
    id: 'police',
    name: 'The police',
    says: 'They arrest you if you break the rules.',
  },
  {
    id: 'death',
    name: 'Bad ideas',
    says: 'Do not eat the potato salad on the counter.',
  },
  {
    id: 'family',
    name: 'Getting married',
    says: 'Ask your partner in the Family app.',
  },
]

export const findArrival = (id: string | null | undefined) =>
  ARRIVALS.find((one) => one.id === id)

/** Features that come along with another one. */
const WITH: Record<string, ArrivalId> = { benefits: 'offices', tax: 'offices' }

/** What a flat has stored for what may arrive. */
type Stored = {
  favourite?: { arrived?: ReadonlyArray<string>; last?: { brings?: string } }
  police?: {
    cones?: number
    paintedAt?: number
    marks?: number
    players?: Record<string, { done?: Record<string, number> }>
  }
  trouble?: { bike?: object; lock?: number; last?: string }
  people?: {
    favours?: object
    asks?: object
    known?: Record<string, Record<string, { helpedAt?: number }>>
  }
  players?: Record<string, { jailUntil?: number }>
} & {
  [
    Name in Exclude<ArrivalId, 'favours' | 'police' | 'trouble'> | 'benefits'
  ]?: object
}

/** Moving out leaves empty lists behind, and those say nothing. */
const hasAnything = (value: unknown): boolean =>
  typeof value === 'object' && value !== null
    ? Object.values(value).some(hasAnything)
    : value !== undefined && value !== null

/**
 * Whether somebody has used it here, for flats from before things arrived one by
 * one. Nobody loses what they have begun.
 */
function isBegun(house: Stored, id: ArrivalId): boolean {
  if (id === 'favours') {
    const { favours, asks, known } = house.people ?? {}
    return (
      hasAnything([favours, asks]) ||
      Object.values(known ?? {}).some((folk) =>
        Object.values(folk).some(({ helpedAt }) => helpedAt !== undefined),
      )
    )
  }
  if (id === 'offices') return hasAnything([house.offices, house.benefits])
  // Everybody may play loud music. That it is an offence comes later.
  if (id === 'police') {
    const { cones, paintedAt, marks, players } = house.police ?? {}
    return (
      hasAnything([cones, paintedAt, marks]) ||
      Object.values(players ?? {}).some(({ done }) =>
        Object.keys(done ?? {}).some((crime) => crime !== 'music'),
      ) ||
      Object.values(house.players ?? {}).some(({ jailUntil }) => jailUntil)
    )
  }
  // Nor is a neighbour who complains about it the first of many troubles.
  if (id === 'trouble') {
    const { bike, lock, last } = house.trouble ?? {}
    return hasAnything([bike, lock, last])
  }
  return hasAnything(house[id])
}

/** Everything that this flat has, in the order in which it arrives. */
export const arrivedIn = (house: Stored): Array<ArrivalId> =>
  ARRIVALS.flatMap(({ id }) =>
    house.favourite?.arrived?.includes(id) || isBegun(house, id) ? id : [],
  )

/** What the next evening brings. Undefined once everything is there. */
export function nextArrival(house: Stored): ArrivalId | undefined {
  const arrived = arrivedIn(house)
  return ARRIVALS.find(({ id }) => !arrived.includes(id))?.id
}

/** What the last evening brought, until somebody has tried it. */
export function freshIn(house: Stored): ArrivalId | null {
  const fresh = findArrival(house.favourite?.last?.brings)
  return fresh && !isBegun(house, fresh.id) ? fresh.id : null
}

/** Whether a feature is there. Most of them always are. */
export function isHere(
  arrived: ReadonlyArray<string>,
  feature: string,
): boolean {
  const id = WITH[feature] ?? feature
  return !findArrival(id) || arrived.includes(id)
}
