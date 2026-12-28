import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { Vector3 } from 'three'
import {
  INDOORS,
  SPEED_CHANGE_RATE,
  advance,
  dodge,
  gesture,
  hold,
  jump,
  newMover,
  stop,
  stubToe,
} from '../features/moves/movement'
import { FACE_TURNS_SHARE } from '../features/drinks/sway'
import { illPace } from '../features/death/ill'
import { staggerNow } from '../features/drinks/tipsy'
import type { MoveId } from '../features/moves/moves'
import { gestureFor } from '../features/moves/picker'
import {
  AGAIN_MS,
  BODY_RADIUS_M,
  MIN_RUN_UP_M,
  covers,
  stubbedOn,
} from '../features/toes/stub'
import { PERSON_ROOM_M, YOU, roundOthers } from './bodies'
import type { Aim } from '../steps'
import { areJoined } from './levels'
import type { Level, Place } from './levels'
import type { Seat } from './seats'

export const walker: {
  x: number
  z: number
  turn: number
  walking: boolean
  aim: Aim | null
} = { x: 0, z: 0, turn: 0, walking: false, aim: null }
export const mover = newMover()
let dodging = false
let seat: Seat | null = null
let rising: { then: MoveId | null } | null = null
export type Ride = {
  move: MoveId
  go: (
    keys: { right: number; up: number; brake: boolean },
    blocked: (x: number, z: number) => boolean,
    seconds: number,
  ) => void
  speed?: () => number
  follow?: {
    height: number
    further: number
    swing: number
    aside: number
  }
  view?: (aside: number, down: number) => View
  keys?: Record<string, () => void>
  left?: () => void
}
export type View = {
  eye: Vector3
  look: Vector3
  up: Vector3
  at: { x: number; z: number }
  speed: number
}
let ride: Ride | null = null
const seatWatchers = new Set<() => void>()
export const catSpot: {
  x: number
  y: number
  z: number
  turn: number
  top: number
  on: string | null
} = {
  x: 0,
  y: 0,
  z: 0,
  turn: 0,
  top: 0.75,
  on: null,
}

const DIRECTIONS: Record<string, [right: number, up: number]> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
}
const held = new Set<string>()
const stick = { right: 0, up: 0 }
let stickHeld = false
const brakes = { key: false, button: false }

export function pressBrake(isDown: boolean) {
  brakes.button = isDown
}

export function takeStick() {
  stickHeld = true
}

export function push({
  right,
  up,
  runs,
}: {
  right: number
  up: number
  runs: boolean
}) {
  if (!stickHeld) return
  Object.assign(stick, { right, up })
  mover.running = runs
}

function takeSeat(next: Seat | null) {
  rising = null
  if (seat === next) return
  seat = next
  seatWatchers.forEach((tell) => tell())
}

function takeRide(next: Ride | null) {
  if (ride === next) return
  const before = ride
  ride = next
  brakes.button = false
  seatWatchers.forEach((tell) => tell())
  before?.left?.()
}

export function standAt({
  x,
  z,
  turn,
}: {
  x: number
  z: number
  turn: number
}) {
  Object.assign(walker, { x, z, turn, walking: false, aim: null })
  runUp = 0
  stop(mover)
  takeSeat(null)
  takeRide(null)
}

export function sitOn(next: Seat) {
  stopWalking()
  standAt(next)
  takeSeat(next)
  hold(mover, next.pose)
}

export function board(next: Ride) {
  stopWalking()
  standAt(walker)
  takeRide(next)
  hold(mover, next.move)
}

export function carryOn(level: Level, isSteering: boolean, seconds: number) {
  if (!ride) return null
  ground = level
  const keys = isSteering ? pressed() : { right: 0, up: 0 }
  const brake = isSteering && (brakes.key || brakes.button)
  const on = ride
  on.go({ ...keys, brake }, solid(level), seconds)
  return on
}

export const rideView = (aside: number, down: number) =>
  ride?.view?.(aside, down) ?? null

export function getUp(then: MoveId | null = null) {
  if (seat) rising = { then }
}

const watchSeats = (tell: () => void) => {
  seatWatchers.add(tell)
  return () => void seatWatchers.delete(tell)
}
export const useSeat = () => useSyncExternalStore(watchSeats, () => seat)
export const useRide = () => useSyncExternalStore(watchSeats, () => ride)

