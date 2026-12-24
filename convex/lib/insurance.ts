import { v } from 'convex/values'
import type { Infer } from 'convex/values'
import { MAX_HEALTH } from './health.ts'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

export const KASSE = 'BKK Heidschnucke'
export const DOCTOR = 'Praxis Dr. Husten'

export const shotValidator = v.union(
  v.literal('good'),
  v.literal('blink'),
  v.literal('laugh'),
  v.literal('sulk'),
  v.literal('cheer'),
  v.literal('close'),
  v.literal('top'),
  v.literal('tilt'),
  v.literal('back'),
  v.literal('blur'),
  v.literal('flash'),
)
export type ShotId = Infer<typeof shotValidator>

export const SHOTS: Record<ShotId, { name: string; remark: string }> = {
  good: {
    name: 'Perfectly normal',
    remark: 'Our staff have never seen such a photo and passed it around.',
  },
  blink: {
    name: 'Eyes shut',
    remark: 'You are insured while awake and while asleep.',
  },
  laugh: {
    name: 'Laughing',
    remark: 'We could not find out what was funny. We held a meeting about it.',
  },
  sulk: {
    name: 'The truth',
    remark: 'We hope that you feel better soon. Please send no more photos.',
  },
  cheer: {
    name: 'Ta-da',
    remark: 'We are happy to have you too.',
  },
  close: {
    name: 'A little close',
    remark: 'The eye was compared with our records. It is an eye.',
  },
  top: {
    name: 'Mostly above you',
    remark: 'The wall is in excellent health.',
  },
  tilt: {
    name: 'Sinking ship',
    remark: 'Please hold the card at an angle.',
  },
  back: {
    name: 'From behind',
    remark: 'Please enter every practice backwards.',
  },
  blur: {
    name: 'On the move',
    remark: 'We noted regular exercise, and thank you for it.',
  },
  flash: {
    name: 'With flash',
    remark: 'We could still make out two eyes. Two is the usual number.',
  },
}
export const SHOTS_AT_ONCE = 3
const SILLY = (Object.keys(SHOTS) as Array<ShotId>).filter(
  (id) => id !== 'good',
)
export const isSilly = (shot: ShotId | undefined) =>
  shot !== undefined && shot !== 'good'

export const PHOTO_MARK = { x: -5.35, z: -0.95, turn: Math.PI / 2 }
export const CAMERA = { x: -3.6, z: -0.95, turn: -Math.PI / 2 }
const ON_MARK_WITHIN_M = 0.75
export const isOnMark = (spot: { place: string; x: number; z: number }) =>
  spot.place === 'flat' &&
  Math.hypot(spot.x - PHOTO_MARK.x, spot.z - PHOTO_MARK.z) <= ON_MARK_WITHIN_M

const SHOT_FOR_POSE: Partial<Record<string, ShotId>> = {
  laugh: 'laugh',
  sulk: 'sulk',
  sad: 'sulk',
  argue: 'sulk',
  crossed: 'sulk',
  cheer: 'cheer',
  wave: 'cheer',
  dance: 'cheer',
  groove: 'cheer',
  clap: 'cheer',
  jump: 'blur',
  roll: 'blur',
  hop: 'blur',
}
export function shotOfPose(spot: { turn: number; gesture?: { id: string } }) {
  const posed = spot.gesture && SHOT_FOR_POSE[spot.gesture.id]
  if (posed) return posed
  return Math.cos(spot.turn - PHOTO_MARK.turn) < -0.2 ? 'back' : 'good'
}

const pickOne = <T>(from: ReadonlyArray<T>, random: () => number) =>
  from[Math.floor(random() * from.length)]

export function takeBurst(posed: ShotId, random: () => number): Array<ShotId> {
  const shots: Array<ShotId> = [posed]
  while (shots.length < SHOTS_AT_ONCE) {
    const next = pickOne(
      SILLY.filter((id) => !shots.includes(id)),
      random,
    )
    shots.splice(Math.floor(random() * (shots.length + 1)), 0, next)
  }
  return shots
}
export const takeSelfie = (random: () => number) => pickOne(SILLY, random)

const cardValidator = v.object({
  until: v.number(),
  shot: v.optional(shotValidator),
  by: v.optional(v.string()),
  checked: v.optional(v.boolean()),
})
export type Card = Infer<typeof cardValidator>

