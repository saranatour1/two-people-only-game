import type { Infer } from 'convex/values'
import { v } from 'convex/values'
import type { Answer, Line } from './forumLines.ts'
import {
  ANY_ANSWERS,
  COMEBACKS,
  FROM_JAIL,
  FROM_WORK,
  RANTS_ABOUT,
  TOPICS,
} from './forumLines.ts'
import { TOWNSPEOPLE } from './townspeople.ts'
import { checkWords, withoutInvisible } from './words.ts'
import type { Checked } from './words.ts'

export const FORUM_NAME = 'Meckerecke'

export const MAX_POST_LENGTH = 400
export const MAX_COMMENT_LENGTH = 200
export const FORUM_NAME_LENGTH = { min: 2, max: 20 } as const
export const POST_COOLDOWN_MS = 60_000
export const COMMENT_COOLDOWN_MS = 8_000
export const REPORTS_TO_HIDE = 3
export const MAX_HIDDEN = 200
export const MAX_ANSWERS_EACH = 3
export const RANT_ABOUT_FLAT_EVERY_MS = 30 * 60_000

export const newsValidator = v.object({
  count: v.number(),
  what: v.union(v.literal('answer'), v.literal('rant')),
  postId: v.id('posts'),
  from: v.string(),
})
export type News = Infer<typeof newsValidator>

export const keeps = v.object({
  name: v.optional(v.string()),
  postedAt: v.optional(v.number()),
  commentedAt: v.optional(v.number()),
  hidden: v.optional(v.array(v.id('posts'))),
  news: v.optional(newsValidator),
})
export type ForumPlayer = Infer<typeof keeps>

export const home = v.object({
  players: v.optional(v.record(v.id('users'), keeps)),
  rantedAt: v.optional(v.number()),
})

const authorValidator = v.union(
  v.object({ kind: v.literal('player'), id: v.id('users') }),
  v.object({ kind: v.literal('townsperson'), id: v.string() }),
)

const reportValidator = v.object({
  flat: v.id('households'),
  by: v.id('users'),
})

const written = {
  author: authorValidator,
  name: v.string(),
  text: v.string(),
  at: v.number(),
  score: v.number(),
  reports: v.optional(v.array(reportValidator)),
  hidden: v.boolean(),
}

export const postValidator = v.union(
  v.object({
    postId: v.optional(v.id('posts')),
    userId: v.optional(v.id('users')),
    townspersonId: v.optional(v.string()),
    name: v.optional(v.string()),
    text: v.string(),
    replyToId: v.optional(v.id('posts')),
    score: v.number(),
    hidden: v.boolean(),
  }),
  v.object({ type: v.literal('post'), comments: v.number(), ...written }),
  v.object({
    type: v.literal('comment'),
    postId: v.id('posts'),
    to: v.optional(v.string()),
    ...written,
  }),
  v.object({
    type: v.literal('vote'),
    votedOn: v.id('posts'),
    author: authorValidator,
    value: v.union(v.literal(1), v.literal(-1)),
  }),
)

const LINK =
  /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|de|ly|gg|xyz|ru|shop)\b/i

export function checkText(raw: string, maxLength: number): Checked {
  const checked = checkWords(raw, maxLength)
  return 'text' in checked && LINK.test(checked.text)
    ? { problem: 'No links. Use your own words.' }
    : checked
}

const plain = (name: string) =>
  name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')

const mixesAlphabets = (name: string) =>
  /\p{Script=Latin}/u.test(name) &&
  /(?=\p{L})\P{Script=Latin}/u.test(name.replace(/\p{Script=Common}/gu, ''))

export function checkName(
  raw: string,
  signIn: { own: string; partner?: string },
): Checked {
  const text = raw.trim().replace(/\s+/g, ' ')
  const { min, max } = FORUM_NAME_LENGTH
  if (text.length < min || text.length > max)
    return { problem: `Pick a name between ${min} and ${max} characters.` }
  if (
    /\p{C}/u.test(text) ||
    withoutInvisible(text) !== text ||
    !/\p{L}/u.test(text) ||
    mixesAlphabets(text)
  )
    return { problem: 'Use plain letters.' }
  if (LINK.test(text)) return { problem: 'No links. Use your own words.' }
  if (plain(text) === plain(signIn.own))
    return { problem: 'You sign in with that name. Pick a secret one.' }
  if (signIn.partner && plain(text) === plain(signIn.partner))
    return { problem: 'Your partner would not like that.' }
  if (TOWNSPEOPLE.some(({ name }) => plain(name) === plain(text)))
    return { problem: 'That is somebody else in town.' }
  return { text }
}

