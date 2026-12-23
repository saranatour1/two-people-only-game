import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentType } from 'react'
import { AnimationMixer, Euler, MathUtils, Quaternion } from 'three'
import type { AnimationAction, Bone, Group } from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { House } from '../types'
import {
  BowlIcon,
  BoxIcon,
  CheckIcon,
  CrossIcon,
  HeartIcon,
  PlayIcon,
} from '../ui/icons'
import { FLAT } from './levels'
import { growFur } from './fur'
import { OpenBox } from './items'
import { castShadows, useModel } from './real'
import { catSpot } from './walker'

export type Mood =
  | 'loved'
  | 'ate'
  | 'refused'
  | 'played'
  | 'box'
  | 'hungry'
  | 'bored'
  | 'content'

type Scene = {
  x: number
  z: number
  /** Height, for cats on beds. */
  y?: number
  turn: number
}
/** What the picture in the bubble shows, and what it means in words. */
type Thought = { means: string; Icon: ComponentType<{ className?: string }> }

const BESIDE_BOWL = { x: FLAT.bowl.x - 0.55, z: -2.2, turn: Math.PI / 2 }
const ON_RUG = { x: FLAT.rug.x, z: FLAT.rug.z, turn: 0.6 }

const SCENES: Record<Exclude<Mood, 'content'>, Scene & Thought> = {
  loved: { ...BESIDE_BOWL, means: 'loves it', Icon: HeartIcon },
  ate: { ...BESIDE_BOWL, means: 'will eat it', Icon: CheckIcon },
  refused: { x: 5, z: -0.2, turn: -0.9, means: 'refuses it', Icon: CrossIcon },
  played: { ...ON_RUG, means: 'loves this toy', Icon: HeartIcon },
  box: { ...ON_RUG, means: 'loves the box', Icon: BoxIcon },
  hungry: { ...BESIDE_BOWL, turn: 0.4, means: 'is hungry', Icon: BowlIcon },
  bored: { x: 4.6, z: 0.4, turn: 0.4, means: 'is bored', Icon: PlayIcon },
}

/** Places a content cat likes. It changes its mind twice a minute. */
const FAVOURITES: ReadonlyArray<Scene> = [
  { x: 4.4, z: 2.6, turn: 0.6 },
  { x: -5.2, z: 0.6, turn: 1.2 },
  { x: -5.7, z: -3.2, y: 0.68, turn: 0.9 },
  { x: -0.6, z: 0.6, turn: 0.4 },
  { x: 1.05, z: 2.75, y: 0.5, turn: 1.3 },
]
const MIND_CHANGES_MS = 30_000
// From the clock rather than at random, so both players see the same cat.
const favourite = () =>
  FAVOURITES[Math.floor(Date.now() / MIND_CHANGES_MS) % FAVOURITES.length]

function useFavourite() {
  const [place, setPlace] = useState(favourite)
  useEffect(() => {
    const timer = setInterval(() => setPlace(favourite()), 1_000)
    return () => clearInterval(timer)
  }, [])
  return place
}

const START: [number, number, number] = [FLAT.carrier.x, 0, FLAT.carrier.z]
const WALK_SPEED = 1.1
// A touch larger than life, so you can read its mood from across the room.
const SIZE = 1.35
// How far one walk cycle of the model carries it, in metres.
const STRIDE = 0.32
/** How close the camera must be, in metres, to see every layer of fur. */
const NEAR = 4.5

const CLIPS = ['Idle', 'Walk', 'Sit', 'Eat', 'Ask'] as const
type Clip = (typeof CLIPS)[number]

const REACTION_MS = 7_000
const calmMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function useMood({
  lastReaction,
  hungry,
  bored,
}: Pick<House, 'lastReaction'> & { hungry: boolean; bored: boolean }): Mood {
  // Only reactions that happen while we are watching get acted out.
  const [seenAt] = useState(lastReaction?.at)
  const [finishedAt, setFinishedAt] = useState(lastReaction?.at)
  const at = lastReaction?.at
  useEffect(() => {
    if (at === undefined || at === seenAt) return
    const timer = setTimeout(() => setFinishedAt(at), REACTION_MS)
    return () => clearTimeout(timer)
  }, [at, seenAt])

  if (lastReaction && lastReaction.at !== finishedAt) return lastReaction.kind
  if (hungry) return 'hungry'
  if (bored) return 'bored'
  // Once in a box, a cat stays in the box.
  return lastReaction?.kind === 'box' ? 'box' : 'content'
}

/** The picture over the cat's head, and what it means in words. */
export function thought(mood: Mood, petted: boolean) {
  if (petted) return { means: 'purrs', Icon: HeartIcon }
  return mood === 'content' ? null : SCENES[mood]
}

