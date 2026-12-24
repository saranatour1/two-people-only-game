import { v } from 'convex/values'

/**
 * What people get obsessed with, and the rules of hunting for it. Shared by the
 * server and the client. All prices are whole euros.
 */

export type Rarity = 'common' | 'rare' | 'legendary'
export type Piece = { id: string; name: string; blurb: string; rarity: Rarity }
export type Obsession = {
  id: string
  /** For sentences: "Anna cannot stop talking about cones." */
  name: string
  /** The one from TOWNSPEOPLE who has it too, and sells the pieces. */
  expert: string
  /** What someone who has it says, whether or not anyone asked. */
  talk: ReadonlyArray<string>
  pieces: ReadonlyArray<Piece>
}

export const OBSESSIONS: ReadonlyArray<Obsession> = [
  {
    id: 'cones',
    name: 'traffic cones',
    expert: 'caretaker',
    talk: [
      'A cone is never lost. It is on site.',
      'Look at the base. Nobody ever looks at the base.',
      'I did not steal it. It followed me home.',
      'You see a road. I see where a cone should be.',
    ],
    pieces: [
      {
        id: 'cone-plain',
        name: 'Plain cone',
        blurb: 'Still warm from the road.',
        rarity: 'common',
      },
      {
        id: 'cone-flat',
        name: 'Run-over cone',
        blurb: 'It did its job.',
        rarity: 'common',
      },
      {
        id: 'cone-yellow',
        name: 'Yellow cone',
        blurb: 'Foreign. Possibly Dutch.',
        rarity: 'common',
      },
      {
        id: 'cone-lamp',
        name: 'Cone with a lamp',
        blurb: 'Blinks when nobody is looking.',
        rarity: 'rare',
      },
      {
        id: 'cone-eyes',
        name: 'Cone with eyes',
        blurb: 'You cannot throw this one away.',
        rarity: 'rare',
      },
      {
        id: 'cone-gold',
        name: 'Golden cone',
        blurb: 'Employee of the month, A7, 1998.',
        rarity: 'legendary',
      },
    ],
  },
  {
    id: 'cards',
    name: 'trading cards',
    expert: 'collector',
    talk: [
      'It is not cardboard. It is an asset class.',
      'I am not looking at it. I am checking the corners.',
      'Nobody opens a pack for fun. I had fun once.',
      'If there is a fire, you take the cat. I take the binder.',
    ],
    pieces: [
      {
        id: 'card-tabby',
        name: 'Damp Tabby',
        blurb: 'Weak against rain.',
        rarity: 'common',
      },
      {
        id: 'card-dachshund',
        name: 'Long Dachshund',
        blurb: 'Takes two turns to arrive.',
        rarity: 'common',
      },
      {
        id: 'card-husky',
        name: 'Loud Husky',
        blurb: 'Cannot be muted.',
        rarity: 'common',
      },
      {
        id: 'card-sphynx',
        name: 'Naked Sphynx',
        blurb: 'Holographic. So is the cat, nearly.',
        rarity: 'rare',
      },
      {
        id: 'card-tax',
        name: 'Tax Adviser',
        blurb: 'Your opponent skips a year.',
        rarity: 'rare',
      },
      {
        id: 'card-misprint',
        name: 'Misprinted Cat',
        blurb: 'Printed upside down. Worth a small car.',
        rarity: 'legendary',
      },
    ],
  },
  {
    id: 'devices',
    name: 'old devices',
    expert: 'tinkerer',
    talk: [
      'Listen. That hum is quality.',
      'It works. You only have to hit it here.',
      'It has a button for everything, and one for nothing.',
      'They said it was obsolete. It has never needed an update.',
    ],
    pieces: [
      {
        id: 'device-modem',
        name: '56k modem',
        blurb: 'It still remembers the song.',
        rarity: 'common',
      },
      {
        id: 'device-cassette',
        name: 'Cassette player',
        blurb: 'Someone’s mixtape is stuck in it.',
        rarity: 'common',
      },
      {
        id: 'device-pager',
        name: 'Pager',
        blurb: 'One new message, from 1996.',
        rarity: 'common',
      },
      {
        id: 'device-phone',
        name: 'Brick phone',
        blurb: 'Four percent battery since 2001.',
        rarity: 'rare',
      },
      {
        id: 'device-radio',
        name: 'Tube radio',
        blurb: 'Gets one station. It is right.',
        rarity: 'rare',
      },
      {
        id: 'device-tv',
        name: 'Tiny television',
        blurb: 'Nine channels, all snow.',
        rarity: 'legendary',
      },
    ],
  },
  {
    id: 'ai',
    name: 'AI',
    expert: 'founder',
    talk: [
      'I asked it whether I talk about it too much. It said great question.',
      'In six months you will not need a sofa.',
      'It is not wrong. It is early.',
      'I do not have a problem. I have a prompt.',
    ],
    pieces: [
      {
        id: 'ai-speaker',
        name: 'Sorry speaker',
        blurb: 'It only apologises.',
        rarity: 'common',
      },
      {
        id: 'ai-toothbrush',
        name: 'AI toothbrush',
        blurb: 'Disappointed in your molars.',
        rarity: 'common',
      },
      {
        id: 'ai-prompt',
        name: 'Framed prompt',
        blurb: 'The first one that worked.',
        rarity: 'common',
      },
      {
        id: 'ai-toaster',
        name: 'Talking toaster',
        blurb: 'Asks a follow-up question about bread.',
        rarity: 'rare',
      },
      {
        id: 'ai-robot',
        name: 'Agreeable robot',
        blurb: 'You are absolutely right.',
        rarity: 'rare',
      },
      {
        id: 'ai-gpu',
        name: 'A graphics card',
        blurb: 'A real one. Do not tell anyone.',
        rarity: 'legendary',
      },
    ],
  },
  {
    id: 'gnomes',
    name: 'garden gnomes',
    expert: 'gardener',
    talk: [
      'He was facing the other way this morning.',
      'You do not own a gnome. You host one.',
      'We have no garden. They do not know that yet.',
      'Do not count them out loud.',
    ],
    pieces: [
      {
        id: 'gnome-red',
        name: 'Standard gnome',
        blurb: 'DIN-compliant.',
        rarity: 'common',
      },
      {
        id: 'gnome-fishing',
        name: 'Fishing gnome',
        blurb: 'Nothing yet. He has time.',
        rarity: 'common',
      },
      {
        id: 'gnome-grey',
        name: 'Unpainted gnome',
        blurb: 'Could not commit.',
        rarity: 'common',
      },
      {
        id: 'gnome-lantern',
        name: 'Night shift gnome',
        blurb: 'Watches the others.',
        rarity: 'rare',
      },
      {
        id: 'gnome-cool',
        name: 'Holiday gnome',
        blurb: 'Out of office until spring.',
        rarity: 'rare',
      },
      {
        id: 'gnome-haunted',
        name: 'The one that moves',
        blurb: 'Was it always standing there?',
        rarity: 'legendary',
      },
    ],
  },
  {
    id: 'sourdough',
    name: 'sourdough starters',
    expert: 'baker',
    talk: [
      'I cannot come. Gerd has to be fed at six.',
      'Smell this. No, properly.',
      'It doubled overnight. I have never been so proud.',
      'He is not a jar. He is a culture.',
    ],
    pieces: [
      {
        id: 'dough-gerd',
        name: 'Gerd',
        blurb: 'Wheat. Easy-going.',
        rarity: 'common',
      },
      {
        id: 'dough-roggen',
        name: 'Roggen Rolf',
        blurb: 'Rye. Has opinions.',
        rarity: 'common',
      },
      {
        id: 'dough-krustine',
        name: 'Krustine',
        blurb: 'Dries out when ignored.',
        rarity: 'common',
      },
      {
        id: 'dough-escape',
        name: 'The escape artist',
        blurb: 'Lid is a suggestion.',
        rarity: 'rare',
      },
      {
        id: 'dough-purple',
        name: 'Purple Petra',
        blurb: 'Nobody knows why. Nobody asks.',
        rarity: 'rare',
      },
      {
        id: 'dough-1893',
        name: 'Opa, born 1893',
        blurb: 'Survived two wars and a dishwasher.',
        rarity: 'legendary',
      },
    ],
  },
]

