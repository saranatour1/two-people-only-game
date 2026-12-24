import type { BufferGeometry, WebGLProgramParametersWithUniforms } from 'three'
import type { PetLook } from '../../../convex/lib/petLooks'
import type { Coat } from './coat'

/** A place on the head while the model stands still, and its radius, in metres. */
type Spot = readonly [x: number, y: number, z: number, radius: number]
export type Face = { eyes: readonly [Spot, Spot]; nose: Spot }

/** Read off the models. Eyes and noses are painted on, so nothing else knows. */
// prettier-ignore
export const FACES: Record<PetLook['body'], Face> = {
  cat: { eyes: [[-0.0265, 0.3546, 0.2443, 0.0105], [0.0235, 0.355, 0.239, 0.0105]], nose: [0.0035, 0.326, 0.2615, 0.007] },
  'maine-coon': { eyes: [[-0.0086, 0.5373, 0.4613, 0.0112], [0.0494, 0.5385, 0.4458, 0.0112]], nose: [0.0329, 0.5019, 0.4954, 0.0095] },
  sphynx: { eyes: [[-0.0219, 0.4751, 0.3934, 0.0115], [0.0465, 0.4708, 0.3927, 0.0125]], nose: [0.0153, 0.4401, 0.4392, 0.012] },
  dachshund: { eyes: [[-0.0343, 0.3386, 0.3017, 0.0085], [0.0281, 0.3394, 0.2932, 0.0085]], nose: [0.0034, 0.2895, 0.3733, 0.0185] },
  'german-shepherd': { eyes: [[0.0157, 0.6882, 0.5423, 0.0095], [0.08, 0.6856, 0.5328, 0.0095]], nose: [0.0422, 0.6174, 0.6474, 0.021] },
  'golden-retriever': { eyes: [[-0.027, 0.6129, 0.4657, 0.0105], [0.0418, 0.6129, 0.4509, 0.01]], nose: [0.022, 0.5617, 0.5489, 0.021] },
  husky: { eyes: [[-0.0444, 0.6494, 0.4355, 0.0105], [0.0314, 0.6542, 0.4386, 0.0105]], nose: [0.0039, 0.5908, 0.5263, 0.0195] },
  labrador: { eyes: [[-0.0452, 0.6522, 0.4512, 0.0125], [0.0444, 0.6525, 0.4511, 0.0125]], nose: [-0.0004, 0.5987, 0.5464, 0.0225] },
  'mixed-breed': { eyes: [[-0.0516, 0.6584, 0.4281, 0.0105], [0.0252, 0.6594, 0.4295, 0.0105]], nose: [-0.0036, 0.6078, 0.5137, 0.0235] },
}

/** How round an eye is, against its radius on the face. */
const EYE_ROUNDNESS = 1.15

type Shader = WebGLProgramParametersWithUniforms

export function faceVertex(shader: Shader, isHairy: boolean) {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      /* glsl */ `#include <common>
      attribute vec3 rest;
      varying vec3 vRest;
      uniform vec4 eyes[2];
      uniform vec3 gazes[2];
      ${isHairy ? 'attribute vec4 _hair; varying float vHair;' : ''}
      /** The scans have flat or dented eyes. These are balls. */
      vec3 roundEye(vec3 was, vec4 eye, vec3 gaze) {
        vec3 middle = eye.xyz - gaze * eye.w * ${EYE_ROUNDNESS.toFixed(2)};
        float near = 1.0 - smoothstep(1.2, 1.7, distance(rest, eye.xyz) / eye.w);
        return mix(was, normalize(rest - middle), near);
      }`,
    )
    .replace(
      '#include <beginnormal_vertex>',
      /* glsl */ `#include <beginnormal_vertex>
      vRest = rest;
      ${isHairy ? 'vHair = _hair.w;' : ''}
      objectNormal = roundEye(objectNormal, eyes[0], gazes[0]);
      objectNormal = roundEye(objectNormal, eyes[1], gazes[1]);`,
    )
}

export function faceFragment(shader: Shader, isHairy: boolean) {
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      /* glsl */ `#include <common>
      varying vec3 vRest;
      ${isHairy ? 'varying float vHair;' : ''}
      uniform vec4 eyes[2];
      uniform vec4 nose;
      uniform vec2 lids[2];
      uniform float shut;`,
    )
    .replace(
      '#include <map_fragment>',
      /* glsl */ `#include <map_fragment>
      // Between the hairs it is dark.
      ${isHairy ? 'diffuseColor.rgb *= 1.0 - 0.35 * smoothstep(0.05, 0.4, vHair);' : ''}
      float eyeball = 0.0;
      for (int side = 0; side < 2; side++) {
        vec4 eye = side == 0 ? eyes[0] : eyes[1];
        vec3 off = (vRest - eye.xyz) / eye.w;
        float far = length(off);
        if (far > 1.35) continue;
        float ball = 1.0 - smoothstep(0.82, 1.0, far);
        // The upper lid throws a shadow on the eye.
        diffuseColor.rgb *= 1.0 - 0.5 * ball * smoothstep(0.1, 0.95, off.y);
        // It comes down in a curve and leaves a dark line of lashes.
        float lid = mix(1.5, -0.62, shut) + 0.32 * off.x * off.x;
        float under = smoothstep(-0.06, 0.06, off.y - lid) * smoothstep(0.02, 0.1, shut);
        float skin = under * (1.0 - smoothstep(0.93, 1.05, far));
        vec3 color = textureLod(map, side == 0 ? lids[0] : lids[1], 2.5).rgb;
        color *= 0.64 + 0.2 * off.y;
        color *= 1.0 - 0.75 * (1.0 - smoothstep(0.05, 0.24, off.y - lid));
        diffuseColor.rgb = mix(diffuseColor.rgb, color, skin);
        eyeball = max(eyeball, ball * (1.0 - under));
      }
      float snout = 1.0 - smoothstep(0.7, 0.95, distance(vRest, nose.xyz) / nose.w);`,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      /* glsl */ `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.36, snout);
      roughnessFactor = mix(roughnessFactor, 0.14, eyeball);`,
    )
    .replace(
      '#include <normal_fragment_maps>',
      /* glsl */ `#include <normal_fragment_maps>
      normal = normalize(mix(normal, nonPerturbedNormal, eyeball));`,
    )
}

/**
 * Finds out which way the eyes look, and a place just above each of them that
 * has the colour of its lid. The geometry needs `rest`.
 */
export function findEyes({ attributes }: BufferGeometry, coat: Coat) {
  const { rest, normal, uv } = attributes
  for (const [side, eye] of coat.eyes.value.entries()) {
    const gaze = coat.gazes.value[side].set(0, 0, 0)
    let closest = Infinity
    for (let at = 0; at < rest.count; at++) {
      const x = rest.getX(at) - eye.x
      const y = rest.getY(at) - eye.y
      const z = rest.getZ(at) - eye.z
      if (Math.hypot(x, y, z) < eye.w * 1.4) {
        gaze.x += normal.getX(at)
        gaze.y += normal.getY(at)
        gaze.z += normal.getZ(at)
      }
      const off = Math.hypot(x, y - eye.w * 2.4, z)
      if (off > closest) continue
      closest = off
      coat.lids.value[side].set(uv.getX(at), uv.getY(at))
    }
    gaze.normalize()
  }
}
