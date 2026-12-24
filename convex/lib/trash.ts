import { v } from 'convex/values'
import type { Infer } from 'convex/values'

/**
 * Mülltrennung: what a flat throws away, and which bin it belongs in. The rules
 * are those of Soltau's own waste guide and of the Verbraucherzentrale.
 */

const MINUTE = 60_000

export const BINS = {
  paper: { name: 'Papier', what: 'paper' },
  yellow: { name: 'Gelbe Tonne', what: 'packaging' },
  bio: { name: 'Bio', what: 'food scraps' },
  glass: { name: 'Altglas', what: 'jars and bottles' },
  rest: { name: 'Restmüll', what: 'the rest' },
} as const
export type BinId = keyof typeof BINS
export const BIN_IDS = Object.keys(BINS) as Array<BinId>

/** `why` is told after every try, so it has to name the right bin itself. */
type Piece = { name: string; bin: BinId; why: string }
export const PIECES = {
  pizza: {
    name: 'greasy pizza box',
    bin: 'rest',
    why: 'Greasy cardboard is Restmüll.',
  },
  receipt: {
    name: 'receipt',
    bin: 'rest',
    why: 'Receipts are coated, so they are Restmüll.',
  },
  mug: {
    name: 'broken mug',
    bin: 'rest',
    why: 'Ceramic is not glass. It is Restmüll.',
  },
  tumbler: {
    name: 'drinking glass',
    bin: 'rest',
    why: 'Drinking glasses melt differently, so they are Restmüll.',
  },
  toothbrush: {
    name: 'toothbrush',
    bin: 'rest',
    why: 'Plastic, but not packaging, so it is Restmüll.',
  },
  newspaper: {
    name: 'newspaper',
    bin: 'paper',
    why: 'Newspaper is Papier.',
  },
  eggbox: { name: 'egg box', bin: 'paper', why: 'Clean cardboard is Papier.' },
  cardboard: {
    name: 'flattened box',
    bin: 'paper',
    why: 'Flat cardboard is Papier.',
  },
  yoghurt: {
    name: 'yoghurt pot',
    bin: 'yellow',
    why: 'Plastic packaging goes in the Gelbe Tonne.',
  },
  milk: {
    name: 'milk carton',
    bin: 'yellow',
    why: 'There is plastic inside the carton. Gelbe Tonne.',
  },
  tin: {
    name: 'empty tin',
    bin: 'yellow',
    why: 'Tins are packaging. Gelbe Tonne.',
  },
  foil: {
    name: 'döner foil',
    bin: 'yellow',
    why: 'Foil is packaging. Gelbe Tonne, once it is empty.',
  },
  filter: {
    name: 'coffee filter',
    bin: 'bio',
    why: 'Coffee goes in Bio, and so does its filter.',
  },
  banana: { name: 'banana peel', bin: 'bio', why: 'Peel is Bio.' },
  eggshells: { name: 'egg shells', bin: 'bio', why: 'Egg shells are Bio.' },
  jar: { name: 'jam jar', bin: 'glass', why: 'Jars are Altglas.' },
  bottle: {
    name: 'blue wine bottle',
    bin: 'glass',
    why: 'No Pfand on wine, so it is Altglas.',
  },
} as const satisfies Record<string, Piece>
export type PieceId = keyof typeof PIECES
export const PIECE_IDS = Object.keys(PIECES) as Array<PieceId>

export const isPiece = (id: string): id is PieceId => Object.hasOwn(PIECES, id)
export const isRight = (piece: PieceId, bin: BinId) => PIECES[piece].bin === bin

/** What is left of pet food once it is in the bowl. */
export const LEFT_OF_FOOD: Readonly<Record<string, PieceId>> = {
  tuna: 'tin',
  sardines: 'tin',
  mousse: 'tin',
  pate: 'tin',
  vet: 'tin',
}

/** Against the wall of your house, a few steps from the front door. */
export const BINS_AT = { x: 25.17, z: 50.63 }
/** How close to them you have to be. Browsers report late. */
export const REACH = 7
export const isNear = ({ x, z }: { x: number; z: number }) =>
  Math.hypot(x - BINS_AT.x, z - BINS_AT.z) <= REACH

export const MAX_PILE = 6
/** What waits in a flat that has never sorted anything. */
const FIRST_PILE: ReadonlyArray<PieceId> = ['newspaper', 'pizza', 'yoghurt']
export const PIECE_EVERY_MS = 4 * MINUTE
/** How long a mistake lies there before Herr Brammer looks. */
export const CHECK_AFTER_MS = 3 * MINUTE
export const FINE_PER_PIECE = 2
export const MAX_FINE = 6
/** So many right in a row, and he is moved. */
export const ROW = 10
export const ROW_PAYS = 5

const literals = <T extends string>(ids: ReadonlyArray<T>) =>
  v.union(...ids.map((id) => v.literal(id)))
export const pieceValidator = literals(PIECE_IDS)
export const binValidator = literals(BIN_IDS)
const wrongValidator = v.object({ piece: pieceValidator, bin: binValidator })