/** What the body does once it has arrived. */
function pose(mood: Mood): Clip {
  if (mood === 'hungry' || mood === 'bored') return 'Ask'
  if (mood === 'ate' || mood === 'loved') return 'Eat'
  if (mood === 'content' || mood === 'box') return 'Sit'
  return 'Idle'
}

const nudge = new Quaternion()
const angles = new Euler()
/** Turns a bone a little further than the animation did. */
function bend(bone: Bone, x: number, y = 0, z = 0) {
  bone.quaternion.premultiply(nudge.setFromEuler(angles.set(x, y, z)))
}

function useCat() {
  const { scene, animations } = useModel('cat')
  return useMemo(() => {
    const body = castShadows(clone(scene))
    const fur = growFur(body)
    const mixer = new AnimationMixer(body)
    const clips = Object.fromEntries(
      CLIPS.map((name) => {
        const clip = animations.find((one) => one.name === name)!
        const action: AnimationAction = mixer.clipAction(clip).play()
        action.setEffectiveWeight(name === 'Sit' ? 1 : 0)
        return [name, action]
      }),
    ) as Record<Clip, AnimationAction>
    const bone = (name: string) => body.getObjectByName(name) as Bone
    return {
      body,
      fur,
      mixer,
      clips,
      head: bone('Head'),
      tail: [2, 3, 4, 5].map((part) => bone(`Tail${part}`)),
    }
  }, [scene, animations])
}

export function Cat({ mood, petted }: { mood: Mood; petted: boolean }) {
  const resting = useFavourite()
  const scene = mood === 'content' ? resting : SCENES[mood]
  const root = useRef<Group>(null)
  const { body, fur, mixer, clips, head, tail } = useCat()
  const nod = useRef({ side: 0, lean: 0 })

  useFrame(({ clock, camera }, delta) => {
    if (!root.current) return
    const step = Math.min(delta, 0.1)
    const time = calmMotion() ? 0 : clock.elapsedTime
    const { damp } = MathUtils

    const at = root.current.position
    const dx = scene.x - at.x
    const dz = scene.z - at.z
    const distance = Math.hypot(dx, dz)
    const walking = distance > 0.04
    if (walking) {
      const stride = Math.min(distance, WALK_SPEED * step)
      at.x += (dx / distance) * stride
      at.z += (dz / distance) * stride
    }
    // From across the room, half the layers look the same.
    const near = camera.position.distanceTo(at) < NEAR
    fur.forEach((layer, index) => (layer.visible = near || index % 2 === 1))
    catSpot.x = at.x
    catSpot.z = at.z
    catSpot.y = at.y
    const facing = walking ? Math.atan2(dx, dz) : scene.turn
    const gap = MathUtils.euclideanModulo(
      facing - root.current.rotation.y + Math.PI,
      Math.PI * 2,
    )
    root.current.rotation.y += (gap - Math.PI) * Math.min(1, step * 8)
    const rest = distance < 0.9 ? (scene.y ?? 0) : 0
    const hop = mood === 'played' ? Math.abs(Math.sin(time * 6)) * 0.2 : 0
    at.y = damp(at.y, rest + hop, 9, step)

    const playing = walking ? 'Walk' : pose(mood)
    for (const [name, action] of Object.entries(clips))
      action.setEffectiveWeight(
        damp(action.getEffectiveWeight(), name === playing ? 1 : 0, 9, step),
      )
    clips.Walk.timeScale =
      (WALK_SPEED * clips.Walk.getClip().duration) / (STRIDE * SIZE)
    mixer.update(calmMotion() && !walking ? 0 : step)

    const looks = nod.current
    looks.side = damp(
      looks.side,
      mood === 'refused'
        ? 0.6 + Math.sin(time * 5) * 0.25
        : walking || playing === 'Eat'
          ? 0
          : Math.sin(time * 0.6) * 0.3,
      8,
      step,
    )
    looks.lean = damp(looks.lean, petted ? 0.3 : 0, 8, step)
    bend(head, 0, looks.side, looks.lean)
    const swish = mood === 'refused' || mood === 'bored' ? 5 : 1.4
    tail.forEach((bone, part) =>
      bend(bone, 0, 0, Math.sin(time * swish - part * 0.6) * 0.14),
    )
  })

  return (
    <group ref={root} position={START}>
      {mood === 'box' && <OpenBox />}
      <primitive
        object={body}
        scale={SIZE}
        // On the crumpled paper at the bottom of the box.
        position-y={mood === 'box' ? 0.2 : 0}
      />
    </group>
  )
}
