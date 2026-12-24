import {
  CustomBlending,
  InstancedBufferGeometry,
  OneFactor,
  SkinnedMesh,
  ZeroFactor,
} from 'three'
import type { MeshStandardMaterial, Object3D } from 'three'
import { HANDS_HEAD, TUCK_UNDER_TOWEL, breathe, getWet } from './coat'
import type { Coat } from './coat'

/** The longest hair the model can ask for, in metres. */
export const LONGEST_HAIR_M = 0.026
/** How many pixels high a picture is that shows single hairs. */
const SINGLE_HAIRS_FROM_PX = 900
/** How many layers of fur you see up to how far away, in metres. */
const FUR_LAYERS = [
  { upTo: 2.5, count: 12 },
  { upTo: 5, count: 8 },
  { upTo: 9, count: 4 },
  { upTo: 16, count: 3 },
]

const VERTEX_HEAD = /* glsl */ `#include <common>
  // Which way the hair lies, and how long it is.
  attribute vec4 _hair;
  attribute vec3 rest;
  uniform float layers;
  varying float height;
  varying vec3 vRest;
  varying float vHair;
  /** The way the hair points, as the camera sees it. */
  varying vec3 vStrand;
  ${HANDS_HEAD}`

const VERTEX_GROW = /* glsl */ `#include <skinning_vertex>
  // From the tips to the skin, so that what is hidden is never coloured.
  height = 1.0 - float(gl_InstanceID) / layers;
  vRest = rest;
  vHair = _hair.w;
  vec3 lie = normalize((skinMatrix * vec4(_hair.xyz, 0.0)).xyz);
  float along = height * _hair.w * ${LONGEST_HAIR_M};
  // A palm lays it flat, the way it strokes. Water does the same everywhere.
  for (int hand = 0; hand < 2; hand++) {
    float press = pressed(hand, transformed);
    vec3 way = hand == 0 ? ways[0] : ways[1];
    lie = normalize(mix(
      lie, normalize((vec4(way, 0.0) * modelMatrix).xyz), press * 0.75
    ));
    along *= 1.0 - 0.7 * press;
  }
  along *= 1.0 - 0.72 * soaked;
  ${TUCK_UNDER_TOWEL}
  along *= 1.0 - tucked;
  // Hair rises first and then leans over, so it overlaps like a real coat.
  transformed += normalize(objectNormal) * along * (1.0 - 0.45 * height);
  transformed += lie * along * height * 1.1;
  transformed.y -= along * height * 0.15;
  vStrand = normalMatrix * normalize(normalize(objectNormal) * (1.1 - height) + lie * 1.2);`

const FRAGMENT_HEAD = /* glsl */ `#include <common>
  varying float height;
  varying vec3 vRest;
  varying float vHair;
  varying vec3 vStrand;
  float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }`

const FRAGMENT_CUT = /* glsl */ `#include <map_fragment>
  vec3 strand = vRest * 1050.0;
  // Hairs and tufts thinner than a pixel blend into each other, and do not
  // sparkle.
  float pixel = length(fwidth(strand));
  float alone = smoothstep(2.2, 0.8, pixel);
  float one = mix(0.5, hash(floor(strand)), alone);
  float locks = hash(floor(vRest * 210.0) + 7.0);
  float tuft = mix(0.5, locks, smoothstep(9.0, 3.0, pixel));
  // Wet hair sticks together in tufts.
  float reach = 0.25 + mix(0.5, 0.15, soaked) * one + mix(0.25, 0.6, soaked) * mix(tuft, lockAt(lockPlace), soaked);
  vec3 middle = fract(strand) - 0.5;
  float edge = 0.95 * (1.0 - height / reach) - length(middle);
  // Hairs thinner than a pixel fade out instead of flickering.
  float blur = clamp(pixel * 0.5, 0.05, 1.0);
  float single = height > reach ? 0.0 : smoothstep(-blur, blur, edge);
  // From afar it is how many of them reach this far: an even coat towards you,
  // and tufts along the outline.
  float outline = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
  float thin = mix(1.4, 2.0 + 5.0 * locks, smoothstep(0.35, 0.85, outline));
  float many = 0.85 * pow(1.0 - height, thin);
  diffuseColor.a = mix(many, single, alone);
  if (vHair < 0.02 || diffuseColor.a < 0.05) discard;
  // Little light reaches the roots, and no two hairs have the same colour.
  float shade = (0.55 + 0.62 * height) * (0.86 + 0.28 * one) * (0.9 + 0.2 * tuft);
  diffuseColor.rgb *= mix(1.0, shade, smoothstep(0.08, 0.35, vHair));`

