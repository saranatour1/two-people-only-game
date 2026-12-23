import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { GAME_DAY } from './clock.ts'

/**
 * Applying for money from the state. The names and the conditions are the real
 * ones, made simple. An amount is about a quarter of what comes in a month, and
 * it is paid every day.
 */
const MINUTE = 60_000
export const DAY = GAME_DAY

export const formValidator = v.union(
  v.literal('kindergeld'),
  v.literal('elterngeld'),
  v.literal('kinderzuschlag'),
  v.literal('wohngeld'),
)
export type FormId = Infer<typeof formValidator>

export const FORMS: ReadonlyArray<{
  id: FormId
  name: string
  english: string
  /** Who gets it. */
  needs: string
  perDay: number
  /** How long they need to read two pages. */
  takesMs: number
  /** Only with a child. */
  child?: true
  /** Only with less than this in the wallet. */
  under?: number
  /** How many days it is paid before you have to apply again. */
  days?: number
  /** Only until the child has been here for this many days. */
  untilDay?: number
}> = [
  {
    id: 'kindergeld',
    name: 'Kindergeld',
    english: 'Child benefit',
    needs: 'You have a child.',
    perDay: 60,
    takesMs: 3 * MINUTE,
    child: true,
  },
  {
    id: 'elterngeld',
    name: 'Elterngeld',
    english: 'Parental allowance',
    needs: 'Your child is new here.',
    perDay: 75,
    takesMs: 6 * MINUTE,
    child: true,
    untilDay: 14,
  },
  {
    id: 'kinderzuschlag',
    name: 'Kinderzuschlag',
    english: 'Child supplement',
    needs: 'You have a child and less than €150.',
    perDay: 70,
    takesMs: 6 * MINUTE,
    child: true,
    under: 150,
    days: 6,
  },
  {
    id: 'wohngeld',
    name: 'Wohngeld',
    english: 'Housing benefit',
    needs: 'You have less than €50.',
    perDay: 70,
    takesMs: 10 * MINUTE,
    under: 50,
    days: 7,
  },
]
export const formOf = (id: FormId) => FORMS.find((form) => form.id === id)!

export const REFUSE_CHANCE = 0.4
/** An objection goes to the same person, who has had lunch by now. */
export const OBJECTION_MS = 2 * MINUTE
/** Days that can pile up before you fetch the money. */
export const MAX_DAYS = 3

export const paperValidator = v.object({
  state: v.union(v.literal('sent'), v.literal('refused'), v.literal('granted')),
  by: v.id('users'),
  /** When the answer comes. Tells one application apart from the next. */
  answerAt: v.number(),
  /** They cannot say no twice. */
  objected: v.optional(v.boolean()),
  reason: v.optional(v.string()),
  /** When there is money to fetch again, and when it is over for good. */
  nextAt: v.optional(v.number()),
  endsAt: v.optional(v.number()),
})
export type Paper = Infer<typeof paperValidator>

const papersValidator = v.record(v.string(), paperValidator)

/** What a flat stores for benefits. Every field must be optional. */
export const home = v.object({
  papers: v.optional(papersValidator),
  news: v.optional(v.object({ text: v.string(), at: v.number() })),
})

/** What a player takes along to their next flat for benefits. */
export const keeps = v.object({})

type Situation = { wallet: number; childSince: number | null; now: number }

/** Why a form is not for you, or null when it is. */
export function refusalOf(
  id: FormId,
  { wallet, childSince, now }: Situation,
): string | null {
  const { child, under, untilDay } = formOf(id)
  if (child && childSince === null) return 'You need a child for that.'
  if (untilDay && childSince !== null && now >= childSince + untilDay * DAY)
    return 'Your child has lived here too long for that.'
  if (under !== undefined && wallet >= under)
    return `You need to have less than €${under}.`
  return null
}

const REASONS = [
  'Page 2 was stapled. Staples are another department.',
  'You signed in blue. The form asks for dark blue.',
  'This is last year’s form. This year’s is identical.',
  'Your pet is listed as a lodger.',
  'You ticked both boxes. There is only one box.',
  'We could not read your letter. It was in an envelope.',
]
export const reasonFor = (random: number) =>
  REASONS[Math.floor(random * REASONS.length)]

/** The paper once the office has made up its mind. */
export function answered(
  id: FormId,
  paper: Paper,
  { childSince, now }: Pick<Situation, 'childSince' | 'now'>,
  random: () => number,
): Paper {
  const { by, answerAt, objected } = paper
  if (!objected && random() < REFUSE_CHANCE)
    return { by, answerAt, state: 'refused', reason: reasonFor(random()) }
  const { days, untilDay } = formOf(id)
  const endsAt = days
    ? now + days * DAY
    : untilDay && childSince !== null
      ? childSince + untilDay * DAY
      : undefined
  return { by, answerAt, state: 'granted', nextAt: now, endsAt }
}

const isOver = ({ endsAt }: Paper, now: number) =>
  endsAt !== undefined && now >= endsAt

/** Days of money that wait, a few at most. */
export function daysDue(paper: Paper, now: number): number {
  const { state, nextAt, endsAt } = paper
  if (state !== 'granted' || nextAt === undefined) return 0
  // The first day counts when it begins, so the last one has begun as well.
  const until = endsAt === undefined ? now : Math.min(now, endsAt - 1)
  if (until < nextAt) return 0
  return Math.min(MAX_DAYS, Math.floor((until - nextAt) / DAY) + 1)
}

/** Whether you can apply, for the first time or again. */
export const isOpenAgain = (paper: Paper | undefined, now: number) =>
  !paper ||
  (paper.state === 'granted' && isOver(paper, now) && !daysDue(paper, now))

type Papers = Partial<Record<string, Paper>>
export const moneyDue = (papers: Papers, now: number) =>
  FORMS.reduce((sum, { id, perDay }) => {
    const paper = papers[id]
    return sum + (paper ? daysDue(paper, now) * perDay : 0)
  }, 0)

/** The papers after everything that waited has been fetched. */
export function fetched(
  papers: Record<string, Paper>,
  now: number,
): Record<string, Paper> {
  return Object.fromEntries(
    Object.entries(papers).map(([id, paper]) => {
      if (!daysDue(paper, now)) return [id, paper]
      // The next money comes at the same time of day as the first.
      const begun = Math.floor((now - paper.nextAt!) / DAY) + 1
      return [id, { ...paper, nextAt: paper.nextAt! + begun * DAY }]
    }),
  )
}
