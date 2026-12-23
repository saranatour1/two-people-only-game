import { useFrame, useLoader } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import {
  AnimationMixer,
  BufferGeometry,
  Color,
  MathUtils,
  Matrix4,
  Quaternion,
  Skeleton,
  TextureLoader,
  Vector3,
} from 'three'
import type { Bone, Group, Material, Mesh, Object3D, SkinnedMesh } from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import {
  CLOTHES_COLORS,
  EYE_COLORS,
  HAIR_COLORS,
  PEOPLE,
  SKIN_COLORS,
} from '../../../convex/lib/look'
import type { Look } from '../../../convex/lib/look'
import { BODIES } from './bodies'
import type { Rgb } from './bodies'
import { animate, movesModel } from '../features/moves/animate'
import { moveOf } from '../features/moves/moves'
import type { Doing } from '../features/moves/moves'
import { aim, poser } from '../features/moves/poses'
import { clearance, makeGlasses } from './glasses'
import { Held, heldWidth } from './items'
import { castShadows, preload, useModel } from './real'
import { deepened, paint, paintable, piece, skinOf } from './tint'

type Motion = {
  x: number
  z: number
  turn: number
  /** The seat under them: how high it is, and whether they lie on it. */
  seat?: { y: number; pose: 'sit' | 'lie' } | null
  /** Metres a second. */
  speed: number
  crouching: boolean
  doing: Doing | null
}

/** How high the hips are, and how thick a body is behind its middle, in metres. */
const HIPS = 0.95
const BACK = 0.12
/** What one step of height or width does. */
const TALLER = 0.022
const WIDER = 0.03

/** Where the eyes are, in metres above the floor. */
export const faceHeight = ({ person, height }: Look) =>
  (buildOf(person) === 'a' ? 1.7 : 1.6) * (1 + height * TALLER)

const modelOf = (person: Look['person']) => `person-${person}`
const partsUrl = (person: Look['person']) => `/people/${person}-parts.webp`
const buildOf = (person: Look['person']) =>
  PEOPLE.find((one) => one.id === person)!.build

/** Fetches everything a look needs side by side, before it is asked for. */
export function preloadPerson({ person, outfit }: Look) {
  const models = [modelOf(person), modelOf(outfit), movesModel(buildOf(person))]
  preload(models, [])
  for (const one of [person, outfit])
    useLoader.preload(TextureLoader, partsUrl(one))
}

const colorOf = (
  colors: ReadonlyArray<{ id: string; color: string }>,
  id: string | null,
) => colors.find((one) => one.id === id)?.color ?? null

function skinnedParts(object: Object3D) {
  const found: Array<SkinnedMesh> = []
  object.traverse((part) => {
    if ((part as SkinnedMesh).isSkinnedMesh) found.push(part as SkinnedMesh)
  })
  return found
}
const kindOf = (part: Mesh) => (part.material as Material).name

/** Hangs a piece of someone else on the bones of `figure`. */
function putOn(figure: Object3D, part: SkinnedMesh) {
  const bones = part.skeleton.bones.map(
    ({ name }) => figure.getObjectByName(name) as Bone,
  )
  figure.add(part)
  part.bind(new Skeleton(bones, part.skeleton.boneInverses), part.bindMatrix)
}

const NECK = 'neck'

/** The part of a head's geometry that does not turn with it: neck and chest. */
function belowHead({ geometry, skeleton }: SkinnedMesh) {
  const head = new Set<number>()
  skeleton.bones[boneAt(skeleton, 'Bip01_Head')].traverse((bone) =>
    head.add(skeleton.bones.indexOf(bone as Bone)),
  )
  const { skinIndex, skinWeight } = geometry.attributes
  const turns = (vertex: number) => {
    let share = 0
    for (let i = 0; i < 4; i++)
      if (head.has(skinIndex.getComponent(vertex, i)))
        share += skinWeight.getComponent(vertex, i)
    return share > 0.5
  }
  const all = geometry.index!.array
  const kept: Array<number> = []
  for (let i = 0; i < all.length; i += 3) {
    const face = [all[i], all[i + 1], all[i + 2]]
    if (!face.some(turns)) kept.push(...face)
  }
  const neck = new BufferGeometry()
  for (const [name, attribute] of Object.entries(geometry.attributes))
    neck.setAttribute(name, attribute)
  return neck.setIndex(kept)
}

