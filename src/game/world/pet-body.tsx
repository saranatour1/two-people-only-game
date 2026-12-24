import { asset } from '~/assets'
import { useFrame, useLoader } from '@react-three/fiber'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  AnimationMixer,
  BufferAttribute,
  Box3,
  Euler,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  SkinnedMesh,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three'
import type { AnimationAction, Group } from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { CoatLoader } from './pictures'
import { findPetLook } from '../../../convex/lib/petLooks'
import type { PetLook } from '../../../convex/lib/petLooks'
import { feelCoat, feelHands, makeCoat } from './coat'
import { LICKS_PER_SECOND } from '../features/treats/tube'
import { FACES, findEyes } from './pet-face'
import { hasGone, isAt } from './bodies'
import { WALKS, makeShade } from './footing'
import { petRadius } from './pet-places'
import { growFur } from './fur'
import { fitSoak, forget, workOn } from './soak'
import type { Work } from './soak'
import { growSuds } from './suds'
import { castShadows, useModel } from './real'
import type { Touch } from './touch'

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
  /** The hands themselves, to lean into or away from. */
  hands?: ReadonlyArray<Touch>
  /** How wet its coat is, from 0 to 1. */
  wet?: number
  /** The same for shampoo. */
  soap?: number
  /** What the hands do to its coat, and how high the water stands, in metres. */
  works?: ReadonlyArray<{ hand: Touch; work: Work }>
  water?: number
  /** Makes itself small, from 0 to 1. */
  ducks?: number
  /** Has its front paws up on the edge, on its way out, from 0 to 1. */
  leaves?: number
  /** Gallops instead of walking. */
  races?: boolean
  /** Opens its mouth, from 0 to 1. */
  cries?: number
  /**
   * Licks at what is in front of its mouth, from 0 to 1. At 0 it still looks at
   * it. Leave it out when there is nothing.
   */
  licks?: number
  /** Lifts a front paw to whoever is in front of it, from 0 to 1. */
  paw?: number
  /** Shakes the water off, or trembles, from 0 to 1. */
  shakes?: number
  trembles?: number
  /** Somebody calls it from there: a way like `turn`. */
  listens?: number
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
  /** Sitting, its mouth disappears in its own collar. */
  stands?: boolean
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

/** From the chest bone to the middle of the ribs, in metres. */
const CHEST_TO_RIBS_M = new Vector3(0, -0.03, -0.1)
/** How far the lids of a cat are down while it is awake, or it would stare. */
const CALM_CAT_LIDS = 0.47
/** How far they go out, in metres, and how many breaths a second. */
const PET_BREATHING = { deep: 0.0035, calm: 0.42, busy: 1.1 }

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
  stands: true,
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
    stands: false,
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
const SNUG_TAIL_TURN = 3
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
          MathUtils.lerp(wrap, SNUG_TAIL_TURN, snug) *
            Math.min(1, (index + 1) / (parts - 1)) ** 0.8,
      })),
      ground,
      size,
      round,
    )
  }
}

/** How far around a hand the body gives way to it, in metres. */
const GIVES_WAY_WITHIN_M = 0.3
/** A gallop: bounds a second, and how far legs and back swing, in radians. */
const GALLOP = { every: 0.36, legs: 0.85, knees: 0.95, back: 0.24 }
/** Meanwhile the neck is low, the face looks ahead, and the tail flies behind. */
const GALLOP_POSTURE = { neck: 0.62, head: -0.42, tail: 0.1 }
/** How far it comes down when it ducks, of the way to its belly, and its legs. */
const DUCKING = { down: 0.24, legs: 0.62 }
/** Up on its hind legs with the front paws on an edge, in radians. */
const REARING = { back: 0.66, reach: 0.95, paddle: 0.16, neck: 0.3 }
/** Giving paw: how far that leg goes up and bends, and the body leans over. */
const GIVING_PAW = { up: 1.3, bends: 0.25, leans: 0.07 }
/** How far its head goes round to whoever calls, and its ears forward. */
const LISTENING = { side: 1.05, ears: 0.22 }
/** How often a wet pet shakes from side to side in a second, times 2 pi. */
const SHAKING_SPEED = 34

