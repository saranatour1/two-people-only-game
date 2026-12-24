import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { DISHES_COOKED, isCooked } from './cooking.ts'
import { FOOD, isFood, stockOf } from './kitchen.ts'
import type { Kitchen } from './kitchen'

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

/**
 * `why` is told after every try, so it has to name the right bin itself. A piece
 * only turns up when something was used, so whatever nothing leaves behind is
 * from before that. It stays, because flats may still have it.
 */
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
  peelings: { name: 'potato peelings', bin: 'bio', why: 'Peelings are Bio.' },
  onionskins: { name: 'onion skins', bin: 'bio', why: 'Onion skins are Bio.' },
  stalks: { name: 'tomato stalks', bin: 'bio', why: 'Stalks are Bio.' },
  carrottops: {
    name: 'carrot tops',
    bin: 'bio',
    why: 'Anything green is Bio.',
  },
  stems: { name: 'mushroom stems', bin: 'bio', why: 'Mushrooms are Bio.' },
  core: { name: 'apple core', bin: 'bio', why: 'Apple cores are Bio.' },
  leftovers: {
    name: 'cold leftovers',
    bin: 'bio',
    why: 'Food is Bio, even cooked, as long as there is no meat in it.',
  },
  bouquet: {
    name: 'wilted flowers',
    bin: 'bio',
    why: 'Flowers are Bio. The feelings are extra.',
  },
  teabag: { name: 'tea bag', bin: 'bio', why: 'Tea bags are Bio.' },
  meat: {
    name: 'meat or fish leftovers',
    bin: 'rest',
    why: 'Meat and fish are not Bio here. They are Restmüll.',
  },
  fishbones: {
    name: 'fish bones',
    bin: 'rest',
    why: 'Fish is not Bio here. It is Restmüll.',
  },
  candle: {
    name: 'candle stub',
    bin: 'rest',
    why: 'Wax is not packaging. It is Restmüll.',
  },
  plaster: {
    name: 'used plaster',
    bin: 'rest',
    why: 'Used plasters are Restmüll.',
  },
  breadbag: {
    name: 'paper bread bag',
    bin: 'paper',
    why: 'Without the crumbs, the bag is Papier.',
  },
  flourbag: {
    name: 'flour bag',
    bin: 'paper',
    why: 'An empty paper bag is Papier.',
  },
  envelope: {
    name: 'window envelope',
    bin: 'paper',
    why: 'Envelopes are Papier, even with a window.',
  },
  chocolates: {
    name: 'chocolate box',
    bin: 'paper',
    why: 'It is cardboard, and there is nothing left in it. Papier.',
  },
  ricebox: {
    name: 'rice box',
    bin: 'paper',
    why: 'Clean cardboard is Papier.',
  },
  lentilbox: {
    name: 'lentil box',
    bin: 'paper',
    why: 'Clean cardboard is Papier.',
  },
  krautjar: {
    name: 'Sauerkraut jar',
    bin: 'glass',
    why: 'Jars are Altglas, whatever they smell of.',
  },
  caviarjar: {
    name: 'caviar jar',
    bin: 'glass',
    why: 'Small and royal, but still a jar. Altglas.',
  },
  net: {
    name: 'empty vegetable net',
    bin: 'yellow',
    why: 'The net is plastic packaging. Gelbe Tonne.',
  },
  butter: {
    name: 'butter wrapper',
    bin: 'yellow',
    why: 'It is coated, so it is no paper. Gelbe Tonne.',
  },
  cheese: {
    name: 'cheese packet',
    bin: 'yellow',
    why: 'Plastic packaging goes in the Gelbe Tonne.',
  },
  ham: {
    name: 'ham packet',
    bin: 'yellow',
    why: 'The ham is gone, the plastic is not. Gelbe Tonne.',
  },
  sausage: {
    name: 'sausage packet',
    bin: 'yellow',
    why: 'Plastic packaging goes in the Gelbe Tonne.',
  },
  quarktub: {
    name: 'quark tub',
    bin: 'yellow',
    why: 'Spooned empty is clean enough. Gelbe Tonne.',
  },
  noodlebag: {
    name: 'noodle bag',
    bin: 'yellow',
    why: 'Noodle bags are plastic. Gelbe Tonne.',
  },
  cap: {
    name: 'bottle cap',
    bin: 'yellow',
    why: 'Caps are metal packaging. Gelbe Tonne.',
  },
  kibble: {
    name: 'kibble bag',
    bin: 'yellow',
    why: 'There is plastic in the bag. Gelbe Tonne.',
  },
  crickets: {
    name: 'cricket bag',
    bin: 'yellow',
    why: 'The bag is plastic. The legs were not. Gelbe Tonne.',
  },
  pouch: {
    name: 'stew pouch',
    bin: 'yellow',
    why: 'Plastic and foil in one. Gelbe Tonne.',
  },
  tray: {
    name: 'raw food tray',
    bin: 'yellow',
    why: 'Organic was only what was in it. Gelbe Tonne.',
  },
  tube: {
    name: 'cream tube',
    bin: 'yellow',
    why: 'Licked clean, as it should be. Gelbe Tonne.',
  },
  wrap: {
    name: 'sheet of bubble wrap',
    bin: 'yellow',
    why: 'It is packaging, popped or not. Gelbe Tonne.',
  },
  shampoo: {
    name: 'shampoo bottle',
    bin: 'yellow',
    why: 'Plastic packaging goes in the Gelbe Tonne.',
  },
  cup: {
    name: 'coffee cup',
    bin: 'yellow',
    why: 'There is plastic in the paper. Gelbe Tonne.',
  },
} as const satisfies Record<string, Piece>
export type PieceId = keyof typeof PIECES
export const PIECE_IDS = Object.keys(PIECES) as Array<PieceId>