export const findObsession = (id: string | undefined) =>
  OBSESSIONS.find((one) => one.id === id)
export const obsessionWith = (pieceId: string) =>
  OBSESSIONS.find(({ pieces }) => pieces.some(({ id }) => id === pieceId))
export const findPiece = (pieceId: string) =>
  obsessionWith(pieceId)?.pieces.find(({ id }) => id === pieceId)
/** Whether a townsperson has the same obsession. */
export const sharesObsession = (townspersonId: string, obsessionId: string) =>
  findObsession(obsessionId)?.expert === townspersonId

const MINUTE = 60_000
/** Without a new piece or anyone to talk to, they turn grumpy. */
export const GRUMPY_AFTER_MS = 15 * MINUTE
/** An obsession takes at least this long, unless you have it all. */
export const NEXT_OBSESSION_AFTER_MS = 10 * MINUTE
/** How long the same things stay for sale. */
export const RESTOCK_MS = 5 * MINUTE
export const DEAL_MS = 6 * MINUTE
/** Someone who has just been listened to has nothing new to say. */
export const LISTEN_AGAIN_MS = 2 * MINUTE
/** The next box on a pavement, after you took one. */
export const NEXT_PAVEMENT_BOX_MS = {
  min: 4 * MINUTE,
  max: 8 * MINUTE,
} as const

