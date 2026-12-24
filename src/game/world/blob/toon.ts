import {
  BackSide,
  Color,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Vector3,
} from 'three'
import type {
  MeshStandardMaterialParameters,
  WebGLProgramParametersWithUniforms,
} from 'three'

/** Everything about people is drawn with this pen. */
export const INK_COLOR = '#17121a'

/** What a color is multiplied with in the shadow, and where the light is from. */
const SHADOW_LOOK = new Color('#c3bccb')
const FROM = new Vector3(0.62, 0.32, 0.72).normalize()
/** The tone curve of the rooms washes colors out, so they go in stronger. */
const COLOR_BOOST = 1.45

/**
 * One flat color and one flat shadow, like in a cartoon. The room lights it, but
 * all of it alike: otherwise there would be soft shades again.
 */
export function toon(
  parameters: MeshStandardMaterialParameters = {},
  more?: {
    key: string
    change: (shader: WebGLProgramParametersWithUniforms) => void
  },
) {
  const material = new MeshStandardMaterial({ roughness: 1, ...parameters })
  material.onBeforeCompile = (shader) => {
    more?.change(shader)
    shader.uniforms.toonDark = { value: SHADOW_LOOK }
    shader.uniforms.toonFrom = { value: FROM }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 toonDark;
        uniform vec3 toonFrom;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float lit = dot(normal, toonFrom);
        float soft = fwidth(lit) * 0.8 + 0.004;
        diffuseColor.rgb *= mix(toonDark, vec3(1.0), smoothstep(0.02 - soft, 0.02 + soft, lit));
        float grey = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        diffuseColor.rgb = max(vec3(0.0), mix(vec3(grey), diffuseColor.rgb, ${COLOR_BOOST.toFixed(2)}));
        normal = normalize((viewMatrix * vec4(0.0, 0.7, 0.0, 0.0)).xyz + vec3(0.0, 0.0, 0.7));`,
      )
  }
  material.customProgramCacheKey = () => `toon-${more?.key ?? ''}`
  return material
}

/** A thick outline, about as wide on the screen from close by as from far. */
export function inkMaterial(thick = 0.0125) {
  const material = new MeshBasicMaterial({ color: INK_COLOR, side: BackSide })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <morphtarget_vertex>',
      `#include <morphtarget_vertex>
      float away = -(modelViewMatrix * vec4(0.0, 1.0, 0.0, 1.0)).z;
      transformed += normal * ${thick.toFixed(4)} * clamp(away / 5.0, 0.8, 2.6);`,
    )
  }
  material.customProgramCacheKey = () => `ink-${thick}`
  return material
}
