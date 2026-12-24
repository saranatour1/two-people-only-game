import { Vector2, Vector3, Vector4 } from 'three'
import type {
  MeshStandardMaterial,
  WebGLProgramParametersWithUniforms,
} from 'three'
import { FACES, faceFragment, faceVertex } from './pet-face'
import type { Face } from './pet-face'
import type { Touch } from './touch'

/**
 * What happens to the coat of one pet: how wet it is, and the hands that press
 * it down. Its materials share this, so change the values and not the objects.
 */
export const makeCoat = (body: keyof typeof FACES) => ({
  wet: { value: 0 },
  soap: { value: 0 },
  /** Where a hand is, and how firmly it presses. */
  hands: { value: [new Vector4(), new Vector4()] },
  /** Which way it strokes. */
  ways: { value: [new Vector3(0, 0, 1), new Vector3(0, 0, 1)] },
  /** How far the ribs are out, in metres, and where they are. */
  breath: { value: 0 },
  ribs: { value: new Vector3() },
  /** How far the eyes are shut, from 0 to 1. */
  shut: { value: 0 },
  ...faceOf(FACES[body]),
})
export type Coat = ReturnType<typeof makeCoat>

const faceOf = ({ eyes, nose }: Face) => ({
  eyes: { value: eyes.map((eye) => new Vector4(...eye)) },
  nose: { value: new Vector4(...nose) },
  /** Which way the eyes look, and where the picture has the colour of the lids. */
  gazes: { value: [new Vector3(0, 0, 1), new Vector3(0, 0, 1)] },
  lids: { value: [new Vector2(), new Vector2()] },
})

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
  uniform float wet;`
/** Wet hair is darker, and it shines. */
export const WET_COLOR = /* glsl */ `
  diffuseColor.rgb = mix(
    diffuseColor.rgb,
    pow(diffuseColor.rgb, vec3(1.25)) * 0.62,
    wet
  );`
export const WET_SHINE = /* glsl */ `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.34, wet);`

type Shader = WebGLProgramParametersWithUniforms

/** The ribs go out and in, on the skin and the fur alike. It needs `rest`. */
export function breathe(shader: Shader) {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform float breath;
      uniform vec3 ribs;`,
    )
    .replace(
      '#include <project_vertex>',
      `{
        vec3 off = (rest - ribs) * vec3(1.0, 1.0, 0.6);
        transformed += normalize(objectNormal) * breath * exp(-dot(off, off) * 60.0);
      }
      #include <project_vertex>`,
    )
}

export function wetFragment(shader: Shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', WET_HEAD)
    .replace('#include <map_fragment>', `#include <map_fragment>${WET_COLOR}`)
    .replace('#include <roughnessmap_fragment>', WET_SHINE)
}

/** Lets the skin get wet, feel hands, breathe and look at you. */
export function feelCoat(
  material: MeshStandardMaterial,
  coat: Coat,
  /** Whether fur grows on it, which keeps the light from the skin. */
  isHairy: boolean,
) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, coat)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${HANDS_HEAD}`)
      .replace(
        '#include <skinning_vertex>',
        `#include <skinning_vertex>${DENT}`,
      )
    faceVertex(shader, isHairy)
    faceFragment(shader, isHairy)
    breathe(shader)
    wetFragment(shader)
  }
  material.customProgramCacheKey = () => `coat ${isHairy}`
}
