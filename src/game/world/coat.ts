import { Vector2, Vector3, Vector4 } from 'three'
import type {
  MeshStandardMaterial,
  WebGLProgramParametersWithUniforms,
} from 'three'
import { FACES, faceFragment, faceVertex } from './pet-face'
import type { Face } from './pet-face'
import { SOAK_HEAD, makeSoak } from './soak'
import type { Touch } from './touch'

/**
 * What happens to the coat of one pet: how wet it is, and the hands that press
 * it down. Its materials share this, so change the values and not the objects.
 */
export const makeCoat = (body: keyof typeof FACES) => ({
  wet: { value: 0 },
  soap: { value: 0 },
  /** Where on it the water and the lather are. */
  ...makeSoak(),
  /** Where a hand is, and how firmly it presses. */
  hands: { value: [new Vector4(), new Vector4()] },
  /** Where a towel lies: from, to, how far down it hangs, and if it is there. */
  towels: { value: [new Vector4(), new Vector4()] },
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
  uniform vec4 towels[2];
  uniform float wet;
  uniform float soap;
  varying float soaked;
  ${SOAK_HEAD}
  /** How much a hand presses on a place, given in the space of the model. */
  float pressed(int hand, vec3 place) {
    vec4 there = modelMatrix * vec4(place, 1.0);
    vec4 it = hand == 0 ? hands[0] : hands[1];
    return it.w * smoothstep(0.15, 0.03, distance(there.xyz, it.xyz));
  }
  /** 1 under a towel, for a place on the body as it stands. */
  float tuckedIn(vec3 place) {
    float most = 0.0;
    for (int index = 0; index < 2; index++) {
      vec4 it = towels[index];
      if (it.w <= 0.0) continue;
      most = max(most,
        smoothstep(it.x, it.x + 0.02, place.z) *
        smoothstep(it.y, it.y - 0.02, place.z) *
        smoothstep(it.z, it.z + 0.03, place.y));
    }
    return most;
  }`

/** Nothing of the pet comes through a towel that a hand presses down. */
export const TUCK_UNDER_TOWEL = /* glsl */ `
  float tucked = tuckedIn(rest);
  transformed -= tucked * (skinMatrix * vec4(
    // The legs even more than the back.
    rest.x * mix(0.38, 0.6, smoothstep(0.0, -0.05, rest.y - soakBox.z)), max(0.0, rest.y - soakBox.z) * 0.3, 0.0, 0.0
  )).xyz;`

/** The skin gives way under a palm. */
export const DENT_UNDER_PALM = /* glsl */ `
  transformed -= normalize(objectNormal) * 0.012 / length(modelMatrix[0].xyz)
    * max(pressed(0, transformed), pressed(1, transformed));`

export const WET_HEAD = /* glsl */ `#include <common>
  varying float soaked;
  varying float foamy;
  varying vec3 lockPlace;
  float lockHash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  /** Wet hair hangs together in pointed strands: 1 on one, 0 between two. */
  float lockAt(vec3 place) {
    vec3 cell = floor(place);
    vec3 part = place - cell;
    part = part * part * (3.0 - 2.0 * part);
    cell += 60.0;
    vec2 next = vec2(1.0, 0.0);
    return mix(
      mix(
        mix(lockHash(cell), lockHash(cell + next.xyy), part.x),
        mix(lockHash(cell + next.yxy), lockHash(cell + next.xxy), part.x),
        part.y
      ),
      mix(
        mix(lockHash(cell + next.yyx), lockHash(cell + next.xyx), part.x),
        mix(lockHash(cell + next.yxx), lockHash(cell + next.xxx), part.x),
        part.y
      ),
      part.z
    );
  }`
/** Wet hair is much darker, most of all between the strands, and it shines. */
export const WET_COLOR = /* glsl */ `
  float lock = smoothstep(0.25, 0.75, lockAt(lockPlace));
  diffuseColor.rgb = mix(
    diffuseColor.rgb,
    pow(diffuseColor.rgb, vec3(1.3)) * (0.3 + 0.42 * lock),
    soaked
  );
  // Lather sits between the hairs, thicker in some places than in others.
  float lather = foamy *
    (0.2 + 0.6 * smoothstep(0.25, 0.8, lockAt(lockPlace * 0.45 + 9.0)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), lather);`
export const WET_SHINE = /* glsl */ `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, 0.72 - 0.32 * lock, soaked * (1.0 - 0.7 * foamy));`

type Shader = WebGLProgramParametersWithUniforms

/** Says how wet a place is, and which strand it is part of. It needs `rest`. */
const soakVertex = (shader: Shader, isHairy: boolean) => {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      varying float foamy;
      varying vec3 lockPlace;`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      soaked = soakedAt(rest, wet);
      foamy = rubbedInAt(rest, soap);
      {
        vec3 down = ${isHairy ? 'normalize(_hair.xyz + vec3(0.0, -0.001, 0.0))' : 'vec3(0.0, -0.8, -0.6)'};
        // Long along the hair, and thin across it.
        float along = dot(rest, down);
        lockPlace = (rest - down * along) * 150.0 + down * along * 22.0;
      }`,
    )
}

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

export function getWet(shader: Shader, isHairy: boolean) {
  soakVertex(shader, isHairy)
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', WET_HEAD)
    .replace('#include <map_fragment>', `#include <map_fragment>${WET_COLOR}`)
    .replace('#include <roughnessmap_fragment>', WET_SHINE)
    .replace(
      '#include <emissivemap_fragment>',
      // Light comes through it, so it is never grey.
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(0.16) * lather;`,
    )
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
        `#include <skinning_vertex>${DENT_UNDER_PALM}${TUCK_UNDER_TOWEL}`,
      )
    faceVertex(shader, isHairy)
    faceFragment(shader, isHairy)
    breathe(shader)
    getWet(shader, isHairy)
  }
  material.customProgramCacheKey = () => `coat ${isHairy}`
}