const boneAt = ({ bones }: Skeleton, name: string) =>
  bones.findIndex((bone) => bone.name === name)

/** Everything about a person that takes new geometry: who, and whose clothes. */
function useBody(person: Look['person'], outfit: Look['outfit']) {
  const build = buildOf(person)
  const { scene, animations } = useModel(modelOf(person))
  const { scene: wardrobe } = useModel(modelOf(outfit))
  const { animations: moves } = useModel(movesModel(build))
  const headParts = useLoader(TextureLoader, partsUrl(person))
  const bodyParts = useLoader(TextureLoader, partsUrl(outfit))
  return useMemo(() => {
    const [own, worn] = [BODIES[person], BODIES[outfit]]
    // Laid out like the pictures inside the models, which are not flipped.
    headParts.flipY = bodyParts.flipY = false
    const pieces = {
      eyes: piece(own.eyes),
      hair: piece(own.hair),
      strands: piece(own.strands),
      top: piece(worn.top),
      bottom: piece(worn.bottom),
      shoes: piece(worn.shoes),
    }
    const skin = {
      head: skinOf(own.face),
      body: skinOf(worn.hands),
      neck: skinOf(worn.chest),
    }
    const cuts: Array<BufferGeometry> = []

    const figure = clone(scene)
    const swapped = outfit !== person
    if (swapped) {
      for (const part of skinnedParts(figure)) {
        if (kindOf(part) === 'body') part.removeFromParent()
        // Tucks the neck in, to go under a collar it was not made for.
        else part.morphTargetInfluences?.fill(1)
      }
      for (const part of skinnedParts(clone(wardrobe))) {
        const kind = kindOf(part)
        if (kind === 'head') {
          // Clothes only close around the neck they were made for.
          part.geometry = belowHead(part)
          part.name = NECK
          cuts.push(part.geometry)
        } else if (kind !== 'body') continue
        putOn(figure, part)
      }
    }
    castShadows(figure)

    const materials = new Map<Material, Material>()
    const painted = (material: Material) => {
      const known = materials.get(material)
      if (known) return known
      const { eyes, hair, strands, top, bottom, shoes } = pieces
      const copy =
        material.name === 'body'
          ? paintable(material, {
              parts: bodyParts,
              pieces: { top, bottom, shoes },
              skin: { where: 'skin', is: skin.body },
            })
          : material.name === 'head'
            ? paintable(material, {
                parts: headParts,
                pieces: { hair, eyes },
                skin: { where: 'face', is: skin.head },
              })
            : paintable(material, { pieces: { hair: strands } })
      materials.set(material, copy)
      return copy
    }
    for (const part of skinnedParts(figure)) {
      // Loose strands are flat cards, and their shadows look like cut paper.
      if (!['head', 'body', ''].includes(kindOf(part))) part.castShadow = false
      const material = part.material as Material
      if (part.name === NECK) {
        const neck = paintable(material, {
          parts: bodyParts,
          pieces: {},
          skin: { where: 'face', is: skin.neck, only: true },
        })
        materials.set(neck, neck)
        part.material = neck
      } else part.material = painted(material)
      // Its box is measured standing still, so it would vanish mid-stride.
      part.frustumCulled = false
    }

    const face = faceOf(figure)
    const mixer = new AnimationMixer(figure)
    const idle = animations.find((clip) => clip.name === 'Idle')!
    const play = animate(mixer, idle, moves, build)
    const hips = figure.getObjectByName('Bip01')!
    const standing = hips.position.y
    const arms = [1, -1].map((side) => {
      const bone = (name: string) =>
        figure.getObjectByName(`Bip01_${side > 0 ? 'L' : 'R'}_${name}`)!
      return {
        upper: bone('UpperArm'),
        lower: bone('Forearm'),
        hand: bone('Hand'),
        elbow: new Vector3(side * 0.3, 1.1, 0.02),
        side,
      }
    })

    /** Skin that is the same shade on a face and on someone else's arms. */
    const setSkin = (color: string | null) => {
      const face = new Color(...own.face)
      const tone = color ? deepened(color) : face
      const change = (from: Rgb, to: Rgb) =>
        new Color(
          ((tone.r / face.r) * to[0]) / from[0],
          ((tone.g / face.g) * to[1]) / from[1],
          ((tone.b / face.b) * to[2]) / from[2],
        )
      skin.head.tone.value.copy(change(own.face, own.face))
      skin.body.tone.value.copy(change(worn.hands, own.hands))
      skin.neck.tone.value.copy(change(worn.chest, own.chest))
    }
    /** How far the hips are above where they are when standing, in metres. */
    const rise = () => ((hips.position.y - standing) / 100) * figure.scale.y
    const limbs = poser(figure)
    return {
      figure,
      limbs,
      face,
      mixer,
      play,
      rise,
      arms,
      pieces,
      materials,
      cuts,
      setSkin,
    }
  }, [
    scene,
    animations,
    moves,
    wardrobe,
    headParts,
    bodyParts,
    person,
    outfit,
    build,
  ])
}

