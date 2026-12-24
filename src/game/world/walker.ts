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

/**
 * Where this browser's player is. It changes every frame, so it lives outside
 * React; the 3D scene and the network read it when they need it.
 */
export const walker: {
  x: number
  z: number
  turn: number
  walking: boolean
  /** Where the keys take you. Null when something else moves you, or stops you. */
  aim: Aim | null
} = { x: 0, z: 0, turn: 0, walking: false, aim: null }
/** How they move: running, jumping, waving. */
export const mover = newMover()
let dodging = false
/** What you sit or lie on, and whether you are on your way up from it. */
let seat: Seat | null = null
let rising: { then: MoveId | null } | null = null
/** What carries you instead of your legs, such as a car. */
export type Ride = {
  /** What you do in it, for as long as you are in it. */
  move: MoveId
  /**
   * Goes on for one frame, and takes `walker` along. The keys count from -1 to
   * 1, and are 0 while you look at the map.
   */
  go: (
    keys: { right: number; up: number },
    blocked: (x: number, z: number) => boolean,
    seconds: number,
  ) => void
  /** Metres a second, for a view that shows how fast you go. */
  speed?: () => number
  /** How the camera follows you, if not as it follows a car. */
  follow?: {
    /** What it looks at, in metres above the ground. */
    height: number
    /** Next to how far away it is on foot. */
    further: number
    /** How fast it swings in behind you. */
    swing: number
    /** How far to the left of straight ahead it looks, in radians. */
    aside: number
  }
  /**
   * Where you see it from, if that is not from behind `walker`. The angles are
   * how far you look aside and down from where it goes.
   */
  view?: (aside: number, down: number) => View
}
export type View = {
  eye: Vector3
  look: Vector3
  up: Vector3
  /** Where it is on the ground, and how fast it goes in metres a second. */
  at: { x: number; z: number }
  speed: number
}
let ride: Ride | null = null
const seatWatchers = new Set<() => void>()
/** Where the pet is right now, so it can be petted while it wanders. */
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
  /** How far above it the bubble with its thoughts hangs. */
  top: 0.75,
  /** The furniture it lies on, as a group of seats, such as the bed. */
  on: null,
}

// Physical keys, so WASD stays in the same place on every keyboard layout.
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

function takeSeat(next: Seat | null) {
  rising = null
  if (seat === next) return
  seat = next
  seatWatchers.forEach((tell) => tell())
}

function takeRide(next: Ride | null) {
  if (ride === next) return
  ride = next
  seatWatchers.forEach((tell) => tell())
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
  // Or the key that brought you here would get you straight up again.
  stopWalking()
  standAt(next)
  takeSeat(next)
  hold(mover, next.pose)
}

/** Gets into something that drives. `standAt` gets you out again. */
export function board(next: Ride) {
  stopWalking()
  standAt(walker)
  takeRide(next)
  hold(mover, next.move)
}

/** Goes on with the ride for one frame. Null when you are on foot. */
export function carryOn(level: Level, isSteering: boolean, seconds: number) {
  if (!ride) return null
  ground = level
  const keys = isSteering ? pressed() : { right: 0, up: 0 }
  const on = ride
  on.go(keys, solid(level), seconds)
  return on
}

/** What you see from the ride you are in, if it has a view of its own. */
export const rideView = (aside: number, down: number) =>
  ride?.view?.(aside, down) ?? null

/** Stands up beside the seat, and then does a move if there is one. */
export function getUp(then: MoveId | null = null) {
  if (seat) rising = { then }
}

const watchSeats = (tell: () => void) => {
  seatWatchers.add(tell)
  return () => void seatWatchers.delete(tell)
}
/** What you are sitting or lying on. */
export const useSeat = () => useSyncExternalStore(watchSeats, () => seat)
/** What you are riding in. */
export const useRide = () => useSyncExternalStore(watchSeats, () => ride)

/** Holds a pose, sitting down if you are. Null goes back to doing nothing. */
export function strike(id: MoveId | null) {
  // There, your hands are not free.
  if (ride) return
  if (!seat) hold(mover, id)
  else if (!id) hold(mover, seat.pose)
  else if (seat.pose === 'sit' && (id === 'phone' || id === 'text'))
    hold(mover, `sit-${id}`)
  else if (seat.pose === 'sit' && id.startsWith('sit-')) hold(mover, id)
  // On your back there is nothing else to do but lie there.
  else if (seat.pose === 'sit') getUp(id)
}

/** What a key that is still down does not end. Pressing one does. */
const MOVES_KEPT_WHILE_KEY_IS_DOWN: ReadonlyArray<string> = [
  'arms',
  'hug-over',
  'hug-under',
]
const staysPut = () =>
  seat !== null || MOVES_KEPT_WHILE_KEY_IS_DOWN.includes(mover.doing?.id ?? '')

/** Waves, claps and so on, getting up first. */
export function makeMove(id: MoveId) {
  if (ride) return
  if (seat) getUp(id)
  else gesture(mover, id)
}

