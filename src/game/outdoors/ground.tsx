import { asset } from '~/assets'
import { useLoader } from '@react-three/fiber'
import { useMemo } from 'react'
import {
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector4,
  PlaneGeometry,
} from 'three'
import type { Texture } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { PictureLoader } from '../world/pictures'
import { underSnow } from './snow'
import { DETAILED_PART } from './town'
import type { Town } from './town'

/** Metres that one repeat of each scan covers. */
const SCAN_REPEATS_EVERY_M = [
  ['asphalt', 2.1],
  ['street-pavers', 2],
  ['grass', 2.4],
  ['street-slabs', 2.5],
] as const

const tiled = (texture: Texture, colour: boolean) => {
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 8
  if (colour) texture.colorSpace = SRGBColorSpace
  return texture
}

/** Fades a square picture out towards its edges, so no seam shows. */
const FADE_AT_EDGES = `
  vec2 edge = abs( vMapUv - 0.5 ) * 2.0;
  diffuseColor.a *= 1.0 - smoothstep( FADE_FROM, 1.0, max( edge.x, edge.y ) );
`

/** From above, snow is on the green parts, and roads and woods stay dark. */
const SNOW_ON_GREEN =
  '0.3 + 0.55 * smoothstep( 0.0, 0.05, diffuseColor.g - max( diffuseColor.r, diffuseColor.b ) )'

