import { v } from 'convex/values'
import type { Infer } from 'convex/values'

/**
 * The Ausländerbehörde and the Agentur für Arbeit: waiting numbers, a folder of
 * papers, the residence permit and the jobs. Shared by the server and the client.
 */

const SECOND = 1_000
const MINUTE = 60 * SECOND

export const officeValidator = v.union(v.literal('permit'), v.literal('work'))
export type OfficeId = Infer<typeof officeValidator>

export const paperValidator = v.union(
  v.literal('form'),
  v.literal('photo'),
  v.literal('address'),
  v.literal('work'),
)
export type Paper = Infer<typeof paperValidator>

const ticketValidator = v.object({ number: v.number(), calledAt: v.number() })
export type Ticket = Infer<typeof ticketValidator>

/** What a flat stores for the offices. Every field must be optional. */
export const home = v.object({
  // One number for the two of you. One waits while the other runs.
  tickets: v.optional(
    v.object({
      permit: v.optional(ticketValidator),
      work: v.optional(ticketValidator),
    }),
  ),
  // The folder is for both of you as well.
  papers: v.optional(v.array(paperValidator)),
  // How many papers the office has admitted to needing.
  asked: v.optional(v.number()),
  // Everything was handed in, and the card can be collected from then on.
  readyAt: v.optional(v.number()),
  // Who has a card.
  permits: v.optional(v.array(v.id('users'))),
})

/** What a player takes along to their next flat for the offices. */
export const keeps = v.object({ permit: v.optional(v.boolean()) })

// Waiting

export const WAIT_MS = 45 * SECOND
/** With an appointment, which you get when something was missing. */
export const APPOINTMENT_WAIT_MS = 15 * SECOND
/** After that, the next one is called and yours is worth nothing. */
export const TICKET_EXPIRES_AFTER_CALL_MS = 2 * MINUTE
/** How often the board moves on to another number. */
export const BOARD_MOVES_EVERY_MS = 9 * SECOND

export type TicketState = 'waiting' | 'called' | 'missed'
export function ticketState(ticket: Ticket, now: number): TicketState {
  if (now < ticket.calledAt) return 'waiting'
  return now < ticket.calledAt + TICKET_EXPIRES_AFTER_CALL_MS
    ? 'called'
    : 'missed'
}

/** The number on the board, which counts up to yours while you wait. */
export function numberOnBoard(ticket: Ticket | null, now: number): number {
  if (!ticket) return 100 + (Math.floor(now / BOARD_MOVES_EVERY_MS) % 800)
  if (ticketState(ticket, now) === 'called') return ticket.number
  return (
    ticket.number +
    (now < ticket.calledAt
      ? -Math.ceil((ticket.calledAt - now) / BOARD_MOVES_EVERY_MS)
      : Math.ceil(
          (now - ticket.calledAt - TICKET_EXPIRES_AFTER_CALL_MS + 1) /
            BOARD_MOVES_EVERY_MS,
        ))
  )
}

/** The next number out of the machine: the one on the board, and the queue. */
export function drawTicket(now: number, appointment: boolean): Ticket {
  const wait = appointment ? APPOINTMENT_WAIT_MS : WAIT_MS
  return {
    number: numberOnBoard(null, now) + Math.ceil(wait / BOARD_MOVES_EVERY_MS),
    calledAt: now + wait,
  }
}

// The folder

/** In the order the office thinks of them. */
export const PAPERS: ReadonlyArray<{ id: Paper; name: string; where: string }> =
  [
    {
      id: 'form',
      name: 'The form, filled in',
      where: 'On the table in the Ausländerbehörde',
    },
    {
      id: 'photo',
      name: 'Biometric photos',
      where: 'Photo booth in the Ausländerbehörde',
    },
    {
      id: 'address',
      name: 'Meldebescheinigung',
      where: 'Citizen portal, on your computer at home',
    },
    {
      id: 'work',
      name: 'Letter from the Agentur für Arbeit',
      where: 'At the counter there, with a number',
    },
  ]
/** Printed on the sign by the door. The others come up later. */
export const PAPERS_ON_SIGN = 2
export const askedFor = (asked: number | undefined) =>
  PAPERS.slice(0, asked ?? PAPERS_ON_SIGN)

export const PHOTO_PRICE = 6
export const PERMIT_FEE = 40
export const PRINTING_MS = 5 * MINUTE

export type Handed =
  | { result: 'missing'; paper: Paper }
  | { result: 'more'; asked: number; paper: Paper }
  | { result: 'complete' }
/** What the counter says to a folder. It never asks for two new things at once. */
export function handInFolder(
  papers: ReadonlyArray<Paper>,
  asked: number | undefined,
): Handed {
  const missing = askedFor(asked).find(({ id }) => !papers.includes(id))
  if (missing) return { result: 'missing', paper: missing.id }
  const next = PAPERS.findIndex(({ id }) => !papers.includes(id))
  return next < 0
    ? { result: 'complete' }
    : { result: 'more', asked: next + 1, paper: PAPERS[next].id }
}

/** The rules are printed at the top of it, which nobody expects. */
export const FORM_RULES =
  'Black pen only. BLOCK LETTERS. Leave field 3 empty. Three copies.'
export const FORM = [
  { label: '1. Pen', options: ['Pencil', 'Black', 'Glitter'], right: 1 },
  {
    label: '2. Name',
    options: ['In my best handwriting', 'IN BLOCK LETTERS', 'See above'],
    right: 1,
  },
  {
    label: '3. For office use',
    options: ['Leave empty', 'Thank you', 'My name again'],
    right: 0,
  },
  { label: '4. Copies', options: ['One', 'Two', 'Three'], right: 2 },
] as const
/** The first field that is wrong, or null for a perfect form. */
export function wrongField(answers: ReadonlyArray<number>): number | null {
  const at = FORM.findIndex(({ right }, index) => answers[index] !== right)
  return at < 0 ? null : at
}

