import { Color, ShaderChunk, Vector2 } from 'three'
import type { Material, Texture } from 'three'
import type { Rgb, Shade } from './bodies'

/** One piece that can change color. The folds and strands in the photo stay. */
export type Piece = {
  color: { value: Color }
  on: { value: number }
  shade: { value: Vector2 }
}

export const piece = (shade?: Shade): Piece => ({
  color: { value: new Color() },
  on: { value: 0 },
  shade: { value: new Vector2(...(shade ?? [1, 1])) },
})

/** Null brings back the photographed color. */
export function paint({ color, on }: Piece, to: string | null) {
  on.value = to ? 1 : 0
  if (to) color.value.set(to)
}

/** How much more or less of each color skin gives back than in the photo. */
export type Skin = { tone: { value: Color }; light: { value: number } }

export const skinOf = ([r, g, b]: Rgb): Skin => ({
  tone: { value: new Color(1, 1, 1) },
  light: { value: 0.2126 * r + 0.7152 * g + 0.0722 * b },
})

/**
 * Where things are on `public/people/*-parts.webp`: three squares side by side,
 * each with a map in its red, green and blue. The first has the top, the
 * bottom and the shoes, the second the hair, the skin of the head and the
 * eyes, and the third the skin of the body.
 */
type Where = 'top' | 'bottom' | 'shoes' | 'hair' | 'face' | 'eyes' | 'skin'
const PLACES: Record<Where, readonly [square: 0 | 1 | 2, channel: string]> = {
  top: [0, 'r'],
  bottom: [0, 'g'],
  shoes: [0, 'b'],
  hair: [1, 'r'],
  face: [1, 'g'],
  eyes: [1, 'b'],
  skin: [2, 'r'],
}

const HELPERS = /* glsl */ `
  uniform sampler2D parts;
  float partOf(vec2 uv, float square, vec3 channel) {
    return dot(texture2D(parts, vec2((uv.x + square) / 3.0, uv.y)).rgb, channel);
  }
  // Only the light and dark of the photo carry over to the new color, which is
  // deepened because the sunny rooms wash it out.
  vec3 painted(vec3 color, float light, vec2 shade) {
    return pow(color, vec3(1.35)) * min(3.0, pow((light + 0.004) / (shade.x + 0.004), shade.y));
  }`

const CHANNELS: Record<string, string> = {
  r: 'vec3(1.0, 0.0, 0.0)',
  g: 'vec3(0.0, 1.0, 0.0)',
  b: 'vec3(0.0, 0.0, 1.0)',
}
const share = (where: Where) => {
  const [square, channel] = PLACES[where]
  return `partOf(vMapUv, ${square}.0, ${CHANNELS[channel]})`
}

// Strands are cards that face either way. All of them catch the light in front.
const TOWARDS_YOU = ShaderChunk.normal_fragment_begin.replace(
  'gl_FrontFacing',
  'dot(vNormal, vViewPosition) > 0.0',
)

/** A copy of `material` with pieces that can be painted, and other skin. */
export function paintable(
  material: Material,
  {
    parts,
    pieces,
    skin,
  }: {
    /** Without it, the first piece is everything. */
    parts?: Texture
    pieces: Partial<Record<Where, Piece>>
    skin?: { where: 'face' | 'skin'; is: Skin }
  },
) {
  const copy = material.clone()
  const list = Object.entries(pieces) as Array<[Where, Piece]>
  const names = list.map(([where]) => where)
  copy.onBeforeCompile = (shader) => {
    if (parts) shader.uniforms.parts = { value: parts }
    if (skin) {
      shader.uniforms.skinTone = skin.is.tone
      shader.uniforms.skinLight = skin.is.light
    }
    for (const [where, { color, on, shade }] of list) {
      shader.uniforms[`${where}Color`] = color
      shader.uniforms[`${where}On`] = on
      shader.uniforms[`${where}Shade`] = shade
    }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        ${HELPERS}
        uniform vec3 skinTone;
        uniform float skinLight;
        ${names
          .map(
            (where) => `
            uniform vec3 ${where}Color;
            uniform float ${where}On;
            uniform vec2 ${where}Shade;`,
          )
          .join('')}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 photo = diffuseColor.rgb;
        float photoLight = dot(photo, vec3(0.2126, 0.7152, 0.0722));
        ${
          skin
            ? `// Brows, lashes and beards are darker than skin, and stay that way.
        float likeSkin = smoothstep(0.05, 0.6, photoLight / skinLight);
        // Palms hardly differ from fair skin, however dark the hand.
        float evened = pow(
          max(1.0, photoLight / skinLight),
          -0.6 * smoothstep(1.0, 2.0, skinTone.g)
        );
        diffuseColor.rgb = mix(
          photo,
          photo * pow(skinTone, vec3(likeSkin)) * evened,
          ${share(skin.where)}
        );`
            : ''
        }
        ${names
          .map(
            (where) => `
            diffuseColor.rgb = mix(
              diffuseColor.rgb,
              painted(${where}Color, photoLight, ${where}Shade),
              ${where}On * ${parts ? share(where) : '1.0'}
            );`,
          )
          .join('')}`,
      )
    if (!parts)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        TOWARDS_YOU,
      )
  }
  copy.customProgramCacheKey = () =>
    ['paintable', parts ? 'parts' : 'whole', skin?.where, ...names].join()
  return copy
}
