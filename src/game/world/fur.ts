import { BufferAttribute, SkinnedMesh, Vector3 } from 'three'
import type { MeshStandardMaterial, Object3D } from 'three'
import { HANDS_HEAD, wetFragment } from './coat'
import type { Coat } from './coat'

const LAYERS = 16
/** The longest hair the model can ask for, in metres. */
const LONGEST = 0.026

const VERTEX_HEAD = /* glsl */ `#include <common>
  // Which way the hair lies, and how long it is.
  attribute vec4 _hair;
  attribute vec3 rest;
  uniform float height;
  varying vec3 vRest;
  varying float vHair;
  ${HANDS_HEAD}`

const VERTEX_GROW = /* glsl */ `#include <skinning_vertex>
  vRest = rest;
  vHair = _hair.w;
  vec3 lie = normalize((skinMatrix * vec4(_hair.xyz, 0.0)).xyz);
  float along = height * _hair.w * ${LONGEST};
  // A palm lays it flat, the way it strokes. Water does the same everywhere.
  for (int hand = 0; hand < 2; hand++) {
    float press = pressed(hand, transformed);
    vec3 way = hand == 0 ? ways[0] : ways[1];
    lie = normalize(mix(
      lie, normalize((vec4(way, 0.0) * modelMatrix).xyz), press * 0.75
    ));
    along *= 1.0 - 0.7 * press;
  }
  along *= 1.0 - 0.6 * wet;
  // Hair rises first and then leans over, so it overlaps like a real coat.
  transformed += normalize(objectNormal) * along * (1.0 - 0.45 * height);
  transformed += lie * along * height * 1.1;
  transformed.y -= along * height * 0.15;`

const FRAGMENT_HEAD = /* glsl */ `#include <common>
  uniform float height;
  varying vec3 vRest;
  varying float vHair;
  float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }`

const FRAGMENT_CUT = /* glsl */ `#include <map_fragment>
  vec3 strand = vRest * 1050.0;
  float one = hash(floor(strand));
  float tuft = hash(floor(vRest * 210.0) + 7.0);
  // Wet hair sticks together in tufts.
  float reach = 0.25 + mix(0.5, 0.15, wet) * one + mix(0.25, 0.6, wet) * tuft;
  vec3 middle = fract(strand) - 0.5;
  float edge = 0.95 * (1.0 - height / reach) - length(middle);
  // Hairs thinner than a pixel fade out instead of flickering.
  float blur = clamp(length(fwidth(strand)) * 0.5, 0.05, 1.0);
  diffuseColor.a = smoothstep(-blur, blur, edge);
  if (vHair < 0.02 || height > reach || diffuseColor.a < 0.05) discard;
  // Little light reaches the roots, and no two hairs have the same colour.
  float shade = (0.55 + 0.62 * height) * (0.86 + 0.28 * one);
  diffuseColor.rgb *= mix(1.0, shade, smoothstep(0.08, 0.35, vHair));`

/** Leaves out the triangles that have no hair, such as the nose. */
function hairyTriangles(index: BufferAttribute, hair: BufferAttribute) {
  const kept: Array<number> = []
  for (let at = 0; at < index.count; at += 3) {
    const corners = [index.getX(at), index.getX(at + 1), index.getX(at + 2)]
    if (corners.some((corner) => hair.getW(corner) > 0.02))
      kept.push(...corners)
  }
  return kept
}

/**
 * Grows fur on a skinned model: the skin is drawn again in thin layers, each
 * a little further out, and each layer keeps only the hairs that reach it.
 * The model's `_hair` attribute says how long the hair is and how it lies.
 * Returns the layers, from the skin outwards.
 */
export function growFur(body: Object3D, coat: Coat) {
  const shells: Array<SkinnedMesh> = []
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
    const rest = new Float32Array(count * 3)
    const point = new Vector3()
    for (let index = 0; index < count; index++)
      skin.getVertexPosition(index, point).toArray(rest, index * 3)
    geometry.setAttribute('rest', new BufferAttribute(rest, 3))
    geometry.setIndex(
      hairyTriangles(
        geometry.index!,
        geometry.attributes._hair as BufferAttribute,
      ),
    )

    for (let layer = 1; layer <= LAYERS; layer++) {
      const height = layer / LAYERS
      const material = (skin.material as MeshStandardMaterial).clone()
      material.roughness = 1
      material.normalMap = null
      material.alphaToCoverage = true
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, coat, { height: { value: height } })
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', VERTEX_HEAD)
          .replace('#include <skinning_vertex>', VERTEX_GROW)
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', FRAGMENT_HEAD)
          .replace('#include <map_fragment>', FRAGMENT_CUT)
        wetFragment(shader)
      }
      material.customProgramCacheKey = () => 'fur'
      const shell = new SkinnedMesh(geometry, material)
      shell.bind(skin.skeleton, skin.bindMatrix)
      shell.frustumCulled = false
      shell.userData.isFur = true
      shell.receiveShadow = true
      skin.parent!.add(shell)
      shells.push(shell)
    }
    skin.frustumCulled = false
  }
  return shells
}