export const isPiece = (id: string): id is PieceId => Object.hasOwn(PIECES, id)
export const isRight = (piece: PieceId, bin: BinId) => PIECES[piece].bin === bin

/** What is left of something for the pet, once it has been served. */
export const LEFT_OF_PET_FOOD: Readonly<Record<string, PieceId>> = {
  kibble: 'kibble',
  tuna: 'tin',
  sardines: 'tin',
  mousse: 'tin',
  crickets: 'crickets',
  caviar: 'caviarjar',
  stew: 'pouch',
  pate: 'tin',
  raw: 'tray',
  vet: 'tin',
  cream: 'tube',
  cheeseCream: 'tube',
}

/**
 * What is left of what people eat: `scrap` of every single one, and `pack` once
 * the last one out of a pack is gone.
 */
export const LEFT_BY_FOOD: Readonly<
  Partial<Record<string, { scrap?: PieceId; pack?: PieceId }>>
> = {
  egg: { scrap: 'eggshells', pack: 'eggbox' },
  milk: { pack: 'milk' },
  butter: { pack: 'butter' },
  cheese: { pack: 'cheese' },
  ham: { pack: 'ham' },
  tomato: { scrap: 'stalks' },
  bread: { pack: 'breadbag' },
  noodles: { pack: 'noodlebag' },
  flour: { pack: 'flourbag' },
  potato: { scrap: 'peelings', pack: 'net' },
  onion: { scrap: 'onionskins', pack: 'net' },
  sausage: { pack: 'sausage' },
  quark: { pack: 'quarktub' },
  mushroom: { scrap: 'stems' },
  carrot: { scrap: 'carrottops' },
  apple: { scrap: 'core' },
  rice: { pack: 'ricebox' },
  lentils: { pack: 'lentilbox' },
  kraut: { pack: 'krautjar' },
  beer: { scrap: 'cap' },
  wine: { pack: 'bottle' },
}

/** What is left of one of each of these, when they are out of the stock already. */
export const leftWhenEaten = (
  kitchen: Kitchen,
  foods: ReadonlyArray<string>,
): Array<PieceId> =>
  foods.filter(isFood).flatMap((id) => {
    const { scrap, pack } = LEFT_BY_FOOD[id] ?? {}
    const onTable = kitchen.table?.includes(id) ? 1 : 0
    const isPackEmpty = (stockOf(kitchen, id) + onTable) % FOOD[id].pack === 0
    return [...(scrap ? [scrap] : []), ...(pack && isPackEmpty ? [pack] : [])]
  })

const NOT_BIO: ReadonlyArray<string> = ['ham', 'sausage', 'fish', 'salmon']
/** What is left of a dish that nobody wanted. */
export const leftOfDish = (dish: string): PieceId =>
  isCooked(dish) && DISHES_COOKED[dish].needs.some((id) => NOT_BIO.includes(id))
    ? 'meat'
    : 'leftovers'

/** Against the wall of your house, a few steps from the front door. */
export const BINS_AT = { x: 25.17, z: 50.63 }
/** How close to them you have to be. Browsers report late. */
export const BINS_REACH_M = 7
export const isNear = ({ x, z }: { x: number; z: number }) =>
  Math.hypot(x - BINS_AT.x, z - BINS_AT.z) <= BINS_REACH_M

export const MAX_PILE = 10
/** How long a mistake lies there before Herr Brammer looks. */
export const CHECK_AFTER_MS = 3 * MINUTE
export const FINE_PER_PIECE = 2
export const MAX_FINE = 6
/** So many right in a row, and he is moved. */
export const RIGHT_IN_A_ROW_TO_MOVE_HIM = 10
export const ROW_PAYS = 5

