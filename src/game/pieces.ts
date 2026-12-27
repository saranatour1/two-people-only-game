import type { FunctionReturnType } from 'convex/server'
import type { api } from '~/lib/api'

type Queries = Omit<typeof api.game, 'current'>
type PieceName = keyof Queries
export type Pieces = {
  [Name in PieceName]: FunctionReturnType<Queries[Name]> | undefined
}
type Seen<Name extends PieceName> = NonNullable<Pieces[Name]>
type Home = Seen<'home'>
type Pantry = Seen<'pantry'>

export type Views = NonNullable<Home['views']> &
  Pantry['views'] &
  Seen<'pet'> &
  Seen<'moods'> &
  Seen<'town'> &
  Seen<'hobbies'>
export type Current = {
  me: Home['me']
  house: (NonNullable<Home['house']> & Pantry['house']) | null
  views: Views | null
}

export function joinPieces({
  home,
  ...rooms
}: Pieces): Current | null | undefined {
  if (!home) return home
  if (Object.values(rooms).includes(undefined)) return undefined
  const { me, house, views } = home
  const { pantry, pet, moods, town, hobbies } = rooms
  if (!house || !views || !pantry || !pet || !moods || !town || !hobbies)
    return { me, house: null, views: null }
  return {
    me,
    house: { ...house, ...pantry.house },
    views: {
      ...views,
      ...pantry.views,
      ...pet,
      ...moods,
      ...town,
      ...hobbies,
    },
  }
}

const updated = <Part extends object>(part: Part, now: object): Part => {
  const changed = Object.entries(now).filter(
    ([key, value]) =>
      key in part && part[key as keyof Part] !== (value as unknown),
  )
  return changed.length > 0 ? { ...part, ...Object.fromEntries(changed) } : part
}

export function changedPieces(
  pieces: Pieces,
  { me, house, views }: Partial<Current>,
): Partial<Pieces> {
  const inside = <Piece extends Home | Pantry>(piece: Piece): Piece =>
    updated(piece, {
      ...(me && { me }),
      ...(house && piece.house && { house: updated(piece.house, house) }),
      ...(views && piece.views && { views: updated(piece.views, views) }),
    })
  const { home, pantry, ...rooms } = pieces
  const after = {
    home: home && inside(home),
    pantry: pantry && inside(pantry),
    ...Object.fromEntries(
      Object.entries(rooms).map(([name, room]) => [
        name,
        room && views ? updated(room, views) : room,
      ]),
    ),
  } as Pieces
  return Object.fromEntries(
    Object.entries(after).filter(
      ([name, piece]) => piece !== pieces[name as PieceName],
    ),
  )
}
