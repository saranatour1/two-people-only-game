import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { NEED_ALARM_LEVEL, NEED_LOSS_PER_HOUR } from './catalog.ts'
import { GAME_HOUR } from './clock.ts'
import { GRANDMA_FURIOUS_FOR_MS, cookiesValidator } from './cookies.ts'
import { inOriginalColors, storedLookValidator } from './look.ts'
import type { Look } from './look.ts'
import { TOWNSPEOPLE } from './townspeople.ts'

/** What a townsperson thinks of one player. */
export const knownValidator = v.object({
  /** From -5 to 10. See LEVELS. */
  likes: v.number(),
  greetedAt: v.optional(v.number()),
  helpedAt: v.optional(v.number()),
  /** They give one present, the day they become a friend. */
  gifted: v.optional(v.boolean()),
  /** When they broke her cookies. Only grandma has any. */
  furiousAt: v.optional(v.number()),
})
export type Known = Infer<typeof knownValidator>

/** What a flat stores for meeting the town. Every field must be optional. */
export const home = v.object({
  /** Who thinks what of whom, by player and then by townsperson. */
  known: v.optional(
    v.record(v.id('users'), v.record(v.string(), knownValidator)),
  ),
  /** The errand a player is on, by player. One of ERRANDS. */
  favours: v.optional(v.record(v.id('users'), v.string())),
  /** The errand somebody asked a player for, and when. */
  asks: v.optional(
    v.record(v.id('users'), v.object({ errand: v.string(), at: v.number() })),
  ),
  /** What the flat changed about the townspeople. */
  changed: v.optional(
    v.record(
      v.string(),
      v.object({ name: v.string(), look: v.optional(storedLookValidator) }),
    ),
  ),
  eggs: v.optional(v.array(v.string())),
  /** The last empty bottle somebody gave this flat, by townsperson. See empties.ts. */
  empties: v.optional(v.record(v.string(), v.number())),
  /** When the pet was left with grandma, and when she last fed it up. */
  leftAt: v.optional(v.number()),
  spoiledAt: v.optional(v.number()),
  /** When you took it back. She does not leave right after that. */
  fetchedAt: v.optional(v.number()),
  /** When somebody last rang at her door or spoke to her there. */
  rangAt: v.optional(v.number()),
  cookies: v.optional(cookiesValidator),
  /** The last thing a townsperson did for this flat, or to it. */
  news: v.optional(v.object({ text: v.string(), at: v.number() })),
})

/** What a player takes along to their next flat for meeting the town. */
export const keeps = v.object({
  known: v.optional(v.record(v.string(), knownValidator)),
})

const MINUTE = 60_000
const HOUR = 60 * MINUTE

export const LEAST = -5
export const MOST = 10
/** From here on they are your friend. */
export const FRIEND_FROM = 4
/** From here on they have nothing to say to you, and teasing is an offence. */
export const FED_UP_FROM = -3
/** Saying hello only gets you so far. After that they want to see something. */
export const HELLO_HELPS_UP_TO = 2
export const GREET_EVERY_MS = 10 * MINUTE
export const HELP_EVERY_MS = 20 * MINUTE
export const HELP_LIKES = 2
export const EGG_MONEY = 3
export const MAX_NAME = 24

/** Grandma overfeeds a pet that stays long enough, but not all day long. */
export const GRANDMA_SPOILS_AFTER_MS = 10 * MINUTE
export const SPOIL_EVERY_MS = 8 * GAME_HOUR
export const SPOILED_LEVEL = 60
/** How long it may complain of hunger before she comes for it: two hours with nothing. */
export const GRANDMA_RESCUES_AFTER_MS =
  (NEED_ALARM_LEVEL / NEED_LOSS_PER_HOUR.food + 2) * GAME_HOUR

const bounded = (likes: number) => Math.min(MOST, Math.max(LEAST, likes))
const isDue = (last: number | undefined, every: number, now: number) =>
  last === undefined || now - last >= every

export const STRANGER: Known = { likes: 0 }

