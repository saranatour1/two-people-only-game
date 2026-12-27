export type ArrivalId =
  | 'offices'
  | 'doner'
  | 'tiergarten'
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
  onMap?: true
}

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

const WITH: Record<string, ArrivalId> = { benefits: 'offices', tax: 'offices' }

type Stored = {
  favourite:
    { arrived?: ReadonlyArray<string>; last?: { brings?: string } } | undefined
  police:
    | {
        cones?: number
        paintedAt?: number
        marks?: number
        players?: Record<string, { done?: Record<string, number> }>
      }
    | undefined
  trouble: { bike?: object; lock?: number; last?: string } | undefined
  people:
    | {
        favours?: object
        asks?: object
        known?: Record<string, Record<string, { helpedAt?: number }>>
      }
    | undefined
  players: Record<string, { jailUntil?: number }> | undefined
} & {
  [Name in Exclude<ArrivalId, 'favours' | 'police' | 'trouble'> | 'benefits']:
    object | undefined
}
type Telling<Name extends ArrivalId> = Pick<
  Stored,
  | 'favourite'
  | Extract<Name, keyof Stored>
  | (Name extends 'favours' ? 'people' : never)
  | (Name extends 'offices' ? 'benefits' : never)
  | (Name extends 'police' ? 'players' : never)
>

const TOLD_BY = {
  offices: ['offices', 'benefits'],
  doner: ['doner'],
  tiergarten: ['tiergarten'],
  trouble: ['trouble'],
  favours: ['people'],
  driving: ['driving'],
  police: ['police', 'players'],
  death: ['death'],
  family: ['family'],
} as const satisfies Record<ArrivalId, ReadonlyArray<keyof Stored>>

export const partsTellingArrivals = ({
  favourite,
}: Pick<Stored, 'favourite'>) =>
  ARRIVALS.filter(
    ({ id }) =>
      !favourite?.arrived?.includes(id) || favourite.last?.brings === id,
  ).flatMap(({ id }) => TOLD_BY[id])

const hasAnything = (value: unknown): boolean =>
  typeof value === 'object' && value !== null
    ? Object.values(value).some(hasAnything)
    : value !== undefined && value !== null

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
  if (id === 'trouble') {
    const { bike, lock, last } = house.trouble ?? {}
    return hasAnything([bike, lock, last])
  }
  return hasAnything(house[id])
}

export const hasArrived = <Name extends ArrivalId>(
  house: Telling<Name>,
  id: Name,
): boolean =>
  house.favourite?.arrived?.includes(id) || isBegun(house as Stored, id)

export const arrivedIn = (house: Stored): Array<ArrivalId> =>
  ARRIVALS.flatMap(({ id }) => (hasArrived(house, id) ? id : []))

export function nextArrival(house: Stored): ArrivalId | undefined {
  const arrived = arrivedIn(house)
  return ARRIVALS.find(({ id }) => !arrived.includes(id))?.id
}

export function freshIn(house: Stored): ArrivalId | null {
  const fresh = findArrival(house.favourite?.last?.brings)
  return fresh && !isBegun(house, fresh.id) ? fresh.id : null
}

export function isHere(
  arrived: ReadonlyArray<string>,
  feature: string,
): boolean {
  const id = WITH[feature] ?? feature
  return !findArrival(id) || arrived.includes(id)
}
