import { v } from 'convex/values'
import type { Infer } from 'convex/values'

export const PLACE = 'bowling'
export const ALLEY_NAME = 'Alle Neune'
export const PRICE = 4
export const FRAMES = 5
export const PINS = 10
export const ALL_PINS = 2 ** PINS - 1
export const PLACES = 13

export const LANE = {
  width: 1.05,
  gutter: 0.24,
  toHeadPin: 12,
  pinsApart: 0.305,
} as const
export const BALL_RADIUS_M = 0.108
export const PIN_RADIUS_M = 0.06
export const SWING_S = 0.35

const ROW_M = LANE.pinsApart * 0.866
const BALL_KG = 6.4
const PIN_KG = 1.55
const SLOWEST = 4.6
const FASTEST = 8.6
const WIDEST_AIM = 0.05
const HOOK = 0.03
const STEP_S = 1 / 480
const PIN_SLOWS = 2.2
const PIN_BOUNCE = 0.72
const TOPPLES_ABOVE = 0.22
const FALLEN_PIN_REACH_M = 0.036
const KICKBACK_M = LANE.width / 2 + LANE.gutter
const PIT_AFTER_M = 4 * ROW_M + 0.25
const LONGEST_S = 7

export const throwValidator = v.object({
  place: v.number(),
  aim: v.number(),
  power: v.number(),
})
export type Throw = Infer<typeof throwValidator>

export const gameValidator = v.object({
  players: v.array(
    v.object({ userId: v.id('users'), pins: v.array(v.number()) }),
  ),
  turn: v.number(),
  standing: v.number(),
  last: v.optional(
    v.object({
      ...throwValidator.fields,
      player: v.number(),
      stood: v.number(),
      at: v.number(),
    }),
  ),
})
export type Game = Infer<typeof gameValidator>

export const home = v.object({
  game: v.optional(gameValidator),
  records: v.optional(
    v.record(v.id('users'), v.object({ wins: v.number(), best: v.number() })),
  ),
})
export type Home = Infer<typeof home>
export const keeps = v.object({})

export const isThrow = ({ place, aim, power }: Throw) =>
  Number.isInteger(place) &&
  place >= 0 &&
  place < PLACES &&
  Math.abs(aim) <= 1 &&
  power >= 0 &&
  power <= 1

export const acrossAt = (place: number) =>
  ((place / (PLACES - 1)) * 2 - 1) * (LANE.width / 2 - BALL_RADIUS_M)
export const slopeOf = (aim: number) => aim * WIDEST_AIM

export const PIN_SPOTS = [0, 1, 2, 3].flatMap((row) =>
  Array.from({ length: row + 1 }, (_, index) => ({
    x: (index - row / 2) * LANE.pinsApart,
    y: LANE.toHeadPin + row * ROW_M,
  })),
)
export const isUp = (standing: number, pin: number) =>
  Math.floor(standing / 2 ** pin) % 2 === 1
export const countUp = (standing: number) =>
  PIN_SPOTS.filter((_, pin) => isUp(standing, pin)).length

type Body = { x: number; y: number; vx: number; vy: number }
type Pin = Body & { hitAt: number | null }
export type Ball = Body & { inGutter: boolean }
export type Roll = {
  ball: Ball
  pins: Array<Pin | null>
  seconds: number
}

export function startRoll({ place, aim, power }: Throw, stood: number): Roll {
  const speed = SLOWEST + (FASTEST - SLOWEST) * power
  return {
    ball: {
      x: acrossAt(place),
      y: 0,
      vx: slopeOf(aim) * speed,
      vy: speed,
      inGutter: false,
    },
    pins: PIN_SPOTS.map((spot, pin) =>
      isUp(stood, pin) ? { ...spot, vx: 0, vy: 0, hitAt: null } : null,
    ),
    seconds: 0,
  }
}

const reachOf = ({ hitAt }: Pin) =>
  PIN_RADIUS_M + (hitAt === null ? 0 : FALLEN_PIN_REACH_M)

function collide(
  one: Body,
  other: Body,
  reach: number,
  masses: readonly [number, number],
): boolean {
  const dx = other.x - one.x
  const dy = other.y - one.y
  const apart = Math.sqrt(dx * dx + dy * dy)
  if (apart >= reach || apart === 0) return false
  const [nx, ny] = [dx / apart, dy / apart]
  const closing = (one.vx - other.vx) * nx + (one.vy - other.vy) * ny
  if (closing <= 0) return false
  const [first, second] = masses
  const push = ((1 + PIN_BOUNCE) * closing) / (1 / first + 1 / second)
  one.vx -= (push / first) * nx
  one.vy -= (push / first) * ny
  other.vx += (push / second) * nx
  other.vy += (push / second) * ny
  return closing > TOPPLES_ABOVE
}

function moveBall({ ball }: Roll) {
  if (!ball.inGutter && ball.y < LANE.toHeadPin - 0.3) ball.vx -= HOOK * STEP_S
  ball.x += ball.vx * STEP_S
  ball.y += ball.vy * STEP_S
  const side = ball.x < 0 ? -1 : 1
  if (!ball.inGutter && ball.x * side > LANE.width / 2 && ball.y < pit) {
    ball.inGutter = true
    ball.vx = 0
  }
  if (ball.inGutter) ball.x = side * (LANE.width / 2 + LANE.gutter / 2)
}
const pit = LANE.toHeadPin + PIT_AFTER_M

