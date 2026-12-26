import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  CAMERA,
  CHECKUP_BONUS,
  FIRST_CARD_LASTS_MS,
  LAUGH_BONUS,
  PHOTO_MARK,
  LETTER_BEFORE_EXPIRY_MS,
  NEW_CARD_TAKES_MS,
  PRIVATE_FEE,
  REFUND_WITHIN_MS,
  SHOTS_AT_ONCE,
  TREATED_EVERY_MS,
  VALID_MS,
  cardOf,
  isOnMark,
  isSilly,
  isValid,
  letterText,
  nextCard,
  phaseOf,
  shotOfPose,
  takeBurst,
  takeSelfie,
  doctorsVisit,
} from '../lib/insurance.ts'

const NOW = 1_800_000_000_000

test('the first card runs out by itself, and a letter comes before that', () => {
  const card = cardOf(undefined, NOW)
  assert.equal(card.until, NOW + FIRST_CARD_LASTS_MS)
  assert.equal(phaseOf({ card }, NOW), 'fine')
  assert.equal(
    phaseOf({ card }, card.until - LETTER_BEFORE_EXPIRY_MS),
    'letter',
  )
  assert.ok(isValid(card, card.until - 1))
  assert.ok(!isValid(card, card.until))
})

test('a letter, a photo, the post, and then the card', () => {
  const card = { until: NOW }
  assert.equal(phaseOf({ card }, NOW), 'letter')
  assert.equal(phaseOf({ card, readAt: NOW }, NOW), 'photo')
  const sent = { card, readAt: NOW, sentAt: NOW }
  assert.equal(phaseOf(sent, NOW + NEW_CARD_TAKES_MS - 1), 'post')
  assert.equal(phaseOf(sent, NOW + NEW_CARD_TAKES_MS), 'card')
})

test('the new card has the photo that was sent, and is valid', () => {
  const card = nextCard({ shot: 'blink', by: 'Ben', at: NOW }, NOW)
  assert.deepEqual(card, { until: NOW + VALID_MS, shot: 'blink', by: 'Ben' })
  assert.equal(phaseOf({ card }, NOW), 'fine')
  assert.ok(!('by' in nextCard({ shot: 'blink', at: NOW }, NOW)))
})

test('the letters get more worried', () => {
  const DAY = 24 * 60 * 60_000
  const subjects = [NOW + 1, NOW, NOW - 2 * DAY].map(
    (until) => letterText(until, NOW).subject,
  )
  assert.equal(new Set(subjects).size, 3)
})

test('three different photos, with what was there among them', () => {
  for (const posed of ['good', 'laugh', 'back'] as const)
    for (let i = 0; i < 200; i++) {
      const shots = takeBurst(posed, Math.random)
      assert.equal(shots.length, SHOTS_AT_ONCE)
      assert.equal(new Set(shots).size, SHOTS_AT_ONCE)
      assert.ok(shots.includes(posed))
      assert.ok(shots.filter(isSilly).length >= SHOTS_AT_ONCE - 1)
    }
})

test('the self-timer never picks the good one', () => {
  for (let i = 0; i < 200; i++) assert.ok(isSilly(takeSelfie(Math.random)))
})

test('how someone stands is how they end up on file', () => {
  assert.equal(shotOfPose({ turn: PHOTO_MARK.turn }), 'good')
  assert.equal(shotOfPose({ turn: PHOTO_MARK.turn + Math.PI }), 'back')
  assert.equal(
    shotOfPose({ turn: PHOTO_MARK.turn, gesture: { id: 'laugh' } }),
    'laugh',
  )
  assert.equal(
    shotOfPose({ turn: PHOTO_MARK.turn, gesture: { id: 'phone' } }),
    'good',
  )
})

test('the camera is not on the mark, and neither is the next room', () => {
  assert.ok(isOnMark({ place: 'flat', ...PHOTO_MARK }))
  assert.ok(!isOnMark({ place: 'flat', ...CAMERA }))
  assert.ok(!isOnMark({ place: 'stairs', ...PHOTO_MARK }))
})

test('a valid card pays for the check-up once, and for treatment', () => {
  const card = { until: NOW + 1, shot: 'good' as const }
  assert.equal(doctorsVisit({ card }, 100, NOW).bonus, CHECKUP_BONUS)
  assert.equal(doctorsVisit({ card }, 100, NOW).heals, false)
  assert.equal(
    doctorsVisit({ card: { ...card, shot: 'blur' } }, 100, NOW).bonus,
    CHECKUP_BONUS + LAUGH_BONUS,
  )
  const again = { card: { ...card, checked: true }, treatedAt: NOW }
  assert.equal(doctorsVisit(again, 40, NOW).bonus, 0)
  assert.equal(doctorsVisit(again, 40, NOW).heals, false)
  assert.equal(doctorsVisit(again, 40, NOW).tooSoon, true)
  const later = { ...again, treatedAt: NOW - TREATED_EVERY_MS }
  assert.equal(doctorsVisit(later, 40, NOW).heals, true)
  assert.equal(doctorsVisit(later, 40, NOW).fee, 0)
})

test('without one you pay, and get it back in the same quarter', () => {
  const expired = { card: { until: NOW } }
  assert.equal(doctorsVisit(expired, 40, NOW).fee, PRIVATE_FEE)
  assert.equal(doctorsVisit(expired, 100, NOW).fee, 0)
  assert.equal(doctorsVisit(expired, 40, NOW).bonus, 0)
  const bill = { amount: PRIVATE_FEE, at: NOW }
  const card = { until: NOW + 2 * REFUND_WITHIN_MS }
  assert.equal(doctorsVisit({ ...expired, bill }, 100, NOW).refund, 0)
  assert.equal(doctorsVisit({ card, bill }, 100, NOW + 1).refund, PRIVATE_FEE)
  assert.equal(
    doctorsVisit({ card, bill }, 100, NOW + REFUND_WITHIN_MS).refund,
    0,
  )
})
