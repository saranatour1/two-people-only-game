import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { TAKE_HOME } from './family.ts'

/**
 * The tax return: a year of work, a shoebox of receipts, a form for two, and an
 * inspector who would like to know more. Shared by the server and the client.
 * The rules are the German ones, made simple. All amounts are whole euros.
 */
const SECOND = 1_000
const MINUTE = 60 * SECOND

// The year

/**
 * A tax year is as long as you work. It has twelve months, and each shift is
 * worth a few of them, so two people get through one in an evening.
 */
export const MONTHS_IN_TAX_YEAR = 12
const MONTHS_BY_PAY: ReadonlyArray<readonly [pay: number, months: number]> = [
  [20, 1],
  [50, 3],
  [80, 4],
  [200, 6],
]
export const monthsFor = (gross: number) =>
  MONTHS_BY_PAY.find(([pay]) => gross < pay)?.[1] ?? MONTHS_IN_TAX_YEAR

const month = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  timeZone: 'UTC',
})
/** The month the tax office thinks it is. A year that is full stays in December. */
export const monthName = (months: number) =>
  month.format(Date.UTC(2026, Math.min(months, MONTHS_IN_TAX_YEAR - 1), 1))

// What was earned

/** What a player worked for this year, before tax, and what reached the wallet. */
export const earnedValidator = v.object({ gross: v.number(), net: v.number() })
export type Earned = Infer<typeof earnedValidator>

/**
 * A job is advertised with what is left of it in class I. This much more is on
 * the payslip, and what is missing in the wallet has gone to the tax office.
 */
const PAYSLIP_GROSS_FACTOR = 1.5
/** What two married people keep: a bit more, the less equal their wages are. */
const MARRIED_KEEPS = { even: TAKE_HOME.IV, uneven: 0.13 }

export type Base = {
  /** On the payslips of both. */
  wages: number
  /** What the tax office has had already. */
  paid: number
  /** What it should have had, before anyone looks into the shoebox. */
  owed: number
  /** How many people have worked. */
  workers: number
}
/** `together` is for couples: one married shift, and the whole year counts. */
export function baseOf(
  earned: Readonly<Record<string, Earned>>,
  together: boolean,
): Base {
  const all = Object.values(earned)
  const gross = all.reduce((sum, one) => sum + one.gross, 0)
  const net = all.reduce((sum, one) => sum + one.net, 0)
  const wages = gross * PAYSLIP_GROSS_FACTOR
  const most = Math.max(0, ...all.map((one) => one.gross))
  // 0 when both earn the same, 1 when one of them earns everything.
  const uneven = gross > 0 ? (2 * most) / gross - 1 : 0
  const keeps = together
    ? MARRIED_KEEPS.even + MARRIED_KEEPS.uneven * uneven
    : TAKE_HOME.I
  return {
    wages: Math.round(wages),
    paid: Math.round(wages - net),
    owed: Math.round(wages - gross * keeps),
    workers: all.filter((one) => one.gross > 0).length,
  }
}

/** Not worth a stamp, to anyone. */
const NOT_WORTH_FILING_UP_TO = 3
/** Whoever has paid too little has to file. For everyone else it is a hobby. */
export const mustFile = ({ paid, owed }: Base) =>
  owed - paid > NOT_WORTH_FILING_UP_TO

// The shoebox

export const pileValidator = v.union(
  v.literal('work'),
  v.literal('home'),
  v.literal('health'),
  v.literal('private'),
)
export type Pile = Infer<typeof pileValidator>
export const PILES: ReadonlyArray<{ id: Pile; name: string; german: string }> =
  [
    { id: 'work', name: 'Work', german: 'Werbungskosten' },
    { id: 'home', name: 'Home', german: 'Handwerker' },
    { id: 'health', name: 'Health', german: 'Außergewöhnliche Belastung' },
    { id: 'private', name: 'Private', german: 'Geht niemanden etwas an' },
  ]

