import { useDeferredValue, useEffect, useState } from 'react'
import { MathUtils } from 'three'
import type { Object3D } from 'three'
import { findPetLook } from '../../../convex/lib/petLooks'
import { bondNow, hand } from '../features/care/hand'
import { lapOf } from '../features/care/lap'
import { OpenBox } from './items'
import { FLAT, FLAT_LEVEL } from './levels'
import type { Block } from './levels'
import type { Mood } from './mood'
import { findPath, nearestFree } from './path'
import type { Point } from './path'
import { FLOOR, FURNITURE, SULKING, petRadius, sceneFor } from './pet-places'
import type { Scene } from './pet-places'
import { PetBody, petTraits } from './pet-body'
import type { Clip, PetMotion } from './pet-body'
import type { Seat } from './seats'
import { catSpot } from './walker'

type Height = Point & { y: number }

const JUMP_SECONDS = 0.5

const EVERYWHERE = [...FLOOR, ...FURNITURE]
const MIND_CHANGES_MS = 30_000

function useFavourite(climbs: boolean, people: ReadonlyArray<Seat>) {
  const places = climbs ? EVERYWHERE : FLOOR
  // From the clock rather than at random, so both players see the same thing.
  const [turn, setTurn] = useState(() =>
    Math.floor(Date.now() / MIND_CHANGES_MS),
  )
  useEffect(() => {
    const timer = setInterval(
      () => setTurn(Math.floor(Date.now() / MIND_CHANGES_MS)),
      1_000,
    )
    return () => clearInterval(timer)
  }, [])
  // Nobody gets sat on: with someone on the sofa, it takes the next place.
  const isFree = ({ x, z }: Scene) =>
    people.every((seat) => Math.hypot(seat.x - x, seat.z - z) > 0.75)
  const order = places.map((_, index) => places[(turn + index) % places.length])
  return order.find(isFree) ?? places[0]
}

/** What it does once it has arrived. Not every body can beg. */
function pose(mood: Mood): ReadonlyArray<Clip> {
  if (mood === 'hungry') return ['Ask', 'Sit']
  if (mood === 'bored') return ['Ask', 'Idle']
  if (mood === 'ate' || mood === 'loved') return ['Eat']
  if (mood === 'content' || mood === 'box') return ['Sit']
  return ['Idle']
}

/** The pet at home, doing what its mood tells it to. */
export function Pet(props: {
  look: string
  mood: Mood
  /** Seats with somebody on them. */
  people?: ReadonlyArray<Seat>
  /** The seat of whoever has it on their lap. */
  lap?: Seat | null
  /** Things of the features that stand in the way. */
  blocks?: ReadonlyArray<Block>
  /** Sits here instead of living its life, while you choose. */
  at?: Scene
}) {
  // Keeps the last one in view until the next one has arrived.
  const look = useDeferredValue(props.look)
  // Another body is another pet, which starts from the carrier again.
  return <Living key={findPetLook(look).body} {...props} look={look} />
}

const NOTHING: ReadonlyArray<never> = []