/** Everything that a pet does with its body on top of its animations. */
function reactor(
  bend: ReturnType<typeof bender>,
  body: Object3D,
  traits: Body,
) {
  const { lie } = traits
  const limb = (names: ReadonlyArray<string>, side: string) =>
    names.slice(0, 2).map((name) => bend.turner(name.replace('*', side)))
  const legs = SIDES.map(([side, out]) => ({
    out,
    front: limb(lie.front, side),
    hind: limb(lie.hind, side),
  }))
  const spine = bend.turner(lie.spine)
  const neck = bend.turner(lie.neck)
  // Some models have a mouth that opens.
  const jaw = body.getObjectByName('jaw') ? bend.turner('jaw') : null
  const tail = lie.tail.slice(0, 3).map(bend.turner)
  const [root, , end] = lie.tail.map((name) => body.getObjectByName(name))
  const [from, to] = [new Vector3(), new Vector3()]
  /** How far its tail points up while it stands, in radians. */
  let points = 0
  return {
    /** Call it as long as the pet does not run. */
    stands() {
      if (!root || !end) return
      from.setFromMatrixPosition(root.matrixWorld)
      to.setFromMatrixPosition(end.matrixWorld).sub(from)
      points = Math.atan2(to.y, Math.hypot(to.x, to.z))
    },
    gallop(time: number, share: number) {
      const beat = (time / GALLOP.every) * Math.PI * 2
      // Round while the legs are together under it, and long when they reach.
      const back = -Math.sin(beat)
      spine(back * GALLOP.back * share, 0, 0)
      for (const { out, front, hind } of legs) {
        // The two of a pair land one just after the other.
        const lead = out * 0.35
        const ahead = Math.sin(beat + lead)
        const behind = Math.sin(beat + Math.PI + lead)
        front[0](-ahead * GALLOP.legs * share, 0, 0)
        front[1](
          Math.max(0, Math.cos(beat + lead)) * GALLOP.knees * share,
          0,
          0,
        )
        // Far forward, but less far back, which would pull its belly out.
        hind[0](-Math.max(behind, behind * 0.5) * GALLOP.legs * share, 0, 0)
        hind[1](
          -Math.max(0, Math.cos(beat + Math.PI + lead)) * GALLOP.knees * share,
          0,
          0,
        )
      }
      neck((GALLOP_POSTURE.neck - back * GALLOP.back * 0.6) * share, 0, 0)
      tail[0]((GALLOP_POSTURE.tail - points) * share, 0, 0)
    },
    /** Loose skin on a body that stands: it goes from the neck to the tail. */
    shake(time: number, share: number) {
      const at = (late: number) => Math.sin(time * SHAKING_SPEED - late) * share
      neck(0, 0, at(0.7) * 0.2)
      spine(0, 0, at(1.5) * 0.16)
      for (const [index, turn] of tail.entries())
        turn(0, at(2.6 + index * 0.5) * 0.22, 0)
    },
    cry(share: number) {
      neck(-0.25 * share, 0, 0)
      jaw?.(0.45 * share, 0, 0)
    },
    /** Its legs bend and its neck goes in: it would rather be smaller. */
    duck(share: number) {
      const bend = DUCKING.legs * share
      for (const { front, hind } of legs) {
        front[0](bend, 0, 0)
        front[1](-bend * 1.7, 0, 0)
        hind[0](-bend, 0, 0)
        hind[1](bend * 1.7, 0, 0)
      }
      neck(0.22 * share, 0, 0)
    },
    /** Stands on its hind legs and looks for a hold with the front ones. */
    rear(time: number, share: number) {
      for (const { out, front, hind } of legs) {
        const paddle = Math.sin(time * 7 + out * 1.3) * REARING.paddle
        front[0]((-REARING.reach + paddle) * share, 0, 0)
        front[1]((0.35 - paddle) * share, 0, 0)
        hind[0](REARING.back * 0.9 * share, 0, 0)
      }
      neck(REARING.neck * share, 0, 0)
    },
    /** The left one, across from somebody's right hand. */
    givePaw(share: number) {
      const { front } = legs[0]
      front[0](-GIVING_PAW.up * share, 0, 0)
      front[1](GIVING_PAW.bends * share, 0, 0)
      spine(0, 0, GIVING_PAW.leans * share)
    },
    /** Its neck goes out to what somebody holds in front of it. */
    reach: (share: number) => neck(HOLD_UP.neck * share, 0, 0),
    arch: (share: number) => spine(0.16 * share, 0, 0),
    /** Straight up, with a hook at the end: a cat that is pleased. */
    raiseTail(share: number) {
      for (const [index, turn] of tail.entries())
        turn([0.75, 0.35, 0.15][index] * share, 0, 0)
    },
    /** The leg that joins in when you find the right place. */
    kick: (time: number, share: number) =>
      legs[0].hind[0](-(0.3 + Math.sin(time * 38) * 0.22) * share, 0, 0),
  }
}

