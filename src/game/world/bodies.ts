import type { Block } from './levels'

type Point = { x: number; z: number }

/**
 * Everybody who is about right now, so that nobody stands inside anybody. Each
 * body on the screen says where it is on every frame.
 */
type Body = Point & {
  /** Half of how wide it is, in metres. */
  room: number
  /** When it last took a step. */
  moved: number
  /** When it last said so. One that is no longer drawn is not in the way. */
  seen: number
}
const bodies = new Map<object, Body>()
const FORGOTTEN_MS = 400
/** Metres in a frame. Less than this is standing still. */
const STANDS_STILL_BELOW_M = 0.002
const JUST_MS = 150
/** Metres. */
const LOST_BEYOND_M = 4

/** How much room a person takes up among others. Shoulders may touch. */
export const PERSON_ROOM_M = 0.24
/** You, on your own screen. */
export const YOU = {}

export const isAt = (
  who: object,
  { x, z }: Point,
  room: number,
  now = performance.now(),
) => {
  const last = bodies.get(who)
  const walks =
    !last || Math.hypot(x - last.x, z - last.z) > STANDS_STILL_BELOW_M
  bodies.set(who, { x, z, room, seen: now, moved: walks ? now : last.moved })
}
export const hasGone = (who: object) => void bodies.delete(who)

/** Everybody but one. */
const others = (who: object, now: number) =>
  [...bodies]
    .filter(([key, { seen }]) => key !== who && now - seen < FORGOTTEN_MS)
    .map(([, body]) => body)

/**
 * Where a step ends that others may stand in the way of. Whoever walks straight
 * into somebody goes round them. Whoever already stands too close, such as in
 * each other's arms, can only move apart.
 */
export function roundOthers(
  who: object,
  room: number,
  from: Point,
  to: Point,
  now = performance.now(),
): Point {
  let at = to
  for (const body of others(who, now)) {
    const before = { x: from.x - body.x, z: from.z - body.z }
    const after = { x: at.x - body.x, z: at.z - body.z }
    const far = Math.hypot(before.x, before.z)
    const near = Math.hypot(after.x, after.z)
    const least = Math.min(far, room + body.room)
    if (near >= least || far < 0.01) continue
    // What is lost towards them is walked to the side that is closer.
    const across = before.x * after.z - before.z * after.x
    const turn =
      Math.atan2(before.x, before.z) -
      ((across < 0 ? -1 : 1) *
        Math.min(
          Math.hypot(to.x - from.x, to.z - from.z),
          Math.abs(across) / far + (least - near),
        )) /
        least
    at = {
      x: body.x + Math.sin(turn) * least,
      z: body.z + Math.cos(turn) * least,
    }
  }
  return at
}

/**
 * One frame of catching up with a place that moves on by itself, round whoever
 * is in between. `most` is how far it can get.
 */
export function trail(
  who: object,
  room: number,
  from: Point,
  to: Point,
  most: number,
  now = performance.now(),
): Point {
  const far = Math.hypot(to.x - from.x, to.z - from.z)
  // Too far to have been walked: it came from somewhere else.
  if (far > LOST_BEYOND_M) return to
  const share = far > most ? most / far : 1
  return roundOthers(
    who,
    room,
    from,
    {
      x: from.x + (to.x - from.x) * share,
      z: from.z + (to.z - from.z) * share,
    },
    now,
  )
}

/** Whether anybody at all is that close to a place. */
export const isSomebodyAt = (
  { x, z }: Point,
  reach: number,
  now = performance.now(),
) =>
  [...bodies.values()].some(
    (body) =>
      now - body.seen < FORGOTTEN_MS &&
      Math.hypot(body.x - x, body.z - z) < reach,
  )

/** Whether anybody that close to a place is walking, or has only just stopped. */
export const isSomebodyMoving = (
  { x, z }: Point,
  reach: number,
  now = performance.now(),
) =>
  [...bodies.values()].some(
    (body) =>
      now - body.moved < JUST_MS && Math.hypot(body.x - x, body.z - z) < reach,
  )

/** Everybody else as things that stand there, to plan a way round them. */
export const asBlocks = (who: object, now = performance.now()): Array<Block> =>
  others(who, now).map(({ x, z, room }) => ({ x, z, w: room * 2, d: room * 2 }))

/** Whether somebody else is where this one wants to stand. */
export const isTaken = (
  who: object,
  room: number,
  { x, z }: Point,
  now = performance.now(),
) =>
  others(who, now).some(
    (body) => Math.hypot(body.x - x, body.z - z) < room + body.room,
  )