/** Eye bones point their x to the front, y to the ground and z to the left. */
const UPRIGHT = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(
    new Vector3(0, 0, 1),
    new Vector3(0, -1, 0),
    new Vector3(1, 0, 0),
  ),
)

/** The face as glasses see it, in metres from between the eyes. */
function faceOf(figure: Object3D) {
  // Before any animation turns them.
  const [left, right] = ['L', 'R'].map((side) =>
    figure.getObjectByName(`Bip01_${side}Eye`)!,
  )
  const facing = left.quaternion.clone().multiply(UPRIGHT)
  const between = left.position.clone().lerp(right.position, 0.5)
  const { geometry, skeleton, bindMatrix } = skinnedParts(figure).find(
    (part) => kindOf(part) === 'head',
  )!
  const toHead = skeleton.boneInverses[boneAt(skeleton, 'Bip01_Head')]
    .clone()
    .multiply(bindMatrix)
  const unturn = facing.clone().invert()
  const { position } = geometry.attributes
  const points = Array.from({ length: position.count }, (_, vertex) =>
    new Vector3()
      .fromBufferAttribute(position, vertex)
      .applyMatrix4(toHead)
      .sub(between)
      .applyQuaternion(unturn)
      .divideScalar(100),
  )
  const eyes = left.position.distanceTo(right.position) / 200
  return { facing, between, eyes, points }
}

function useGlasses(
  figure: Object3D,
  face: ReturnType<typeof faceOf>,
  kind: Look['glasses'],
) {
  useLayoutEffect(() => {
    if (!kind) return
    const { facing, between, eyes, points } = face
    const glasses = makeGlasses(kind, eyes)
    // Bones are in centimetres.
    glasses.scale.setScalar(100)
    glasses.quaternion.copy(facing)
    glasses.position
      .set(0, -0.3, clearance(kind, eyes, points) * 100)
      .applyQuaternion(facing)
      .add(between)
    figure.getObjectByName('Bip01_Head')!.add(glasses)
    return () => {
      glasses.removeFromParent()
      glasses.traverse((part) => {
        const mesh = part as Mesh
        if (!mesh.isMesh) return
        mesh.geometry.dispose()
        ;(mesh.material as Material).dispose()
      })
    }
  }, [figure, face, kind])
}