const literals = <T extends string>(ids: ReadonlyArray<T>) =>
  v.union(...ids.map((id) => v.literal(id)))
export const pieceValidator = literals(PIECE_IDS)
export const binValidator = literals(BIN_IDS)
const wrongValidator = v.object({ piece: pieceValidator, bin: binValidator })

/** What a flat stores for its trash. Every field must be optional. */
export const home = v.object({
  pile: v.optional(v.array(pieceValidator)),
  /** Only from when pieces turned up by themselves. Nothing reads it any more. */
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

/** All that a page from before most of these pieces can draw. */
const OLD_PIECES: ReadonlyArray<PieceId> = [
  'pizza',
  'receipt',
  'mug',
  'tumbler',
  'toothbrush',
  'newspaper',
  'eggbox',
  'cardboard',
  'yoghurt',
  'milk',
  'tin',
  'foil',
  'filter',
  'banana',
  'eggshells',
  'jar',
  'bottle',
]
export const shown = home.extend({
  /** Everything there is. `pile` and `wrong` are for older pages. */
  all: v.optional(
    v.object({ pile: v.array(pieceValidator), wrong: v.array(wrongValidator) }),
  ),
})
/**
 * What the browser gets. An older page breaks on a piece it does not know, and
 * makes up new ones for the time since `since`, so there never is any.
 */
export const trashForBrowser = ({
  pile = [],
  wrong = [],
  ...trash
}: Trash): Infer<typeof shown> => ({
  ...trash,
  pile: pile.filter((id) => OLD_PIECES.includes(id)),
  wrong: wrong.filter(({ piece }) => OLD_PIECES.includes(piece)),
  since: Number.MAX_SAFE_INTEGER,
  all: { pile, wrong },
})
/** What waits upstairs and what lies in the wrong bin, for the browser. */
export const wholePile = (trash: Infer<typeof shown> | null | undefined) => ({
  pile: trash?.all?.pile ?? trash?.pile ?? [],
  wrong: trash?.all?.wrong ?? trash?.wrong ?? [],
})

const without = <T>(list: ReadonlyArray<T>, index: number) => [
  ...list.slice(0, index),
  ...list.slice(index + 1),
]

/**
 * Adds what the players have left of something, as far as there is room. Scraps
 * go on the same heap: more potatoes are no second thing to carry down.
 */
export function withPieces(
  trash: Trash,
  pieces: ReadonlyArray<PieceId>,
): Trash {
  const pile = [...(trash.pile ?? [])]
  for (const piece of pieces)
    if (
      pile.length < MAX_PILE &&
      !(PIECES[piece].bin === 'bio' && pile.includes(piece))
    )
      pile.push(piece)
  return { ...trash, pile }
}

/** Puts a piece in a bin, or null if it is not there any more. */
export function putInBin(
  trash: Trash,
  piece: PieceId,
  bin: BinId,
  now: number,
): { trash: Trash; right: boolean; paid: boolean } | null {
  const { pile = [] } = trash
  const index = pile.indexOf(piece)
  if (index < 0) return null
  const rest = { ...trash, pile: without(pile, index) }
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
  const paid = row >= RIGHT_IN_A_ROW_TO_MOVE_HIM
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
export function takenOutOfBin(
  trash: Trash,
  { piece, bin }: Wrong,
): Trash | null {
  const wrong = trash.wrong ?? []
  const index = wrong.findIndex((one) => one.piece === piece && one.bin === bin)
  if (index < 0) return null
  const left = without(wrong, index)
  return {
    ...trash,
    // First, so that it is the one you hold. A full pile takes one more.
    pile: [piece, ...(trash.pile ?? [])],
    wrong: left,
    checkAt: left.length > 0 ? trash.checkAt : undefined,
  }
}

/** Herr Brammer looks. He gives everything back, and it costs. */
export function afterInspection(trash: Trash): { trash: Trash; fine: number } {
  const { wrong = [], pile = [] } = trash
  return {
    trash: {
      ...trash,
      pile: [...wrong.map(({ piece }) => piece), ...pile].slice(0, MAX_PILE),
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
export function inspectionReport(wrong: ReadonlyArray<Wrong>): string {
  const [first] = wrong
  const more = wrong.length - 1
  const found = `${withArticle(PIECES[first.piece].name)} in the ${BINS[first.bin].name}`
  return `Herr Brammer went through the bins and found ${found}${
    more > 0 ? `, and ${more} more` : ''
  }. Everything is back in your kitchen, and there is a sign.`
}