type Source = {
  /** Printed at the top of the receipt. */
  from: string
  /** Where it belongs. Anything else is a creative decision. */
  fits: Pile
  /** What the inspector asks when it is on the wrong pile. */
  asks: QuestionId
}
/** By the `kind` of the line in the diary. */
const SOURCE_BY_DIARY_KIND: Record<string, Source> = {
  order: { from: 'Online order', fits: 'private', asks: 'goods' },
  shopping: { from: 'Supermarket', fits: 'private', asks: 'goods' },
  doner: { from: 'Döner shop', fits: 'private', asks: 'goods' },
  obsession: { from: 'Collector’s item', fits: 'private', asks: 'hobby' },
  anger: { from: 'Gift shop', fits: 'private', asks: 'sorry' },
  police: { from: 'Police', fits: 'private', asks: 'fine' },
  trash: { from: 'Herr Brammer', fits: 'private', asks: 'fine' },
  sick: { from: 'Your boss', fits: 'private', asks: 'fine' },
  family: { from: 'Registry office', fits: 'private', asks: 'other' },
  tax: { from: 'Finanzamt', fits: 'private', asks: 'other' },
  repair: { from: 'Plumber', fits: 'home', asks: 'other' },
  permit: { from: 'Ausländerbehörde', fits: 'work', asks: 'other' },
  hospital: { from: 'Hospital', fits: 'health', asks: 'other' },
  insurance: { from: 'Dr. Husten', fits: 'health', asks: 'other' },
  drinks: { from: 'Pub', fits: 'private', asks: 'goods' },
  coffee: { from: 'Café', fits: 'private', asks: 'goods' },
  rental: { from: 'Bike rental', fits: 'private', asks: 'other' },
  fishing: { from: 'Fishing club', fits: 'private', asks: 'hobby' },
}
const UNKNOWN_SOURCE: Source = {
  from: 'Receipt',
  fits: 'private',
  asks: 'other',
}
export const sourceOf = (kind: string | undefined): Source =>
  kind !== undefined && Object.hasOwn(SOURCE_BY_DIARY_KIND, kind)
    ? SOURCE_BY_DIARY_KIND[kind]
    : UNKNOWN_SOURCE

/** Everything that cost money left a line in the diary, and with it a receipt. */
export type Line = { id: string; kind?: string; text: string; money?: number }
export const receiptValidator = v.object({
  id: v.string(),
  kind: v.optional(v.string()),
  what: v.string(),
  amount: v.number(),
})
export type Receipt = Infer<typeof receiptValidator>

/** The rest is behind the sofa. */
export const MAX_RECEIPTS = 10
/** How far back in the diary anybody looks for them. */
export const MAX_DIARY_LINES = 300

const KINDS_LISTING_A_THING = ['order', 'shopping', 'obsession']
/** “Anna ordered: Robot mouse.” is a robot mouse. */
function thingBought({ kind, text }: Line): string {
  const [, thing] = /: (.+?)\.?$/.exec(text) ?? []
  return kind !== undefined && KINDS_LISTING_A_THING.includes(kind) && thing
    ? thing
    : text
}

/** The dearest ones, in the order in which they were thrown in the box. */
export function receiptsIn(lines: ReadonlyArray<Line>): Array<Receipt> {
  const receipts = lines.flatMap((line) =>
    line.money !== undefined && line.money < 0
      ? [
          {
            id: line.id,
            kind: line.kind,
            what: thingBought(line),
            amount: -line.money,
          },
        ]
      : [],
  )
  const kept = new Set(
    [...receipts]
      .sort((one, two) => two.amount - one.amount)
      .slice(0, MAX_RECEIPTS),
  )
  return receipts.filter((receipt) => kept.has(receipt))
}

// The form

