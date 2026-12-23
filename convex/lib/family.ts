import { v } from 'convex/values'
import type { Infer } from 'convex/values'

/**
 * Marriage, German tax classes and the child. Shared by the server and the
 * client. All prices are whole euros.
 */
const SECOND = 1_000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

// Marriage

export const RING = 25
export const REGISTRY_FEE = 40
/** How long the first “yes” waits at the registry office for the second. */
export const VOW_MS = 60 * SECOND
/** The door of the registry office, for the server to check who is there. */
export const REGISTRY = { x: -5.5, z: 58 } as const
export const REGISTRY_REACH = 6

/** Friends marry too. The registrar does not ask twice. */
export const WHYS = {
  love: { offer: 'For love', says: 'for love' },
  tax: { offer: 'For the tax class', says: 'for the tax class' },
} as const
export type Why = keyof typeof WHYS

// Tax classes

/**
 * I: single. II: raises a child alone. IV: married, both the same. III and V:
 * married, and one of the two gets most of the relief.
 */
export const taxClassValidator = v.union(
  v.literal('I'),
  v.literal('II'),
  v.literal('III'),
  v.literal('IV'),
  v.literal('V'),
)
export type TaxClass = Infer<typeof taxClassValidator>
/**
 * What is left of a shift, compared to class I. III and V only pay off when III
 * does nearly all of the work, as in real life.
 */
export const TAKE_HOME: Record<TaxClass, number> = {
  I: 1,
  II: 1.1,
  III: 1.35,
  IV: 1.1,
  V: 0.75,
}
export const takeHome = (pay: number, taxClass: TaxClass) =>
  Math.round(pay * TAKE_HOME[taxClass])

// The child

/** What the youth office needs for its papers. */
export const COMING_MS = 5 * MINUTE
export const CHILD_COLORS = [
  { id: 'apricot', name: 'Apricot', color: '#f2a65e' },
  { id: 'mint', name: 'Mint', color: '#7cc7a2' },
  { id: 'sky', name: 'Sky', color: '#7fb2e0' },
  { id: 'berry', name: 'Berry', color: '#d9739a' },
  { id: 'lilac', name: 'Lilac', color: '#a990d6' },
  { id: 'lemon', name: 'Lemon', color: '#ecca52' },
] as const
export const isChildColor = (id: string) =>
  CHILD_COLORS.some((one) => one.id === id)

export const MAX_JOY = 100
const STARTING_JOY = 60
const JOY_LOST_PER_HOUR = 6
/** At or below this it sulks. */
export const SULKS = 25
const WISH_JOY = 25
/** Guessing wrong costs a little. Listening does not. */
const WRONG_JOY = 5
/** A new wish comes this long after the last one was granted. */
const WISH_GAP_MS = { min: 5 * MINUTE, max: 11 * MINUTE }
export const SANDWICH = 2

export const wishValidator = v.union(
  v.literal('eat'),
  v.literal('play'),
  v.literal('story'),
  v.literal('help'),
)
export type Wish = Infer<typeof wishValidator>
export const WISHES: ReadonlyArray<Wish> = ['eat', 'play', 'story', 'help']

export type Age = 'small' | 'school' | 'teen'
/** Children grow up fast. These grow up faster. */
const SCHOOL_AFTER_MS = 2 * DAY
const TEEN_AFTER_MS = 6 * DAY
export function ageOf(since: number, now: number): Age {
  const age = now - since
  return age < SCHOOL_AFTER_MS
    ? 'small'
    : age < TEEN_AFTER_MS
      ? 'school'
      : 'teen'
}

export const askValidator = v.union(
  v.object({
    id: v.string(),
    by: v.id('users'),
    kind: v.literal('marry'),
    why: v.union(v.literal('love'), v.literal('tax')),
  }),
  v.object({
    id: v.string(),
    by: v.id('users'),
    kind: v.literal('child'),
    name: v.string(),
    color: v.string(),
  }),
  /** `top` gets class III. Without one, both are in class IV. */
  v.object({
    id: v.string(),
    by: v.id('users'),
    kind: v.literal('classes'),
    top: v.optional(v.id('users')),
  }),
  v.object({
    id: v.string(),
    by: v.id('users'),
    kind: v.literal('part'),
  }),
)
export type Ask = Infer<typeof askValidator>

