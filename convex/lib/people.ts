import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { plain, storedLookValidator } from './look.ts'
import type { Look } from './look.ts'
import { TOWNSPEOPLE } from './townspeople.ts'

/** What a townsperson thinks of one player. */
export const knownValidator = v.object({
  /** From -5 to 5. */
  likes: v.number(),
  greetedAt: v.optional(v.number()),
  helpedAt: v.optional(v.number()),
  /** They give one present, the day they become a friend. */
  gifted: v.optional(v.boolean()),
})
export type Known = Infer<typeof knownValidator>

/** What a flat stores for meeting the town. Every field must be optional. */
export const home = v.object({
  /** Who thinks what of whom, by player and then by townsperson. */
  known: v.optional(
    v.record(v.id('users'), v.record(v.string(), knownValidator)),
  ),
  /** Whose favour a player is doing, by player. */
  favours: v.optional(v.record(v.id('users'), v.string())),
  /** What the flat changed about the townspeople. */
  changed: v.optional(
    v.record(
      v.string(),
      v.object({ name: v.string(), look: v.optional(storedLookValidator) }),
    ),
  ),
  eggs: v.optional(v.array(v.string())),
  /** When the pet was left with grandma, and when she last fed it up. */
  leftAt: v.optional(v.number()),
  spoiledAt: v.optional(v.number()),
  /** The last thing a townsperson did for this flat, or to it. */
  news: v.optional(v.object({ text: v.string(), at: v.number() })),
})

/** What a player takes along to their next flat for meeting the town. */
export const keeps = v.object({
  known: v.optional(v.record(v.string(), knownValidator)),
})

const MINUTE = 60_000
const HOUR = 60 * MINUTE

export const MOST = 5
/** From here on they are your friend. */
export const FRIEND = 4
/** From here on they have nothing to say to you, and teasing is an offence. */
export const FED_UP = -3
/** Saying hello only gets you so far. After that they want to see something. */
export const POLITE = 2
export const GREET_EVERY_MS = 10 * MINUTE
export const HELP_EVERY_MS = 20 * MINUTE
export const HELP_LIKES = 2
/** Handing out flyers pays more, but nobody likes you for it. */
export const TIP = 4
export const EGG_MONEY = 3
export const MAX_NAME = 24

/** Grandma overfeeds a pet that stays long enough, but not all day long. */
export const SPOIL_AFTER_MS = 10 * MINUTE
export const SPOIL_EVERY_MS = 8 * HOUR
export const SPOILED_LEVEL = 60

const bounded = (likes: number) => Math.min(MOST, Math.max(-MOST, likes))
const isDue = (last: number | undefined, every: number, now: number) =>
  last === undefined || now - last >= every

export const STRANGER: Known = { likes: 0 }

export type Mood = 'friend' | 'fine' | 'fedUp'
export const moodOf = ({ likes }: Known): Mood =>
  likes >= FRIEND ? 'friend' : likes <= FED_UP ? 'fedUp' : 'fine'

/** A hello helps once in a while. It always helps to make up. */
export function greeted(known: Known, now: number): Known {
  if (known.likes >= POLITE || !isDue(known.greetedAt, GREET_EVERY_MS, now))
    return known
  return { ...known, likes: known.likes + 1, greetedAt: now }
}

export const teased = (known: Known): Known => ({
  ...known,
  likes: bounded(known.likes - 1),
})

