import { useFrame, useLoader } from '@react-three/fiber'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import {
  AnimationMixer,
  Euler,
  MathUtils,
  Mesh,
  Quaternion,
  SkinnedMesh,
  SRGBColorSpace,
  TextureLoader,
} from 'three'
import type { AnimationAction, Bone, Group, MeshStandardMaterial } from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { findPetLook } from '../../../convex/lib/petLooks'
import type { PetLook } from '../../../convex/lib/petLooks'
import { growFur } from './fur'
import { OpenBox } from './items'
import { FLAT } from './levels'
import type { Mood } from './mood'
import { castShadows, useModel } from './real'
import { catSpot } from './walker'

const CLIPS = ['Idle', 'Walk', 'Sit', 'Eat'] as const
/** `Ask` is begging for food or play. A body without it sits or stands. */
type Clip = (typeof CLIPS)[number] | 'Ask'
type Scene = { x: number; z: number; y?: number; turn: number }

type Body = {
  size: number
  /** Metres a second. Short legs take more steps, but not that many more. */
  speed: number
  /** How far one walk cycle carries it, in metres, before `size`. */
  stride: number
  /** From its middle to the food in front of its nose. */
  reach: number
  /** Height of the bubble above the floor. */
  top: number
  /** Its cardboard box, against the size a cat needs. */
  box: number
  /** Small ones sleep on the bed and the sofa. */
  climbs: boolean
  head: string
  tail: ReadonlyArray<string>
  /** Turns of the tail, in radians: dogs wag, cats swish. */
  wag: number
  /** How fast the tail goes when it refuses something or is bored. */
  cross: number
}

/** How close the camera must be, in metres, to see every layer of fur. */
const NEAR = 4.5

const RETRIEVER: Body = {
  size: 1,
  speed: 1.2,
  stride: 0.59,
  reach: 0.62,
  top: 1.05,
  box: 1.65,
  climbs: false,
  head: 'head',
  tail: ['tail2', 'tail3', 'tail4'],
  wag: 0.24,
  cross: 0,
}
const COON: Body = {
  size: 0.9,
  speed: 1,
  stride: 0.41,
  reach: 0.52,
  top: 0.95,
  box: 1.3,
  climbs: true,
  head: 'head',
  tail: ['tail1', 'tail2', 'tail3', 'tail4'],
  wag: 0.1,
  cross: 5,
}
const BODIES: Record<PetLook['body'], Body> = {
  cat: {
    // A touch larger than life, so you can read its mood from across the room.
    size: 1.35,
    speed: 1.1,
    stride: 0.32,
    reach: 0.55,
    top: 0.85,
    box: 1,
    climbs: true,
    head: 'Head',
    tail: ['Tail2', 'Tail3', 'Tail4', 'Tail5'],
    wag: 0.14,
    cross: 5,
  },
  'maine-coon': COON,
  sphynx: {
    ...COON,
    size: 0.95,
    stride: 0.36,
    reach: 0.44,
    top: 0.8,
    box: 1.1,
  },
  'golden-retriever': RETRIEVER,
  'german-shepherd': { ...RETRIEVER, stride: 0.65, reach: 0.66, top: 1.15 },
  husky: { ...RETRIEVER, stride: 0.65, reach: 0.55, top: 1.1 },
  'mixed-breed': { ...RETRIEVER, size: 0.95, stride: 0.62, reach: 0.56 },
  labrador: {
    size: 1,
    speed: 1.1,
    stride: 0.38,
    reach: 0.62,
    top: 1.05,
    box: 1.65,
    climbs: false,
    head: 'head',
    tail: ['tail1', 'tail2', 'tail4'],
    wag: 0.26,
    cross: 0,
  },
  dachshund: {
    size: 1.05,
    speed: 0.7,
    stride: 0.17,
    reach: 0.44,
    top: 0.72,
    box: 1.15,
    climbs: true,
    head: 'head',
    tail: ['tail1', 'tail2', 'tail3', 'tail4'],
    wag: 0.2,
    cross: 0,
  },
}

