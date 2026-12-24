import {
  BufferAttribute,
  MeshStandardMaterial,
  SkinnedMesh,
  Vector3,
  Vector4,
} from 'three'
import type { Object3D, WebGLProgramParametersWithUniforms } from 'three'
import type { Coat } from './coat'
import { HANDS_HEAD } from './coat'
import { LONGEST_HAIR_M } from './fur'
import { SOAK_HEAD } from './soak'

/** Smooth heaps that run into each other, and nothing like single balls. */
const HEAPS_SHADER = /* glsl */ `
  float sudsHash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  /** From 0 between the heaps to 1 on top of one. */
  float heaps(vec3 place) {
    vec3 cell = floor(place);
    vec3 inside = place - cell;
    float sum = 0.0;
    for (int x = -1; x <= 1; x++)
      for (int y = -1; y <= 1; y++)
        for (int z = -1; z <= 1; z++) {
          vec3 at = vec3(x, y, z);
          vec3 key = cell + at + 50.0;
          vec3 middle = at + 0.2 + 0.6 * vec3(
            sudsHash(key), sudsHash(key + 17.0), sudsHash(key + 41.0)
          );
          sum += exp(-7.0 * dot(inside - middle, inside - middle));
        }
    return clamp(sum / 1.5, 0.0, 1.0);
  }
  float soft(vec3 place) {
    vec3 cell = floor(place);
    vec3 part = smoothstep(0.0, 1.0, place - cell);
    cell += 50.0;
    return mix(
      mix(
        mix(sudsHash(cell), sudsHash(cell + vec3(1, 0, 0)), part.x),
        mix(sudsHash(cell + vec3(0, 1, 0)), sudsHash(cell + vec3(1, 1, 0)), part.x),
        part.y
      ),
      mix(
        mix(sudsHash(cell + vec3(0, 0, 1)), sudsHash(cell + vec3(1, 0, 1)), part.x),
        mix(sudsHash(cell + vec3(0, 1, 1)), sudsHash(cell + vec3(1, 1, 1)), part.x),
        part.y
      ),
      part.z
    );
  }
  /** How deep it lies there: below 0 there is none. It spreads in patches. */
  float depthAt(vec3 place, float holds, float soap) {
    return holds * soap * 1.1 - 0.1 - 0.85 * soft(place * 24.0)
      - 0.3 * (soft(place * 85.0) - 0.5);
  }`

/** On wet hair it lies this much higher than on skin, times how long that is. */
const HIGHER_ON_HAIR = (LONGEST_HAIR_M * 0.24).toFixed(4)