export const helped = (known: Known, now: number): Known => ({
  ...known,
  likes: bounded(known.likes + HELP_LIKES),
  helpedAt: now,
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
  now - leftAt >= SPOIL_AFTER_MS &&
  isDue(spoiledAt, SPOIL_EVERY_MS, now)

/** A name as it goes on the label, or null if there is nothing left of it. */
export function cleanName(name: string): string | null {
  const clean = name.replace(/\s+/g, ' ').trim()
  // Nobody can read a character that cannot be seen.
  return clean && clean.length <= MAX_NAME && !/\p{C}/u.test(clean)
    ? clean
    : null
}

/** What you carry for someone. Its shape is in `src/game/features/people`. */
export type ThingId =
  | 'rolls'
  | 'letter'
  | 'coffee'
  | 'gadget'
  | 'radio'
  | 'card'
  | 'book'
  | 'drops'
  | 'pumpkin'
  | 'cake'

type Folk = {
  look: Look
  /** Where to look for them. */
  where: string
  /** What they say to a friend, and to someone they are fed up with. */
  warm: string
  cold: string
  /** What they say when you tease them. */
  hurt: string
  favour: { thing: ThingId; name: string; to: string; ask: string }
  /** What they say when you bring them something. */
  thanks: string
  /** What friends find on their doormat, once. */
  gift: { text: string; money?: number; heal?: number; box?: true }
}

const looks = (
  person: Look['person'],
  outfit: Look['outfit'],
  change: Partial<Look>,
): Look => ({ ...plain(person, outfit), ...change })

/**
 * What the game adds to TOWNSPEOPLE, by their id.
 */
export const FOLK: Record<string, Folk> = {
  grandma: {
    look: looks('cloud', 'cardigan', {
      gender: 'woman',
      skin: 'lilac',
      hair: 'white',
      top: 'teal',
      glasses: 'round',
      height: -2,
      width: 2,
    }),
    where: 'at her window',
    warm: 'There you are. You were four minutes later yesterday.',
    cold: 'I am closing the curtain. I can still see you through it.',
    hurt: 'I wrote that down. With the time.',
    favour: {
      thing: 'cake',
      name: 'cake',
      to: 'caretaker',
      ask: 'Take Herr Brammer this cake. He has been shouting at a bin.',
    },
    thanks: 'Put it there. No, there. Shoes off.',
    gift: {
      text: 'Grandma Hilde left soup by the door. It is still hot.',
      heal: 25,
    },
  },
  baker: {
    look: looks('swirl', 'apron', { gender: 'man', hair: 'blonde', width: 3 }),
    where: 'on Marktstraße',
    warm: 'I kept the good crust for you. Tell nobody.',
    cold: 'We are closed. To you.',
    hurt: 'I get up at two for this.',
    favour: {
      thing: 'rolls',
      name: 'bag of rolls',
      to: 'pharmacist',
      ask: 'These rolls go to Dr. Yilmaz. Do not squeeze them.',
    },
    thanks: 'Good weight. You may stay a minute.',
    gift: {
      text: 'Uwe left a loaf at the door, with a note: “Not for toasting.”',
      heal: 20,
    },
  },
  caretaker: {
    look: looks('tuft', 'dungarees', {
      gender: 'man',
      skin: 'lagoon',
      hair: 'gray',
      glasses: 'square',
      width: 1,
    }),
    where: 'outside your building',
    warm: 'Your bins are exemplary. I mentioned it at the meeting.',
    cold: 'I know which flat you are in.',
    hurt: 'That will be in the notice by the stairs.',
    favour: {
      thing: 'letter',
      name: 'letter',
      to: 'gardener',
      ask: 'A letter for Petersen. It is about the hedge. He knows.',
    },
    thanks: 'Received and noted.',
    gift: {
      text: 'Herr Brammer saved you a clean cardboard box. It is the highest honour he has.',
      box: true,
    },
  },
  barista: {
    look: looks('bow', 'apron', {
      gender: 'woman',
      skin: 'cream',
      hair: 'red',
      top: 'teal',
      bottom: 'brown',
    }),
    where: 'at the café tables',
    warm: 'The usual? You do not have one. Now you do.',
    cold: 'We are out of everything.',
    hurt: 'I am spelling your name wrong. Forever.',
    favour: {
      thing: 'coffee',
      name: 'coffee',
      to: 'founder',
      ask: 'Jannik ordered by app. From over there. Would you?',
    },
    thanks: 'You are a delight. Sit anywhere.',
    gift: {
      text: 'Mina sent up two coffees. One has the pet drawn in the foam, disappointed.',
      heal: 20,
    },
  },
  founder: {
    look: looks('moth', 'hoodie', {
      gender: 'man',
      skin: 'sky',
      hair: 'blue',
      top: 'gray',
      glasses: 'round',
      shoes: 'white',
    }),
    where: 'near the café',
    warm: 'You are early users. Of me.',
    cold: 'My assistant says you are not a fit.',
    hurt: 'I will process that. I have a tool for it.',
    favour: {
      thing: 'gadget',
      name: 'talking egg timer',
      to: 'tinkerer',
      ask: 'It is an AI egg timer. It lies. Can Dieter look at it?',
    },
    thanks: 'Amazing. I would have had it delivered, but this is so human.',
    gift: {
      text: 'Jannik gave you shares in his start-up. You sold them at once.',
      money: 12,
    },
  },
  collector: {
    look: looks('star', 'vest', { gender: 'woman', height: -1 }),
    where: 'by the Spielmuseum',
    warm: 'You may look at the binder. With your hands behind your back.',
    cold: 'I am sleeving. Go away.',
    hurt: 'You bent the mood. Moods do not unbend.',
    favour: {
      thing: 'card',
      name: 'sealed card',
      to: 'student',
      ask: 'Take this to Leonie. Keep it flat. Flatter.',
    },
    thanks: 'Mint. You are mint too.',
    gift: {
      text: 'Svenja gave you a card she owns nine times. Someone paid real money for it.',
      money: 12,
    },
  },
  tinkerer: {
    look: looks('imp', 'sweater', {
      gender: 'man',
      skin: 'apricot',
      hair: 'gray',
      top: 'olive',
      glasses: 'square',
    }),
    where: 'by the station',
    warm: 'Hold this wire. No, the other one. Good friend.',
    cold: 'Bad signal. Cannot hear you.',
    hurt: 'I have fixed worse things than you.',
    favour: {
      thing: 'radio',
      name: 'old radio',
      to: 'baker',
      ask: 'Uwe gets his radio back. It only plays the weather. From 1974.',
    },
    thanks: 'Ah! They do not make them like this. Luckily.',
    gift: {
      text: 'Dieter repaired something of yours that was not broken. It is better now. He also left the change he found in it.',
      money: 10,
    },
  },
  dogwalker: {
    look: looks('flop', 'raincoat', {
      gender: 'woman',
      skin: 'cream',
      hair: 'brown',
      top: 'red',
      height: 1,
    }),
    where: 'walking up and down Marktstraße',
    warm: 'He likes you. He has shown me with his ear.',
    cold: 'Come, Bismarck. We do not know these people.',
    hurt: 'He heard that. He understands more than you.',
    favour: {
      thing: 'letter',
      name: 'complaint',
      to: 'grandma',
      ask: 'Hilde collects my complaints. This is number 212.',
    },
    thanks: 'How kind. Nine thousand steps, and you did some of them for me.',
    gift: {
      text: 'Frau Osterloh left a bag of treats. Bismarck had left four.',
      heal: 10,
    },
  },
  cyclist: {
    look: looks('drop', 'stripes', {
      gender: 'man',
      glasses: 'sun',
      width: -2,
    }),
    where: 'by the station',
    warm: 'I rang my bell at you. That was affection.',
    cold: 'On your left. Always on your left.',
    hurt: 'I will think about that uphill.',
    favour: {
      thing: 'gadget',
      name: 'bicycle lamp',
      to: 'tinkerer',
      ask: 'My lamp blinks in Morse code. Dieter is over there. Ask him what it wants.',
    },
    thanks: 'Quick. Not as quick as me. But quick.',
    gift: {
      text: 'Malte won a race and gave you the prize money. He keeps the time.',
      money: 12,
    },
  },
  pharmacist: {
    look: looks('honey', 'shirt', {
      gender: 'man',
      skin: 'mint',
      top: 'white',
      bottom: 'navy',
      glasses: 'square',
      height: 2,
      width: -1,
    }),
    where: 'on Marktstraße',
    warm: 'You look well. I say that to very few people.',
    cold: 'Have you tried going away?',
    hurt: 'That is a side effect. It passes.',
    favour: {
      thing: 'drops',
      name: 'eye drops',
      to: 'grandma',
      ask: 'Drops for Hilde. For her eyes. She uses them a lot.',
    },
    thanks: 'Excellent. Take one smile, twice a day.',
    gift: {
      text: 'Dr. Yilmaz left vitamins and a crime novel. The vitamins helped.',
      heal: 30,
    },
  },
  student: {
    look: looks('beanie', 'scarf', {
      gender: 'nonbinary',
      skin: 'candy',
      hair: 'blue',
    }),
    where: 'outside the supermarket',
    warm: 'You are in my thesis. In the acknowledgements. Quietly.',
    cold: 'Shh.',
    hurt: 'I will cite you as an example.',
    favour: {
      thing: 'book',
      name: 'library book',
      to: 'collector',
      ask: 'Svenja lent me this. It has a coffee ring now. Be brave.',
    },
    thanks: 'Oh! Thank you. I was being silent so loudly.',
    gift: {
      text: 'Leonie returned a whole trolley of bottles and split it with you.',
      money: 8,
    },
  },
  gardener: {
    look: looks('pear', 'dungarees', {
      gender: 'man',
      top: 'olive',
      bottom: 'brown',
      width: 3,
    }),
    where: 'behind the café square',
    warm: 'Gerlinde grew two centimetres. She knew you were coming.',
    cold: 'Mind the bed. All of this is the bed.',
    hurt: 'Weeds talk like that too.',
    favour: {
      thing: 'pumpkin',
      name: 'small pumpkin',
      to: 'barista',
      ask: 'For Mina. It is not Gerlinde. It is Gerlinde’s cousin.',
    },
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
const SEEN: Record<string, ReadonlyArray<string>> = {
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
  egg: ['You were crawling around in public again. I have it in my notes.'],
  people: [
    'You talk to everybody these days. I hear about it by four o’clock.',
  ],
}

/** She brings up the police for this long. After that she has other news. */
export const HELD_AGAINST_MS = HOUR

/**
 * What grandma has to say about the latest thing a player did, or null when
 * even she missed it. `random` is a number from 0 to 1.
 */
export function sawLine(
  kinds: ReadonlyArray<string | undefined>,
  hasOffended: boolean,
  random: number,
): string | null {
  if (hasOffended) return 'I saw that. I know a policeman. He knows me.'
  const kind = kinds.find(
    (one) => one !== undefined && Object.hasOwn(SEEN, one),
  )
  if (!kind) return null
  return SEEN[kind][Math.floor(random * SEEN[kind].length)]
}

/** What people call them. Uwe is enough, nobody says where he is from. */
const CALLED = new Map(
  TOWNSPEOPLE.map(({ id, name }) => [
    name.replace(/^(Grandma|Herr|Frau|Dr\.) /, '').split(' ')[0],
    id,
  ]),
)
const ANYONE = new RegExp(
  `(?:(?:Grandma|Herr|Frau|Dr\\.) )?\\b(${[...CALLED.keys()].join('|')})\\b`,
  'g',
)

/** The same line with the names this flat gave to the townspeople. */
export const inNames = (
  line: string,
  changed: Readonly<Record<string, { name: string }>> = {},
) =>
  line.replace(
    ANYONE,
    (before, called: string) => changed[CALLED.get(called)!]?.name ?? before,
  )

/** Everybody in the building calls it by what it is. */
export const forSpecies = (line: string, species: string) =>
  line.replace(/\bcat(s?)\b/g, `${species}$1`)