export const fieldValidator = v.union(
  v.literal('way'),
  v.literal('sofa'),
  v.literal('pet'),
)
export type FieldId = Infer<typeof fieldValidator>
type Option = {
  says: string
  amount: number
  /** Without it, the answer is true. */
  asks?: QuestionId
}
/** The first answer of each is the honest one. */
export const FIELDS: ReadonlyArray<{
  id: FieldId
  label: string
  pile: Exclude<Pile, 'private'>
  options: ReadonlyArray<Option>
}> = [
  {
    id: 'way',
    label: 'How far is it to work?',
    pile: 'work',
    options: [
      { says: '300 metres', amount: 0 },
      { says: '12 km, on foot', amount: 14, asks: 'way-long' },
      { says: '160 km, via Hamburg', amount: 45, asks: 'way-far' },
    ],
  },
  {
    id: 'sofa',
    label: 'What is the sofa?',
    pile: 'work',
    options: [
      { says: 'A sofa', amount: 0 },
      { says: 'My office', amount: 18, asks: 'sofa-office' },
      { says: 'A conference room', amount: 40, asks: 'sofa-room' },
    ],
  },
  {
    id: 'pet',
    label: 'What is {pet}?',
    pile: 'home',
    options: [
      { says: 'A pet', amount: 0 },
      { says: 'Security', amount: 24, asks: 'pet-guard' },
      { says: 'Our tax advisor', amount: 45, asks: 'pet-advisor' },
    ],
  },
]

/** Everything above this, and nothing needs a receipt. For each who works. */
export const WORK_FLAT_RATE = 12
/** For every four euros you claim, one comes back. */
export const CLAIMED_PER_EURO_BACK = 4
/** For a story that the two of you do not tell the same way. */
export const FINE_PER_STRUCK_CLAIM = 5
/** What it adds when the Finanzamt has to guess. */
export const GUESSED_RETURN_FEE = 10

export const claimValidator = v.object({
  id: v.string(),
  pile: pileValidator,
  what: v.string(),
  amount: v.number(),
  /** Set when it is not quite true. */
  asks: v.optional(v.string()),
  /** The inspector did not believe it. */
  struck: v.optional(v.boolean()),
})
export type Claim = Infer<typeof claimValidator>

export type Draft = {
  answers?: Partial<Record<FieldId, number>>
  piles?: Record<string, Pile>
}
/** What the two of you say you have spent on work, the home and your health. */
export function claimsOf(
  { answers = {}, piles = {} }: Draft,
  receipts: ReadonlyArray<Receipt>,
  petName: string,
): Array<Claim> {
  const said = FIELDS.flatMap(({ id, label, pile, options }): Array<Claim> => {
    const { says, amount, asks } = options[answers[id] ?? 0] ?? options[0]
    const what = `${label.replace('{pet}', () => petName)} ${says}`
    return amount > 0 ? [{ id, pile, what, amount, asks }] : []
  })
  const kept = receipts.flatMap(({ id, kind, what, amount }): Array<Claim> => {
    const pile = piles[id] ?? 'private'
    if (pile === 'private') return []
    const { fits, asks } = sourceOf(kind)
    return [{ id, pile, what, amount, ...(pile !== fits && { asks }) }]
  })
  return [...said, ...kept]
}

export type Sums = {
  work: number
  /** The flat rate was more than what you found for work. */
  byRate: boolean
  other: number
  /** What the claims take off the tax. */
  off: number
  /** What comes back, or below zero, what is still to pay. */
  refund: number
}
export function sumUp(
  { paid, owed, workers }: Base,
  claims: ReadonlyArray<Claim>,
): Sums {
  const good = claims.filter(({ struck }) => !struck)
  const total = (of: ReadonlyArray<Claim>) =>
    of.reduce((sum, { amount }) => sum + amount, 0)
  const found = total(good.filter(({ pile }) => pile === 'work'))
  const rate = workers * WORK_FLAT_RATE
  const work = Math.max(rate, found)
  const other = total(good.filter(({ pile }) => pile !== 'work'))
  const off = Math.round((work + other) / CLAIMED_PER_EURO_BACK)
  const struck = claims.length - good.length
  // Nobody gets back more than they paid. That would be a business model.
  const refund =
    Math.min(paid, paid - owed + off) - struck * FINE_PER_STRUCK_CLAIM
  return { work, byRate: rate > found, other, off, refund }
}