export function strike(id: MoveId | null) {
  if (ride) return
  if (!seat) hold(mover, id)
  else if (!id) hold(mover, seat.pose)
  else if (seat.pose === 'sit' && (id === 'phone' || id === 'text'))
    hold(mover, `sit-${id}`)
  else if (seat.pose === 'sit' && id.startsWith('sit-')) hold(mover, id)
  else if (seat.pose === 'sit') getUp(id)
}

const MOVES_KEPT_WHILE_KEY_IS_DOWN: ReadonlyArray<string> = [
  'arms',
  'hug-over',
  'hug-under',
]
const staysPut = () =>
  seat !== null || MOVES_KEPT_WHILE_KEY_IS_DOWN.includes(mover.doing?.id ?? '')

export function makeMove(id: MoveId) {
  if (ride) return
  if (seat) getUp(id)
  else gesture(mover, id)
}

const WALL_SLIDE_ANGLES = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]

function hits(level: Level, x: number, z: number) {
  const { minX, maxX, minZ, maxZ } = level.bounds
  if (x < minX + BODY_RADIUS_M || x > maxX - BODY_RADIUS_M) return true
  if (z < minZ + BODY_RADIUS_M || z > maxZ - BODY_RADIUS_M) return true
  if (level.blocked?.(x, z)) return true
  return level.blocks.some(
    (block) => covers(block, x, z) && !covers(block, walker.x, walker.z),
  )
}

export const solid = (level: Level) => (x: number, z: number) =>
  hits(level, x, z)

let runUp = 0
let stubbedAt = -Infinity
const stubWatchers = new Set<(on: string) => void>()

export function onStub(tell: (on: string) => void) {
  stubWatchers.add(tell)
  return () => void stubWatchers.delete(tell)
}

let ground: Level | null = null

export const canStand = (x: number, z: number) =>
  ground !== null &&
  !hits(ground, x, z) &&
  !ground.blocks.some((block) => covers(block, x, z))

function pressed() {
  if (stick.right || stick.up) return stick
  let right = 0
  let up = 0
  for (const key of held) {
    right += DIRECTIONS[key][0]
    up += DIRECTIONS[key][1]
  }
  return { right: Math.sign(right), up: Math.sign(up) }
}

const turned = ({ x, z }: { x: number; z: number }, by: number) => ({
  x: x * Math.cos(by) + z * Math.sin(by),
  z: z * Math.cos(by) - x * Math.sin(by),
})

export function step(
  level: Level,
  away: { x: number; z: number },
  seconds: number,
) {
  ground = level
  const { right, up } = pressed()
  const x = away.x * up - away.z * right
  const z = away.z * up + away.x * right
  const length = Math.hypot(x, z)
  const wanted = length ? { x: x / length, z: z / length } : null
  if (seat) {
    if (wanted || dodging || mover.crouching) getUp()
    dodging = false
    if (!rising) return 0
    const { then } = rising
    const { leave, turn } = seat
    const free = leave.find((spot) => !hits(level, spot.x, spot.z))
    standAt({ ...(free ?? leave[0]), turn })
    if (then) gesture(mover, then)
    return 0
  }
  if (dodging) dodge(mover, { going: wanted, turn: walker.turn })
  dodging = false
  const { walk, run } = level.pace ?? INDOORS
  const { pace: steady, stray } = staggerNow()
  const pace = steady * illPace()
  const went = advance(
    mover,
    wanted,
    { walk: walk * pace, run: run * pace },
    seconds,
  )
  const { distance, goal } = went
  const aside = mover.thrown ? 0 : stray
  const way = turned(went.way, aside)
  const turn = went.turn === null ? null : went.turn + aside * FACE_TURNS_SHARE
  if (!Number.isFinite(distance)) {
    stop(mover)
    return 0
  }
  walker.walking = distance > 0
  walker.aim = null
  if (turn !== null) walker.turn = turn
  if (!distance) return 0
  const from = { x: walker.x, z: walker.z }
  if (level.blocked) {
    const ahead = Math.atan2(way.x, way.z)
    const by = WALL_SLIDE_ANGLES.find(
      (side) =>
        !hits(
          level,
          walker.x + Math.sin(ahead + side) * distance,
          walker.z + Math.cos(ahead + side) * distance,
        ),
    )
    if (by !== undefined) {
      walker.x += Math.sin(ahead + by) * distance * Math.cos(by)
      walker.z += Math.cos(ahead + by) * distance * Math.cos(by)
    }
  } else {
    const dx = way.x * distance
    const dz = way.z * distance
    if (!hits(level, walker.x + dx, walker.z)) walker.x += dx
    if (!hits(level, walker.x, walker.z + dz)) walker.z += dz
  }
  const round = roundOthers(YOU, PERSON_ROOM_M, from, walker)
  Object.assign(walker, hits(level, round.x, round.z) ? from : round)
  const moved = Math.hypot(walker.x - from.x, walker.z - from.z)
  runUp += moved
  if (goal !== null && moved > distance * 0.95) {
    const ahead = (mover.speed - goal) / SPEED_CHANGE_RATE
    walker.aim = {
      x: way.x * goal,
      z: way.z * goal,
      ahead: { x: way.x * ahead, z: way.z * ahead },
    }
  }
  if (moved < distance * 0.6) {
    const on = stubbedOn(
      level.blocks,
      { x: from.x + way.x * distance, z: from.z + way.z * distance },
      mover.speed,
    )
    const now = performance.now()
    if (on && runUp > MIN_RUN_UP_M && now - stubbedAt > AGAIN_MS) {
      stubbedAt = now
      stubToe(mover)
      stubWatchers.forEach((tell) => tell(on))
    }
    runUp = 0
  }
  if (moved < distance * 0.1) mover.speed = 0
  return moved
}