export const childValidator = v.object({
  name: v.string(),
  color: v.string(),
  since: v.number(),
  joy: v.object({ level: v.number(), at: v.number() }),
  /** What it wants, and from when on. Only the server knows what. */
  wish: v.object({ kind: wishValidator, from: v.number() }),
  /** How many wishes were granted. */
  granted: v.number(),
})
export type Child = Infer<typeof childValidator>

export const whyValidator = v.union(v.literal('love'), v.literal('tax'))
export const newsValidator = v.object({
  text: v.string(),
  at: v.number(),
  /** Both just said yes. */
  wedding: v.optional(v.boolean()),
})

/** What a flat stores for the family. Every field must be optional. */
export const home = v.object({
  /** A question one of the two asked and the other has not answered. */
  ask: v.optional(askValidator),
  engaged: v.optional(v.object({ why: whyValidator, at: v.number() })),
  /** Who said yes first at the registry office. */
  vow: v.optional(v.object({ by: v.id('users'), at: v.number() })),
  married: v.optional(
    v.object({
      why: whyValidator,
      at: v.number(),
      top: v.optional(v.id('users')),
    }),
  ),
  /** On its way, while the youth office stamps things. */
  coming: v.optional(
    v.object({ name: v.string(), color: v.string(), at: v.number() }),
  ),
  child: v.optional(childValidator),
  news: v.optional(newsValidator),
})
export type Family = Infer<typeof home>

/** What a player takes along to their next flat for the family. */
export const keeps = v.object({})

/** The tax class of someone who lives with `residents` people in all. */
export function taxClassOf(
  family: Pick<Family, 'married' | 'child'> | undefined,
  userId: string,
  residents: number,
): TaxClass {
  const { married, child } = family ?? {}
  if (married && residents > 1)
    return !married.top ? 'IV' : married.top === userId ? 'III' : 'V'
  return child && residents === 1 ? 'II' : 'I'
}

/** What a player takes home for work that pays `gross`. Every job uses this. */
export const wages = (
  gross: number,
  userId: string,
  {
    family,
    residents = [],
  }: { family?: Family; residents?: ReadonlyArray<string> },
) => takeHome(gross, taxClassOf(family, userId, residents.length))

export const joyNow = ({ joy }: Pick<Child, 'joy'>, now: number) =>
  Math.max(
    0,
    joy.level - (Math.max(0, now - joy.at) / HOUR) * JOY_LOST_PER_HOUR,
  )

/** A new wish, never the same twice in a row. */
export function nextWish(
  last: Wish | null,
  now: number,
  random: () => number,
): Child['wish'] {
  const others = WISHES.filter((wish) => wish !== last)
  const { min, max } = WISH_GAP_MS
  return {
    kind: others[Math.floor(random() * others.length)],
    from: now + min + random() * (max - min),
  }
}

export const newChild = (
  { name, color }: { name: string; color: string },
  now: number,
  random: () => number,
): Child => ({
  name,
  color,
  since: now,
  joy: { level: STARTING_JOY, at: now },
  // It has seen the fridge.
  wish: { ...nextWish(null, now, random), from: now + 30 * SECOND },
  granted: 0,
})

/** What comes of doing something with the child. */
export function tended(
  child: Child,
  what: Wish,
  now: number,
  random: () => number,
): { child: Child; came: 'granted' | 'wrong' | 'nothing' } {
  if (child.wish.from > now) return { child, came: 'nothing' }
  const level = joyNow(child, now)
  if (child.wish.kind !== what)
    return {
      came: 'wrong',
      child: {
        ...child,
        joy: { level: Math.max(0, level - WRONG_JOY), at: now },
      },
    }
  return {
    came: 'granted',
    child: {
      ...child,
      granted: child.granted + 1,
      joy: { level: Math.min(MAX_JOY, level + WISH_JOY), at: now },
      wish: nextWish(what, now, random),
    },
  }
}