// The inspector

/** What the Finanzamt needs for a form of four pages. */
export const TAX_OFFICE_READS_MS = 3 * MINUTE

/** How high the eyebrow of the inspector goes, and how often she comes by. */
export type Brow = 0 | 1 | 2 | 3
const INSPECTOR_COMES: Record<Brow, number> = {
  0: 0.2,
  1: 0.5,
  2: 0.75,
  3: 0.95,
}
const EXPENSIVE_FROM = 40
export function browFor(claims: ReadonlyArray<Claim>, forged: boolean): Brow {
  const tall = claims.filter(({ asks }) => asks !== undefined)
  const points =
    tall.length +
    tall.filter(({ amount }) => amount >= EXPENSIVE_FROM).length +
    (forged ? 1 : 0)
  return points === 0 ? 0 : points === 1 ? 1 : points < 4 ? 2 : 3
}

type Question = {
  asks: string
  answers: ReadonlyArray<{
    says: string
    /** What somebody does who may not say it out loud, on two legs or four. */
    hint: string
  }>
}
const questionIds = [
  'way-long',
  'way-far',
  'sofa-office',
  'sofa-room',
  'pet-guard',
  'pet-advisor',
  'goods',
  'hobby',
  'sorry',
  'fine',
  'other',
  'honest',
] as const
export type QuestionId = (typeof questionIds)[number]
/**
 * She asks both of you, one at a time. There are no right answers, only two
 * that are the same. Whoever has answered may look at something, very hard.
 */
