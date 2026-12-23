import { useEffect } from 'react'
import type { Level, Place } from './levels'

/**
 * Where this browser's player is. It changes every frame, so it lives outside
 * React; the 3D scene and the network read it when they need it.
 */
export const walker = { x: 0, z: 0, turn: 0, walking: false }
/** Where the pet is right now, so it can be petted while it wanders. */
export const catSpot = {
  x: 0,
  y: 0,
  z: 0,
  /** How far above it the bubble with its thoughts hangs. */
  top: 0.75,
}

/** Metres a second. */
export const SPEED = 2.6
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
  walker.walking = length > 0
  if (!length) return 0
  const stride = (level.speed ?? SPEED) * seconds
  walker.turn = Math.atan2(x, z)
  const { blocked } = level
  if (blocked) {
    const turn = TURNS.find(
      (by) =>
        !blocked(
          walker.x + Math.sin(walker.turn + by) * stride,
          walker.z + Math.cos(walker.turn + by) * stride,
        ),
    )
    if (turn === undefined) return 0
    const pace = stride * Math.cos(turn)
    walker.x += Math.sin(walker.turn + turn) * pace
    walker.z += Math.cos(walker.turn + turn) * pace
    return pace
  }
  const dx = (x / length) * stride
  const dz = (z / length) * stride
  // One axis at a time, so you slide along furniture instead of sticking to it.
  if (!hits(level, walker.x + dx, walker.z)) walker.x += dx
  if (!hits(level, walker.x, walker.z + dz)) walker.z += dz
  return stride
}

const isTyping = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest('input, textarea, select, dialog, [contenteditable]') !== null

/** Listens for the walking keys, E, Q and M, unless a form or dialog has them. */
export function useKeys(
  /** Null while there is nobody to walk with. */
  place: Place | null,
  {
    onUse,
    onDrop,
    onMap,
  }: { onUse: () => void; onDrop: () => void; onMap: () => void },
) {
  useEffect(() => {
    if (!place) return
    const down = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing)
        return
      if (isTyping(event.target)) return
      if (event.code in DIRECTIONS) {
        if (event.code.startsWith('Arrow')) event.preventDefault()
        held.add(event.code)
      } else if (!event.repeat && event.code === 'KeyE') {
        event.preventDefault()
        onUse()
      } else if (!event.repeat && event.code === 'KeyQ') onDrop()
      else if (!event.repeat && event.code === 'KeyM') onMap()
    }
    const up = (event: KeyboardEvent) => held.delete(event.code)
    const letGo = () => held.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', letGo)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', letGo)
      letGo()
    }
  }, [place, onUse, onDrop, onMap])
}

/** Stops walking, for when a dialog opens while a key is still down. */
export const stopWalking = () => held.clear()