function picture(map: Texture, fadeFrom: number) {
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const material = new MeshStandardMaterial({
    map,
    roughness: 1,
    transparent: true,
    depthWrite: false,
  })
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>\n${FADE_AT_EDGES.replace('FADE_FROM', fadeFrom.toFixed(3))}`,
    )
  }
  material.customProgramCacheKey = () => `picture-${fadeFrom}`
  return material
}

/** The old town and the way to the station, with scanned stone and grass. */
function streets([surfaces, shades, ...scans]: Array<Texture>, town: Texture) {
  const material = picture(town, 0.96)
  const uniforms = {
    surfaces: { value: surfaces },
    shades: { value: shades },
    ...Object.fromEntries(
      SCAN_REPEATS_EVERY_M.flatMap((_, index) => [
        [`look${index}`, { value: tiled(scans[index * 2], true) }],
        [`bump${index}`, { value: tiled(scans[index * 2 + 1], false) }],
      ]),
    ),
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec2 vGround;\nvarying vec2 vSheet;',
      )
      .replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\nvSheet = uv;\nvGround = ( modelMatrix * vec4( position, 1.0 ) ).xz;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vGround;
        varying vec2 vSheet;
        uniform sampler2D surfaces;
        uniform sampler2D shades;
        ${SCAN_REPEATS_EVERY_M.map((_, index) => `uniform sampler2D look${index};\nuniform sampler2D bump${index};`).join('\n')}
        vec4 share;
        float cloud( vec2 p ) {
          vec2 i = floor( p );
          vec2 f = fract( p );
          f = f * f * ( 3.0 - 2.0 * f );
          vec4 h = fract( sin( vec4(
            dot( i, vec2( 127.1, 311.7 ) ),
            dot( i + vec2( 1.0, 0.0 ), vec2( 127.1, 311.7 ) ),
            dot( i + vec2( 0.0, 1.0 ), vec2( 127.1, 311.7 ) ),
            dot( i + vec2( 1.0, 1.0 ), vec2( 127.1, 311.7 ) ) ) ) * 43758.5453 );
          return mix( mix( h.x, h.y, f.x ), mix( h.z, h.w, f.x ), f.y );
        }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 kind = smoothstep( 0.35, 0.65, texture2D( surfaces, vSheet ).rgb );
        share = vec4( kind, clamp( 1.0 - kind.r - kind.g - kind.b, 0.0, 1.0 ) );
        share /= max( 0.001, share.x + share.y + share.z + share.w );
        vec2 flat2 = vec2( vGround.x, - vGround.y );
        float patchy = cloud( vGround * 0.23 ) * 0.6 + cloud( vGround * 1.3 ) * 0.4;
        vec3 near =
          share.x * texture2D( look0, flat2 / ${SCAN_REPEATS_EVERY_M[0][1].toFixed(2)} ).rgb * 1.5
          + share.y * texture2D( look1, flat2 / ${SCAN_REPEATS_EVERY_M[1][1].toFixed(2)} ).rgb * vec3( 1.5, 1.38, 1.32 )
          + share.z * texture2D( look2, flat2 / ${SCAN_REPEATS_EVERY_M[2][1].toFixed(2)} ).rgb * mix( vec3( 0.42, 0.62, 0.24 ), vec3( 0.62, 0.78, 0.36 ), patchy )
          + share.w * texture2D( look3, flat2 / ${SCAN_REPEATS_EVERY_M[3][1].toFixed(2)} ).rgb * 1.25;
        near *= 0.86 + patchy * 0.26;
        vec3 marks = texture2D( shades, vSheet ).rgb;
        near = mix( near, vec3( 0.42, 0.41, 0.39 ) * ( 0.8 + patchy * 0.3 ), smoothstep( 0.5, 0.8, marks.g ) );
        near = mix( near, vec3( 0.72 ), smoothstep( 0.3, 0.7, marks.b ) * 0.85 );
        near *= 1.0 - marks.r * 0.55;
        diffuseColor.rgb = near;
        vec2 border = abs( vSheet - 0.5 ) * 2.0;
        diffuseColor.a = 1.0 - smoothstep( 0.94, 1.0, max( border.x, border.y ) );`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 grain =
          share.x * texture2D( bump0, flat2 / ${SCAN_REPEATS_EVERY_M[0][1].toFixed(2)} ).xyz
          + share.y * texture2D( bump1, flat2 / ${SCAN_REPEATS_EVERY_M[1][1].toFixed(2)} ).xyz
          + share.z * texture2D( bump2, flat2 / ${SCAN_REPEATS_EVERY_M[2][1].toFixed(2)} ).xyz
          + share.w * texture2D( bump3, flat2 / ${SCAN_REPEATS_EVERY_M[3][1].toFixed(2)} ).xyz;
        grain = grain * 2.0 - 1.0;
        grain.z = sqrt( max( 0.0, 1.0 - dot( grain.xy, grain.xy ) ) );
        normal = normalize( ( viewMatrix * vec4( grain.x, grain.z, - grain.y, 0.0 ) ).xyz );`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = dot( share, vec4( 0.82, 0.78, 0.98, 0.86 ) );',
      )
  }
  material.customProgramCacheKey = () => 'streets'
  // Cars keep the road clear, and feet the pavement, more or less.
  return underSnow(material, 'dot( share, vec4( 0.34, 0.5, 1.2, 0.46 ) )', true)
}

/**
 * A sheet of ground without the middle that a sharper sheet covers. Triangles
 * of many kilometres right under the camera would shine through people's feet.
 */
function sheetOf(
  span: number,
  pieces: number,
  hole?: { x: readonly [number, number]; z: readonly [number, number] },
) {
  const plane = new PlaneGeometry(span, span, pieces, pieces)
  if (!hole) return plane
  const index = plane.getIndex()!
  const at = plane.getAttribute('position')
  const kept: Array<number> = []
  for (let i = 0; i < index.count; i += 6) {
    const corners = [0, 1, 2, 3, 4, 5].map((step) => index.getX(i + step))
    const covered = corners.every((corner) => {
      const [x, z] = [at.getX(corner), -at.getY(corner)]
      return (
        x >= hole.x[0] && x <= hole.x[1] && z >= hole.z[0] && z <= hole.z[1]
      )
    })
    if (!covered) kept.push(...corners)
  }
  plane.setIndex(kept)
  return plane
}

const REGION = sheetOf(20480, 20, { x: [-1024, 1024], z: [-1024, 1024] })
const TOWN = sheetOf(4096, 16, { x: [-520, 10], z: [-260, 260] })
const STREETS = sheetOf(DETAILED_PART.span, 10)

export function Ground({ town }: { town: Town }) {
  const [region, near, surfaces, shades, ripples, ...scans] = useLoader(
    PictureLoader,
    [
      asset('/soltau/region.webp'),
      asset('/soltau/town.webp'),
      asset('/soltau/surfaces.webp'),
      asset('/soltau/shade.webp'),
      asset('/textures/asphalt-normal.webp'),
      ...SCAN_REPEATS_EVERY_M.flatMap(([name]) => [
        asset(`/textures/${name}-color.webp`),
        asset(`/textures/${name}-normal.webp`),
      ]),
    ],
  )
  const materials = useMemo(() => {
    surfaces.anisotropy = 4
    return {
      region: underSnow(picture(region, 0.86), SNOW_ON_GREEN),
      town: underSnow(picture(near, 0.9), SNOW_ON_GREEN),
      streets: streets([surfaces, shades, ...scans], near),
      water: river(surfaces, tiled(ripples, false)),
    }
  }, [region, near, surfaces, shades, ripples, scans])
  const water = useMemo(
    () =>
      mergeGeometries(
        town.water.map(
          (ring) =>
            new ShapeGeometry(
              new Shape(ring.map(([x, z]) => new Vector2(x, -z))),
            ),
        ),
      ),
    [town],
  )
  const flat = [-Math.PI / 2, 0, 0] as const
  return (
    <>
      <mesh
        rotation={flat}
        position={[0, 0, 0]}
        renderOrder={1}
        material={materials.region}
        geometry={REGION}
      />
      <mesh
        rotation={flat}
        renderOrder={2}
        material={materials.town}
        receiveShadow
        geometry={TOWN}
      />
      <mesh
        rotation={flat}
        position={[DETAILED_PART.x, 0, DETAILED_PART.z]}
        renderOrder={3}
        material={materials.streets}
        receiveShadow
        geometry={STREETS}
      />
      <mesh
        rotation={flat}
        renderOrder={4}
        geometry={water}
        material={materials.water}
        receiveShadow
      />
    </>
  )
}

/** Clock for the ripples, moved along by the scene. */
export const flow = { value: 0 }

/** Dark, slow water. Bridges are kept dry by the same picture as the streets. */
function river(surfaces: Texture, ripples: Texture) {
  const material = new MeshStandardMaterial({
    color: '#26332d',
    roughness: 0.08,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    envMapIntensity: 1.4,
  })
  const sheet = new Vector4(
    DETAILED_PART.x,
    DETAILED_PART.z,
    DETAILED_PART.span,
    0,
  )
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      surfaces: { value: surfaces },
      ripples: { value: ripples },
      sheet: { value: sheet },
      flow,
    })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGround = ( modelMatrix * vec4( position, 1.0 ) ).xz;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vGround;
        uniform sampler2D surfaces;
        uniform sampler2D ripples;
        uniform vec4 sheet;
        uniform float flow;`,
      )
      .replace(
        '#include <map_fragment>',
        `vec2 spot = ( vGround - sheet.xy ) / sheet.z;
        if ( max( abs( spot.x ), abs( spot.y ) ) > 0.47 ) discard;
        vec3 over = texture2D( surfaces, vec2( spot.x + 0.5, 0.5 - spot.y ) ).rgb;
        if ( over.b < 0.5 ) discard;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec2 a = texture2D( ripples, vGround * 0.11 + vec2( 0.0, flow * 0.03 ) ).xy - 0.5;
        vec2 b = texture2D( ripples, vGround * 0.23 - vec2( flow * 0.02, flow * 0.035 ) ).xy - 0.5;
        vec2 wave = ( a + b ) * 0.5;
        normal = normalize( ( viewMatrix * vec4( wave.x, 1.0, wave.y, 0.0 ) ).xyz );`,
      )
  }
  return material
}