export type Mood = 'friend' | 'fine' | 'fedUp'
export const moodOf = ({ likes }: Known): Mood =>
  likes >= FRIEND_FROM ? 'friend' : likes <= FED_UP_FROM ? 'fedUp' : 'fine'

type Level = {
  id:
    | 'fed-up'
    | 'stranger'
    | 'acquaintance'
    | 'friend'
    | 'good-friend'
    | 'best-friend'
  name: string
  /** How much they have to like you for it. */
  from: number
  /** How many hearts it shows. */
  hearts: number
  /** What it does for you. */
  brings?: string
  /** What they add to the pay for a favour, in whole euros. */
  extra?: number
}

/** How well a townsperson knows a player, from the worst to the best. */
export const LEVELS: ReadonlyArray<Level> = [
  { id: 'fed-up', name: 'Fed up with you', from: LEAST, hearts: 0 },
  { id: 'stranger', name: 'Stranger', from: FED_UP_FROM + 1, hearts: 0 },
  {
    id: 'acquaintance',
    name: 'Acquaintance',
    from: HELLO_HELPS_UP_TO,
    hearts: 1,
    brings: 'More likely to believe your excuses.',
  },
  {
    id: 'friend',
    name: 'Friend',
    from: FRIEND_FROM,
    hearts: 2,
    brings: 'Gives you a present, and never calls the police on you.',
  },
  {
    id: 'good-friend',
    name: 'Good friend',
    from: 7,
    hearts: 3,
    brings: 'Pays €2 more for every favour.',
    extra: 2,
  },
  {
    id: 'best-friend',
    name: 'Best friend',
    from: MOST,
    hearts: 4,
    brings: 'Pays €5 more for every favour, and tells you secrets.',
    extra: 5,
  },
]

export const levelOf = ({ likes }: Known): Level =>
  LEVELS.filter(({ from }) => likes >= from).at(-1) ?? LEVELS[0]

/** What a favour pays, from somebody who knows you this well. */
export const payFor = ({ pay }: { pay: number }, known: Known) =>
  pay + (levelOf(known).extra ?? 0)

/** A hello helps once in a while. It always helps to make up. */
export function afterGreeting(known: Known, now: number): Known {
  if (
    known.likes >= HELLO_HELPS_UP_TO ||
    !isDue(known.greetedAt, GREET_EVERY_MS, now)
  )
    return known
  return { ...known, likes: known.likes + 1, greetedAt: now }
}

export const teased = (known: Known): Known => ({
  ...known,
  likes: bounded(known.likes - 1),
})

/** For something small that nobody asked you to do. */
export const afterSmallFavour = (known: Known): Known => ({
  ...known,
  likes: bounded(known.likes + 1),
})

export const helped = (known: Known, now: number): Known => ({
  ...known,
  likes: bounded(known.likes + HELP_LIKES),
  helpedAt: now,
})

/** There is nothing worse you could have done. */
export const afterBrokenCookies = (known: Known, now: number): Known => ({
  ...known,
  likes: LEAST,
  furiousAt: now,
})

export const isFurious = ({ furiousAt }: Known, now: number) =>
  furiousAt !== undefined && now - furiousAt < GRANDMA_FURIOUS_FOR_MS

/** Not fine, but she talks to you again. */
export const afterForgiving = ({
  furiousAt: _over,
  ...known
}: Known): Known => ({
  ...known,
  likes: Math.max(known.likes, FED_UP_FROM + 1),
})

/** Whether they would let you do them a favour. */
export const wantsHelp = (known: Known, now: number) =>
  moodOf(known) !== 'fedUp' && isDue(known.helpedAt, HELP_EVERY_MS, now)

/** Whether a pet stayed with grandma long enough to come back rounder. */
export const isSpoiled = (
  { leftAt, spoiledAt }: { leftAt?: number; spoiledAt?: number },
  now: number,
) =>
  leftAt !== undefined &&
  now - leftAt >= GRANDMA_SPOILS_AFTER_MS &&
  isDue(spoiledAt, SPOIL_EVERY_MS, now)

