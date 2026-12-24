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

/** Change the forum's name here, and nowhere else. */
export const FORUM_NAME = 'Meckerecke'

export const MAX_POST_LENGTH = 400
export const MAX_COMMENT_LENGTH = 200
export const FORUM_NAME_LENGTH = { min: 2, max: 20 } as const
/** The time between two posts, and between two comments, by one player. */
export const POST_COOLDOWN_MS = 60_000
export const COMMENT_COOLDOWN_MS = 8_000
/** This many different flats make a post disappear for everyone. */
export const REPORTS_TO_HIDE = 3
/** Someone who hides more than this sees the oldest ones again. */
export const MAX_HIDDEN = 200
/** How often one townsperson answers in the same thread. */
export const MAX_ANSWERS_EACH = 3
/** The town complains about one flat this often at most. */
export const RANT_ABOUT_FLAT_EVERY_MS = 30 * 60_000

export const newsValidator = v.object({
  count: v.number(),
  // The last of it: an answer to this player, or a rant about their flat.
  what: v.union(v.literal('answer'), v.literal('rant')),
  postId: v.id('posts'),
  from: v.string(),
})
export type News = Infer<typeof newsValidator>

/** What the forum knows about a player. */
export const keeps = v.object({
  /** Not their sign-in name. Missing until they write something. */
  name: v.optional(v.string()),
  postedAt: v.optional(v.number()),
  commentedAt: v.optional(v.number()),
  /** Posts and comments they do not want to see again. */
  hidden: v.optional(v.array(v.id('posts'))),
  /** What they have not seen yet. */
  news: v.optional(newsValidator),
})
export type ForumPlayer = Infer<typeof keeps>

/** What a flat stores for the forum. Every field must be optional. */
export const home = v.object({
  players: v.optional(v.record(v.id('users'), keeps)),
  /** When the town last complained about something that happened here. */
  rantedAt: v.optional(v.number()),
})

/** A player or someone from the town. */
export const authorValidator = v.union(
  v.object({ kind: v.literal('player'), id: v.id('users') }),
  v.object({ kind: v.literal('townsperson'), id: v.string() }),
)
export type Author = Infer<typeof authorValidator>

/** Who reported something, and from which flat. */
const reportValidator = v.object({
  flat: v.id('households'),
  by: v.id('users'),
})

const written = {
  author: authorValidator,
  // The name they chose for the forum, not the one they sign in with.
  name: v.string(),
  text: v.string(),
  // When it was written. The first posts are older than the forum itself.
  at: v.number(),
  score: v.number(),
  // Only on rows from before there was a table for reports. See `moveReports`.
  reports: v.optional(v.array(reportValidator)),
  hidden: v.boolean(),
}

/** One row for each post, comment or vote. */
export const postValidator = v.union(
  v.object({ type: v.literal('post'), comments: v.number(), ...written }),
  v.object({
    type: v.literal('comment'),
    postId: v.id('posts'),
    // The forum name of the player this answers. Only townspeople have it.
    to: v.optional(v.string()),
    ...written,
  }),
  v.object({
    type: v.literal('vote'),
    // The post or comment it is about.
    votedOn: v.id('posts'),
    author: authorValidator,
    value: v.union(v.literal(1), v.literal(-1)),
  }),
)

/** Invisible characters, and those that turn the text around them. */
const INVISIBLE_OR_TURNING_CHARACTERS =
  /[^\P{Cc}\n]|[\u00ad\u061c\u115f\u1160\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\u2800\u3164\ufeff\uffa0]/gu
const LINK =
  /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|de|ly|gg|xyz|ru|shop)\b/i

type Checked = { text: string } | { problem: string }

/** Text as it is stored, or why it cannot be. */
export function checkText(raw: string, maxLength: number): Checked {
  const text = raw
    .replace(/\r\n?/g, '\n')
    .replaceAll('\t', ' ')
    .replace(INVISIBLE_OR_TURNING_CHARACTERS, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  if (!/[\p{L}\p{N}\p{P}\p{S}]/u.test(text))
    return { problem: 'Write something first.' }
  if (text.length > maxLength)
    return { problem: `Shorter. ${maxLength} characters at most.` }
  if (LINK.test(text)) return { problem: 'No links. Use your own words.' }
  return { text }
}

const plain = (name: string) =>
  name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')

/** Latin letters beside those of another alphabet, such as a Cyrillic М in Mina. */
const mixesAlphabets = (name: string) =>
  /\p{Script=Latin}/u.test(name) &&
  /(?=\p{L})\P{Script=Latin}/u.test(name.replace(/\p{Script=Common}/gu, ''))

/** A forum name as it is stored, or why it cannot be. Nobody signs in with it. */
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
    text.replace(INVISIBLE_OR_TURNING_CHARACTERS, '') !== text ||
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

/** Seconds to wait before writing again. 0 means now. */
export function waitSeconds(
  last: number | undefined,
  cooldown: number,
  now: number,
): number {
  return Math.max(0, Math.ceil(((last ?? 0) + cooldown - now) / 1_000))
}

/** Someone who writes this needs a person, not a joke. */
const NEEDS_REAL_HELP =
  /\b(suicid\w*|kill(ing)? my ?self|end (it all|my life)|(want|wish|like) to die(?! (laughing|of))|wanna die(?! (laughing|of))|(hurt(ing)?|harm(ing)?|cut(ting)?) my ?self|self.?harm\w*|(do not|don.?t) want to (live|be alive)|selbstmord\w*|suizid\w*|umbringen|bringe? mich um|(will|möchte|mag) (nur noch |einfach )?sterben|(nicht|nimmer) mehr leben|ritze mich)\b/i
export const isSerious = (text: string) => NEEDS_REAL_HELP.test(text)
export const KIND_ANSWER: Answer = {
  by: 'pharmacist',
  text: 'This sounds like more than a rant, and I am glad you wrote it down. Please talk to someone today: a friend, a doctor, or in Germany the free helpline on 116 123, day and night. Elsewhere, findahelpline.com lists one near you.',
  vote: 1,
}

/** From 0 up to 1, like Math.random. */
type Random = () => number
const pick = <T>(list: ReadonlyArray<T>, random: Random): T | undefined =>
  list[Math.floor(random() * list.length)]

/**
 * What someone from the town answers to a player's post: about its topic while
 * there is something left to say, and never the same twice in one thread.
 */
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
  // Where it was written from is only funny once, and not every time.
  if (from && !said.some(({ by }) => by) && random() < 0.5)
    return pick(fresh(from === 'work' ? FROM_WORK : FROM_JAIL), random)
  for (const { words, answers } of TOPICS) {
    const left = words.test(text) ? fresh(answers) : []
    if (left.length > 0) return pick(left, random)
  }
  return pick(fresh(ANY_ANSWERS), random)
}

/** What a townsperson says to a player who argues, until they are done with it. */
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

/**
 * What the town says to a player who comments. Often it is whoever spoke last.
 * Others join in when the topic is theirs, or when that one is done.
 */
export function replyTo(
  text: string,
  {
    author,
    said,
    random,
  }: {
    /** Who from the town wrote the post, if anyone did. */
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

/** A complaint about something that happened, unless the town just had it. */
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