export const isTyping = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest('input, textarea, select, dialog, [contenteditable]') !== null

const isButton = (target: EventTarget | null) =>
  target instanceof Element && target.closest('button, a') !== null

export function useKeys(
  place: Place | null,
  {
    onUse,
    onDrop,
    onMap,
    onMoves,
    canMove,
    onPhone,
    onBeckon,
    onWrite,
    onSwap,
  }: {
    onUse: () => void
    onDrop: () => void
    onMap: () => void
    onMoves: () => void
    canMove: () => boolean
    onPhone: () => void
    onBeckon: () => void
    onWrite: () => void
    onSwap: () => void
  },
) {
  const walks = place !== null
  const last = useRef(place)
  useEffect(() => {
    const before = last.current
    last.current = place
    if (before && place && !areJoined(before, place)) stopWalking()
  }, [place])
  useEffect(() => {
    if (!walks) return
    const down = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing)
        return
      if (isTyping(event.target)) return
      mover.running = event.shiftKey
      const act = ride?.keys?.[event.code]
      if (act && !(event.code === 'Space' && isButton(event.target))) {
        event.preventDefault()
        if (!event.repeat && canMove()) act()
        return
      }
      const pose = gestureFor(event.code)
      if (event.code in DIRECTIONS) {
        if (event.code.startsWith('Arrow')) event.preventDefault()
        if (!staysPut() || !event.repeat) held.add(event.code)
      } else if (event.code === 'KeyC') {
        if (ride) return
        if (!staysPut() || !event.repeat) mover.crouching = true
      } else if (event.code === 'Space') {
        if (isButton(event.target)) return
        event.preventDefault()
        if (ride) brakes.key = true
        if (event.repeat || !canMove() || ride) return
        if (seat) getUp()
        else jump(mover)
      } else if (!event.repeat && event.code === 'KeyE') {
        event.preventDefault()
        onUse()
      } else if (!event.repeat && event.code === 'KeyQ') {
        if (!ride) onDrop()
      } else if (!event.repeat && event.code === 'KeyM') onMap()
      else if (!event.repeat && event.code === 'KeyP') onPhone()
      else if (
        event.code === 'KeyT' ||
        (event.key === 'Enter' && !isButton(event.target))
      ) {
        if (event.repeat || event.defaultPrevented) return
        event.preventDefault()
        onWrite()
      } else if (!event.repeat && event.code === 'KeyR') onSwap()
      else if (event.repeat || !canMove() || ride) return
      else if (event.code === 'KeyF') dodging = true
      else if (event.code === 'KeyG') onMoves()
      else if (event.code === 'KeyH') onBeckon()
      else if (pose) makeMove(pose)
    }
    const up = (event: KeyboardEvent) => {
      held.delete(event.code)
      mover.running = event.shiftKey && mover.running
      if (event.code === 'KeyC') mover.crouching = false
      if (event.code === 'Space') brakes.key = false
    }
    const letGo = stopWalking
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', letGo)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', letGo)
      letGo()
    }
  }, [
    walks,
    onUse,
    onDrop,
    onMap,
    onMoves,
    onPhone,
    onBeckon,
    onWrite,
    onSwap,
    canMove,
  ])
}

export function stopWalking() {
  held.clear()
  Object.assign(stick, { right: 0, up: 0 })
  stickHeld = false
  brakes.key = false
  mover.running = false
  mover.crouching = false
  dodging = false
}