const HOLD_UP = { neck: 0.1, head: -0.08 }
/** What a tongue does: how long and wide it is, how far it bends, in metres. */
const TONGUE_SHAPES = {
  cat: {
    long: 0.038,
    wide: 0.0095,
    thick: 0.0028,
    nods: 0.055,
    below: 1.55,
    back: 0.9,
  },
  dog: {
    long: 0.075,
    wide: 0.0185,
    thick: 0.005,
    nods: 0.085,
    below: 1.7,
    back: 0.9,
  },
  // The muzzle of a dachshund is thin.
  small: {
    long: 0.05,
    wide: 0.0125,
    thick: 0.0035,
    nods: 0.06,
    below: 0.95,
    back: 1.7,
  },
} as const

/** A tongue where the mouth is, which only shows while it licks. */
function growTongue(body: Object3D, model: PetLook['body'], isCat: boolean) {
  const size =
    TONGUE_SHAPES[isCat ? 'cat' : model === 'dachshund' ? 'small' : 'dog']
  const [x, y, z, radius] = FACES[model].nose
  const mouth = new Object3D()
  mouth.position.set(x, y - radius * size.below, z - radius * size.back)
  body.updateMatrixWorld(true)
  body.add(mouth)
  // From here on it goes where the head goes.
  body.getObjectByName(BODIES[model].head)!.attach(mouth)
  body.userData.mouth = mouth
  const tongue = new Mesh(TONGUE, TONGUE_SKIN)
  tongue.castShadow = true
  tongue.visible = false
  mouth.add(tongue)
  return {
    nods: size.nods,
    lick(share: number, beat: number) {
      const turn = beat * Math.PI * 2
      const out = share * Math.max(0, Math.sin(turn)) ** 0.7
      tongue.visible = out > 0.05
      // Down to the cream, and up with it.
      tongue.rotation.x = 0.55 * Math.cos(turn) + 0.1
      tongue.scale.set(size.wide, size.thick, size.long * out)
    },
  }
}
/** Two metres wide and high and one long, from its root, with a soft tip. */
const TONGUE = new SphereGeometry(
  1,
  20,
  14,
  0,
  Math.PI * 2,
  0,
  Math.PI / 2,
).rotateX(Math.PI / 2)
const TONGUE_SKIN = new MeshStandardMaterial({
  color: '#d9717c',
  roughness: 0.32,
})

const REST = new WeakMap<object, BufferAttribute>()
/** Writes down where every point of a mesh is while the model stands still. */
function remember(mesh: SkinnedMesh) {
  const { position } = mesh.geometry.attributes
  let rest = REST.get(position)
  if (!rest) {
    rest = new BufferAttribute(new Float32Array(position.count * 3), 3)
    for (let index = 0; index < position.count; index++) {
      const { x, y, z } = mesh.getVertexPosition(index, start)
      rest.setXYZ(index, x, y, z)
    }
    REST.set(position, rest)
  }
  mesh.geometry.setAttribute('rest', rest)
}