/** A material for lather. It needs `rest` and `holds` on every vertex. */
export function makeLather(
  soap: { value: number },

  /** How high it piles up, in metres, on the skin and on its heaps. */
  { least, most }: { least: number; most: number },
  /** The coat it is on, which says where it is and which hands are in it. */
  coat?: Coat,
  isHairy = false,
) {
  const material = new MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.55,
    // Light comes through it, so no side of it is ever grey.
    emissive: '#ffffff',
    emissiveIntensity: 0.14,
  })
  // Thin lather lets the hair show through.
  material.alphaToCoverage = true
  const here = (place: string) => (coat ? `foamAt(${place}, soap)` : 'soap')
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, coat, { soap })
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 rest;
        attribute float holds;
        ${coat ? HANDS_HEAD : 'uniform float soap;'}
        ${isHairy ? 'attribute vec4 _hair;' : ''}
        varying vec3 vRest;
        varying float vHolds;
        ${HEAPS_SHADER}`,
      )
      .replace(
        '#include <project_vertex>',
        `vRest = rest;
        vHolds = holds;
        float deep = smoothstep(0.0, 0.6, depthAt(rest, holds, ${here('rest')}));
        // Fingers go into it.
        ${coat ? 'deep *= 1.0 - 0.9 * max(pressed(0, transformed), pressed(1, transformed));' : ''}
        transformed += normalize(objectNormal) * deep *
          (${isHairy ? `_hair.w * ${HIGHER_ON_HAIR} + ` : ''}${least.toFixed(4)} + ${most.toFixed(4)} * heaps(rest * 21.0));
        #include <project_vertex>`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float soap;
        varying vec3 vRest;
        varying float vHolds;
        ${coat ? SOAK_HEAD : ''}
        ${HEAPS_SHADER}`,
      )
      .replace(
        '#include <map_fragment>',
        `float deep = depthAt(vRest, vHolds, ${here('vRest')});
        if (deep < 0.02) discard;
        float heap = heaps(vRest * 21.0);
        float fine = heaps(vRest * 120.0);
        // Thin at its edges, with holes between the bubbles.
        diffuseColor.a = smoothstep(0.0, 0.4, deep + 0.25 * (fine - 0.5));
        // Light gets lost between the heaps.
        diffuseColor.rgb *= mix(vec3(0.86, 0.92, 0.96), vec3(1.0), heap * 0.6 + fine * 0.4);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          float high = heap * 0.012 + fine * 0.0022;
          vec3 alongX = dFdx(-vViewPosition), alongY = dFdy(-vViewPosition);
          vec3 one = cross(alongY, normal), two = cross(normal, alongX);
          float area = dot(alongX, one);
          vec3 slope = sign(area) * (dFdx(high) * one + dFdy(high) * two);
          normal = normalize(abs(area) * normal - slope);
        }`,
      )
  }
  material.customProgramCacheKey = () =>
    `lather ${least} ${most} ${!!coat} ${isHairy}`
  return material
}

/** The bones that a bone carries, and itself. */
function carriedBy(bone: Object3D | undefined) {
  const all = new Set<Object3D>()
  bone?.traverse((part) => all.add(part))
  return all
}

/**
 * Grows lather on a skinned model: its skin once more, piled up in heaps. The
 * face, the ears and the feet stay free, so that it still looks like itself.
 */
export function growSuds(body: Object3D, coat: Coat, head: string) {
  let skin: SkinnedMesh | null = null
  body.traverse((part) => {
    if (!(part instanceof SkinnedMesh) || part.userData.isFur) return
    const count = part.geometry.attributes.position.count
    if (!skin || count > skin.geometry.attributes.position.count) skin = part
  })
  if (!skin) return null
  const { geometry: whole, skeleton, bindMatrix, parent } = skin as SkinnedMesh
  const geometry = whole.clone()
  const { position, normal, skinIndex, skinWeight } = geometry.attributes
  const onHead = carriedBy(body.getObjectByName(head))
  const isHead = skeleton.bones.map((bone) => onHead.has(bone))

  const { count } = position
  const rest = new Float32Array(count * 3)
  const point = new Vector3()
  let [low, high] = [Infinity, -Infinity]
  const shares = new Float32Array(count)
  const [index, weight] = [new Vector4(), new Vector4()]
  for (let at = 0; at < count; at++) {
    ;(skin as SkinnedMesh).getVertexPosition(at, point).toArray(rest, at * 3)
    index.fromBufferAttribute(skinIndex as BufferAttribute, at)
    weight.fromBufferAttribute(skinWeight as BufferAttribute, at)
    for (const key of ['x', 'y', 'z', 'w'] as const)
      if (isHead[index[key]]) shares[at] += weight[key]
    if (shares[at] > 0.1) continue
    low = Math.min(low, point.y)
    high = Math.max(high, point.y)
  }
  const holds = new Float32Array(count)
  for (let at = 0; at < count; at++) {
    const up = (rest[at * 3 + 1] - low) / (high - low)
    const under = Math.min(1, Math.max(0.5, normal.getY(at) + 1.3))
    const legs = Math.min(1, Math.max(0, (up - 0.22) / 0.2))
    holds[at] = Math.max(0, 1 - shares[at] * 2.5) * under * legs
  }
  geometry.setAttribute('rest', new BufferAttribute(rest, 3))
  geometry.setAttribute('holds', new BufferAttribute(holds, 1))
  const suds = new SkinnedMesh(
    geometry,
    makeLather(
      coat.soap,
      { least: 0.003, most: 0.013 },
      coat,
      '_hair' in geometry.attributes,
    ),
  )
  suds.bind(skeleton, bindMatrix)
  suds.frustumCulled = false
  // Not the pet itself, for whoever looks for its skin.
  suds.userData.isFur = true
  suds.castShadow = true
  suds.receiveShadow = true
  suds.visible = false
  parent!.add(suds)
  return suds
}