// Slanted walls: turn a little further each time until the way is free.
const WALL_SLIDE_ANGLES = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]

function hits(level: Level, x: number, z: number) {
  const { minX, maxX, minZ, maxZ } = level.bounds
  if (x < minX + BODY_RADIUS_M || x > maxX - BODY_RADIUS_M) return true
  if (z < minZ + BODY_RADIUS_M || z > maxZ - BODY_RADIUS_M) return true
  if (level.blocked?.(x, z)) return true
  return level.blocks.some(
    // Something put down on top of you lets you out.
    (block) => covers(block, x, z) && !covers(block, walker.x, walker.z),
  )
}

/** Says where nobody can stand on a level. */
export const solid = (level: Level) => (x: number, z: number) =>
  hits(level, x, z)

/** How far you came since something last stopped you. */
let runUp = 0
let stubbedAt = -Infinity
const stubWatchers = new Set<(on: string) => void>()

/** Calls back with the name of the furniture whenever your toe finds some. */
export function onStub(tell: (on: string) => void) {
  stubWatchers.add(tell)
  return () => void stubWatchers.delete(tell)
}

/** Where you were last. Furniture that came with a feature is part of it. */
let ground: Level | null = null

/** Whether someone could stand here, right where you are now. */
export const canStand = (x: number, z: number) =>
  ground !== null &&
  !hits(ground, x, z) &&
  !ground.blocks.some((block) => covers(block, x, z))

/** Which way the keys point that are down right now. */
function pressed() {
  let right = 0
  let up = 0
  for (const key of held) {
    right += DIRECTIONS[key][0]
    up += DIRECTIONS[key][1]
  }
  return { right: Math.sign(right), up: Math.sign(up) }
}

/** The same way, but this many radians further round. */
const turned = ({ x, z }: { x: number; z: number }, by: number) => ({
  x: x * Math.cos(by) + z * Math.sin(by),
  z: z * Math.cos(by) - x * Math.sin(by),
})

/** Moves the player for one frame. `away` is the direction the camera looks. */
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
  // A roll goes where it goes. Only feet miss the way.
  const aside = mover.thrown ? 0 : stray
  const way = turned(went.way, aside)
  const turn = went.turn === null ? null : went.turn + aside * FACE_TURNS_SHARE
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
    // One axis at a time, so you slide along furniture instead of sticking to it.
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
    // You get up to speed, or lose it, as in `advance`. This much is left of it.
    const ahead = (mover.speed - goal) / SPEED_CHANGE_RATE
    walker.aim = {
      x: way.x * goal,
      z: way.z * goal,
      ahead: { x: way.x * ahead, z: way.z * ahead },
    }
  }
  // Sliding along the side of it does not hurt.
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
  // Nobody runs on the spot against a wall.
  if (moved < distance * 0.1) mover.speed = 0
  return moved
}

const isTyping = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest('input, textarea, select, dialog, [contenteditable]') !== null

const isButton = (target: EventTarget | null) =>
  target instanceof Element && target.closest('button, a') !== null

/** Listens for the keys that move you, E, Q, M, G, H and P, unless a form or dialog has them. */
export function useKeys(
  /** Null while there is nobody to walk with. */
  place: Place | null,
  {
    onUse,
    onDrop,
    onMap,
    onMoves,
    canMove,
    onPhone,
    onBeckon,
  }: {
    onUse: () => void
    onDrop: () => void
    onMap: () => void
    onMoves: () => void
    /** False while you are looking at the map instead. */
    canMove: () => boolean
    onPhone: () => void
    onBeckon: () => void
  },
) {
  const walks = place !== null
  // Doors take the keys from you, and stairs do not.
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
      const pose = gestureFor(event.code)
      if (event.code in DIRECTIONS) {
        if (event.code.startsWith('Arrow')) event.preventDefault()
        if (!staysPut() || !event.repeat) held.add(event.code)
      } else if (event.code === 'KeyC') {
        if (ride) return
        if (!staysPut() || !event.repeat) mover.crouching = true
      } else if (event.code === 'Space') {
        // On a button, space presses it.
        if (isButton(event.target)) return
        event.preventDefault()
        if (event.repeat || !canMove() || ride) return
        if (seat) getUp()
        else jump(mover)
      } else if (!event.repeat && event.code === 'KeyE') {
        event.preventDefault()
        onUse()
      } else if (!event.repeat && event.code === 'KeyQ') onDrop()
      else if (!event.repeat && event.code === 'KeyM') onMap()
      else if (!event.repeat && event.code === 'KeyP') onPhone()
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
  }, [walks, onUse, onDrop, onMap, onMoves, onPhone, onBeckon, canMove])
}

/** Stops walking, for when a dialog opens while a key is still down. */
export function stopWalking() {
  held.clear()
  mover.running = false
  mover.crouching = false
  dodging = false
}
