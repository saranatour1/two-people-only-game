import { useFrame, useLoader } from '@react-three/fiber'
import { useDeferredValue, useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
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
import type {
  AnimationAction,
  Bone,
  Group,
  MeshStandardMaterial,
  Object3D,
} from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { findPetLook } from '../../../convex/lib/petLooks'
import type { PetLook } from '../../../convex/lib/petLooks'
import { growFur } from './fur'
import { castShadows, useModel } from './real'

const CLIPS = ['Idle', 'Walk', 'Sit', 'Eat'] as const
/**
 * `Ask` is begging for food or play. A body without it sits or stands. `Lie` is
 * no animation but `Sit` with the front laid down, so every body can do it.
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
  /** Leans into the hand that strokes it. */
  petted?: boolean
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

/** How sitting becomes lying: turns forwards, in radians, by bone. */
type Lie = {
  bones: Record<string, number>
  head: number
  /** How far it sinks, in metres, before `size`. */
  down: number
}
const lying = (
  names: {
    hips: string
    spine: string
    neck: string
    thigh: string
    shoulder: string
    elbow: string
  },
  {
    hips,
    spine,
    legs,
    lift,
    down,
  }: {
    hips: number
    spine: number
    /** The way the front legs point in the end: 0 is down, -1.57 ahead. */
    legs: number
    /** Neck and head come up again by this much. */
    lift: number
    down: number
  },
): Lie => {
  const bothSides = (name: string, turn: number) =>
    ['L', 'R'].map((side) => [name.replace('*', side), turn] as const)
  return {
    bones: Object.fromEntries([
      [names.hips, hips],
      // The thighs stay folded under it.
      ...bothSides(names.thigh, -hips),
      [names.spine, spine],
      ...bothSides(names.shoulder, legs - hips - spine),
      ...bothSides(names.elbow, -0.35),
      [names.neck, -lift / 2],
    ]),
    head: -lift / 2,
    down,
  }
}
const DOG_BONES = {
  hips: 'hips',
  spine: 'spine1',
  neck: 'neck1',
  thigh: 'rearLeg*_01',
  shoulder: 'frontUpr*',
  elbow: 'frontLwr*',
}
const COON_BONES = {
  ...DOG_BONES,
  spine: 'spine2',
  neck: 'neck2',
  thigh: 'rearUpr*',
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
  lie: lying(DOG_BONES, {
    hips: 0.35,
    spine: 0.6,
    legs: -1.15,
    lift: 0.75,
    down: 0.05,
  }),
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
  lie: lying(COON_BONES, {
    hips: 0.38,
    spine: 0.5,
    legs: -1.15,
    lift: 0.7,
    down: 0.01,
  }),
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
    lie: lying(
      {
        hips: 'Hips',
        spine: 'Spine',
        neck: 'Neck',
        thigh: 'Hind_Upper_*',
        shoulder: 'Front_Upper_*',
        elbow: 'Front_Lower_*',
      },
      { hips: 0.4, spine: 0.5, legs: -1, lift: 0.6, down: 0.02 },
    ),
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
    lie: lying(
      {
        ...DOG_BONES,
        spine: 'spine2',
        thigh: 'rearUpr*',
        shoulder: 'clavicle*',
      },
      { hips: 0.38, spine: 0.5, legs: -1.05, lift: 0.7, down: 0.05 },
    ),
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
    lie: lying(
      { ...DOG_BONES, spine: 'spine2' },
      { hips: 0.25, spine: 0.35, legs: -1.05, lift: 0.4, down: 0.01 },
    ),
  },
}

/** What size a pet is and how it gets about. */
export const petTraits = (look: string) => BODIES[findPetLook(look).body]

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
      lying: Object.entries(BODIES[model].lie.bones).map(
        ([name, turn]) => [bender(name), turn] as const,
      ),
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
  const { body, fur, mixer, clips, head, tail, lying } = useBody(look, model)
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
  useEffect(() => {
    onBody?.(body)
    return () => onBody?.(null)
  }, [body, onBody])
  const looks = useRef({ side: 0, lean: 0, lie: 0 })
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
    const clip = playing === 'Lie' ? 'Sit' : playing
    for (const [name, action] of Object.entries(clips))
      action.setEffectiveWeight(
        damp(action.getEffectiveWeight(), name === clip ? 1 : 0, 7, step),
      )
    clips.Walk.timeScale =
      ((walking ? speed : traits.speed) * clips.Walk.getClip().duration) /
      (traits.stride * traits.size)
    for (const bone of [head, ...tail, ...lying.map(([one]) => one)])
      bone.reset()
    mixer.update(calm && !walking ? 0 : step)

    const { side, lean, lie } = looks.current
    const busy = walking || playing === 'Eat'
    looks.current = {
      side: damp(
        side,
        now.refuses && !walking
          ? 0.5 + Math.sin(time * 5) * 0.25
          : busy
            ? 0
            : Math.sin(time * 0.6) * 0.35,
        8,
        step,
      ),
      lean: damp(lean, now.petted ? 0.3 : 0, 8, step),
      lie: damp(lie, playing === 'Lie' ? 1 : 0, 5, step),
    }
    for (const [bone, turn] of lying) bone.turn(turn * looks.current.lie, 0, 0)
    body.position.y = lift - traits.lie.down * traits.size * looks.current.lie
    head.turn(
      traits.lie.head * looks.current.lie,
      looks.current.side,
      looks.current.lean,
    )
    // A cat swishes when it is cross. A dog holds still.
    const wag =
      now.feels === 'glad'
        ? 13
        : now.feels === 'cross'
          ? traits.cross
          : walking
            ? 6
            : 3
    for (const [part, bone] of tail.entries())
      bone.turn(0, Math.sin(time * wag - part * 0.5) * traits.wag, 0)
  })

  return (
    <group ref={root}>
      {children}
      <primitive object={body} scale={traits.size} position-y={lift} />
    </group>
  )
}