export const SURPRISE_PRICE = 12
export const PRICES: Record<Rarity, { min: number; max: number }> = {
  common: { min: 10, max: 18 },
  rare: { min: 32, max: 58 },
  legendary: { min: 120, max: 220 },
}
/** For one too many. Always less than the cheapest way to get one. */
export const RESALE: Record<Rarity, number> = {
  common: 4,
  rare: 12,
  legendary: 40,
}

export type Collection = Record<string, number>
/** `random` is a number from 0 to 1, as Math.random gives it, here and below. */
type Random = () => number

const pick = <T>(list: ReadonlyArray<T>, random: Random): T =>
  list[Math.min(list.length - 1, Math.floor(random() * list.length))]

/** What is in a surprise box, or in one on the pavement. */
export function rollPiece(
  obsession: Obsession,
  from: 'surprise' | 'pavement',
  random: Random,
): Piece {
  const [legendary, rare] = from === 'surprise' ? [0.05, 0.3] : [0.01, 0.2]
  const luck = random()
  const rarity: Rarity =
    luck < legendary ? 'legendary' : luck < rare ? 'rare' : 'common'
  return pick(
    obsession.pieces.filter((piece) => piece.rarity === rarity),
    random,
  )
}

export const isComplete = (obsession: Obsession, pieces: Collection) =>
  obsession.pieces.every(({ id }) => (pieces[id] ?? 0) > 0)
/** One of each. The spares stay behind when they move. */
export const oneOfEach = (pieces: Collection): Collection =>
  Object.fromEntries(
    Object.entries(pieces).flatMap(([id, count]) => (count ? [[id, 1]] : [])),
  )
export const isGrumpy = (fedAt: number, now: number) =>
  now - fedAt >= GRUMPY_AFTER_MS

const priceOf = ({ rarity }: Piece, random: Random) => {
  const { min, max } = PRICES[rarity]
  return Math.round(min + random() * (max - min))
}

/**
 * Three different pieces for sale, but not `except`, which is a bargain already.
 * What they miss comes first, as it does.
 */
export function piecesForSale(
  obsession: Obsession,
  pieces: Collection,
  random: Random,
  except?: string,
): Array<{ piece: string; price: number }> {
  const left = obsession.pieces.filter(({ id }) => id !== except)
  return Array.from({ length: 3 }, () => {
    const missing = left.filter(({ id }) => !pieces[id])
    const piece = pick(
      missing.length && random() < 0.7 ? missing : left,
      random,
    )
    left.splice(left.indexOf(piece), 1)
    return { piece: piece.id, price: priceOf(piece, random) }
  })
}

