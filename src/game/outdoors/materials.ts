import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshStandardMaterial,
  RepeatWrapping,
} from 'three'
import type { Texture, WebGLProgramParametersWithUniforms } from 'three'
import { awake, night } from './hour'
import { underSnow } from './snow'

/** Soft, seamless spots in four sizes. Rain and dirt are painted with them. */
export function spots() {
  const size = 128
  const data = new Uint8Array(size * size * 4)
  const random = (x: number, y: number, salt: number) => {
    const value = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453
    return value - Math.floor(value)
  }
  const smooth = (t: number) => t * t * (3 - 2 * t)
  const layer = (x: number, y: number, cells: number, salt: number) => {
    const [u, v] = [(x / size) * cells, (y / size) * cells]
    const [i, j] = [Math.floor(u), Math.floor(v)]
    const [a, b] = [smooth(u - i), smooth(v - j)]
    const at = (dx: number, dy: number) =>
      random((i + dx) % cells, (j + dy) % cells, salt)
    const low = at(0, 0) + (at(1, 0) - at(0, 0)) * a
    const high = at(0, 1) + (at(1, 1) - at(0, 1)) * a
    return low + (high - low) * b
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      for (let channel = 0; channel < 4; channel++) {
        const cells = [4, 8, 4, 16][channel]
        let sum = 0
        for (let octave = 0; octave < 4; octave++)
          sum +=
            layer(x, y, cells * 2 ** octave, channel * 9 + octave) /
            2 ** (octave + 1)
        data[(y * size + x) * 4 + channel] = Math.round((sum / 0.9375) * 255)
      }
  const texture = new DataTexture(data, size, size)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

type Shader = WebGLProgramParametersWithUniforms

/** Tells every pixel where in town it is, and which way its wall faces. */
function place(shader: Shader, grain: Texture, more: string) {
  Object.assign(shader.uniforms, { grain: { value: grain }, night, awake })
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vPlace;\nvarying vec3 vFacing;',
    )
    .replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvPlace = position;\nvFacing = normal;',
    )
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <common>',
    `#include <common>
    varying vec3 vPlace;
    varying vec3 vFacing;
    uniform sampler2D grain;
    uniform float night;
    uniform float awake;
    ${more}`,
  )
}

/**
 * Light that the street throws back up at a wall. Without it, everything in
 * the shade is as blue as the sky.
 */
const LIGHT_FROM_STREET = `
  {
    float grey = dot( irradiance, vec3( 0.3, 0.55, 0.15 ) );
    irradiance = mix( irradiance, grey * vec3( 1.05, 1.0, 0.94 ), 0.5 ) * cover;
    float down = 0.5 - 0.5 * clamp( vFacing.y, -1.0, 1.0 );
    irradiance += vec3( 1.0, 0.82, 0.62 ) * down * 1.5 * ( 1.0 - night * 0.96 ) * cover * exp( - max( 0.0, vPlace.y ) * 0.1 );
  }`

/** What years outside do to each surface. */
const WEAR_OUTSIDE = {
  // Darker in patches, with rain running down from the roof.
  brick: `
    vec3 pale = vec3( dot( diffuseColor.rgb, vec3( 0.35, 0.5, 0.15 ) ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, pale * vec3( 1.25, 1.12, 1.0 ), smoothstep( 0.55, 0.85, broad.g ) * 0.28 );
    diffuseColor.rgb *= 0.78 + broad.r * 0.48 + ( close.a - 0.5 ) * 0.22;
    diffuseColor.rgb *= 1.0 - smoothstep( 0.5, 0.85, rain ) * 0.26;`,
  plaster: `
    diffuseColor.rgb *= 0.86 + broad.r * 0.2 + ( close.a - 0.5 ) * 0.1;
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.7, 0.68, 0.6 ), smoothstep( 0.46, 0.9, rain ) * 0.55 );`,
  // Moss sits where the roof stays wet.
  roof: `
    diffuseColor.rgb *= 0.68 + broad.r * 0.5 + ( close.a - 0.5 ) * 0.34;
    float moss = smoothstep( 0.52, 0.8, close.g * 0.6 + broad.b * 0.5 );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.085, 0.09, 0.05 ), moss * 0.5 );
    diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.55, smoothstep( 0.5, 0.9, rain ) * 0.6 );`,
  wood: `
    diffuseColor.rgb *= 0.7 + close.a * 0.6;`,
  trim: `
    diffuseColor.rgb *= 0.86 + close.a * 0.2;`,
} as const

