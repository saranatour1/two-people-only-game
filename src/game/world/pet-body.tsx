import { useFrame, useLoader } from '@react-three/fiber'
import { useDeferredValue, useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import {
  AnimationMixer,
  Box3,
  Euler,
  MathUtils,
  Mesh,
  Quaternion,
  SkinnedMesh,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from 'three'
import type {
  AnimationAction,
  Group,
  MeshStandardMaterial,
  Object3D,
} from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { findPetLook } from '../../../convex/lib/petLooks'
import type { PetLook } from '../../../convex/lib/petLooks'
import { WALKS, makeShade } from './footing'
import { growFur } from './fur'
import { castShadows, useModel } from './real'

const CLIPS = ['Idle', 'Walk', 'Sit', 'Eat'] as const
/**
 * `Ask` is begging for food or play. A body without it sits or stands. `Lie` is
 * no animation but standing with the legs folded, so every body can do it.
 */
export type Clip = (typeof CLIPS)[number] | 'Ask' | 'Lie'

/** How a pet moves right now. The body smooths height, turns and changes of clip. */
export type PetMotion = {
  x: number
  z: number
  /** Height above the floor. */
  y?: number
  /** The way it faces. */
  turn: number
  /** Metres a second. Anything above 0 walks. */
  speed: number
  /** What it does while it stands still: the first of these that it knows. */
  does: ReadonlyArray<Clip>
  /** What its tail says. */
  feels?: 'glad' | 'cross'
  /** Shakes its head at something. */
  refuses?: boolean
  /** Keeps its tail round itself, where there is no room for it. */
  snug?: boolean
  /** What it thinks of the hand that strokes it. */
  hand?: 'loves' | 'likes' | 'wary' | 'hates'
}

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
  /** How far back it sits in there, in metres, to be in the middle. */
  back?: number
  /** Small ones sleep on the bed and the sofa. */
  climbs: boolean
  head: string
  tail: ReadonlyArray<string>
  /** Turns of the tail, in radians: dogs wag, cats swish. */
  wag: number
  /** How fast the tail goes when it refuses something or is bored. */
  cross: number
  lie: Lie
}

type Lie = {
  /** From shoulder and hip down to the toes. `*` is L or R. */
  front: ReadonlyArray<string>
  hind: ReadonlyArray<string>
  /** Every bone of the tail, from the body on. */
  tail: ReadonlyArray<string>
  spine: string
  /** The bone the front legs hang on. */
  chest: string
  neck: string
  ears: ReadonlyArray<string>
  /** How far the body comes down until the belly rests, in metres, before `size`. */
  down: number
  /** How high the bones of legs and tail are when these rest, in metres. */
  thick: number
  /** How far the front bends to the side, in radians. */
  curl: number
  /** Which way the tail goes round: a half turn brings it to the front paws. */
  wrap: number
  /** How far neck and head come down. */
  nod: number
  /** Front paws folded under the chest, as cats do. */
  tucks?: boolean
  /** Legs so short that the elbow has to come forward for the paws to show. */
  short?: boolean
}
const EARS = ['ear*_01']
const HIND = ['rearLeg*_01', 'rearLwr*', 'rearHorselink*', 'rearFoot*']
const FRONT = ['frontUpr*', 'frontLwr*', 'frontHorselink*', 'frontFoot*']
const DOG_LIES = {
  front: FRONT,
  hind: HIND,
  tail: ['tail2', 'tail3', 'tail4', 'tail_04'],
  spine: 'spine2',
  chest: 'chest',
  neck: 'neck1',
  ears: EARS,
  thick: 0.035,
  curl: 0.12,
  wrap: 0.9,
  nod: 0.35,
}
const COON_LIES = {
  ...DOG_LIES,
  hind: ['rearUpr*', 'rearLwr*', 'rearHorselink*', 'rearFoot*'],
  tail: ['tail1', 'tail2', 'tail3', 'tail4', 'tail_05'],
  neck: 'neck2',
  thick: 0.03,
  curl: 0.4,
  wrap: 3,
  nod: 0.3,
  tucks: true,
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
  back: 0.14,
  climbs: false,
  head: 'head',
  tail: ['tail2', 'tail3', 'tail4'],
  wag: 0.24,
  cross: 0,
  lie: { ...DOG_LIES, down: 0.2 },
}
const COON: Body = {
  size: 0.9,
  speed: 1,
  stride: 0.41,
  reach: 0.52,
  top: 0.95,
  box: 1.15,
  back: 0.09,
  climbs: true,
  head: 'head',
  tail: ['tail1', 'tail2', 'tail3', 'tail4'],
  wag: 0.1,
  cross: 5,
  lie: { ...COON_LIES, down: 0.22 },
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
    lie: {
      front: ['Front_Upper_*', 'Front_Lower_*', 'Front_Paw_*'],
      hind: ['Hind_Upper_*', 'Hind_Lower_*', 'Hind_Meta_*', 'Hind_Paw_*'],
      tail: ['Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6'],
      spine: 'Spine2',
      chest: 'Chest',
      neck: 'Neck',
      ears: ['Ear_*'],
      down: 0.12,
      thick: 0.02,
      curl: 0.45,
      wrap: 3,
      nod: 0.3,
      tucks: true,
    },
  },
  'maine-coon': COON,
  sphynx: {
    ...COON,
    // Without fur, folded paws would vanish under it.
    lie: { ...COON_LIES, down: 0.24, tucks: false },
    size: 0.95,
    stride: 0.36,
    reach: 0.44,
    top: 0.8,
    box: 1,
  },
  'golden-retriever': RETRIEVER,
  'german-shepherd': {
    ...RETRIEVER,
    lie: { ...DOG_LIES, down: 0.25 },
    stride: 0.65,
    reach: 0.66,
    top: 1.15,
  },
  husky: {
    ...RETRIEVER,
    lie: { ...DOG_LIES, down: 0.26 },
    stride: 0.65,
    reach: 0.55,
    top: 1.1,
  },
  'mixed-breed': {
    ...RETRIEVER,
    lie: { ...DOG_LIES, down: 0.25 },
    size: 0.95,
    stride: 0.62,
    reach: 0.56,
  },
  labrador: {
    size: 1,
    speed: 1.1,
    stride: 0.38,
    reach: 0.62,
    top: 1.05,
    box: 1.65,
    back: 0.14,
    climbs: false,
    head: 'head',
    tail: ['tail1', 'tail2', 'tail4'],
    wag: 0.26,
    cross: 0,
    lie: {
      ...DOG_LIES,
      front: ['clavicle*', 'frontLwr*', 'frontHorselink*', 'frontToe*'],
      hind: ['rearUpr*', 'rearLwr*', 'rearHorselink*', 'rearToe*'],
      tail: ['tail1', 'tail2', 'tail4', 'tail_04'],
      // The only one whose ears have no bones.
      ears: [],
      down: 0.26,
    },
  },
  dachshund: {
    size: 1.05,
    speed: 0.7,
    stride: 0.17,
    reach: 0.44,
    top: 0.72,
    box: 1.15,
    back: 0.1,
    climbs: true,
    head: 'head',
    tail: ['tail1', 'tail2', 'tail3', 'tail4'],
    wag: 0.2,
    cross: 0,
    lie: {
      ...DOG_LIES,
      front: ['frontUpr*', 'frontLwr*', 'frontHorselink*', 'frontLeg*_05'],
      hind: ['rearLeg*_01', 'rearLwr*', 'rearHorselink*', 'rearLeg*_05'],
      tail: ['tail1', 'tail2', 'tail3', 'tail4', 'tail_10'],
      down: 0.085,
      thick: 0.02,
      short: true,
      curl: 0.4,
      wrap: 1.2,
    },
  },
}