function Living({
  look,
  mood,
  people = NOTHING,
  lap: lapSeat = null,
  blocks = NOTHING,
  at: waiting,
}: {
  look: string
  mood: Mood
  people?: ReadonlyArray<Seat>
  lap?: Seat | null
  blocks?: ReadonlyArray<Block>
  at?: Scene
}) {
  const traits = petTraits(look)
  const radius = petRadius(traits.climbs)
  const resting = useFavourite(traits.climbs, people)
  const lap = lapOf(lapSeat, look)
  const usual =
    waiting ?? (mood === 'content' ? resting : sceneFor(mood, traits.reach))
  const [now] = useState(() => {
    // Whoever comes in finds it on the lap, and not on its way there.
    const at: Scene = waiting ?? lap ?? { ...FLAT.carrier, turn: 0 }
    return {
      x: at.x,
      z: at.z,
      y: at.y ?? 0,
      turn: at.turn,
      /** Where it is going or already is, and what that was worked out from. */
      target: at,
      goal: '',
      /** Along the floor, and up at the end if the target is high. */
      way: [] as Array<Point>,
      /** Where it went to be left alone. */
      sulks: null as Scene | null,
      jump: null as null | { from: Height; to: Height; done: number },
    }
  })

  const motion = (seconds: number, time: number): PetMotion => {
    const bond = waiting ? null : bondNow()
    const stays = !waiting && hand.stays
    // For the bowl or a toy it leaves any lap, and comes back afterwards.
    const wanted: Scene =
      lap && lapSeat && !REACTS.includes(mood)
        ? { ...lap, on: lapSeat.group }
        : bond === 'cross'
          ? (now.sulks ??= furthest(SULKING, now))
          : usual
    if (bond !== 'cross') now.sulks = null
    const goal = `${wanted.x} ${wanted.z} ${wanted.y ?? 0} ${blocks.length}`
    const before = { x: now.x, z: now.z }

    // Holds still for the hand, and sets off again afterwards.
    const waits = stays && !now.jump
    if (waits) now.goal = ''
    else if (goal !== now.goal && !now.jump) {
      const floor = { ...FLAT_LEVEL, blocks: [...FLAT_LEVEL.blocks, ...blocks] }
      now.goal = goal
      const foot = nearestFree(floor, wanted, radius)
      now.target = wanted.y ? wanted : { ...wanted, ...foot }
      now.way = []
      if (!settled(now, now.target)) {
        const start = nearestFree(floor, now, radius)
        now.way = [start, ...(findPath(floor, start, foot, radius) ?? [foot])]
        if (now.y > 0.02) jump(now, { ...start, y: 0 })
      }
    }
    if (now.jump) {
      const { from, to } = now.jump
      const share = Math.min(1, now.jump.done + seconds / JUMP_SECONDS)
      const up = to.y > from.y
      now.jump.done = share
      now.x = MathUtils.lerp(from.x, to.x, share)
      now.z = MathUtils.lerp(from.z, to.z, share)
      now.y =
        MathUtils.lerp(from.y, to.y, share) +
        Math.sin(share * Math.PI) * (up ? 0.18 : 0.08)
      if (share === 1) Object.assign(now, to, { jump: null })
    } else if (!waits) {
      let left = traits.speed * seconds
      while (left > 0 && now.way.length > 0) {
        const [next] = now.way
        const away = Math.hypot(next.x - now.x, next.z - now.z)
        const share = away > left ? left / away : 1
        now.x += (next.x - now.x) * share
        now.z += (next.z - now.z) * share
        left -= away
        if (share === 1) now.way = now.way.slice(1)
      }
      const { x, z, y = 0 } = now.target
      if (!now.way.length && !settled(now, now.target)) jump(now, { x, z, y })
    }

    const { target } = now
    const high = (target.y ?? 0) > 0
    const arrived = settled(now, target)
    const dx = now.x - before.x
    const dz = now.z - before.z
    const walking = Math.hypot(dx, dz) > 0.0001
    if (walking) now.turn = Math.atan2(dx, dz)
    const hops = arrived && mood === 'played' && !lap && bond !== 'cross'
    const y = now.y + (hops ? Math.abs(Math.sin(time * 6)) * 0.16 : 0)
    if (!waiting)
      Object.assign(catSpot, {
        x: now.x,
        z: now.z,
        y,
        // Lower, when it lies there.
        top: traits.top * (arrived && high ? 0.75 : 1),
        on: arrived ? (target.on ?? null) : null,
      })
    return {
      x: now.x,
      z: now.z,
      y,
      turn: arrived ? target.turn : now.turn,
      speed: walking ? traits.speed : 0,
      does: !arrived
        ? ['Idle']
        : high
          ? ['Lie']
          : bond === 'cross'
            ? ['Sit']
            : pose(mood),
      feels:
        bond === 'petted' || mood === 'loved' || mood === 'played'
          ? 'glad'
          : bond === 'cross' || mood === 'refused' || mood === 'bored'
            ? 'cross'
            : undefined,
      refuses: mood === 'refused' && !bond,
      petted: bond === 'petted',
    }
  }

  const boxed = mood === 'box' && !lap
  return (
    <PetBody
      look={look}
      motion={motion}
      onBody={waiting ? undefined : holdBody}
      // On the crumpled paper at the bottom of the box.
      lift={boxed ? 0.2 * traits.box : 0}
    >
      {boxed && (
        <group scale={traits.box}>
          <OpenBox />
        </group>
      )}
    </PetBody>
  )
}

/** Moods that pass in a few seconds, and that need it to be somewhere. */
const REACTS: ReadonlyArray<Mood> = ['loved', 'ate', 'refused', 'played']

const furthest = (places: ReadonlyArray<Scene>, from: Point) =>
  [...places].sort(
    (one, other) =>
      Math.hypot(other.x - from.x, other.z - from.z) -
      Math.hypot(one.x - from.x, one.z - from.z),
  )[0]

const holdBody = (body: Object3D | null) => {
  hand.body = body
}

const settled = (now: Height, { x, z, y = 0 }: Scene) =>
  Math.hypot(x - now.x, z - now.z) < 0.02 && Math.abs(y - now.y) < 0.02

function jump(
  now: Height & { jump: null | { from: Height; to: Height; done: number } },
  to: Height,
) {
  now.jump = { from: { x: now.x, z: now.z, y: now.y }, to, done: 0 }
}