const ON_RUG = { x: FLAT.rug.x, z: FLAT.rug.z, turn: 0.6 }

/** Where it goes for each mood. Eating and begging happen beside the bowl. */
function sceneFor(mood: Exclude<Mood, 'content'>, { reach }: Body): Scene {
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

function useFavourite(climbs: boolean) {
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
  return places[turn % places.length]
}

/** What the body does once it has arrived. */
function pose(mood: Mood, asks: boolean): Clip {
  if (asks && (mood === 'hungry' || mood === 'bored')) return 'Ask'
  if (mood === 'ate' || mood === 'loved') return 'Eat'
  if (mood === 'content' || mood === 'box' || mood === 'hungry') return 'Sit'
  return 'Idle'
}

const calmMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

const angles = new Euler()
const nudge = new Quaternion()

function useBody(id: string, model: PetLook['body']) {
  const { scene, animations } = useModel(model)
  const coat = useLoader(TextureLoader, `/coats/${id}.webp`)
  return useMemo(() => {
    coat.flipY = false
    coat.colorSpace = SRGBColorSpace
    coat.anisotropy = 8
    const body = castShadows(clone(scene))
    body.traverse((part) => {
      if (!(part instanceof Mesh)) return
      // Its box is measured standing still, not walking or sitting.
      part.frustumCulled = false
      if ((part.material as MeshStandardMaterial).name === 'Whisker') return
      const material = (part.material as MeshStandardMaterial).clone()
      material.map = coat
      part.material = material
    })
    // Only a body that says how its hair lies gets fur.
    const fur = growFur(body)
    const mixer = new AnimationMixer(body)
    const clips = Object.fromEntries(
      animations.map((clip) => {
        const action = mixer.clipAction(clip).play()
        action.setEffectiveWeight(clip.name === 'Sit' ? 1 : 0)
        return [clip.name, action]
      }),
    ) as Record<(typeof CLIPS)[number], AnimationAction>
    // Turns a bone further than the animation did, in the pet's own directions:
    // the bones of each model point their own way, so look while it stands still.
    body.updateMatrixWorld(true)
    const bender = (name: string) => {
      const bone = body.getObjectByName(name) as Bone
      const out = bone.parent!.getWorldQuaternion(new Quaternion())
      const back = out.clone().invert()
      const animated = bone.quaternion.clone()
      // The mixer skips a bone that its clip holds still, so take our own turn
      // off again before it runs. Otherwise the turns add up.
      const reset = () => bone.quaternion.copy(animated)
      const turn = (x: number, y: number, z: number) => {
        animated.copy(bone.quaternion)
        bone.quaternion.premultiply(
          nudge
            .setFromEuler(angles.set(x, y, z))
            .premultiply(back)
            .multiply(out),
        )
      }
      return { reset, turn }
    }
    return {
      body,
      fur,
      mixer,
      clips,
      head: bender(BODIES[model].head),
      tail: BODIES[model].tail.map(bender),
    }
  }, [scene, animations, coat, model])
}

/** Any pet from PET_LOOKS, doing what its mood tells it to. */
export function Pet(props: {
  look: string
  mood: Mood
  petted: boolean
  /** Sits here instead of living its life, while you choose. */
  at?: Scene
}) {
  // Keeps the last one in view until the next one has arrived.
  const look = findPetLook(useDeferredValue(props.look))
  return <Living key={look.id} {...props} look={look.id} model={look.body} />
}

function Living({
  look,
  model,
  mood,
  petted,
  at: waiting,
}: {
  look: string
  model: PetLook['body']
  mood: Mood
  petted: boolean
  at?: Scene
}) {
  const traits = BODIES[model]
  const resting = useFavourite(traits.climbs)
  const scene =
    waiting ?? (mood === 'content' ? resting : sceneFor(mood, traits))
  const root = useRef<Group>(null)
  const { body, fur, mixer, clips, head, tail } = useBody(look, model)
  useEffect(
    () => () =>
      body.traverse((part) => {
        if (!(part instanceof SkinnedMesh)) return
        part.geometry.dispose()
        part.skeleton.dispose()
        const material = part.material as MeshStandardMaterial
        material.map?.dispose()
        material.dispose()
      }),
    [body],
  )
  const looks = useRef({ side: 0, lean: 0 })
  const [start] = useState(waiting ?? FLAT.carrier)

  useFrame(({ clock, camera }, delta) => {
    if (!root.current) return
    const step = Math.min(delta, 0.1)
    const calm = calmMotion()
    const time = calm ? 0 : clock.elapsedTime
    const { damp } = MathUtils

    const at = root.current.position
    const dx = scene.x - at.x
    const dz = scene.z - at.z
    const distance = Math.hypot(dx, dz)
    const walking = distance > 0.04
    if (walking) {
      const stride = Math.min(distance, traits.speed * step)
      at.x += (dx / distance) * stride
      at.z += (dz / distance) * stride
    }
    // From across the room, half the layers look the same.
    const near = camera.position.distanceTo(at) < NEAR
    fur.forEach((layer, index) => (layer.visible = near || index % 2 === 1))
    Object.assign(catSpot, { x: at.x, y: at.y, z: at.z, top: traits.top })
    const facing = walking ? Math.atan2(dx, dz) : scene.turn
    const gap = MathUtils.euclideanModulo(
      facing - root.current.rotation.y + Math.PI,
      Math.PI * 2,
    )
    root.current.rotation.y += (gap - Math.PI) * Math.min(1, step * 8)
    const rest = distance < 0.9 ? (scene.y ?? 0) : 0
    const hop = mood === 'played' ? Math.abs(Math.sin(time * 6)) * 0.16 : 0
    at.y = damp(at.y, rest + hop, 9, step)

    const playing = walking ? 'Walk' : pose(mood, 'Ask' in clips)
    for (const [name, action] of Object.entries(clips))
      action.setEffectiveWeight(
        damp(action.getEffectiveWeight(), name === playing ? 1 : 0, 7, step),
      )
    clips.Walk.timeScale =
      (traits.speed * clips.Walk.getClip().duration) /
      (traits.stride * traits.size)
    for (const bone of [head, ...tail]) bone.reset()
    mixer.update(calm && !walking ? 0 : step)

    const now = looks.current
    const refusing = mood === 'refused' && !walking
    const busy = walking || playing === 'Eat'
    now.side = damp(
      now.side,
      refusing
        ? 0.5 + Math.sin(time * 5) * 0.25
        : busy
          ? 0
          : Math.sin(time * 0.6) * 0.35,
      8,
      step,
    )
    now.lean = damp(now.lean, petted ? 0.3 : 0, 8, step)
    head.turn(0, now.side, now.lean)
    const glad = petted || mood === 'loved' || mood === 'played'
    // A cat swishes when it is cross. A dog holds still.
    const cross = mood === 'refused' || mood === 'bored'
    const wag = glad ? 13 : cross ? traits.cross : walking ? 6 : 3
    for (const [part, bone] of tail.entries())
      bone.turn(0, Math.sin(time * wag - part * 0.5) * traits.wag, 0)
  })

  return (
    <group
      ref={root}
      position={[start.x, 0, start.z]}
      rotation-y={waiting?.turn ?? 0}
    >
      {mood === 'box' && (
        <group scale={traits.box}>
          <OpenBox />
        </group>
      )}
      <primitive
        object={body}
        scale={traits.size}
        // On the crumpled paper at the bottom of the box.
        position-y={mood === 'box' ? 0.2 * traits.box : 0}
      />
    </group>
  )
}
