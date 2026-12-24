import {
  Color,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Skeleton,
  SkinnedMesh,
  Vector2,
  Vector3,
} from 'three'
import type {
  Bone,
  BufferAttribute,
  BufferGeometry,
  Material,
  Object3D,
} from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { Look } from '../../../../convex/lib/look'
import { arms } from './arms'
import type { Clay } from './clay'
import { coatOf } from './coat'
import { drawBody, paletteOf } from './draw'
import { EYES_AT, FACES, drawFaces, placeOf } from './faces'
import type { Mood } from './faces'
import { limbsOf } from './limbs'
import {
  ARM_LENGTH_SHARE,
  FINGERS,
  LEG,
  bodyOf,
  faceOf,
  jointsOf,
  spreadAt,
  squeezed,
} from './shape'
import { inkMaterial, toon } from './toon'

/** How far a kneeling body is tucked in: enough to see what it kneels on. */
const TUCKED_WHEN_KNEELING = 0.55

/** How far the eyes go to a side, and how much of the face goes with them. */
const GLANCE_REACH = {
  bare: { far: 0.04, wide: 0.17, high: 0.18 },
  /** They stay in their glasses. */
  framed: { far: 0.025, wide: 0.105, high: 0.115 },
}

/** Moves both eyes in the picture of the face to where `glance` says. */
function faceThatLooks() {
  const { side, up } = EYES_AT
  const eyes = {
    glance: { value: new Vector2() },
    around: {
      value: new Vector2(GLANCE_REACH.bare.wide, GLANCE_REACH.bare.high),
    },
  }
  const face = toon(
    {
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    },
    {
      key: 'face',
      change(shader) {
        Object.assign(shader.uniforms, eyes)
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform vec2 glance;
            uniform vec2 around;
            const vec2 faces = vec2(${FACES.across.toFixed(1)}, ${FACES.down.toFixed(1)});
            float nearEye(vec2 at, float side) {
              vec2 off = (at - vec2(0.5 + side * ${side.toFixed(4)}, ${up.toFixed(4)}) - glance) / around;
              return 1.0 - smoothstep(0.45, 1.0, length(off));
            }`,
          )
          .replace(
            '#include <map_fragment>',
            `vec2 inFace = fract(vMapUv * faces);
            float follows = max(nearEye(inFace, -1.0), nearEye(inFace, 1.0));
            vec4 sampledDiffuseColor = texture2D(map, vMapUv - glance * follows / faces);
            diffuseColor *= sampledDiffuseColor;`,
          )
      },
    },
  )
  return { face, eyes }
}

/** The same mesh, with room for how it is squeezed when they sit down. */
function squashed(geometry: BufferGeometry) {
  const low = geometry.attributes.position.clone() as BufferAttribute
  for (let i = 0; i < low.count; i++) {
    const y = low.getY(i)
    const wider = spreadAt(y)
    low.setXYZ(i, low.getX(i) * wider, squeezed(y), low.getZ(i) * wider)
  }
  geometry.morphAttributes.position = [low]
  return geometry
}

/** Somebody on their bones, without colors. */
export function makeFigure(
  rig: Object3D,
  look: Pick<Look, 'person' | 'outfit' | 'hairstyle'>,
) {
  const figure = clone(rig)
  figure.position.set(0, 0, 0)
  const boneOf = (name: string) => figure.getObjectByName(name) as Bone
  for (const side of ['L', 'R'])
    for (const [part, share] of [
      ['Forearm', ARM_LENGTH_SHARE],
      ['Hand', ARM_LENGTH_SHARE],
      ['Calf', LEG],
      ['Foot', LEG],
    ] as const)
      boneOf(`Bip01_${side}_${part}`).position.multiplyScalar(share)
  for (const side of ['L', 'R'])
    for (const [finger, across] of Object.entries(FINGERS)) {
      const { position } = boneOf(`Bip01_${side}_${finger}`)
      // Side by side at the end of the palm.
      position.set(8.2, 0, side === 'R' ? across : -across)
    }
  for (const [name, at] of jointsOf(look)) {
    figure.updateWorldMatrix(true, true)
    const bone = boneOf(name)
    bone.position.copy(bone.parent!.worldToLocal(new Vector3(...at)))
  }
  figure.updateWorldMatrix(true, true)

  const bones: Array<Bone> = []
  figure.traverse((part) => {
    if (part.name.startsWith('Bip01')) bones.push(part as Bone)
  })
  const skeleton = new Skeleton(bones)
  const boneAt = (name: string) => bones.findIndex((bone) => bone.name === name)
  const jointAt = (name: string) => boneOf(name).getWorldPosition(new Vector3())

  // One for each, as they are made of different things: three would have to
  // look up how to draw a shared one again on every frame.
  const inks = { body: inkMaterial(), limbs: inkMaterial() }
  const { face, eyes } = faceThatLooks()
  const materials = {
    body: toon(),
    limbs: toon({ vertexColors: true }),
    face,
  }
  let glances: (typeof GLANCE_REACH)[keyof typeof GLANCE_REACH] =
    GLANCE_REACH.bare
  const meshes = new Group()
  figure.add(meshes)
  const geometries: Array<BufferGeometry> = []
  const isInk = (material: Material) =>
    material === inks.body || material === inks.limbs
  const add = (geometry: BufferGeometry, material: Material) => {
    const mesh = new SkinnedMesh(geometry, material)
    // Its box is measured standing still, so it would vanish mid-stride.
    mesh.frustumCulled = false
    mesh.castShadow = !isInk(material) && material !== materials.face
    meshes.add(mesh)
    mesh.bind(skeleton)
    return mesh
  }
  const geometryOf = (clay: Clay) => {
    const geometry = clay.geometry(boneAt)
    geometries.push(geometry)
    return geometry
  }

  /** What is one color each, with the ink around it. */
  const painted: Array<{ clay: Clay; tints: Float32BufferAttribute }> = []
  const paintedOf = (clay: Clay) => {
    const geometry = geometryOf(clay)
    const tints = new Float32BufferAttribute(clay.slots.length * 3, 3)
    geometry.setAttribute('color', tints)
    painted.push({ clay, tints })
    return geometry
  }

  const body = squashed(geometryOf(bodyOf()))
  const bodies = [add(body, materials.body), add(body, inks.body)]
  const top = coatOf(look.outfit)
  if (top) {
    const coat = squashed(paintedOf(top))
    bodies.push(add(coat, materials.limbs), add(coat, inks.limbs))
  }
  const limbs = paintedOf(limbsOf(look, jointAt))
  add(limbs, materials.limbs)
  add(limbs, inks.limbs)
  add(geometryOf(faceOf()), materials.face).renderOrder = 1

  const thighs = ['L', 'R'].map((side) => ({
    from: boneOf(`Bip01_${side}_Thigh`),
    to: boneOf(`Bip01_${side}_Calf`),
  }))
  const [from, to] = [new Vector3(), new Vector3()]
  const free = arms(figure, skeleton, look)

  return {
    figure,
    /** Draws them anew, in the colors of `look`. `pallor` goes from 0 to 1. */
    paint(next: Look, pallor = 0) {
      const colors = paletteOf(next, pallor)
      materials.body.map?.dispose()
      materials.face.map?.dispose()
      materials.body.map = drawBody(next, colors)
      materials.face.map = drawFaces(next, colors)
      glances = next.glasses ? GLANCE_REACH.framed : GLANCE_REACH.bare
      eyes.around.value.set(glances.wide, glances.high)
      materials.body.needsUpdate = materials.face.needsUpdate = true
      const color = new Color()
      for (const { clay, tints } of painted) {
        clay.slots.forEach((slot, i) => {
          color.set(colors[slot])
          tints.setXYZ(i, color.r, color.g, color.b)
        })
        tints.needsUpdate = true
      }
    },
    wear(mood: Mood) {
      materials.face.map?.offset.set(...placeOf(mood))
    },
    /** Turns the eyes: to its left and up, each from -1 to 1. */
    glance(left: number, up: number) {
      eyes.glance.value.set(left, up).multiplyScalar(glances.far)
    },
    /** Call it before each animation. */
    loosen: free.before,
    /**
     * Tucks the body in while both legs are up, and keeps the arms out of it.
     * Call it when everything else is in place.
     */
    settle(
      holding: number,
      kneeling = 0,
      /** On a chair: how far they have sat down. Otherwise the legs say so. */
      seated: number | null = null,
    ) {
      const lifted = thighs.map((thigh) => {
        thigh.from.getWorldPosition(from)
        thigh.to.getWorldPosition(to).sub(from).normalize()
        // Against the hips, so that it also holds for someone lying down.
        from
          .set(1, 0, 0)
          .transformDirection(
            figure.getObjectByName('Bip01_Pelvis')!.matrixWorld,
          )
        return 1 + to.dot(from)
      })
      const sits = Math.min(1, Math.max(0, (Math.min(...lifted) - 0.12) / 0.6))
      const share = MathUtils.lerp(
        seated ?? sits,
        TUCKED_WHEN_KNEELING,
        kneeling,
      )
      for (const mesh of bodies) mesh.morphTargetInfluences![0] = share
      free.after(share, holding)
    },
    dispose() {
      geometries.forEach((geometry) => geometry.dispose())
      materials.body.map?.dispose()
      materials.face.map?.dispose()
      for (const material of [
        ...Object.values(materials),
        ...Object.values(inks),
      ])
        material.dispose()
      skeleton.dispose()
    },
  }
}