/**
 * Hair shines in a stripe across the strands and not in a spot, and the light
 * behind an animal glows in the tips. `directLight` still holds the sun here,
 * with its shadow.
 */
const FRAGMENT_LIGHT = /* glsl */ `#include <lights_fragment_end>
  {
    float edge = 1.0 - saturate(dot(geometryNormal, geometryViewDir));
    float tip = height * smoothstep(0.03, 0.3, vHair);
    #if NUM_DIR_LIGHTS > 0 || NUM_SUN_LIGHTS > 0
      vec3 strandWay = normalize(vStrand);
      vec3 between = normalize(directLight.direction + geometryViewDir);
      float across = dot(strandWay, between);
      float lit = saturate(dot(geometryNormal, directLight.direction) + 0.25);
      float stripe = pow(max(0.0, 1.0 - across * across), 28.0);
      reflectedLight.directSpecular += directLight.color * lit * tip * stripe *
        (0.02 + 0.09 * diffuseColor.rgb) * (1.0 + 2.5 * soaked);
      float behind = pow(saturate(dot(-directLight.direction, geometryViewDir)), 3.0);
      reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb *
        behind * edge * edge * tip * 0.35;
    #endif
    reflectedLight.indirectDiffuse *= 1.0 + 0.55 * edge * edge * edge * tip;
  }`

/**
 * Grows fur on a skinned model: the skin is drawn again in thin layers, each
 * a little further out, and each layer keeps only the hairs that reach it. The
 * graphics card repeats them by itself, so all layers are one thing to draw.
 *
 * A model with fur has a second mesh for it, whose material is called `Fur`:
 * the same skin in fewer triangles, without the places that are bare. Its
 * `_hair` attribute says how the hair lies and how long it is.
 */
export function growFur(body: Object3D, coat: Coat) {
  const skins: Array<SkinnedMesh> = []
  body.traverse((part) => {
    if (
      part instanceof SkinnedMesh &&
      (part.material as MeshStandardMaterial).name === 'Fur'
    )
      skins.push(part)
  })
  const layers = { value: FUR_LAYERS[0].count }
  const furs = skins.map((skin) => {
    const geometry = new InstancedBufferGeometry()
    geometry.setIndex(skin.geometry.index)
    for (const [name, attribute] of Object.entries(skin.geometry.attributes))
      geometry.setAttribute(name, attribute)
    geometry.instanceCount = layers.value

    const material = (skin.material as MeshStandardMaterial).clone()
    material.roughness = 1
    material.alphaToCoverage = true
    // How much of a pixel a hair covers must not make the picture see-through.
    material.blending = CustomBlending
    material.blendSrc = OneFactor
    material.blendDst = ZeroFactor
    material.blendSrcAlpha = ZeroFactor
    material.blendDstAlpha = OneFactor
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, coat, { layers })
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', VERTEX_HEAD)
        .replace('#include <skinning_vertex>', VERTEX_GROW)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', FRAGMENT_HEAD)
        .replace('#include <map_fragment>', FRAGMENT_CUT)
        .replace('#include <lights_fragment_end>', FRAGMENT_LIGHT)
      breathe(shader)
      getWet(shader, true)
    }
    material.customProgramCacheKey = () => 'fur'
    const fur = new SkinnedMesh(geometry, material)
    fur.bind(skin.skeleton, skin.bindMatrix)
    fur.frustumCulled = false
    fur.userData.isFur = true
    fur.receiveShadow = true
    skin.parent!.add(fur)
    skin.removeFromParent()
    return fur
  })
  return {
    /**
     * Fewer layers look the same from further away or in a small picture, and
     * none from very far.
     */
    seenFrom(distance: number, pixels: number) {
      const metres = distance * Math.max(1, SINGLE_HAIRS_FROM_PX / pixels)
      const count = FUR_LAYERS.find(({ upTo }) => metres < upTo)?.count ?? 0
      if (count) layers.value = count
      for (const fur of furs) {
        fur.visible = count > 0
        ;(fur.geometry as InstancedBufferGeometry).instanceCount = count
      }
    },
  }
}