const insuredFields = {
  card: v.optional(cardValidator),
  readAt: v.optional(v.number()),
  sent: v.optional(
    v.object({
      shot: shotValidator,
      by: v.optional(v.string()),
      at: v.number(),
    }),
  ),
  bill: v.optional(v.object({ amount: v.number(), at: v.number() })),
  treatedAt: v.optional(v.number()),
}
export const keeps = v.object(insuredFields)
const insuredValidator = v.object({
  ...insuredFields,
  burst: v.optional(
    v.object({ by: v.id('users'), shots: v.array(shotValidator) }),
  ),
})
export type Insured = Infer<typeof insuredValidator>
export const home = v.object({
  players: v.optional(v.record(v.id('users'), insuredValidator)),
})

export const shownValidator = v.object({
  card: cardValidator,
  readAt: v.optional(v.number()),
  sentAt: v.optional(v.number()),
  bill: v.optional(v.object({ amount: v.number(), at: v.number() })),
  treatedAt: v.optional(v.number()),
  burst: v.optional(v.array(shotValidator)),
})
export type Shown = Infer<typeof shownValidator>

export const FIRST_CARD_LASTS_MS = 40 * MINUTE
export const VALID_MS = 3 * DAY
export const LETTER_BEFORE_EXPIRY_MS = 30 * MINUTE
export const NEW_CARD_TAKES_MS = 4 * MINUTE

export const cardOf = (
  insured: Pick<Insured, 'card'> | undefined,
  movedInAt: number,
): Card => insured?.card ?? { until: movedInAt + FIRST_CARD_LASTS_MS }
export const isValid = ({ until }: Pick<Card, 'until'>, now: number) =>
  now < until

export type Phase = 'fine' | 'letter' | 'photo' | 'post' | 'card'
export function phaseOf(
  {
    card,
    readAt,
    sentAt,
  }: { card: Pick<Card, 'until'>; readAt?: number; sentAt?: number },
  now: number,
): Phase {
  if (sentAt !== undefined)
    return now < sentAt + NEW_CARD_TAKES_MS ? 'post' : 'card'
  if (readAt !== undefined) return 'photo'
  return now < card.until - LETTER_BEFORE_EXPIRY_MS ? 'fine' : 'letter'
}

export const nextCard = (
  sent: NonNullable<Insured['sent']>,
  now: number,
): Card => ({
  until: now + VALID_MS,
  shot: sent.shot,
  ...(sent.by === undefined ? {} : { by: sent.by }),
})

export function letterText(until: number, now: number) {
  if (now < until)
    return {
      subject: 'Your card is about to expire',
      text: 'Your health is important to us. So is your card, which is about to expire. For the next one we need a photo of you, taken against something white. You may not take it yourself, but we cannot stop you.',
    }
  if (now < until + DAY)
    return {
      subject: 'Your card has expired',
      text: 'We regret to inform you that your card has expired. You have not. For the next one we need a photo of you, taken against something white. The white wardrobe in your home is known to us and has been approved.',
    }
  return {
    subject: 'Third and last reminder, for now',
    text: 'Your card expired some time ago and now lives in a drawer. We would like to replace it before it turns up in a museum. Please send us a photo of you against something white. We are not angry. We are a public body.',
  }
}

export const PRACTICE = { x: 29.17, z: 70, turn: -1.398 }
export const isAtPractice = (spot: { place: string; x: number; z: number }) =>
  spot.place === 'town' &&
  Math.hypot(spot.x - PRACTICE.x, spot.z - PRACTICE.z) < 8

export const CHECKUP_BONUS = 15
export const LAUGH_BONUS = 5
export const PRIVATE_FEE = 25
export const TREATED_EVERY_MS = 20 * MINUTE
export const REFUND_WITHIN_MS = HOUR

export const refundOf = (bill: Insured['bill'], now: number) =>
  bill && now < bill.at + REFUND_WITHIN_MS ? bill.amount : 0

export function doctorsVisit(
  { card, bill, treatedAt }: Pick<Shown, 'card' | 'bill' | 'treatedAt'>,
  health: number,
  now: number,
) {
  const valid = isValid(card, now)
  const hurt = health < MAX_HEALTH
  const tooSoon = treatedAt !== undefined && now < treatedAt + TREATED_EVERY_MS
  const checkup = valid && !card.checked
  return {
    valid,
    refund: valid ? refundOf(bill, now) : 0,
    bonus: checkup ? CHECKUP_BONUS + (isSilly(card.shot) ? LAUGH_BONUS : 0) : 0,
    heals: valid && hurt && !tooSoon,
    tooSoon: valid && hurt && tooSoon,
    fee: !valid && hurt ? PRIVATE_FEE : 0,
  }
}