function movePin(pin: Pin) {
  const speed = Math.sqrt(pin.vx * pin.vx + pin.vy * pin.vy)
  if (speed === 0) return
  const slower = Math.max(0, speed - PIN_SLOWS * STEP_S) / speed
  pin.vx *= slower
  pin.vy *= slower
  pin.x += pin.vx * STEP_S
  pin.y += pin.vy * STEP_S
  const side = pin.x < 0 ? -1 : 1
  if (pin.x * side > KICKBACK_M && pin.vx * side > 0) pin.vx *= -0.5
  if (pin.y > pit + 0.2) pin.vx = pin.vy = 0
}

export function stepRoll(roll: Roll) {
  const { ball, pins } = roll
  roll.seconds += STEP_S
  moveBall(roll)
  if (ball.y < LANE.toHeadPin - 1) return
  const here = pins.filter((pin) => pin !== null && pin.y < pit) as Array<Pin>
  const hit = (pin: Pin) => (pin.hitAt ??= roll.seconds)
  for (const [index, pin] of here.entries()) {
    if (
      !ball.inGutter &&
      collide(ball, pin, BALL_RADIUS_M + reachOf(pin), [BALL_KG, PIN_KG])
    )
      hit(pin)
    for (const other of here.slice(index + 1)) {
      if (pin.hitAt === null && other.hitAt === null) continue
      if (
        collide(pin, other, reachOf(pin) + reachOf(other) - PIN_LEEWAY_M, [
          PIN_KG,
          PIN_KG,
        ])
      ) {
        hit(pin)
        hit(other)
      }
    }
  }
  for (const pin of here) movePin(pin)
}
const PIN_LEEWAY_M = 0.02

const isStill = ({ ball, pins }: Roll) =>
  ball.y > pit + 0.3 &&
  pins.every((pin) => !pin || (pin.vx === 0 && pin.vy === 0))

export function rollOut(thrown: Throw, stood: number) {
  const roll = startRoll(thrown, stood)
  while (!isStill(roll) && roll.seconds < LONGEST_S) stepRoll(roll)
  const standing = roll.pins.reduce(
    (sum, pin, index) => sum + (pin && pin.hitAt === null ? 2 ** index : 0),
    0,
  )
  return { standing, seconds: roll.seconds }
}
export const rollsMs = ({ stood, ...thrown }: Throw & { stood: number }) =>
  (SWING_S + rollOut(thrown, stood).seconds) * 1_000

export type Frame = { pins: Array<number>; score: number | null }

const isLast = (frame: number) => frame === FRAMES - 1

export function framesOf(pins: ReadonlyArray<number>): Array<Frame> {
  const frames: Array<Frame> = []
  let at = 0
  let score = 0
  let isOpen = false
  for (let frame = 0; frame < FRAMES && at < pins.length; frame++) {
    const [first, second = 0] = pins.slice(at)
    const isStrike = first === PINS
    const needs = isStrike || first + second === PINS ? 3 : 2
    const length = isLast(frame) ? needs : isStrike ? 1 : 2
    const counted = pins.slice(at, at + needs)
    isOpen ||= counted.length < needs
    score += counted.reduce((sum, one) => sum + one, 0)
    frames.push({
      pins: pins.slice(at, at + length),
      score: isOpen ? null : score,
    })
    at += length
  }
  return frames
}

const isFrameDone = ({ pins }: Frame, frame: number) =>
  isLast(frame)
    ? pins.length === 3 || (pins.length === 2 && pins[0] + pins[1] < PINS)
    : pins.length === 2 || pins[0] === PINS

export const framesDone = (pins: ReadonlyArray<number>) =>
  framesOf(pins).filter(isFrameDone).length
export const pointsOf = (pins: ReadonlyArray<number>) =>
  framesOf(pins).reduce((sum, { score }) => score ?? sum, 0)

export const isOver = ({ players }: Pick<Game, 'players'>) =>
  players.every(({ pins }) => framesDone(pins) === FRAMES)

export function winnerOf({ players }: Pick<Game, 'players'>) {
  if (players.length < 2) return null
  const [one, other] = players.map(({ pins }) => pointsOf(pins))
  return one === other ? null : one > other ? 0 : 1
}

export const newGame = (userIds: ReadonlyArray<string>): Game => ({
  players: userIds.map((userId) => ({
    userId: userId as Game['players'][number]['userId'],
    pins: [],
  })),
  turn: 0,
  standing: ALL_PINS,
})

export function play(game: Game, thrown: Throw, at: number): Game {
  const { turn, standing: stood, players } = game
  const { standing } = rollOut(thrown, stood)
  const pins = [...players[turn].pins, countUp(stood) - countUp(standing)]
  const isDone = framesDone(pins) > framesDone(players[turn].pins)
  return {
    players: players.map((player, index) =>
      index === turn ? { ...player, pins } : player,
    ),
    turn: isDone ? (turn + 1) % players.length : turn,
    standing: isDone || standing === 0 ? ALL_PINS : standing,
    last: { ...thrown, player: turn, stood, at },
  }
}

export const recordsAfter = (records: Home['records'], game: Game) => {
  const winner = winnerOf(game)
  return Object.fromEntries([
    ...Object.entries(records ?? {}),
    ...game.players.map(({ userId, pins }, index) => {
      const { wins = 0, best = 0 } = records?.[userId] ?? {}
      return [
        userId,
        {
          wins: wins + (winner === index ? 1 : 0),
          best: Math.max(best, pointsOf(pins)),
        },
      ]
    }),
  ]) as NonNullable<Home['records']>
}