export const QUESTIONS: Record<QuestionId, Question> = {
  'way-long': {
    asks: 'The café is 300 metres away. You walk 12 kilometres. How?',
    answers: [
      {
        says: 'We forget the keys. Often.',
        hint: '{who} looks at the front door.',
      },
      { says: 'Around the lake', hint: '{who} looks at the water bowl.' },
      { says: 'Very small steps', hint: '{who} looks at your feet.' },
    ],
  },
  'way-far': {
    asks: 'You go to the café by way of Hamburg. What is in Hamburg?',
    answers: [
      { says: 'Fish rolls', hint: '{who} sniffs, and looks hungry.' },
      { says: 'We fall asleep on the train', hint: '{who} yawns.' },
      { says: 'Free parking', hint: '{who} squeezes in between two chairs.' },
    ],
  },
  'sofa-office': {
    asks: 'So the sofa is an office. Who is the boss there?',
    answers: [
      { says: '{pet}', hint: '{who} stares, and does not blink.' },
      { says: 'Whoever has the blanket', hint: '{who} strokes the blanket.' },
      { says: 'The snacks', hint: '{who} looks at the crumbs.' },
    ],
  },
  'sofa-room': {
    asks: 'What was the last conference on the sofa about?',
    answers: [
      { says: 'Who cooks', hint: '{who} looks at the stove.' },
      { says: 'The bins', hint: '{who} looks at the yellow bin.' },
      {
        says: 'It could have been an email',
        hint: '{who} looks at the computer.',
      },
    ],
  },
  'pet-guard': {
    asks: 'Your security guard is lying on its back. What does it guard?',
    answers: [
      { says: 'The fridge', hint: '{who} looks at the fridge.' },
      { says: 'A cardboard box', hint: '{who} looks at a cardboard box.' },
      { says: 'Us, at night', hint: '{who} looks at the bed.' },
    ],
  },
  'pet-advisor': {
    asks: 'Your tax advisor is asleep on page two. Where did it study?',
    answers: [
      { says: 'At home, from a book', hint: '{who} looks at the bookshelf.' },
      { says: 'It was expelled for biting', hint: '{who} bites the form.' },
      {
        says: 'It does not talk about that',
        hint: '{who} looks down on everyone.',
      },
    ],
  },
  goods: {
    asks: '“{what}”. What does that do for your work?',
    answers: [
      { says: 'It is good for morale', hint: '{who} looks very pleased.' },
      { says: 'It holds the door open', hint: '{who} looks at the door.' },
      { says: 'That project is secret', hint: '{who} looks away.' },
    ],
  },
  hobby: {
    asks: '“{what}”. Why does anybody need that?',
    answers: [
      { says: 'It is an investment', hint: '{who} looks at the wallet.' },
      { says: 'It impresses clients', hint: '{who} strikes a pose.' },
      { says: 'We cannot stop', hint: '{who} turns around, and around.' },
    ],
  },
  sorry: {
    asks: 'You deducted a present. Who got it?',
    answers: [
      { says: 'The printer', hint: '{who} glares at the computer.' },
      { says: 'The boss', hint: '{who} stands very straight.' },
      {
        says: 'One of us, during working hours',
        hint: '{who} looks at you, and then at the clock.',
      },
    ],
  },
  fine: {
    asks: 'This is a fine. What have you learned from it?',
    answers: [
      { says: 'To run faster', hint: '{who} runs once around the table.' },
      { says: 'Nothing', hint: '{who} yawns.' },
      { says: 'That rules are good', hint: '{who} nods. Twice.' },
    ],
  },
  other: {
    asks: '“{what}”. What was that for?',
    answers: [
      { says: 'Research', hint: '{who} sniffs at everything.' },
      { says: 'A client', hint: '{who} looks at the front door.' },
      {
        says: 'We hoped you would not ask',
        hint: '{who} hides behind the sofa.',
      },
    ],
  },
  honest: {
    asks: 'I found nothing wrong. That is unusual. Why?',
    answers: [
      { says: 'We are honest', hint: '{who} looks her in the eye.' },
      { says: 'We were afraid', hint: '{who} hides behind the sofa.' },
      { says: 'It was a mistake', hint: '{who} knocks over a cup.' },
    ],
  },
}
const isQuestion = (id: string | undefined): id is QuestionId =>
  questionIds.some((one) => one === id)

export const MAX_QUESTIONS = 3
export const questionValidator = v.object({
  id: v.string(),
  /** The claim it is about. Nothing, when everything is in order. */
  claim: v.optional(v.string()),
  /** What the pet would say. It only helps somebody who is on their own. */
  pet: v.number(),
})
export type Asked = Infer<typeof questionValidator>

/** What she wants to know: about the dearest stories first. */
export function questionsFor(
  claims: ReadonlyArray<Claim>,
  random: () => number,
): Array<Asked> {
  const pet = (id: QuestionId) =>
    Math.floor(random() * QUESTIONS[id].answers.length)
  const tall = claims
    .flatMap(({ id, asks, amount }) =>
      isQuestion(asks) ? [{ claim: id, id: asks, amount }] : [],
    )
    .sort((one, two) => two.amount - one.amount)
    .slice(0, MAX_QUESTIONS)
  if (tall.length === 0) return [{ id: 'honest', pet: pet('honest') }]
  return tall.map(({ id, claim }) => ({ id, claim, pet: pet(id) }))
}
export const questionOf = ({ id }: Asked): Question =>
  QUESTIONS[isQuestion(id) ? id : 'other']

/** She comes, or she does not. The eyebrow knows. */
export const inspectorComes = (brow: Brow, random: number) =>
  random < INSPECTOR_COMES[brow]

// Late