/** What a flat stores for its trash. Every field must be optional. */
export const home = v.object({
  pile: v.optional(v.array(pieceValidator)),
  /** New pieces turn up from here on. Missing until the first one is sorted. */
  since: v.optional(v.number()),
  /** In the wrong bin, and still on top. */
  wrong: v.optional(v.array(wrongValidator)),
  /** When Herr Brammer looks. Also tells one round from the next. */
  checkAt: v.optional(v.number()),
  /** Right ones in a row, by both players together. */
  row: v.optional(v.number()),
  /** He has put up a sign. It stays until a whole row went well. */
  warned: v.optional(v.boolean()),
  said: v.optional(v.object({ text: v.string(), at: v.number() })),
})
/** What a player takes along to their next flat for trash. */
export const keeps = v.object({})

export type Trash = Infer<typeof home>
export type Wrong = Infer<typeof wrongValidator>

/** The same "random" number from 0 to 1 for the same input, on every computer. */
function chance(seed: number) {
  const value = Math.sin((seed % 86_399) * 12.9898) * 43758.5453
  return value - Math.floor(value)
}

/**
 * What lies there now. One piece turns up every few minutes, worked out from the
 * time alone, so nothing has to run. No two of them are the same.
 */
export function pileAt(
  { pile = [...FIRST_PILE], since }: Pick<Trash, 'pile' | 'since'>,
  now: number,
): { pile: Array<PieceId>; since: number } {
  if (since === undefined) return { pile, since: now }
  const next = [...pile]
  let at = since
  while (next.length < MAX_PILE && at + PIECE_EVERY_MS <= now) {
    at += PIECE_EVERY_MS
    const fresh = PIECE_IDS.filter((id) => !next.includes(id))
    next.push(fresh[Math.floor(chance(at / 1000) * fresh.length)])
  }
  // A full pile does not save up more for later.
  return { pile: next, since: next.length < MAX_PILE ? at : now }
}

const without = <T>(list: ReadonlyArray<T>, index: number) => [
  ...list.slice(0, index),
  ...list.slice(index + 1),
]

/** Adds something the players made themselves, if there is room. */
export function withPiece(trash: Trash, piece: PieceId, now: number): Trash {
  const { pile, since } = pileAt(trash, now)
  if (pile.length >= MAX_PILE) return trash
  return { ...trash, pile: [...pile, piece], since }
}

/** Puts a piece in a bin, or null if it is not there any more. */
export function sorted(
  trash: Trash,
  piece: PieceId,
  bin: BinId,
  now: number,
): { trash: Trash; right: boolean; paid: boolean } | null {
  const { pile, since } = pileAt(trash, now)
  const index = pile.indexOf(piece)
  if (index < 0) return null
  const rest = { ...trash, pile: without(pile, index), since }
  if (!isRight(piece, bin))
    return {
      trash: {
        ...rest,
        row: 0,
        wrong: [...(trash.wrong ?? []), { piece, bin }],
        checkAt: trash.checkAt ?? now + CHECK_AFTER_MS,
      },
      right: false,
      paid: false,
    }
  const row = (trash.row ?? 0) + 1
  const paid = row >= ROW
  return {
    trash: {
      ...rest,
      row: paid ? 0 : row,
      warned: paid ? undefined : trash.warned,
    },
    right: true,
    paid,
  }
}

/** Takes a mistake back out, onto the pile, or null if somebody was faster. */
export function takenOut(
  trash: Trash,
  { piece, bin }: Wrong,
  now: number,
): Trash | null {
  const wrong = trash.wrong ?? []
  const index = wrong.findIndex((one) => one.piece === piece && one.bin === bin)
  if (index < 0) return null
  const left = without(wrong, index)
  const { pile, since } = pileAt(trash, now)
  return {
    ...trash,
    // First, so that it is the one you hold. A full pile takes one more.
    pile: [piece, ...pile],
    since,
    wrong: left,
    checkAt: left.length > 0 ? trash.checkAt : undefined,
  }
}

/** Herr Brammer looks. He gives everything back, and it costs. */
export function inspected(
  trash: Trash,
  now: number,
): { trash: Trash; fine: number } {
  const wrong = trash.wrong ?? []
  const { pile, since } = pileAt(trash, now)
  return {
    trash: {
      ...trash,
      pile: [...wrong.map(({ piece }) => piece), ...pile].slice(0, MAX_PILE),
      since,
      wrong: [],
      checkAt: undefined,
      warned: wrong.length > 0 || trash.warned,
    },
    fine: Math.min(MAX_FINE, wrong.length * FINE_PER_PIECE),
  }
}

const withArticle = (name: string) =>
  /s$/.test(name) && !/ss$/.test(name)
    ? `some ${name}`
    : `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`

/** What he found, for the diary. */
export function report(wrong: ReadonlyArray<Wrong>): string {
  const [first] = wrong
  const more = wrong.length - 1
  const found = `${withArticle(PIECES[first.piece].name)} in the ${BINS[first.bin].name}`
  return `Herr Brammer went through the bins and found ${found}${
    more > 0 ? `, and ${more} more` : ''
  }. Everything is back in your kitchen, and there is a sign.`
}