/** A name as it goes on the label, or null if there is nothing left of it. */
export function cleanName(name: string): string | null {
  const clean = name.replace(/\s+/g, ' ').trim()
  // Nobody can read a character that cannot be seen.
  return clean && clean.length <= MAX_NAME && !/\p{C}/u.test(clean)
    ? clean
    : null
}

type Folk = {
  look: Look
  /** Where to look for them. */
  where: string
  /** What they say to a friend, and to someone they are fed up with. */
  warm: string
  /** What only a best friend hears. */
  best: string
  cold: string
  /** What they say when you tease them. */
  hurt: string
  /** What they say when you bring them something. */
  thanks: string
  /** What friends find on their doormat, once. */
  gift: { text: string; money?: number; heal?: number; box?: true }
}

const looks = (
  person: Look['person'],
  outfit: Look['outfit'],
  change: Partial<Look>,
): Look => ({ ...inOriginalColors(person, outfit), ...change })

/**
 * What the game adds to TOWNSPEOPLE, by their id.
 */
export const FOLK: Record<string, Folk> = {
  grandma: {
    look: looks('cloud', 'cardigan', {
      hairstyle: 'curls',
      skin: 'lilac',
      hair: 'white',
      top: 'teal',
      glasses: 'round',
      height: -2,
      width: 2,
    }),
    where: 'on Marktstraße',
    warm: 'There you are. You were four minutes later yesterday.',
    best: 'Call me Hilde. Only you. I have not offered it to the other one.',
    cold: 'I am closing the curtain. I can still see you through it.',
    hurt: 'I wrote that down. With the time.',
    thanks: 'Put it there. No, there. Shoes off.',
    gift: {
      text: 'Grandma Hilde left soup by the door. It is still hot.',
      heal: 25,
    },
  },
  baker: {
    look: looks('swirl', 'apron', { hair: 'blonde', width: 3 }),
    where: 'on Marktstraße',
    warm: 'I kept the good crust for you. Tell nobody.',
    best: 'Say du to me. And take the end piece. Nobody gets the end piece.',
    cold: 'We are closed. To you.',
    hurt: 'I get up at two for this.',
    thanks: 'Good weight. You may stay a minute.',
    gift: {
      text: 'Uwe left a loaf at the door, with a note: “Not for toasting.”',
      heal: 20,
    },
  },
  caretaker: {
    look: looks('tuft', 'dungarees', {
      skin: 'lagoon',
      hair: 'gray',
      glasses: 'square',
      width: 1,
    }),
    where: 'outside your building',
    warm: 'Your bins are exemplary. I mentioned it at the meeting.',
    best: 'My first name is Horst. You may use it. Not in the hallway.',
    cold: 'I know which flat you are in.',
    hurt: 'That will be in the notice by the stairs.',
    thanks: 'Received and noted.',
    gift: {
      text: 'Herr Brammer saved you a clean cardboard box. It is the highest honour he has.',
      box: true,
    },
  },
  barista: {
    look: looks('bow', 'apron', {
      hairstyle: 'bob',
      skin: 'cream',
      hair: 'red',
      top: 'teal',
      bottom: 'brown',
    }),
    where: 'at the café tables',
    warm: 'The usual? You do not have one. Now you do.',
    best: 'I spelled your name right. Look. I even practised.',
    cold: 'We are out of everything.',
    hurt: 'I am spelling your name wrong. Forever.',
    thanks: 'You are a delight. Sit anywhere.',
    gift: {
      text: 'Mina sent up two coffees. One has the pet drawn in the foam, disappointed.',
      heal: 20,
    },
  },
  founder: {
    look: looks('moth', 'hoodie', {
      hairstyle: 'buzz',
      skin: 'sky',
      hair: 'blue',
      top: 'gray',
      glasses: 'round',
      shoes: 'white',
    }),
    where: 'near the café',
    warm: 'You are early users. Of me.',
    best: 'You are the only one here I would not replace with an agent.',
    cold: 'My assistant says you are not a fit.',
    hurt: 'I will process that. I have a tool for it.',
    thanks: 'Amazing. I would have had it delivered, but this is so human.',
    gift: {
      text: 'Jannik gave you shares in his start-up. You sold them at once.',
      money: 12,
    },
  },
  collector: {
    look: looks('star', 'vest', { height: -1 }),
    where: 'by the Spielmuseum',
    warm: 'You may look at the binder. With your hands behind your back.',
    best: 'You may touch the card. One finger. I cannot believe I said that.',
    cold: 'I am sleeving. Go away.',
    hurt: 'You bent the mood. Moods do not unbend.',
    thanks: 'Mint. You are mint too.',
    gift: {
      text: 'Svenja gave you a card she owns nine times. Someone paid real money for it.',
      money: 12,
    },
  },
  tinkerer: {
    look: looks('imp', 'sweater', {
      hairstyle: 'messy',
      skin: 'apricot',
      hair: 'gray',
      top: 'olive',
      glasses: 'square',
    }),
    where: 'by the station',
    warm: 'Hold this wire. No, the other one. Good friend.',
    best: 'I have left you the modems. In writing. All eleven.',
    cold: 'Bad signal. Cannot hear you.',
    hurt: 'I have fixed worse things than you.',
    thanks: 'Ah! They do not make them like this. Luckily.',
    gift: {
      text: 'Dieter repaired something of yours that was not broken. It is better now. He also left the change he found in it.',
      money: 10,
    },
  },
  dogwalker: {
    look: looks('flop', 'raincoat', {
      hairstyle: 'pony',
      skin: 'cream',
      hair: 'brown',
      top: 'red',
      height: 1,
    }),
    where: 'walking up and down Marktstraße',
    warm: 'He likes you. He has shown me with his ear.',
    best: 'Bismarck wants you to have his stick. He has never offered it to anyone.',
    cold: 'Come, Bismarck. We do not know these people.',
    hurt: 'He heard that. He understands more than you.',
    thanks: 'How kind. Nine thousand steps, and you did some of them for me.',
    gift: {
      text: 'Frau Osterloh left a bag of treats. Bismarck had left four.',
      heal: 10,
    },
  },
  cyclist: {
    look: looks('drop', 'stripes', {
      glasses: 'sun',
      width: -2,
    }),
    where: 'by the station',
    warm: 'I rang my bell at you. That was affection.',
    best: 'I waited for you at the lights. I have never waited for anyone.',
    cold: 'On your left. Always on your left.',
    hurt: 'I will think about that uphill.',
    thanks: 'Quick. Not as quick as me. But quick.',
    gift: {
      text: 'Malte won a race and gave you the prize money. He keeps the time.',
      money: 12,
    },
  },
  pharmacist: {
    look: looks('honey', 'shirt', {
      hairstyle: 'curls',
      skin: 'mint',
      top: 'white',
      bottom: 'navy',
      glasses: 'square',
      height: 2,
      width: -1,
    }),
    where: 'on Marktstraße',
    warm: 'You look well. I say that to very few people.',
    best: 'I will tell you who the murderer is. I would only do that for you.',
    cold: 'Have you tried going away?',
    hurt: 'That is a side effect. It passes.',
    thanks: 'Excellent. Take one smile, twice a day.',
    gift: {
      text: 'Dr. Yilmaz left vitamins and a crime novel. The vitamins helped.',
      heal: 30,
    },
  },
  student: {
    look: looks('beanie', 'scarf', {
      hairstyle: 'curtain',
      skin: 'candy',
      hair: 'blue',
    }),
    where: 'outside the supermarket',
    warm: 'You are in my thesis. In the acknowledgements. Quietly.',
    best: 'With you I can really be silent. Listen. Did you hear that?',
    cold: 'Shh.',
    hurt: 'I will cite you as an example.',
    thanks: 'Oh! Thank you. I was being silent so loudly.',
    gift: {
      text: 'Leonie returned a whole trolley of bottles and split it with you.',
      money: 8,
    },
  },
  gardener: {
    look: looks('pear', 'dungarees', {
      top: 'olive',
      bottom: 'brown',
      width: 3,
    }),
    where: 'behind the café square',
    warm: 'Gerlinde grew two centimetres. She knew you were coming.',
    best: 'The next pumpkin gets your name. I have told Gerlinde. She agrees.',
    cold: 'Mind the bed. All of this is the bed.',
    hurt: 'Weeds talk like that too.',
    thanks: 'Hm. That is a nice thing to do in this weather.',
    gift: {
      text: 'Herr Petersen brought vegetables. One of them has a name tag.',
      heal: 20,
    },
  },
}