/** What size a pet is and how it gets about. */
export const petTraits = (look: string) => BODIES[findPetLook(look).body]

const calmMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

const angles = new Euler()
const nudge = new Quaternion()
const swing = new Quaternion()
const upright = new Quaternion()
const from = new Vector3()
const to = new Vector3()
const start = new Vector3()

/**
 * Turns bones further than the animation did. The bones of each model point
 * their own way, so make this while it stands still: turns are in the pet's own
 * directions, with x to its left, y up and z ahead.
 */
function bender(body: Object3D) {
  const all = new Map<Object3D, Quaternion>()
  const find = (name: string) => {
    const bone = body.getObjectByName(name)!
    if (!all.has(bone)) all.set(bone, bone.quaternion.clone())
    return bone
  }
  return {
    /**
     * The mixer skips a bone that its clip holds still, so our own turns have to
     * come off before it runs, or they would add up.
     */
    before: () =>
      all.forEach((animated, bone) => bone.quaternion.copy(animated)),
    after: () =>
      all.forEach((animated, bone) => animated.copy(bone.quaternion)),
    turner: (name: string) => {
      const bone = find(name)
      const out = bone.parent!.getWorldQuaternion(new Quaternion())
      const back = out.clone().invert()
      return (x: number, y: number, z: number) => {
        bone.quaternion.premultiply(
          nudge
            .setFromEuler(angles.set(x, y, z))
            .premultiply(back)
            .multiply(out),
        )
      }
    },
    /**
     * Folds a leg or lays down a tail: each joint after the first comes down to
     * its height, as far as the bones reach, and leans `way` for the rest.
     */
    folder: (names: ReadonlyArray<string>) => {
      const bones = names.map(find)
      return (
        joints: ReadonlyArray<{ height: number; way: number }>,
        /** Where the surface is that it lies on, and the size of the pet. */
        ground: number,
        size: number,
        share: number,
      ) => {
        body.getWorldQuaternion(upright)
        for (const [index, { height, way }] of joints.entries()) {
          const bone = bones[index]
          bone.updateWorldMatrix(true, true)
          bone.getWorldPosition(start)
          bones[index + 1].getWorldPosition(from).sub(start)
          const length = from.length()
          const drop = MathUtils.clamp(
            ground + height * size - start.y,
            -length * 0.97,
            length * 0.97,
          )
          const flat = Math.sqrt(length ** 2 - drop ** 2)
          to.set(Math.sin(way) * flat, 0, Math.cos(way) * flat)
            .applyQuaternion(upright)
            .setY(drop)
          swing.setFromUnitVectors(from.normalize(), to.normalize())
          bone.parent!.getWorldQuaternion(nudge).invert()
          const goal = bone
            .getWorldQuaternion(new Quaternion())
            .premultiply(swing)
            .premultiply(nudge)
          bone.quaternion.slerp(goal, share)
        }
      }
    },
  }
}