/** Something good for less than it ever costs, but not for long. */
export function cheapOffer(
  obsession: Obsession,
  pieces: Collection,
  random: Random,
): { piece: string; price: number } {
  const good = obsession.pieces.filter(({ rarity }) => rarity !== 'common')
  const missing = good.filter(({ id }) => !pieces[id])
  const piece = pick(missing.length ? missing : good, random)
  const { min } = PRICES[piece.rarity]
  return { piece: piece.id, price: Math.round(min * (0.7 + random() * 0.25)) }
}

/** Never below this share of the price. */
const LOWEST_PRICE_SHARE = 0.6
export type Answer = 'lower' | 'no' | 'insulted'

/** One try per piece. Whoever looks desperate gets less. */
export function haggle(
  price: number,
  grumpy: boolean,
  random: Random,
): { answer: Answer; price: number } {
  const luck = random()
  if (luck < (grumpy ? 0.2 : 0.5))
    return {
      answer: 'lower',
      price: Math.ceil(price * (LOWEST_PRICE_SHARE + random() * 0.25)),
    }
  return { answer: luck < 0.8 ? 'no' : 'insulted', price }
}

export const ANSWERS: Record<Answer, ReadonlyArray<string>> = {
  lower: ['Fine. Do not tell anyone.', 'Because it is you.', 'Take it. Go.'],
  no: ['No.', 'Fixed price. It says so.', 'My last price was my first price.'],
  insulted: [
    'I will keep it. For my children.',
    'Never write to me again.',
    'It is not for sale any more. Not to you.',
  ],
}

/** Where boxes labelled "Zu verschenken" turn up, always on the pavement. */
export const PAVEMENTS = [
  { id: 'home', x: 14.5, z: 59.4 },
  { id: 'flyers', x: -10, z: -10 },
  { id: 'cafe', x: -38, z: 58 },
  { id: 'night', x: 44, z: 40 },
  { id: 'corner', x: 3.4, z: 30 },
  { id: 'lane', x: -52, z: 20 },
  { id: 'museum', x: -108, z: -174 },
] as const
export const findPavement = (id: string) =>
  PAVEMENTS.find((place) => place.id === id)

export const offerValidator = v.object({
  id: v.string(),
  piece: v.string(),
  price: v.number(),
  /** They answer once. */
  haggled: v.boolean(),
  /** Only for bargains, which do not wait. */
  until: v.optional(v.number()),
})

const passion = {
  obsession: v.string(),
  since: v.number(),
  // The last time they got a piece, or somebody listened.
  fedAt: v.number(),
  // How many of each, also from obsessions they are over.
  pieces: v.record(v.string(), v.number()),
}

export const collectorValidator = v.object({
  ...passion,
  offers: v.array(offerValidator),
  stockedAt: v.number(),
  // The spare piece they put up on the landing.
  swap: v.optional(v.string()),
})
export type Collector = typeof collectorValidator.type

/** What happened last, so both screens can say it. `line` is one of `talk`. */
export const newsValidator = v.object({
  kind: v.union(
    v.literal('talk'),
    v.literal('found'),
    v.literal('impulse'),
    v.literal('swapped'),
    v.literal('complete'),
  ),
  by: v.id('users'),
  at: v.number(),
  piece: v.optional(v.string()),
  line: v.optional(v.string()),
  /** Who got the piece, when somebody else found it. */
  owner: v.optional(v.id('users')),
})

export const findValidator = v.object({
  id: v.string(),
  piece: v.string(),
  place: v.string(),
})

/** What a flat stores for obsessions. Every field must be optional. */
export const home = v.object({
  players: v.optional(v.record(v.id('users'), collectorValidator)),
  find: v.optional(findValidator),
  // No box turns up on a pavement before this.
  nextFindAt: v.optional(v.number()),
  news: v.optional(newsValidator),
})

/** What a player takes along to their next flat for obsessions. */
export const keeps = v.object({
  obsession: v.optional(v.string()),
  since: v.optional(v.number()),
  fedAt: v.optional(v.number()),
  pieces: v.optional(v.record(v.string(), v.number())),
  // Moving is no way to get the next box sooner.
  nextFindAt: v.optional(v.number()),
})