/** Little things to find. Each counts once for a flat. */
export const EGGS: ReadonlyArray<{ id: string; found: string }> = [
  { id: 'window', found: 'You looked out. Grandma Hilde looked in.' },
  { id: 'sign', found: 'Someone wrote under “Bitte leise”: “I heard that.”' },
  { id: 'gnome', found: 'A garden gnome. It was facing the other way before.' },
  { id: 'duck', found: 'A rubber duck, far from any bath.' },
  { id: 'cone', found: 'A traffic cone wearing a scarf. It looks employed.' },
  {
    id: 'pumpkin',
    found: 'Gerlinde. The pumpkin. She has a better view than you.',
  },
  {
    id: 'suitcase',
    found:
      'A small suitcase with a cat’s passport in it. The photo is furious.',
  },
  { id: 'pawn', found: 'A chess piece from the museum, on the run.' },
]
export const findEgg = (id: string) => EGGS.find((egg) => egg.id === id)

/** Things grandma only knows because she was watching, by kind of diary line. */
const SEEN_BY_GRANDMA: Record<string, ReadonlyArray<string>> = {
  order: [
    'The courier again. He knows your bell better than his mother’s.',
    'Another parcel. I waved. He did not wave.',
  ],
  shopping: [
    'You carry your own shopping now. Good. The courier needs the rest.',
  ],
  meal: ['I saw what went in that bowl. I would not have eaten it either.'],
  shift: ['Off to work, were you? In those shoes.'],
  box: ['You carried a box home. An empty one. I have questions.'],
  toy: ['You played with the cat. For less than an hour. I timed it.'],
  home: ['There was a move. I counted the lamps.'],
  cookies: [
    'I am still finding crumbs. I keep them in an envelope. With your name on it.',
  ],
  egg: ['You were crawling around in public again. I have it in my notes.'],
  people: [
    'You talk to everybody these days. I hear about it by four o’clock.',
  ],
}

