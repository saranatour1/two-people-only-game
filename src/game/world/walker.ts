import { useEffect } from 'react'
import {
  INDOORS,
  advance,
  dodge,
  gesture,
  jump,
  newMover,
  stop,
} from '../features/moves/movement'
import { gestureFor } from '../features/moves/picker'
import type { Level, Place } from './levels'

/**
 * Where this browser's player is. It changes every frame, so it lives outside
 * React; the 3D scene and the network read it when they need it.
 */
export const walker = { x: 0, z: 0, turn: 0, walking: false }
/** How they move: running, jumping, waving. */
export const mover = newMover()
let dodging = false
/** Where the pet is right now, so it can be petted while it wanders. */
export const catSpot = {
  x: 0,
  y: 0,
  z: 0,
  /** How far above it the bubble with its thoughts hangs. */
  top: 0.75,
}

const RADIUS = 0.26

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

export function standAt(spot: { x: number; z: number; turn: number }) {
  Object.assign(walker, spot, { walking: false })
  stop(mover)
}

// Slanted walls: turn a little further each time until the way is free.
const TURNS = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]

function hits(level: Level, x: number, z: number) {
  const { minX, maxX, minZ, maxZ } = level.bounds
  if (x < minX + RADIUS || x > maxX - RADIUS) return true
  if (z < minZ + RADIUS || z > maxZ - RADIUS) return true
  return level.blocks.some(
    (block) =>
      Math.abs(x - block.x) < block.w / 2 + RADIUS &&
      Math.abs(z - block.z) < block.d / 2 + RADIUS,
  )
}

/** Moves the player for one frame. `away` is the direction the camera looks. */
export function step(
  level: Level,
  away: { x: number; z: number },
  seconds: number,
) {
  let right = 0
  let up = 0
  for (const key of held) {
    right += DIRECTIONS[key][0]
    up += DIRECTIONS[key][1]
  }
  const x = away.x * up - away.z * right
  const z = away.z * up + away.x * right
  const length = Math.hypot(x, z)
  const wanted = length ? { x: x / length, z: z / length } : null
  if (dodging) dodge(mover, { going: wanted, turn: walker.turn })
  dodging = false
  const { way, distance, turn } = advance(
    mover,
    wanted,
    level.pace ?? INDOORS,
    seconds,
  )
  walker.walking = distance > 0
  if (turn !== null) walker.turn = turn
  if (!distance) return 0
  const from = { x: walker.x, z: walker.z }
  const { blocked } = level
  if (blocked) {
    const ahead = Math.atan2(way.x, way.z)
    const by = TURNS.find(
      (side) =>
        !blocked(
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
  const moved = Math.hypot(walker.x - from.x, walker.z - from.z)
  // Nobody runs on the spot against a wall.
  if (moved < distance * 0.1) mover.speed = 0
  return moved
}

const isTyping = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest('input, textarea, select, dialog, [contenteditable]') !== null

const isButton = (target: EventTarget | null) =>
  target instanceof Element && target.closest('button, a') !== null

/** Listens for the keys that move you, E, Q, M and G, unless a form or dialog has them. */
export function useKeys(
  /** Null while there is nobody to walk with. */
  place: Place | null,
  {
    onUse,
    onDrop,
    onMap,
    onMoves,
    canMove,
  }: {
    onUse: () => void
    onDrop: () => void
    onMap: () => void
    onMoves: () => void
    /** False while you are looking at the map instead. */
    canMove: () => boolean
  },
) {
  useEffect(() => {
    if (!place) return
    const down = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing)
        return
      if (isTyping(event.target)) return
      mover.running = event.shiftKey
      const pose = gestureFor(event.code)
      if (event.code in DIRECTIONS) {
        if (event.code.startsWith('Arrow')) event.preventDefault()
        held.add(event.code)
      } else if (event.code === 'KeyC') mover.crouching = true
      else if (event.code === 'Space') {
        // On a button, space presses it.
        if (isButton(event.target)) return
        event.preventDefault()
        if (!event.repeat && canMove()) jump(mover)
      } else if (!event.repeat && event.code === 'KeyE') {
        event.preventDefault()
        onUse()
      } else if (!event.repeat && event.code === 'KeyQ') onDrop()
      else if (!event.repeat && event.code === 'KeyM') onMap()
      else if (event.repeat || !canMove()) return
      else if (event.code === 'KeyF') dodging = true
      else if (event.code === 'KeyG') onMoves()
      else if (pose) gesture(mover, pose)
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
  }, [place, onUse, onDrop, onMap, onMoves, canMove])
}

/** Stops walking, for when a dialog opens while a key is still down. */
export function stopWalking() {
  held.clear()
  mover.running = false
  mover.crouching = false
  dodging = false
}
