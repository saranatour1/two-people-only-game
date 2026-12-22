import { Color, SkinnedMesh, Vector3 } from 'three'
import type { MeshStandardMaterial, Object3D } from 'three'
import { BufferAttribute } from 'three'

const LAYERS = 11
/** Length of the longest hairs, in metres. */
const LENGTH = 0.017

/** Hair is short on the face and paws, long on the back, chest and tail. */
function hairLength({ y, z }: Vector3) {
  const { smoothstep } = SMOOTH
  const face = 1 - smoothstep(z, 0.12, 0.17)
  const paws = smoothstep(y, 0.02, 0.13)
  return 0.16 + 0.84 * face * paws
}
const SMOOTH = {
  smoothstep: (value: number, from: number, to: number) => {
    const share = Math.min(1, Math.max(0, (value - from) / (to - from)))
    return share * share * (3 - 2 * share)
  },
}

/**
 * Grows fur on a skinned model: the skin is drawn again in thin layers, each
 * a little further out, and each layer keeps only the hairs that reach it.
 */
export function growFur(body: Object3D) {
  const skins: Array<SkinnedMesh> = []
  body.traverse((part) => {
    if (
      part instanceof SkinnedMesh &&
      (part.material as MeshStandardMaterial).name === 'Fur'
    )
      skins.push(part)
  })
  for (const skin of skins) {
    const geometry = skin.geometry.clone()
    const count = geometry.attributes.position.count
    const hair = new Float32Array(count)
    const rest = new Float32Array(count * 3)
    const point = new Vector3()
    for (let index = 0; index < count; index++) {
      skin.getVertexPosition(index, point)
      hair[index] = hairLength(point)
      point.toArray(rest, index * 3)
    }
    geometry.setAttribute('hair', new BufferAttribute(hair, 1))
    geometry.setAttribute('rest', new BufferAttribute(rest, 3))

    for (let layer = 1; layer <= LAYERS; layer++) {
      const height = layer / LAYERS
      const material = (skin.material as MeshStandardMaterial).clone()
      material.color = new Color().setScalar(0.72 + 0.4 * height)
      material.roughness = 0.9
      material.onBeforeCompile = (shader) => {
        shader.uniforms.height = { value: height }
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            `#include <common>
            attribute float hair;
            attribute vec3 rest;
            uniform float height;
            varying vec3 vRest;`,
          )
          .replace(
            '#include <skinning_vertex>',
            `#include <skinning_vertex>
            vRest = rest;
            transformed += normalize(objectNormal) * hair * height * ${LENGTH};
            // Hair lies back towards the tail and hangs a little.
            transformed += vec3(0.0, -0.35, -0.65) * hair * height * height * ${LENGTH};`,
          )
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float height;
            varying vec3 vRest;
            float hash(vec3 p) {
              p = fract(p * 0.3183099 + 0.1);
              p *= 17.0;
              return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
            }`,
          )
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>
            vec3 strand = vRest * vec3(620.0, 620.0, 380.0);
            float reach = 0.35 + 0.65 * hash(floor(strand));
            vec3 middle = fract(strand) - 0.5;
            float thick = 0.85 * (1.0 - height / reach);
            if (height > reach || dot(middle, middle) > thick * thick) discard;`,
          )
      }
      material.customProgramCacheKey = () => 'fur'
      const shell = new SkinnedMesh(geometry, material)
      shell.bind(skin.skeleton, skin.bindMatrix)
      shell.frustumCulled = false
      shell.receiveShadow = true
      skin.parent!.add(shell)
    }
    skin.frustumCulled = false
  }
}