/** She brings up the police for this long. After that she has other news. */
export const GRANDMA_MENTIONS_POLICE_MS = HOUR

/**
 * What grandma has to say about the latest thing a player did, or null when
 * even she missed it. `random` is a number from 0 to 1.
 */
export function grandmaSawLine(
  kinds: ReadonlyArray<string | undefined>,
  hasOffended: boolean,
  random: number,
): string | null {
  if (hasOffended) return 'I saw that. I know a policeman. He knows me.'
  const kind = kinds.find(
    (one) => one !== undefined && Object.hasOwn(SEEN_BY_GRANDMA, one),
  )
  if (!kind) return null
  return SEEN_BY_GRANDMA[kind][
    Math.floor(random * SEEN_BY_GRANDMA[kind].length)
  ]
}

/** What people call them. Uwe is enough, nobody says where he is from. */
const SHORT_NAMES = new Map(
  TOWNSPEOPLE.map(({ id, name }) => [
    name.replace(/^(Grandma|Herr|Frau|Dr\.) /, '').split(' ')[0],
    id,
  ]),
)
const ANYONE = new RegExp(
  `(?:(?:Grandma|Herr|Frau|Dr\\.) )?\\b(${[...SHORT_NAMES.keys()].join('|')})\\b`,
  'g',
)

/** The same line with the names this flat gave to the townspeople. */
export const withFlatsNames = (
  line: string,
  changed: Readonly<Record<string, { name: string }>> = {},
) =>
  line.replace(
    ANYONE,
    (before, called: string) =>
      changed[SHORT_NAMES.get(called)!]?.name ?? before,
  )

/** Everybody in the building calls it by what it is. */
export const withSpeciesName = (line: string, species: string) =>
  line.replace(/\bcat(s?)\b/g, `${species}$1`)