const TOES_DOWN = 1.4
/** Which way a tail goes round when it has to stay close. See `wrap`. */
const SNUG = 3
const SIDES = [
  ['L', 1],
  ['R', -1],
] as const

/**
 * Lays a standing body down, by `share` of the way, and its tail by `round` of
 * the way. That one is also for a pet that sits.
 */
function layer(bend: ReturnType<typeof bender>, traits: Body) {
  const { lie, size } = traits
  const { thick, curl, wrap, nod, tucks, short } = lie
  // A dog has them on something, which is your legs.
  const paws = tucks || short ? thick : thick + 0.08
  const spine = bend.turner(lie.spine)
  const neck = bend.turner(lie.neck)
  const legs = SIDES.map(([side, out]) => ({
    out,
    front: bend.folder(lie.front.map((name) => name.replace('*', side))),
    hind: bend.folder(lie.hind.map((name) => name.replace('*', side))),
  }))
  // The cat has no bone in its toes, which would point up with the arm folded.
  const toes =
    lie.front.length < 4
      ? SIDES.map(([side]) => bend.turner(lie.front.at(-1)!.replace('*', side)))
      : []
  const tail = bend.folder(lie.tail)
  return (ground: number, share: number, round: number, snug: number) => {
    spine(0, curl * share, 0)
    neck((nod / 2) * share, (curl / 2) * share, 0)
    for (const { out, front, hind } of legs) {
      const ahead = curl
      front(
        [
          { height: paws, way: short ? ahead : ahead + Math.PI - out * 0.35 },
          {
            height: paws,
            way: ahead - out * (tucks && lie.front.length < 4 ? 0.55 : 0.12),
          },
          // Across, under the chest, or straight on.
          { height: paws * 0.9, way: ahead - out * (tucks ? 1.9 : 0.05) },
        ].slice(0, lie.front.length - 1),
        ground,
        size,
        share,
      )
      hind(
        [
          { height: thick * 2.2, way: out * 0.45 },
          { height: thick, way: Math.PI + out * 0.12 },
          { height: thick * 0.8, way: out * 0.15 },
        ].slice(0, lie.hind.length - 1),
        ground,
        size,
        share,
      )
    }
    for (const paw of toes) paw(TOES_DOWN * share, 0, 0)
    const parts = lie.tail.length - 1
    // Round the side that the front bends to.
    tail(
      Array.from({ length: parts }, (_, index) => ({
        height: thick,
        way:
          Math.PI -
          MathUtils.lerp(wrap, SNUG, snug) *
            Math.min(1, (index + 1) / (parts - 1)) ** 0.8,
      })),
      ground,
      size,
      round,
    )
  }
}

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
    body.updateMatrixWorld(true)
    const traits = BODIES[model]
    const bend = bender(body)
    return {
      body,
      fur,
      mixer,
      clips,
      bend,
      head: bend.turner(traits.head),
      tail: traits.tail.map(bend.turner),
      ears: traits.lie.ears.flatMap((name) =>
        SIDES.map(([side]) => bend.turner(name.replace('*', side))),
      ),
      layDown: layer(bend, traits),
    }
  }, [scene, animations, coat, model])
}