export function waitSeconds(
  last: number | undefined,
  cooldown: number,
  now: number,
): number {
  return Math.max(0, Math.ceil(((last ?? 0) + cooldown - now) / 1_000))
}

const NEEDS_REAL_HELP =
  /\b(suicid\w*|kill(ing)? my ?self|end (it all|my life)|(want|wish|like) to die(?! (laughing|of))|wanna die(?! (laughing|of))|(hurt(ing)?|harm(ing)?|cut(ting)?) my ?self|self.?harm\w*|(do not|don.?t) want to (live|be alive)|selbstmord\w*|suizid\w*|umbringen|bringe? mich um|(will|möchte|mag) (nur noch |einfach )?sterben|(nicht|nimmer) mehr leben|ritze mich)\b/i
export const isSerious = (text: string) => NEEDS_REAL_HELP.test(text)
export const KIND_ANSWER: Answer = {
  by: 'pharmacist',
  text: 'This sounds like more than a rant, and I am glad you wrote it down. Please talk to someone today: a friend, a doctor, or in Germany the free helpline on 116 123, day and night. Elsewhere, findahelpline.com lists one near you.',
  vote: 1,
}

type Random = () => number
const pick = <T>(list: ReadonlyArray<T>, random: Random): T | undefined =>
  list[Math.floor(random() * list.length)]

export function answerTo(
  text: string,
  {
    from,
    said,
    random,
  }: {
    from: 'work' | 'jail' | null
    said: ReadonlyArray<{ by: string | null; text: string }>
    random: Random
  },
): Answer | undefined {
  if (isSerious(text))
    return said.some((line) => line.text === KIND_ANSWER.text)
      ? undefined
      : KIND_ANSWER
  const fresh = (answers: ReadonlyArray<Answer>) =>
    answers.filter(({ by }) => !said.some((line) => line.by === by))
  if (from && !said.some(({ by }) => by) && random() < 0.5)
    return pick(fresh(from === 'work' ? FROM_WORK : FROM_JAIL), random)
  for (const { words, answers } of TOPICS) {
    const left = words.test(text) ? fresh(answers) : []
    if (left.length > 0) return pick(left, random)
  }
  return pick(fresh(ANY_ANSWERS), random)
}

export function comebackBy(
  by: string,
  said: ReadonlyArray<{ by: string | null; text: string }>,
  random: Random,
): Line | undefined {
  const own = said.filter((line) => line.by === by)
  if (own.length >= MAX_ANSWERS_EACH) return undefined
  return pick(
    COMEBACKS.filter(
      (line) => line.by === by && !own.some(({ text }) => text === line.text),
    ),
    random,
  )
}

export function replyTo(
  text: string,
  {
    author,
    said,
    random,
  }: {
    author: string | null
    said: ReadonlyArray<{ by: string | null; text: string }>
    random: Random
  },
): Line | undefined {
  if (isSerious(text)) return answerTo(text, { from: null, said, random })
  const there = [author, ...said.map(({ by }) => by)].flatMap((by) => by ?? [])
  if (there.length === 0) return undefined
  const join = () =>
    answerTo(text, {
      from: null,
      said: [...said, { by: author, text: '' }],
      random,
    })
  if (TOPICS.some(({ words }) => words.test(text)) && random() < 0.4)
    return join()
  for (const by of new Set(there.reverse())) {
    const line = comebackBy(by, said, random)
    if (line) return line
  }
  return join()
}

export function rantAbout(
  kinds: ReadonlyArray<string>,
  recent: ReadonlyArray<string>,
  random: Random,
): Line | undefined {
  const lines = [...new Set(kinds)].flatMap((kind) =>
    Object.hasOwn(RANTS_ABOUT, kind) ? RANTS_ABOUT[kind] : [],
  )
  return pick(
    lines.filter(({ text }) => !recent.includes(text)),
    random,
  )
}
