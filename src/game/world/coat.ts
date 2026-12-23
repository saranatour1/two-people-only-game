import { Vector3, Vector4 } from 'three'
import type {
  MeshStandardMaterial,
  WebGLProgramParametersWithUniforms,
} from 'three'
import type { Touch } from './touch'

/**
 * What happens to the coat of one pet: how wet it is, and the hands that press
 * it down. Its materials share this, so change the values and not the objects.
 */
export const makeCoat = () => ({
  wet: { value: 0 },
  soap: { value: 0 },
  /** Where a hand is, and how firmly it presses. */
  hands: { value: [new Vector4(), new Vector4()] },
  /** Which way it strokes. */
  ways: { value: [new Vector3(0, 0, 1), new Vector3(0, 0, 1)] },
})
export type Coat = ReturnType<typeof makeCoat>

export function feelHands(coat: Coat, hands: ReadonlyArray<Touch>) {
  for (const [index, spot] of coat.hands.value.entries()) {
    const hand = hands.at(index)
    if (!hand) {
      spot.w = 0
      continue
    }
    spot.set(hand.at.x, hand.at.y, hand.at.z, hand.press)
    coat.ways.value[index].copy(hand.way)
  }
}

/** For the head of a vertex shader: `pressed` and what it needs. */
export const HANDS_HEAD = /* glsl */ `
  uniform vec4 hands[2];
  uniform vec3 ways[2];
  uniform float wet;
  /** How much a hand presses on a place, given in the space of the model. */
  float pressed(int hand, vec3 place) {
    vec4 there = modelMatrix * vec4(place, 1.0);
    vec4 it = hand == 0 ? hands[0] : hands[1];
    return it.w * smoothstep(0.15, 0.03, distance(there.xyz, it.xyz));
  }`

/** The skin gives way under a palm. */
export const DENT = /* glsl */ `
  transformed -= normalize(objectNormal) * 0.012 / length(modelMatrix[0].xyz)
    * max(pressed(0, transformed), pressed(1, transformed));`

export const WET_HEAD = /* glsl */ `#include <common>
  uniform float wet;
  uniform float soap;`
/** Wet hair is darker, and it shines. */
export const WET_COLOR = /* glsl */ `
  diffuseColor.rgb = mix(
    diffuseColor.rgb,
    pow(diffuseColor.rgb, vec3(1.25)) * 0.62,
    wet
  );
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86), soap * 0.22);`
export const WET_SHINE = /* glsl */ `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.34, wet);`

type Shader = WebGLProgramParametersWithUniforms

export function wetFragment(shader: Shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', WET_HEAD)
    .replace('#include <map_fragment>', `#include <map_fragment>${WET_COLOR}`)
    .replace('#include <roughnessmap_fragment>', WET_SHINE)
}

/** Lets a material without fur get wet and feel hands. */
export function feelCoat(material: MeshStandardMaterial, coat: Coat) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, coat)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${HANDS_HEAD}`)
      .replace(
        '#include <skinning_vertex>',
        `#include <skinning_vertex>${DENT}`,
      )
    wetFragment(shader)
  }
  material.customProgramCacheKey = () => 'coat'
}