/**
 * Any pet from PET_LOOKS, in the flat or in town. It decides nothing itself:
 * `motion` is read on every frame and says where it is and what it does.
 */
export function PetBody({
  look,
  ...props
}: {
  look: string
  /** Gets the seconds since the last frame, and the clock. */
  motion: (seconds: number, time: number) => PetMotion
  /** How far the body is above what `children` stand on, such as a box. */
  lift?: number
  /** Gets the model, to find its bones, and null when it goes. */
  onBody?: (body: Object3D | null) => void
  children?: ReactNode
}) {
  // Keeps the last one in view until the next one has arrived.
  const shown = findPetLook(useDeferredValue(look))
  return <Body key={shown.id} {...props} look={shown.id} model={shown.body} />
}

function Body({
  look,
  model,
  motion,
  lift = 0,
  onBody,
  children,
}: {
  look: string
  model: PetLook['body']
  motion: (seconds: number, time: number) => PetMotion
  lift?: number
  onBody?: (body: Object3D | null) => void
  children?: ReactNode
}) {
  const traits = BODIES[model]
  const root = useRef<Group>(null)
  const { body, fur, mixer, clips, bend, head, tail, ears, layDown } = useBody(
    look,
    model,
  )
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
  const shade = useMemo(() => {
    const { x, z } = new Box3().setFromObject(body).getSize(new Vector3())
    const { size } = traits
    return makeShade(x * size * 1.7, z * size * 1.25)
  }, [body, traits])
  useEffect(() => shade.dispose, [shade])
  useEffect(() => {
    onBody?.(body)
    return () => onBody?.(null)
  }, [body, onBody])
  const looks = useRef({
    side: 0,
    lean: 0,
    nod: 0,
    ears: 0,
    lie: 0,
    snug: 0,
  })
  const isNew = useRef(true)

  useFrame(({ clock, camera }, delta) => {
    if (!root.current) return
    const step = Math.min(delta, 0.1)
    const calm = calmMotion()
    const time = calm ? 0 : clock.elapsedTime
    const { damp } = MathUtils
    const now = motion(step, time)
    const { x, z, y = 0, turn, speed } = now
    const walking = speed > 0

    const at = root.current.position
    if (isNew.current) {
      isNew.current = false
      at.y = y
      root.current.rotation.y = turn
    }
    at.set(x, damp(at.y, y, 9, step), z)
    shade.lie(at.y)
    // From across the room, half the layers look the same.
    const near = camera.position.distanceTo(at) < NEAR
    fur.forEach((layer, index) => (layer.visible = near || index % 2 === 1))
    const gap = MathUtils.euclideanModulo(
      turn - root.current.rotation.y + Math.PI,
      Math.PI * 2,
    )
    root.current.rotation.y += (gap - Math.PI) * Math.min(1, step * 8)

    const playing = walking
      ? 'Walk'
      : (now.does.find((name) => name === 'Lie' || name in clips) ?? 'Idle')
    const clip = playing === 'Lie' ? 'Idle' : playing
    for (const [name, action] of Object.entries(clips))
      action.setEffectiveWeight(
        damp(action.getEffectiveWeight(), name === clip ? 1 : 0, 7, step),
      )
    clips.Walk.timeScale =
      ((walking ? speed : traits.speed) * clips.Walk.getClip().duration) /
      (traits.stride * traits.size)
    bend.before()
    mixer.update(calm && !walking ? 0 : step)
    bend.after()

    const busy = walking || playing === 'Eat'
    const feels = walking ? undefined : now.hand
    const hates = feels === 'hates'
    const { current: was } = looks
    const soften = (key: keyof typeof was, goal: number, pace = 8) =>
      (was[key] = damp(was[key], goal, pace, step))
    const lie = soften('lie', playing === 'Lie' ? 1 : 0, 5)
    const snug = soften('snug', now.snug ? 1 : 0, 5)
    // Into the hand, or as far away from it as the neck goes.
    const side = soften(
      'side',
      now.refuses && !walking
        ? 0.5 + Math.sin(time * 5) * 0.25
        : hates
          ? -0.75
          : feels === 'loves'
            ? Math.sin(time * 1.6) * 0.22
            : busy
              ? 0
              : Math.sin(time * 0.6) * 0.35 * (1 - lie * 0.5),
    )
    const lean = soften(
      'lean',
      feels === 'loves' ? 0.42 : feels === 'likes' ? 0.14 : 0,
    )
    const nod = soften(
      'nod',
      feels === 'loves' ? -0.32 : hates ? 0.3 : traits.lie.nod * 0.5 * lie,
    )
    const flat = soften(
      'ears',
      hates || now.feels === 'cross' ? 1 : feels === 'wary' ? 0.55 : 0,
      12,
    )
    body.position.y = lift - traits.lie.down * traits.size * lie
    const round = Math.max(lie, snug)
    if (round > 0.001) {
      root.current.updateWorldMatrix(true, true)
      layDown(at.y + lift, lie, round, snug)
    }
    head(nod, side, lean)
    for (const [index, ear] of ears.entries())
      ear(-0.75 * flat, 0, (index % 2 ? 1 : -1) * -0.5 * flat)
    // A cat swishes when it is cross, and before that. A dog holds still.
    const swishes = traits.cross > 0 && (hates || feels === 'wary')
    const wag = swishes
      ? 9
      : now.feels === 'glad'
        ? traits.cross > 0
          ? 2
          : 13
        : now.feels === 'cross'
          ? traits.cross
          : walking
            ? 6
            : lie > 0.5
              ? 0.8
              : 3
    const width = traits.wag * (swishes ? 2.4 : 1 - round * 0.4)
    for (const [part, turn] of tail.entries())
      turn(0, Math.sin(time * wag - part * 0.5) * width, 0)
  })

  return (
    <group ref={root} userData={WALKS}>
      <primitive object={shade.mesh} />
      {children}
      <primitive object={body} scale={traits.size} position-y={lift} />
    </group>
  )
}