/** A wall, a roof or a beam that has been out in the rain. */
export function weathered(
  kind: keyof typeof WEAR_OUTSIDE,
  grain: Texture,
  { light = 1, scans }: { light?: number; scans?: ReadonlyArray<Texture> },
) {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    color: new Color(light, light, light),
    roughness: scans ? 1 : 0.7,
    map: scans?.[0] ?? null,
    normalMap: scans?.[1] ?? null,
    roughnessMap: scans?.[2] ?? null,
  })
  material.onBeforeCompile = (shader) => {
    place(shader, grain, 'float cover;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec3 way = abs( vFacing.y ) > 0.96
            ? vec3( 1.0, 0.0, 0.0 )
            : normalize( vec3( - vFacing.z, 0.0, vFacing.x ) );
          vec2 sheet = vec2(
            dot( vPlace, way ),
            abs( vFacing.y ) > 0.96 ? vPlace.z : vPlace.y );
          vec4 broad = texture2D( grain, sheet * 0.023 );
          vec4 close = texture2D( grain, sheet * 0.17 );
          float rain = texture2D( grain, sheet * vec2( 0.42, 0.016 ) ).r;
          ${WEAR_OUTSIDE[kind]}
          // Splashes from the pavement, and the shade under the roof.
          float low = max( 0.0, vPlace.y );
          float top = vColor.a * 32.0 - vPlace.y;
          float wall = 1.0 - smoothstep( 0.3, 0.8, abs( vFacing.y ) );
          float splash = wall * ( 1.0 - smoothstep( 0.1, 0.55 + close.r * 0.9, low ) );
          diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.52, 0.51, 0.46 ), splash * 0.75 );
          cover = 1.0 - wall * 0.42 * exp( - low * 1.5 );
          if ( vColor.a < 0.99 ) cover *= 1.0 - 0.55 * exp( - max( 0.0, top ) * 1.5 );
        }`,
      )
      .replace(
        '#include <lights_fragment_maps>',
        `#include <lights_fragment_maps>\n${LIGHT_FROM_STREET}\nradiance *= cover * cover;`,
      )
  }
  material.customProgramCacheKey = () => `weathered-${kind}`
  return underSnow(material)
}

/**
 * Panes with a room behind them. Nothing in there is built: every pixel works
 * out which wall, curtain or shelf its line of sight would meet.
 */
