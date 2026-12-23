export type ArrivalId =
  | 'offices'
  | 'doner'
  | 'tiergarten'
  | 'trouble'
  | 'favours'
  | 'driving'
  | 'obsessions'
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
    says: 'Better jobs at the Agentur für Arbeit, and a lot of paper at the Ausländerbehörde.',
    onMap: true,
  },
  {
    id: 'doner',
    name: 'Döner',
    says: 'Three shops in town. You will not agree on the best one.',
    onMap: true,
  },
  {
    id: 'tiergarten',
    name: 'The Tiergarten',
    says: 'Animals, and benches for two. Sit down until nothing is urgent.',
    onMap: true,
  },
  {
    id: 'trouble',
    name: 'Trouble',
    says: 'Bikes get stolen from now on. Yours stands in front of the house.',
  },
  {
    id: 'favours',
    name: 'Favours',
    says: 'People in town need something, and pay for it. Walk past them.',
  },
  {
    id: 'driving',
    name: 'Grandma’s car',
    says: 'It is in the car park by the Böhme. She has not said that you may.',
    onMap: true,
  },
  {
    id: 'obsessions',
    name: 'A hobby each',
    says: 'Pick something to collect, at the shelf in the living room.',
  },
  {
    id: 'police',
    name: 'The police',
    says: 'They have heard about you. Leave the traffic cones where they are.',
  },
  {
    id: 'death',
    name: 'Bad ideas',
    says: 'There is potato salad on the counter. If one of you dies, both do.',
  },
  {
    id: 'family',
    name: 'Getting married',
    says: 'One of you has to ask. The Family app on the phone knows how.',
  },
]

export const findArrival = (id: string | null | undefined) =>
  ARRIVALS.find((one) => one.id === id)

/** Features that come along with another one. */
const WITH: Record<string, ArrivalId> = { benefits: 'offices' }

/** What a flat has stored for what may arrive. */
type Stored = {
  favourite?: { arrived?: ReadonlyArray<string>; last?: { brings?: string } }
  people?: {
    favours?: object
    asks?: object
    known?: Record<string, Record<string, { helpedAt?: number }>>
  }
  players?: Record<string, { jailUntil?: number }>
} & { [Name in Exclude<ArrivalId, 'favours'> | 'benefits']?: object }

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
  if (id === 'police')
    return (
      hasAnything(house.police) ||
      Object.values(house.players ?? {}).some(({ jailUntil }) => jailUntil)
    )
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
