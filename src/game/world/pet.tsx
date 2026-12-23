import { useDeferredValue, useEffect, useState } from 'react'
import { MathUtils } from 'three'
import { findPetLook } from '../../../convex/lib/petLooks'
import { OpenBox } from './items'
import { FLAT } from './levels'
import type { Mood } from './mood'
import { PetBody, petTraits } from './pet-body'
import type { Clip, PetMotion } from './pet-body'
import type { Seat } from './seats'
import { catSpot } from './walker'

type Scene = { x: number; z: number; y?: number; turn: number }

const ON_RUG = { x: FLAT.rug.x, z: FLAT.rug.z, turn: 0.6 }

/** Where it goes for each mood. Eating and begging happen beside the bowl. */
function sceneFor(mood: Exclude<Mood, 'content'>, reach: number): Scene {
  switch (mood) {
    case 'loved':
    case 'ate':
      return { x: FLAT.bowl.x - reach, z: -2.2, turn: Math.PI / 2 }
    case 'hungry':
      return { x: FLAT.bowl.x - reach, z: -2.2, turn: 0.4 }
    case 'refused':
      return { x: 5, z: -0.2, turn: -0.9 }
    case 'bored':
      return { x: 4.6, z: 0.4, turn: 0.4 }
    case 'played':
    case 'box':
      return ON_RUG
  }
}

/** Places a content pet likes. It changes its mind twice a minute. */
const FLOOR: ReadonlyArray<Scene> = [
  { x: 4.4, z: 2.2, turn: 0.6 },
  { x: -5, z: 0.6, turn: 1.2 },
  { x: -0.6, z: 0.6, turn: 0.4 },
  { x: -4.6, z: -2.2, turn: 0.9 },
]
const FURNITURE: ReadonlyArray<Scene> = [
  { x: -5.7, z: -3.2, y: 0.68, turn: 0.9 },
  { x: 1.05, z: 2.75, y: 0.5, turn: 1.3 },
]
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
  petted: boolean
  /** Seats with somebody on them. */
  people?: ReadonlyArray<Seat>
  /** Sits here instead of living its life, while you choose. */
  at?: Scene
}) {
  // Keeps the last one in view until the next one has arrived.
  const look = useDeferredValue(props.look)
  // Another body is another pet, which starts from the carrier again.
  return <Living key={findPetLook(look).body} {...props} look={look} />
}

function Living({
  look,
  mood,
  petted,
  people = [],
  at: waiting,
}: {
  look: string
  mood: Mood
  petted: boolean
  people?: ReadonlyArray<Seat>
  at?: Scene
}) {
  const traits = petTraits(look)
  const resting = useFavourite(traits.climbs, people)
  const scene =
    waiting ?? (mood === 'content' ? resting : sceneFor(mood, traits.reach))
  const [now] = useState(() => {
    const { x, z } = waiting ?? FLAT.carrier
    return { x, z, y: 0 }
  })

  const motion = (seconds: number, time: number): PetMotion => {
    const dx = scene.x - now.x
    const dz = scene.z - now.z
    const distance = Math.hypot(dx, dz)
    const walking = distance > 0.04
    if (walking) {
      const stride = Math.min(distance, traits.speed * seconds)
      now.x += (dx / distance) * stride
      now.z += (dz / distance) * stride
    }
    const rest = distance < 0.9 ? (scene.y ?? 0) : 0
    const hop = mood === 'played' ? Math.abs(Math.sin(time * 6)) * 0.16 : 0
    // The same smoothing as the body's, for the bubble above it.
    now.y = MathUtils.damp(now.y, rest + hop, 9, seconds)
    Object.assign(catSpot, now, { top: traits.top })
    return {
      x: now.x,
      z: now.z,
      y: rest + hop,
      turn: walking ? Math.atan2(dx, dz) : scene.turn,
      speed: walking ? traits.speed : 0,
      does: pose(mood),
      feels:
        petted || mood === 'loved' || mood === 'played'
          ? 'glad'
          : mood === 'refused' || mood === 'bored'
            ? 'cross'
            : undefined,
      refuses: mood === 'refused',
      petted,
    }
  }

  return (
    <PetBody
      look={look}
      motion={motion}
      // On the crumpled paper at the bottom of the box.
      lift={mood === 'box' ? 0.2 * traits.box : 0}
    >
      {mood === 'box' && (
        <group scale={traits.box}>
          <OpenBox />
        </group>
      )}
    </PetBody>
  )
}