// What it says

/** It never says what it wants. That would be too easy. */
export const HINTS: Record<Wish, Record<Age, ReadonlyArray<string>>> = {
  eat: {
    small: ['My tummy is talking.', 'The cat got dinner. THE CAT.'],
    school: [
      'I swapped my lunch for a sticker.',
      'I looked in the fridge. It looked back.',
    ],
    teen: [
      'There is nothing in this house.',
      'I live here on air, apparently.',
    ],
  },
  play: {
    small: [
      'The floor is lava. You are standing in it.',
      'I counted to ten. You did not hide.',
    ],
    school: [
      'I am winning. Nobody else is taking part.',
      'I need somebody to lose against me.',
    ],
    teen: [
      'The controller has two halves. Just saying.',
      'I am bored in a way you would not understand.',
    ],
  },
  story: {
    small: ['What do dragons do on Sundays?', 'I am not tired. My eyes are.'],
    school: [
      'And then what happened to the knight?',
      'The book ended. I am not finished.',
    ],
    teen: [
      'How did you two even meet?',
      'Tell me something that is not about bins.',
    ],
  },
  help: {
    small: ['The shoe has the wrong foot.', 'I made a knot. It is a big one.'],
    school: [
      'If a train leaves Soltau at eight. Why?',
      'Seven times eight is personal.',
    ],
    teen: [
      'Do you know what a tax class is? It is for school.',
      'It is due tomorrow. It was due today.',
    ],
  },
}
export const CHAT: Record<Age, ReadonlyArray<string>> = {
  small: [
    'I drew you. You are the big potato.',
    'Grandma Hilde says I am too thin. I like her.',
    'I put it somewhere safe. I do not know where.',
    'Why is the box better than the toy? The box knows.',
    'When I grow up, I will be a digger.',
  ],
  school: [
    'Herr Brammer let me sort the bins. Best day.',
    'I am class president. I have no power.',
    'My teacher has a mug that says “no”.',
    'I told everyone at school what you two argue about.',
    'I can say “Donaudampfschiff” backwards. Do not ask me to.',
  ],
  teen: [
    'Do not wave at me in town.',
    'I am not on the forum. Nobody is on the forum.',
    'I am moving to Hanover.',
    'It is not a mess. It is a system.',
    'Fine.',
  ],
}
export const GRANTED: Record<Wish, string> = {
  eat: 'No crusts. You remembered.',
  play: 'Again! No, wait. Again!',
  story: 'That cannot be how it ends. Good night.',
  help: 'Oh. That was easy. I nearly had it.',
}
export const WRONG = [
  'No. The other thing.',
  'You are not even trying to guess.',
  'That is what you want.',
  'Listen to my words. Not those words.',
]
export const CONTENT: Record<Wish, string> = {
  eat: 'I am full. I am made of sandwich.',
  play: 'Later. I am busy being fine.',
  story: 'You told me that one. Twice.',
  help: 'I can do it myself. Go and sit down.',
}

/** What it gets up to when nobody asked. Money is whole euros. */
export const PRANKS: ReadonlyArray<{ text: string; money: number }> = [
  { text: '{child} sold a drawing of you to Herr Brammer.', money: 4 },
  {
    text: '{child} ran a lemonade stand by the bins. In this weather.',
    money: 6,
  },
  { text: '{child} found coins in the sofa and declared them.', money: 3 },
  { text: '{child} posted a slice of cheese into the radio.', money: -3 },
  { text: '{child} ordered a whistle. The whistle has arrived.', money: -5 },
  { text: '{child} told grandma everything. Everything.', money: 0 },
  { text: '{child} taught {pet} to sit in the washing basket.', money: 0 },
]
/** A happy child brings money home, an unhappy one costs some. */
export const prankFor = (joy: number, random: number) => {
  const fitting = PRANKS.filter(({ money }) =>
    joy > SULKS ? money >= 0 : money <= 0,
  )
  return fitting[Math.floor(random * fitting.length)]
}