// Jobs

export type Job = {
  id: string
  name: string
  blurb: string
  /** Real ones, about what the shifts in town pay for as many. */
  minutes: number
  pay: number
  /** Somebody who got through it all themselves is wanted for this. */
  needsPermit?: true
  question: string
  answers: readonly [string, string, string]
  /** Which answer they like. */
  right: 0 | 1 | 2
}

export const JOBS: ReadonlyArray<Job> = [
  {
    id: 'sheep',
    name: 'Count heath sheep',
    blurb: 'They do not stand still.',
    minutes: 2,
    pay: 34,
    question: 'You are counting and get sleepy. What do you do?',
    answers: ['Count louder', 'Lie down with them', 'Ask the dog'],
    right: 2,
  },
  {
    id: 'games',
    name: 'Test board games',
    blurb: 'At the Spielmuseum. All pieces must still be there.',
    minutes: 2,
    pay: 32,
    question: 'A child is about to lose. What do you do?',
    answers: ['Read out rule 14', 'Lose first', 'Win quickly'],
    right: 1,
  },
  {
    id: 'towels',
    name: 'Clear towels off sunbeds',
    blurb: 'At the Therme, before nine in the morning.',
    minutes: 4,
    pay: 55,
    question: 'The owner of the towel comes back. What do you say?',
    answers: ['Good morning', 'Nothing, I run', 'It was the wind'],
    right: 0,
  },
  {
    id: 'trolleys',
    name: 'Collect trolleys',
    blurb: 'One of them is always in the stream.',
    minutes: 2,
    pay: 33,
    question: 'You find a euro in a trolley. Whose is it?',
    answers: ['Mine', 'Whoever comes back for it', 'The trolley’s'],
    right: 1,
  },
  {
    id: 'announcer',
    name: 'Announce trains',
    blurb: 'Mostly the ones that are not coming.',
    minutes: 4,
    pay: 58,
    question: 'The train is 40 minutes late. How do you say it?',
    answers: ['With a song', 'Around five minutes', 'We apologise'],
    right: 2,
  },
  {
    id: 'cardboard',
    name: 'Fold cardboard boxes',
    blurb: 'Two hundred a day. Do not sit in them.',
    minutes: 6,
    pay: 78,
    question: 'A cat is asleep in box 114. What do you do?',
    answers: ['Go on with box 115', 'Fold carefully', 'Send it by post'],
    right: 0,
  },
  {
    id: 'queue',
    name: 'Stand in line for others',
    blurb: 'They have no time. You bring a book.',
    minutes: 4,
    pay: 57,
    question: 'Someone asks if this is the end of the line. What do you say?',
    answers: ['There is no line', 'Yes, behind me', 'It feels like it'],
    right: 1,
  },
  {
    id: 'mattresses',
    name: 'Test mattresses',
    blurb: 'In the shop window. Shoes off.',
    minutes: 6,
    pay: 80,
    question: 'A customer wants the one you are lying on. What do you do?',
    answers: ['Snore louder', 'Move over', 'Get up and smooth it'],
    right: 2,
  },
  {
    id: 'pretzels',
    name: 'Salt pretzels',
    blurb: 'By hand, before anybody is awake.',
    minutes: 2,
    pay: 31,
    question: 'The salt has run out. What do you do?',
    answers: ['Tell the baker', 'Sugar looks the same', 'Lick them'],
    right: 0,
  },
  {
    id: 'lost',
    name: 'Mind the lost property',
    blurb: 'Fourteen black umbrellas. Nobody ever comes.',
    minutes: 4,
    pay: 59,
    question: 'Someone has lost a black umbrella. What do you ask?',
    answers: ['Is it raining?', 'Do you want two?', 'What is the handle like?'],
    right: 2,
  },
  {
    id: 'forms',
    name: 'Help people with forms',
    blurb: 'You have a permit, so you know how.',
    minutes: 4,
    pay: 72,
    needsPermit: true,
    question: 'Somebody has filled in field 3. What do you do?',
    answers: ['A new form, and tea', 'Correction fluid', 'Look away'],
    right: 0,
  },
  {
    id: 'letters',
    name: 'Read official letters aloud',
    blurb: 'Slowly, and in a kind voice.',
    minutes: 6,
    pay: 102,
    needsPermit: true,
    question: 'The first sentence is two pages long. What do you do?',
    answers: ['Skip to the stamp', 'Breathe at the commas', 'Hum the rest'],
    right: 1,
  },
]
export const findJob = (id: string) => JOBS.find((job) => job.id === id)
export const jobNamed = (name: string) => JOBS.find((job) => job.name === name)
export const durationOf = ({ minutes }: Job) => minutes * MINUTE

/** What a good interview adds. */
const GOOD_INTERVIEW_PAY = 1.2
export const payFor = ({ pay, right }: Job, answer: number) =>
  answer === right ? Math.round(pay * GOOD_INTERVIEW_PAY) : pay

export const OFFERS_AT_ONCE = 3
export const NEW_OFFERS_MS = 20 * MINUTE

/** What hangs on the board right now, the same for everyone. */
export function jobsOnBoardAt(now: number, hasPermit: boolean): Array<Job> {
  const open = JOBS.filter(({ needsPermit }) => !needsPermit)
  const first = Math.floor(now / NEW_OFFERS_MS) * OFFERS_AT_ONCE
  const offers = Array.from(
    { length: OFFERS_AT_ONCE },
    (_, index) => open[(first + index) % open.length],
  )
  return hasPermit
    ? [...offers, ...JOBS.filter(({ needsPermit }) => needsPermit)]
    : offers
}
