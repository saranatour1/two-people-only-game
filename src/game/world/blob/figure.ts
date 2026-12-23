import {
  BackSide,
  BufferAttribute,
  Color,
  Float32BufferAttribute,
  Group,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Skeleton,
  SkinnedMesh,
  Vector3,
} from 'three'
import type { Bone, BufferGeometry, Material, Object3D } from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { Look } from '../../../../convex/lib/look'
import {
  INK,
  crayonTexture,
  drawBody,
  drawFace,
  paletteOf,
  placeOf,
} from './draw'
import type { Mood } from './draw'
import { arms } from './arms'
import {
  ARM,
  bodyOf,
  faceOf,
  jointsOf,
  limbsOf,
  spreadAt,
  squeezed,
} from './shape'
import type { Clay } from './clay'

/** An outline as thick as a pencil line, from close by and from far away. */
export function inkMaterial() {
  const material = new MeshBasicMaterial({ color: INK, side: BackSide })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <morphtarget_vertex>',
      `#include <morphtarget_vertex>
      float away = -(modelViewMatrix * vec4(0.0, 1.0, 0.0, 1.0)).z;
      float waver = sin(position.x * 41.0 + position.y * 23.0) * sin(position.z * 37.0 + position.y * 31.0);
      transformed += normal * 0.0062 * clamp(away / 4.0, 0.7, 3.0) * (1.0 + 0.35 * waver);`,
    )
  }
  material.customProgramCacheKey = () => 'ink'
  return material
}

/** A blob on its bones, without colors. */
export function makeFigure(
  rig: Object3D,
  look: Pick<Look, 'person' | 'outfit'>,
) {
  const figure = clone(rig)
  figure.position.set(0, 0, 0)
  const boneOf = (name: string) => figure.getObjectByName(name) as Bone
  for (const side of ['L', 'R'])
    for (const part of ['Forearm', 'Hand'])
      boneOf(`Bip01_${side}_${part}`).position.multiplyScalar(ARM)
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

  const ink = inkMaterial()
  const materials = {
    body: new MeshStandardMaterial({ roughness: 1 }),
    limbs: new MeshStandardMaterial({
      roughness: 1,
      vertexColors: true,
      map: crayonTexture(),
    }),
    face: new MeshStandardMaterial({
      roughness: 1,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  }
  const meshes = new Group()
  figure.add(meshes)
  const geometries: Array<BufferGeometry> = []
  const add = (geometry: BufferGeometry, material: Material) => {
    const mesh = new SkinnedMesh(geometry, material)
    // Its box is measured standing still, so it would vanish mid-stride.
    mesh.frustumCulled = false
    mesh.castShadow = material !== ink && material !== materials.face
    mesh.receiveShadow = material !== ink
    meshes.add(mesh)
    mesh.bind(skeleton)
    return mesh
  }
  const geometryOf = (clay: Clay) => {
    const geometry = clay.geometry(boneAt)
    geometries.push(geometry)
    return geometry
  }

  const body = geometryOf(bodyOf(look))
  const low = body.attributes.position.clone() as BufferAttribute
  for (let i = 0; i < low.count; i++) {
    const y = low.getY(i)
    const wider = spreadAt(y)
    low.setXYZ(i, low.getX(i) * wider, squeezed(y), low.getZ(i) * wider)
  }
  body.morphAttributes.position = [low]
  const bodies = [add(body, materials.body), add(body, ink)]

  const clay = limbsOf(look, jointAt)
  const limbs = geometryOf(clay)
  const tints = new Float32BufferAttribute(clay.slots.length * 3, 3)
  limbs.setAttribute('color', tints)
  add(limbs, materials.limbs)
  add(limbs, ink)
  add(geometryOf(faceOf(look)), materials.face).renderOrder = 1

  const thighs = ['L', 'R'].map((side) => ({
    from: boneOf(`Bip01_${side}_Thigh`),
    to: boneOf(`Bip01_${side}_Calf`),
  }))
  const [from, to] = [new Vector3(), new Vector3()]
  const free = arms(figure, skeleton, look)

  return {
    figure,
    /** Draws them anew, in the colors of `look`. */
    paint(next: Look) {
      const colors = paletteOf(next)
      materials.body.map?.dispose()
      materials.face.map?.dispose()
      materials.body.map = drawBody(next, colors)
      materials.face.map = drawFace(next, colors)
      materials.body.needsUpdate = materials.face.needsUpdate = true
      const color = new Color()
      clay.slots.forEach((slot, i) => {
        color.set(colors[slot])
        tints.setXYZ(i, color.r, color.g, color.b)
      })
      tints.needsUpdate = true
    },
    wear(mood: Mood) {
      materials.face.map?.offset.set(...placeOf(mood))
    },
    /** Call it before each animation. */
    loosen: free.before,
    /**
     * Tucks the body in while both legs are up, and keeps the arms out of it.
     * Call it when everything else is in place.
     */
    settle(holding: number) {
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
      const share = Math.min(1, Math.max(0, (Math.min(...lifted) - 0.12) / 0.6))
      for (const mesh of bodies) mesh.morphTargetInfluences![0] = share
      free.after(share, holding)
    },
    dispose() {
      geometries.forEach((geometry) => geometry.dispose())
      materials.body.map?.dispose()
      materials.face.map?.dispose()
      for (const material of [...Object.values(materials), ink])
        material.dispose()
      skeleton.dispose()
    },
  }
}