export function windowGlass(grain: Texture) {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.05,
    metalness: 0,
  })
  material.defines = { ...material.defines, USE_UV: '' }
  material.onBeforeCompile = (shader) => {
    place(
      shader,
      grain,
      `float mirror;
      float dice( float n ) { return fract( sin( n * 91.345 + 7.13 ) * 4375.85 ); }
      float edgeOf( float v, float at, float half2, float soft ) {
        return 1.0 - smoothstep( half2 - soft, half2 + soft, abs( v - at ) );
      }`,
    )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `
        mirror = 1.0;
        if ( vColor.a > 0.97 ) {
          diffuseColor.rgb = vColor.rgb;
          // Lamps are the only warm white glass.
          if ( vColor.r > 0.85 && vColor.b < 0.6 )
            totalEmissiveRadiance += vec3( 3.4, 2.1, 0.95 ) * night;
        } else {
          vec2 size = vColor.rg * 8.0;
          vec2 at = vUv * size;
          // Rounded, because it is not quite the same in every corner.
          float seed = floor( vColor.a * 255.0 + 0.5 ) * 0.37;
          bool shop = vColor.b > 0.25 && vColor.b < 0.55;
          // A shop with its door open, so there is no glass in the way.
          bool entry = shop && vColor.b > 0.45;
          if ( entry ) mirror = 0.0;
          bool framed = vColor.b > 0.55;
          vec3 look = normalize( vPlace - cameraPosition );
          vec3 along = vec3( - vFacing.z, 0.0, vFacing.x );
          vec3 ray = vec3( dot( look, along ), look.y, max( 0.02, - dot( look, vFacing ) ) );
          float soft = max( fwidth( at.x ), fwidth( at.y ) );

          // The room, in metres from the lower left corner of the pane.
          vec3 low = shop ? vec3( -0.6, -0.45, 0.0 ) : vec3( -0.7 - dice( seed ), -0.9, 0.0 );
          vec3 high = shop
            ? vec3( size.x + 0.6, size.y + 0.5, 3.2 )
            : vec3( size.x + 0.7 + dice( seed + 1.0 ), size.y + 0.45, 3.0 + dice( seed + 2.0 ) * 1.6 );
          if ( entry ) {
            low = vec3( -2.4, 0.0, 0.0 );
            high = vec3( size.x + 2.4, 3.3, 9.0 );
          }
          vec3 reach = ( mix( low, high, step( 0.0, ray ) ) - vec3( at, 0.0 ) ) / ( ray + vec3( 1e-5 ) );
          float t = min( reach.x, min( reach.y, reach.z ) );
          vec3 hit = vec3( at, 0.0 ) + ray * t;
          vec3 paint = mix( vec3( 0.62, 0.57, 0.48 ), vec3( 0.5, 0.56, 0.55 ), dice( seed + 3.0 ) );
          vec3 inside;
          if ( t == reach.y ) inside = ray.y > 0.0 ? vec3( 0.75, 0.73, 0.68 ) : vec3( 0.3, 0.2, 0.12 );
          else {
            inside = paint * ( t == reach.z ? 0.9 : 0.7 );
            // A cupboard or a picture on the back wall.
            if ( t == reach.z && ! shop ) {
              float middle = mix( 0.2, size.x - 0.2, dice( seed + 4.0 ) );
              if ( dice( seed + 5.0 ) > 0.5 ) {
                if ( abs( hit.x - middle ) < 0.55 && hit.y < 1.05 ) inside = vec3( 0.24, 0.15, 0.09 );
              } else if ( abs( hit.x - middle ) < 0.35 && abs( hit.y - 0.75 ) < 0.27 )
                inside = vec3( 0.3, 0.36, 0.4 );
            }
          }
          if ( entry ) {
            inside = vec3( 0.74, 0.72, 0.67 );
            if ( t == reach.y && ray.y < 0.0 ) {
              // Pale tiles, behind a mat for wet shoes.
              vec2 joint = abs( fract( hit.xz / 0.6 ) - 0.5 );
              float line = smoothstep( 0.485, 0.495, max( joint.x, joint.y ) ) * ( 1.0 - smoothstep( 0.004, 0.02, soft ) );
              inside = hit.z < 1.7
                ? vec3( 0.07 ) * ( 0.8 + 0.4 * step( 0.5, fract( hit.x / 0.05 ) ) )
                : vec3( 0.62, 0.6, 0.55 ) * ( 1.0 - 0.35 * line );
            } else if ( t != reach.y && hit.y > 2.3 && hit.y < 2.7 ) inside = vec3( 0.55, 0.02, 0.025 );
          }
          float glow = entry ? 1.0 : shop ? 0.75 : 0.34;
          inside *= glow * mix( 1.0, 0.35, clamp( hit.z / high.z, 0.0, 1.0 ) * ( shop ? 0.5 : 1.0 ) );

          if ( shop ) {
            // Shelves along the walls, with gaps between them and all sorts on them.
            if ( t == reach.z || t == reach.x ) {
              float s = t == reach.z ? hit.x : hit.z + 40.0;
              float unit = s / 1.7 + dice( seed + 12.0 );
              bool stands = fract( unit ) < 0.78 && dice( floor( unit ) + seed ) > 0.3;
              float high2 = 1.5 + dice( floor( unit ) * 3.0 + seed ) * 0.5;
              if ( stands && hit.y < high2 ) {
                float up = hit.y / 0.42 + 0.1;
                float row = floor( up );
                float across = s / ( 0.16 + 0.16 * dice( row * 5.0 + floor( unit ) ) );
                float pick = dice( floor( across ) + row * 17.0 + seed );
                vec3 good = mix( mix( vec3( 0.6, 0.22, 0.15 ), vec3( 0.84, 0.7, 0.42 ), dice( pick * 31.0 ) ),
                  mix( vec3( 0.2, 0.36, 0.34 ), vec3( 0.88, 0.85, 0.78 ), dice( pick * 57.0 ) ), dice( pick * 13.0 ) );
                float full = step( fract( up ), 0.25 + pick * 0.5 ) * step( 0.16, fract( across ) ) * step( 0.25, pick );
                vec3 shelf = fract( up ) > 0.92 ? vec3( 0.6, 0.48, 0.34 ) : vec3( 0.32, 0.25, 0.18 );
                inside = mix( shelf, good, mix( full, 0.3, smoothstep( 0.02, 0.1, soft ) ) ) * 0.5;
              }
            }
            // Lamps in the ceiling.
            if ( t == reach.y && ray.y > 0.0 ) {
              vec2 lamp = abs( fract( vec2( hit.x / 1.3, hit.z / 1.1 ) ) - 0.5 );
              inside += entry
                ? vec3( 2.6, 2.5, 2.3 ) * step( abs( fract( hit.x / 1.7 ) - 0.5 ), 0.05 )
                : vec3( 2.4, 2.0, 1.5 ) * step( length( lamp ), 0.13 );
            }
            // Fruit in crates to the left and right of the way in.
            vec3 stand = vec3( at, 0.0 ) + ray * ( 3.0 / ray.z );
            float aside = abs( stand.x - size.x * 0.5 );
            if ( entry && t > 3.0 / ray.z && aside > 1.0 && aside < 3.0 && stand.y < 1.02 ) {
              float crate = floor( stand.x / 0.5 );
              vec2 fruit = vec2( stand.x, stand.y - 0.72 ) / 0.1;
              fruit.x += 0.5 * mod( floor( fruit.y ), 2.0 );
              vec2 round3 = fract( fruit ) - 0.5;
              float kind = dice( crate + 3.0 );
              vec3 peel = kind < 0.3 ? vec3( 0.62, 0.08, 0.05 ) : kind < 0.55 ? vec3( 0.85, 0.42, 0.05 ) : kind < 0.8 ? vec3( 0.25, 0.42, 0.08 ) : vec3( 0.82, 0.68, 0.12 );
              if ( stand.y < 0.72 )
                inside = vec3( 0.36, 0.24, 0.14 ) * ( fract( stand.y / 0.18 ) < 0.08 || fract( stand.x / 0.5 ) < 0.03 ? 0.45 : 1.0 );
              else if ( stand.y < 0.92 || length( round3 ) < 0.5 )
                inside = peel * ( 1.0 - 1.3 * dot( round3, round3 ) );
            }
            // A table with goods just behind the glass.
            vec3 front = vec3( at, 0.0 ) + ray * ( 0.55 / ray.z );
            float thing = floor( front.x / 0.36 );
            float pick = dice( thing + seed );
            float side = abs( fract( front.x / 0.36 ) - 0.5 ) * 0.36;
            float tall = 0.32 + pick * 0.42;
            float shape = pick < 0.35 ? 0.13 * ( 1.0 - 0.6 * smoothstep( 0.32, tall, front.y ) ) : 0.05 + pick * 0.1;
            if ( ! entry && front.x > -0.5 && front.x < size.x + 0.5 && t > 0.55 / ray.z ) {
              if ( front.y < 0.3 ) inside = vec3( 0.34, 0.25, 0.17 ) * ( front.y > 0.26 ? 1.0 : 0.6 );
              else if ( pick > 0.18 && front.y < tall && side < shape )
                inside = mix( vec3( 0.7, 0.3, 0.2 ), mix( vec3( 0.86, 0.8, 0.66 ), vec3( 0.24, 0.4, 0.38 ), dice( pick * 9.0 ) ), dice( pick * 21.0 ) ) * ( 0.75 - side * 2.4 );
            }
          }

          // Curtains hang just behind the pane and catch the daylight.
          vec3 cloth = vec3( 0.0 );
          float hung = 0.0;
          if ( ! shop ) {
            vec2 near = at + ray.xy * ( 0.1 / ray.z );
            float kind = dice( seed + 6.0 );
            float fold = 0.5 + 0.5 * sin( near.x * 46.0 + sin( near.x * 11.0 + seed ) * 2.2 );
            fold = mix( fold, 0.5, smoothstep( 0.01, 0.05, soft ) );
            float drape = size.x * ( 0.13 + 0.1 * dice( seed + 7.0 ) );
            float sides = step( min( near.x, size.x - near.x ), drape );
            if ( kind < 0.38 ) hung = 0.86 * step( size.y * 0.5 * step( 0.19, kind ), size.y - near.y + 0.001 );
            if ( kind >= 0.19 && kind < 0.38 ) hung = 0.8 * step( near.y, size.y * 0.55 );
            if ( kind >= 0.38 && kind < 0.78 ) hung = sides * 0.97;
            cloth = mix( vec3( 0.86, 0.84, 0.79 ), mix( vec3( 0.72, 0.62, 0.48 ), vec3( 0.5, 0.56, 0.58 ), dice( seed + 8.0 ) ), sides * step( 0.38, kind ) );
            cloth *= 0.5 + 0.34 * fold;
            // Plants and vases on the sill.
            float pot = floor( near.x / 0.33 );
            float grows = dice( pot + seed * 3.0 );
            vec2 leaf = vec2( ( fract( near.x / 0.33 ) - 0.5 ) * 0.33, near.y );
            if ( grows > 0.62 && dice( seed + 9.0 ) > 0.45 ) {
              if ( leaf.y < 0.13 && abs( leaf.x ) < 0.055 + leaf.y * 0.12 ) { hung = 1.0; cloth = mix( vec3( 0.42, 0.2, 0.12 ), vec3( 0.6 ), grows * 1.6 - 1.0 ) * 0.6; }
              else {
                float bush = textureLod( grain, near * 1.7 + grows, 1.0 ).a;
                if ( length( ( leaf - vec2( 0.0, 0.22 ) ) * vec2( 1.0, 0.85 ) ) < 0.06 + bush * 0.13 ) { hung = 1.0; cloth = vec3( 0.07, 0.13, 0.05 ) * ( 0.5 + bush ); }
              }
            }
          }
          diffuseColor.rgb = cloth * hung * 0.62;
          totalEmissiveRadiance += inside * ( 1.0 - hung ) * ( entry ? 0.6 : shop ? 0.42 : 0.26 ) * ( 1.0 - night * 0.96 );
          // Shop windows stay lit all night, homes while somebody is up.
          float on = night * ( shop ? 0.4 : step( dice( seed + 14.0 ), awake ) );
          vec3 bulb = mix( vec3( 1.0, 0.62, 0.3 ), vec3( 1.0, 0.8, 0.56 ), dice( seed + 15.0 ) );
          totalEmissiveRadiance += on * bulb * ( inside * ( 1.0 - hung ) * 3.0 + cloth * hung * 0.8 );

          // Roller shutters, let down a little or almost all the way.
          float shut = shop ? 0.0 : dice( seed + 10.0 );
          shut = shut > 0.72 ? ( shut > 0.93 ? 0.94 : 0.12 + ( shut - 0.72 ) * 1.4 ) : 0.0;
          if ( at.y > size.y * ( 1.0 - shut ) ) {
            float slat = mix( smoothstep( 0.0, 0.25, fract( at.y / 0.052 ) ), 0.85, smoothstep( 0.008, 0.03, soft ) );
            diffuseColor.rgb = mix( vec3( 0.7, 0.69, 0.66 ), vec3( 0.46, 0.43, 0.4 ), dice( seed + 11.0 ) ) * ( 0.62 + 0.38 * slat );
            totalEmissiveRadiance = vec3( 0.0 );
            mirror = 0.0;
          }
          if ( framed ) {
            float rim = min( min( at.x, size.x - at.x ), min( at.y, size.y - at.y ) );
            float bars = max( 1.0 - smoothstep( 0.075, 0.075 + soft, rim ),
              size.x > 0.9 ? edgeOf( at.x, size.x * 0.5, 0.05, soft ) : 0.0 );
            diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.8, 0.79, 0.75 ), bars );
            totalEmissiveRadiance *= 1.0 - bars;
            mirror *= 1.0 - bars;
          }
        }`,
      )
      // No two panes hang perfectly straight, so each shows another bit of sky.
      .replace(
        '#include <normal_fragment_maps>',
        `{
          vec2 leafOf = floor( vec2( vUv.x * 2.0, 1.0 ) );
          float own = floor( vColor.a * 255.0 + 0.5 );
          vec2 lean = vec2( dice( own * 0.53 + leafOf.x ), dice( own * 0.31 + leafOf.x * 3.0 ) ) - 0.5;
          vec2 wave = texture2D( grain, vUv * 0.16 + own * 0.07 ).rg - 0.5;
          vec3 side = vec3( - vFacing.z, 0.0, vFacing.x );
          vec2 bend = ( lean * 0.022 + wave * 0.03 ) * step( vColor.a, 0.97 );
          normal = normalize( normal + ( viewMatrix * vec4( side * bend.x + vec3( 0.0, bend.y, 0.0 ), 0.0 ) ).xyz );
        }`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        // Two sheets of glass throw back more than one.
        material.specularColor = material.specularColorBlended = vec3( mix( 0.03, 0.24, mirror ) );
        material.roughness = mix( 0.6, material.roughness, mirror );`,
      )
      .replace(
        '#include <lights_fragment_maps>',
        `#include <lights_fragment_maps>
        {
          // The houses across the street, which the sky picture leaves out.
          vec3 back = ( vec4( reflect( - geometryViewDir, normal ), 0.0 ) * viewMatrix ).xyz;
          float round2 = atan( back.z, back.x ) * 1.9;
          vec2 blur = texture2D( grain, vec2( round2 * 0.32 + vPlace.x * 0.004, 0.37 ) ).rg;
          float roofs = 0.6 * exp( - max( 0.0, vPlace.y - 2.0 ) * 0.2 ) * ( 0.45 + blur.r );
          float sky = smoothstep( roofs - 0.03, roofs + 0.03, back.y );
          vec3 town2 = mix( vec3( 0.34, 0.24, 0.19 ), vec3( 0.42, 0.39, 0.34 ), smoothstep( 0.4, 0.6, blur.g ) );
          radiance = mix( town2 * ( 0.6 + back.y ) * ( 1.0 - night * 0.94 ), radiance, sky );
        }`,
      )
  }
  material.customProgramCacheKey = () => 'window-glass'
  return material
}