function useLook(look: Look) {
  preloadPerson(look)
  const made = useBody(look.person, look.outfit)
  const { skin, eyes, hair, top, bottom, shoes, height, width } = look
  useLayoutEffect(() => {
    const { pieces, setSkin, figure } = made
    paint(pieces.eyes, colorOf(EYE_COLORS, eyes))
    paint(pieces.hair, colorOf(HAIR_COLORS, hair))
    paint(pieces.strands, colorOf(HAIR_COLORS, hair))
    paint(pieces.top, colorOf(CLOTHES_COLORS, top))
    paint(pieces.bottom, colorOf(CLOTHES_COLORS, bottom))
    paint(pieces.shoes, colorOf(CLOTHES_COLORS, shoes))
    setSkin(colorOf(SKIN_COLORS, skin))
    const tall = 1 + height * TALLER
    const wide = tall * (1 + width * WIDER)
    figure.scale.set(wide, tall, wide)
  }, [made, skin, eyes, hair, top, bottom, shoes, height, width])
  useGlasses(made.figure, made.face, look.glasses)
  useEffect(
    () => () => {
      made.materials.forEach((material) => material.dispose())
      made.cuts.forEach((geometry) => geometry.dispose())
      made.limbs.dispose()
    },
    [made],
  )
  return made
}

/** A person, life size. `motion` is read on every frame. */
export function Person({
  look,
  motion,
  carrying,
}: {
  look: Look
  motion: () => Motion
  carrying: string | null
}) {
  const root = useRef<Group>(null)
  const { figure, limbs, mixer, play, rise, arms } = useLook(look)
  const back = useRef<Group>(null)
  const flat = useRef(0)
  const load = useRef<Group>(null)
  const holding = useRef(0)
  const target = useRef(new Vector3())
  const grip = useRef(new Vector3())

  useFrame((_, delta) => {
    if (!root.current) return
    const { x, z, turn, seat, ...moving } = motion()
    const seconds = Math.min(delta, 0.1)
    const y = MathUtils.damp(root.current.position.y, seat?.y ?? 0, 9, seconds)
    root.current.position.set(x, y, z)
    // Lying down turns them on their back, with the hips where they stood.
    const lying = seat?.pose === 'lie'
    flat.current = MathUtils.damp(flat.current, lying ? 1 : 0, 7, seconds)
    if (flat.current < 0.001) flat.current = 0
    if (back.current) {
      back.current.rotation.x = (-Math.PI / 2) * flat.current
      back.current.position.set(
        0,
        BACK * flat.current,
        figure.scale.y * HIPS * flat.current,
      )
    }
    // The short way round, so nobody spins when they turn past north.
    const gap = MathUtils.euclideanModulo(
      turn - root.current.rotation.y + Math.PI,
      Math.PI * 2,
    )
    root.current.rotation.y += (gap - Math.PI) * Math.min(1, seconds * 12)

    play(moving, seconds)
    limbs.before()
    mixer.update(seconds)
    const { doing } = moving
    const pose = doing && !lying ? moveOf(doing.id).pose : null
    limbs.after(root.current, pose ?? null, doing?.id === 'phone', seconds)
    // What they carry goes down and up with them.
    const lifted = rise()
    load.current?.position.setY(0.96 + lifted)

    holding.current = MathUtils.damp(
      holding.current,
      carrying ? 1 : 0,
      12,
      seconds,
    )
    if (holding.current < 0.01) return
    root.current.updateWorldMatrix(true, false)
    const reach = carrying ? heldWidth(carrying) / 2 + 0.02 : 0.2
    for (const { upper, lower, hand, elbow, side } of arms) {
      grip.current.set(side * reach, 1.06, 0.36)
      for (const [bone, end, place] of [
        [upper, lower, elbow],
        [lower, hand, grip.current],
      ] as const)
        aim(
          bone,
          end,
          target.current
            .copy(place)
            .setY(place.y + lifted)
            .applyMatrix4(root.current.matrixWorld),
          holding.current,
        )
    }
  })

  return (
    <group ref={root}>
      <group ref={back}>
        <primitive object={figure} />
      </group>
      {carrying && (
        <group ref={load} position={[0, 0.96, 0.44]}>
          <Held itemId={carrying} />
        </group>
      )}
    </group>
  )
}