/**
 * Something short that happens now and then, such as a blink: goes from 0 to 1
 * and back within `lasts` seconds, and then waits for `least` to `most`.
 */
function nowAndThen(least: number, most: number) {
  let next = MathUtils.randFloat(0, most)
  return (time: number, lasts: number) => {
    const share = (time - next) / lasts
    if (share > 1 || next - time > most)
      next = time + MathUtils.randFloat(least, most)
    return share > 0 && share < 1 ? Math.sin(share * Math.PI) : 0
  }
}

function useBody(id: string, model: PetLook['body']) {
  const coatUrl = asset(`/coats/${id}.webp`)
  // Next to the body, instead of after it.
  useLoader.preload(CoatLoader, coatUrl)
  const { scene, animations } = useModel(model)
  const coat = useLoader(CoatLoader, coatUrl)
  return useMemo(() => {
    coat.flipY = false
    coat.colorSpace = SRGBColorSpace
    coat.anisotropy = 8
    const body = castShadows(clone(scene))
    const feel = makeCoat(model)
    body.traverse((part) => {
      if (!(part instanceof Mesh)) return
      if (part instanceof SkinnedMesh) remember(part)
      // Its box is measured standing still, not walking or sitting.
      part.frustumCulled = false
      if ((part.material as MeshStandardMaterial).name === 'Whisker') return
      const material = (part.material as MeshStandardMaterial).clone()
      material.map = coat
      if (material.name !== 'Fur') {
        feelCoat(material, feel, '_hair' in part.geometry.attributes)
        findEyes(part.geometry, feel)
      }
      part.material = material
    })
    const chest = body.getObjectByName(BODIES[model].lie.chest)!
    body.updateMatrixWorld(true)
    // Below that bone and behind it, where the ribs are.
    chest.getWorldPosition(feel.ribs.value).add(CHEST_TO_RIBS_M)
    // Only a body that says how its hair lies gets fur.
    const fur = growFur(body, feel)
    const alongTo = (bone: string) =>
      body.getObjectByName(bone)!.getWorldPosition(new Vector3()).z
    const neck = alongTo(BODIES[model].head)
    fitSoak(feel, body, neck)
    // For whatever lies on its back.
    body.userData.trunk = {
      towels: feel.towels.value,
      hips: alongTo(BODIES[model].lie.hind[0].replace('*', 'L')),
      neck,
    }
    const suds = growSuds(body, feel, BODIES[model].head)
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
    body.userData.paw = body.getObjectByName(
      traits.lie.front.at(-1)!.replace('*', 'L'),
    )
    const hip = body.getObjectByName(traits.lie.hind[0].replace('*', 'L'))!
    return {
      /** How far behind its middle the hind legs are, in metres. */
      behind: -hip.getWorldPosition(new Vector3()).z,
      body,
      feel,
      react: reactor(bend, body, traits),
      tongue: growTongue(body, model, traits.cross > 0),
      fur,
      suds,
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

const NO_HANDS: ReadonlyArray<Touch> = []
const NOTHING: ReadonlyArray<never> = []
const palm = new Vector3()

/** Where on the body the hands are, each as a share from 0 to 1. */
function feltBy(
  hands: ReadonlyArray<Touch> = NO_HANDS,
  root: Object3D,
  size: number,
) {
  const felt = { press: 0, toward: 0, back: 0, rump: 0, low: 0, under: 0 }
  for (const { at, out, press } of hands) {
    if (press < 0.05) continue
    root.worldToLocal(palm.copy(at)).divideScalar(size)
    if (Math.abs(palm.x) > GIVES_WAY_WITHIN_M * 2) continue
    const above = MathUtils.clamp(out.y, 0, 1)
    const behind = MathUtils.smoothstep(-palm.z, 0, 0.25)
    if (press > felt.press) felt.toward = MathUtils.clamp(palm.x / 0.1, -1, 1)
    felt.press = Math.max(felt.press, press)
    felt.back = Math.max(felt.back, press * above)
    felt.rump = Math.max(felt.rump, press * above * behind)
    felt.low = Math.max(felt.low, press * (out.y < 0.1 ? 1 : 0))
    // Under the chin, which is all there is below and ahead.
    felt.under = Math.max(
      felt.under,
      press * (out.y < -0.1 && palm.z > 0.12 ? 1 : 0),
    )
  }
  return felt
}

/** The short way round from one way it faces to another. */
const turnTo = (from: number, to: number) =>
  MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI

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
  /** Something of its own, if others have to walk round it. See bodies.ts. */
  who?: object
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
  who,
  children,
}: {
  look: string
  model: PetLook['body']
  motion: (seconds: number, time: number) => PetMotion
  lift?: number
  onBody?: (body: Object3D | null) => void
  who?: object
  children?: ReactNode
}) {
  const traits = BODIES[model]
  const root = useRef<Group>(null)
  const {
    body,
    feel,
    react,
    tongue,
    fur,
    suds,
    mixer,
    clips,
    bend,
    head,
    tail,
    ears,
    layDown,
    behind,
  } = useBody(look, model)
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
  useEffect(() => () => void (who && hasGone(who)), [who])
  useEffect(() => {
    onBody?.(body)
    return () => onBody?.(null)
  }, [body, onBody])
  const looks = useRef({
    side: 0,
    listens: 0,
    lean: 0,
    nod: 0,
    ears: 0,
    lie: 0,
    snug: 0,
    race: 0,
    cry: 0,
    arch: 0,
    tail: 0,
    kick: 0,
    toward: 0,
    chin: 0,
    flinch: 0,
    push: 0,
    shake: 0,
    shut: 0,
    pants: 0,
    low: 0,
    up: 0,
    spray: 0,
    lick: 0,
    offered: 0,
    paw: 0,
  })
  const [blinks] = useState(() => nowAndThen(1.5, 7))
  const [flicks] = useState(() => [nowAndThen(3, 12), nowAndThen(3, 12)])
  const licks = useRef(0)
  const breaths = useRef(0)
  const isNew = useRef(true)

  useFrame(({ clock, camera, gl }, delta) => {
    if (!root.current) return
    const step = Math.min(delta, 0.1)
    const calm = calmMotion()
    const time = calm ? 0 : clock.elapsedTime
    const { damp } = MathUtils
    const now = motion(step, time)
    const { x, z, y = 0, turn, speed } = now
    const walking = speed > 0
    // Up on something it is in nobody's way.
    if (who && y < 0.05) isAt(who, now, petRadius(traits.climbs))

    const at = root.current.position
    if (isNew.current) {
      isNew.current = false
      at.y = y
      root.current.rotation.y = turn
    }
    at.set(x, damp(at.y, y, 9, step), z)
    shade.lie(at.y)
    fur.seenFrom(camera.position.distanceTo(at), gl.domElement.height)
    const gap = MathUtils.euclideanModulo(
      turn - root.current.rotation.y + Math.PI,
      Math.PI * 2,
    )
    root.current.rotation.y += (gap - Math.PI) * Math.min(1, step * 8)

    const playing = walking
      ? 'Walk'
      : (now.does.find((name) => name === 'Lie' || name in clips) ?? 'Idle')
    const clip = playing === 'Lie' || (walking && now.races) ? 'Idle' : playing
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

    feel.wet.value = damp(feel.wet.value, now.wet ?? 0, 4, step)
    feel.soap.value = damp(feel.soap.value, now.soap ?? 0, 4, step)
    if (suds) suds.visible = feel.soap.value > 0.02
    for (const { hand, work } of now.works ?? NOTHING)
      if (hand.reach > 0.6)
        workOn(
          feel,
          root.current
            .worldToLocal(palm.copy(hand.at))
            .divideScalar(traits.size),
          work,
          step,
        )
    if (now.water !== undefined)
      feel.waterline.value = damp(
        feel.waterline.value,
        (now.water - at.y) / traits.size,
        6,
        step,
      )
    // Dry again.
    else if (feel.wet.value < 0.01 && feel.soap.value < 0.01) forget(feel)
    feelHands(feel, now.hands ?? NO_HANDS)
    const busy = walking || playing === 'Eat'
    const feels = walking ? undefined : now.hand
    const hates = feels === 'hates'
    const { current: was } = looks
    const soften = (key: keyof typeof was, goal: number, pace = 8) =>
      (was[key] = damp(was[key], goal, pace, step))
    const lie = soften('lie', playing === 'Lie' ? 1 : 0, 5)
    const snug = soften('snug', now.snug ? 1 : 0, 5)
    // Into the hand, or as far away from it as the neck goes.
    const touched = feltBy(now.hands, root.current, traits.size)
    const { toward: aside } = touched
    const side = soften(
      'side',
      now.refuses && !walking
        ? 0.5 + Math.sin(time * 5) * 0.25
        : hates
          ? touched.press
            ? -Math.sign(aside || 1) * 0.75
            : -0.75
          : now.listens !== undefined && !walking
            ? MathUtils.clamp(
                turnTo(root.current.rotation.y, now.listens),
                -LISTENING.side,
                LISTENING.side,
              )
            : feels === 'loves'
              ? touched.press
                ? aside * 0.4 + Math.sin(time * 1.6) * 0.1
                : Math.sin(time * 1.6) * 0.22
              : busy || now.licks !== undefined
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
      hates || now.feels === 'cross'
        ? 1
        : feels === 'wary'
          ? 0.55
          : now.works?.length
            ? 0.35
            : 0,
      12,
    )
    const isCat = traits.cross > 0
    const pleased = !walking && (feels === 'loves' || feels === 'likes')
    const race = soften('race', walking && now.races ? 1 : 0, 14)
    const cry = soften('cry', now.cries ?? 0, 14)
    const arch = soften(
      'arch',
      pleased && lie < 0.5 ? touched.back * (isCat ? 1 : 0.5) : 0,
    )
    const raised = soften(
      'tail',
      isCat && pleased && lie < 0.5 ? 0.45 + touched.rump * 0.55 : 0,
      4,
    )
    const kicks = soften('kick', !isCat && feels === 'loves' ? touched.low : 0)
    const chin = soften('chin', pleased ? touched.under : 0)
    const flinch = soften('flinch', hates ? touched.press : 0, 12)
    const push = soften('push', pleased ? touched.press * aside : 0, 5)
    const shake = soften('shake', now.shakes ?? 0, 10)
    const shiver = calm ? 0 : (now.trembles ?? 0)
    // Water from above: the head goes down, and the eyes nearly shut.
    const spray = soften(
      'spray',
      now.works?.some(
        ({ hand, work }) =>
          hand.reach > 0.6 && (work === 'wets' || work === 'rinses'),
      )
        ? 1
        : 0,
      4,
    )
    const lick = soften('lick', now.licks ?? 0, 12)
    const paw = soften('paw', walking ? 0 : (now.paw ?? 0), 11)
    const offered = soften('offered', now.licks === undefined ? 0 : 1, 5)
    licks.current += step * LICKS_PER_SECOND[isCat ? 'cat' : 'dog']
    tongue.lick(calm ? 0 : lick, licks.current)
    const nods = calm
      ? 0
      : Math.sin(licks.current * Math.PI * 2 - 0.9) * tongue.nods * lick
    const up = soften('up', now.leaves ?? 0, 7)
    const low =
      soften('low', Math.max(now.ducks ?? 0, spray * 0.4), 3) * (1 - up)
    const tilt = REARING.back * up

    // Into the hand, or down and out from under it.
    const away = -Math.sign(aside || 1) * flinch
    body.position.set(
      0.018 * push + 0.05 * away + Math.sin(time * 71) * 0.0035 * shiver,
      lift -
        traits.lie.down * traits.size * (lie + DUCKING.down * low) +
        // It turns round its hind legs, which stay where they are.
        behind * traits.size * Math.sin(tilt) -
        0.035 * flinch -
        0.02 * shiver +
        0.05 *
          race *
          Math.max(0, Math.sin((time / GALLOP.every) * Math.PI * 2)),
      0,
    )
    body.rotation.set(
      -tilt +
        race * 0.12 * Math.cos((time / GALLOP.every) * Math.PI * 2) +
        0.05 * arch * touched.rump,
      0,
      -0.05 * push -
        0.06 * away +
        Math.sin(time * SHAKING_SPEED) * 0.045 * shake +
        // Nobody stands quite still in water.
        (now.water === undefined ? 0 : Math.sin(time * 0.9) * 0.018),
    )
    if (race > 0.01) react.gallop(time, race)
    else react.stands()
    if (shake > 0.01) react.shake(time, shake)
    if (low > 0.01) react.duck(low)
    if (up > 0.01) react.rear(time, up)
    if (arch > 0.01) react.arch(arch)
    if (raised > 0.01) react.raiseTail(raised)
    if (kicks > 0.05) react.kick(time, kicks)
    if (cry > 0.01) react.cry(cry)
    const round = Math.max(lie, snug)
    if (round > 0.001) {
      root.current.updateWorldMatrix(true, true)
      layDown(at.y + lift, lie, round, snug)
    }
    if (paw > 0.01) react.givePaw(paw)
    if (offered > 0.01) react.reach(offered)
    head(
      nod * (1 - offered) +
        HOLD_UP.head * offered +
        nods +
        0.16 * spray -
        0.3 * chin +
        GALLOP_POSTURE.head * race,
      side,
      lean * (touched.press ? Math.sign(aside || 1) : 1) +
        Math.sin(time * SHAKING_SPEED) * 0.34 * shake,
    )
    for (const [index, ear] of ears.entries()) {
      const flick = calm ? 0 : flicks[index % 2](time, 0.28) * (1 - flat)
      const out = index % 2 ? 1 : -1
      ear(-0.75 * flat - 0.2 * flick, 0, out * (-0.5 * flat - 0.3 * flick))
    }
    // A cat that trusts you half closes its eyes, and blinks slowly.
    const sleepy = soften(
      'shut',
      hates || cry > 0.1
        ? 0
        : now.licks
          ? 0.6
          : feels === 'loves'
            ? 0.65
            : lie > 0.5 || feels === 'likes'
              ? 0.22
              : 0,
      3,
    )
    const blink = calm ? 0 : blinks(time, isCat && pleased ? 1.3 : 0.24)
    feel.shut.value = Math.max(
      isCat ? CALM_CAT_LIDS : 0,
      sleepy,
      blink,
      spray * 0.45,
    )
    const pants = soften('pants', walking ? 1 : 0, walking ? 0.6 : 0.25)
    breaths.current +=
      step *
      Math.PI *
      2 *
      MathUtils.lerp(PET_BREATHING.calm, PET_BREATHING.busy, pants)
    feel.breath.value = calm
      ? 0
      : Math.sin(breaths.current) * PET_BREATHING.deep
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
    const pricked =
      soften('listens', now.listens === undefined || hates ? 0 : 1, 12) *
      (1 - flat)
    if (pricked > 0.01)
      for (const ear of ears) ear(LISTENING.ears * pricked, 0, 0)
  })

  return (
    <group ref={root} userData={WALKS}>
      <primitive object={shade.mesh} />
      {children}
      <primitive object={body} scale={traits.size} position-y={lift} />
    </group>
  )
}