/** Between two letters that ask nicely. */
export const REMIND_EVERY_MS = 15 * MINUTE
/** After so many of them, the Finanzamt fills in the form itself. */
export const MAX_REMINDERS = 2
export const REMINDERS = [
  'The Finanzamt sent a friendly reminder. It is one page of friendly.',
  'The Finanzamt sent another reminder. The word “friendly” is gone.',
] as const

/** When the Finanzamt stops asking nicely, at the earliest. */
export const lateAt = ({ remindedAt = 0, reminders = 0 }: Tax) =>
  remindedAt + (MAX_REMINDERS - reminders + 1) * REMIND_EVERY_MS

/** What is left after a bill, so that the pet does not go hungry for it. */
export const LEFT_FOR_FOOD = 4
export const payable = (wallet: number, bill: number) =>
  Math.max(0, Math.min(wallet - LEFT_FOR_FOOD, bill))

// What is stored

export const baseValidator = v.object({
  wages: v.number(),
  paid: v.number(),
  owed: v.number(),
  workers: v.number(),
})

/** A return that both have signed. Nothing in it changes any more. */
export const sentValidator = v.object({
  id: v.string(),
  year: v.number(),
  by: v.id('users'),
  base: baseValidator,
  together: v.boolean(),
  claims: v.array(claimValidator),
  /** One of the two signatures looks a lot like the other. */
  forged: v.optional(v.boolean()),
  /** When it fell into the letterbox. Until then it is an envelope. */
  postedAt: v.optional(v.number()),
  /** What the inspector wants to know. She stands in the flat until then. */
  questions: v.optional(v.array(questionValidator)),
  /** How many are answered, and what has been said to the next one so far. */
  answered: v.optional(v.number()),
  said: v.optional(v.record(v.id('users'), v.number())),
  /** The letter is in the mailbox. */
  decided: v.optional(v.boolean()),
  /** Nobody filed, so the Finanzamt did it for you. */
  guessed: v.optional(v.boolean()),
})
export type Sent = Infer<typeof sentValidator>

/** What the letter says in the end. A guess comes with a fee, and no mercy. */
export const verdictOf = ({
  base,
  claims,
  guessed,
}: Pick<Sent, 'base' | 'claims' | 'guessed'>): Sums =>
  guessed
    ? {
        work: 0,
        byRate: false,
        other: 0,
        off: 0,
        refund: base.paid - base.owed - GUESSED_RETURN_FEE,
      }
    : sumUp(base, claims)

/** Which option was picked, for each field. */
export const answersValidator = v.object({
  way: v.optional(v.number()),
  sofa: v.optional(v.number()),
  pet: v.optional(v.number()),
})

/** What a flat stores for taxes. Every field must be optional. */
export const home = v.object({
  /** Which one it is. The first is number 1. */
  year: v.optional(v.number()),
  /** Older receipts are in the shredder. */
  since: v.optional(v.number()),
  months: v.optional(v.number()),
  earned: v.optional(v.record(v.id('users'), earnedValidator)),
  /** Somebody worked while the two were married. */
  together: v.optional(v.boolean()),
  answers: v.optional(answersValidator),
  piles: v.optional(v.record(v.string(), pileValidator)),
  signed: v.optional(v.array(v.id('users'))),
  reminders: v.optional(v.number()),
  /** When the year was full, or the last reminder came. */
  remindedAt: v.optional(v.number()),
  sent: v.optional(sentValidator),
  news: v.optional(v.object({ text: v.string(), at: v.number() })),
})
export type Tax = Infer<typeof home>

/** What a player takes along to their next flat for taxes. */
export const keeps = v.object({ earned: v.optional(earnedValidator) })

export const isYearOver = ({ months = 0 }: Pick<Tax, 'months'>) =>
  months >= MONTHS_IN_TAX_YEAR

/** The letterbox of the Finanzamt, for the server to check who is there. */
export const LETTERBOX = { x: -218.4, z: 76.6 } as const
export const LETTERBOX_REACH = 5
