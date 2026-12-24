import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { GAME_DAY } from './clock.ts'

const MINUTE = 60_000
export const DAY = GAME_DAY

export const formValidator = v.literal('wohngeld')
export type FormId = Infer<typeof formValidator>

export const FORMS: ReadonlyArray<{
  id: FormId
  name: string
  english: string
  needs: string
  perDay: number
  takesMs: number
  under: number
  days: number
}> = [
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
export const OBJECTION_MS = 2 * MINUTE
export const MAX_DAYS = 3

export const paperValidator = v.object({
  state: v.union(v.literal('sent'), v.literal('refused'), v.literal('granted')),
  by: v.id('users'),
  answerAt: v.number(),
  objected: v.optional(v.boolean()),
  reason: v.optional(v.string()),
  nextAt: v.optional(v.number()),
  endsAt: v.optional(v.number()),
})
export type Paper = Infer<typeof paperValidator>

const papersValidator = v.record(v.string(), paperValidator)

export const home = v.object({
  papers: v.optional(papersValidator),
  news: v.optional(v.object({ text: v.string(), at: v.number() })),
})

export const keeps = v.object({})

export function refusalOf(id: FormId, wallet: number): string | null {
  const { under } = formOf(id)
  return wallet < under ? null : `You need to have less than €${under}.`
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

export function answered(
  id: FormId,
  paper: Paper,
  now: number,
  random: () => number,
): Paper {
  const { by, answerAt, objected } = paper
  if (!objected && random() < REFUSE_CHANCE)
    return { by, answerAt, state: 'refused', reason: reasonFor(random()) }
  const endsAt = now + formOf(id).days * DAY
  return { by, answerAt, state: 'granted', nextAt: now, endsAt }
}

const isOver = ({ endsAt }: Paper, now: number) =>
  endsAt !== undefined && now >= endsAt

export function daysDue(paper: Paper, now: number): number {
  const { state, nextAt, endsAt } = paper
  if (state !== 'granted' || nextAt === undefined) return 0
  const until = endsAt === undefined ? now : Math.min(now, endsAt - 1)
  if (until < nextAt) return 0
  return Math.min(MAX_DAYS, Math.floor((until - nextAt) / DAY) + 1)
}

export const isOpenAgain = (paper: Paper | undefined, now: number) =>
  !paper ||
  (paper.state === 'granted' && isOver(paper, now) && !daysDue(paper, now))

type Papers = Partial<Record<string, Paper>>
export const moneyDue = (papers: Papers, now: number) =>
  FORMS.reduce((sum, { id, perDay }) => {
    const paper = papers[id]
    return sum + (paper ? daysDue(paper, now) * perDay : 0)
  }, 0)

export function fetched(
  papers: Record<string, Paper>,
  now: number,
): Record<string, Paper> {
  return Object.fromEntries(
    Object.entries(papers).map(([id, paper]) => {
      if (!daysDue(paper, now)) return [id, paper]
      const begun = Math.floor((now - paper.nextAt!) / DAY) + 1
      return [id, { ...paper, nextAt: paper.nextAt! + begun * DAY }]
    }),
  )
}
