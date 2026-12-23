import type { Material } from 'three'
import { bare, lying, wet } from './hour'

/** Shaders that ask for `bare`, `lying` or `wet` get what the sky last set. */
export const WEATHER = { bare, lying, wet }

const done = new WeakSet<Material>()

/**
 * Lets snow lie on whatever faces up, and rain wet it. `much` says how white it
 * gets, as GLSL: a number, or something worked out from the pixel itself. Snow
 * in the `street` is trodden into patches; from far away it is only paler.
 */
export function underSnow<T extends Material>(
  material: T,
  much = '1.0',
  street = false,
) {
  if (done.has(material)) return material
  done.add(material)
  const before = material.onBeforeCompile
  const name = material.customProgramCacheKey()
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    Object.assign(shader.uniforms, { lying, wet })
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float lying;
        uniform float wet;
        float flake( vec2 p ) {
          return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
        }
        float drift( vec2 p ) {
          vec2 i = floor( p );
          vec2 f = fract( p );
          f = f * f * ( 3.0 - 2.0 * f );
          return mix(
            mix( flake( i ), flake( i + vec2( 1.0, 0.0 ) ), f.x ),
            mix( flake( i + vec2( 0.0, 1.0 ) ), flake( i + 1.0 ), f.x ), f.y );
        }`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `if ( lying + wet > 0.0 ) {
          float upward = ( vec4( normalize( vNormal ), 0.0 ) * viewMatrix ).y;
          vec2 spot2 = ( cameraPosition - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).xyz ).xz;
          float rough2 = drift( spot2 * 0.55 ) * 0.5 + drift( spot2 * 2.3 ) * 0.3 + drift( spot2 * 9.0 ) * 0.2;
          float white = lying * ( ${much} );
          float covered = ${
            street
              ? `mix( smoothstep( 0.42, 0.62, white + ( rough2 - 0.5 ) * 0.9 ), white * 0.8,
                  smoothstep( 0.04, 0.3, fwidth( spot2.x ) + fwidth( spot2.y ) ) )`
              : 'white * smoothstep( 0.22, 0.5, upward + ( rough2 - 0.5 ) * 0.3 )'
          };
          float damp = wet * smoothstep( 0.4, 0.8, upward );
          diffuseColor.rgb *= 1.0 - damp * 0.45;
          roughnessFactor = mix( roughnessFactor, 0.12 + 0.3 * rough2, damp * 0.8 );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.74, 0.79, 0.86 ) * ( 0.88 + rough2 * 0.2 ), covered );
          roughnessFactor = mix( roughnessFactor, 0.9, covered );
        }
        #include <lights_physical_fragment>`,
      )
  }
  material.customProgramCacheKey = () => `${name}-snow-${much}-${street}`
  return material
}
