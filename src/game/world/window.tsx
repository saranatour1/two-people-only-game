import { asset } from '~/assets'
import { useFrame, useLoader } from '@react-three/fiber'
import { useRef } from 'react'
import { Color, SRGBColorSpace } from 'three'
import type {
  Group,
  MeshBasicMaterial,
  Texture,
  WebGLProgramParametersWithUniforms,
} from 'three'
import type { ReactNode, Ref } from 'react'
import { PictureLoader } from './pictures'
import { serverNow } from '../clock'
import { daylight } from './daylight'
import { weatherAt } from '../../../convex/lib/weather'
import { Baked } from './baked'
import { Block } from './parts'

const WHITE = '#efece4'
const STEEL = '#b9bdbd'
const DAY = new Color('#ffffff')
const DUSK = new Color('#e0a07c')
const NIGHT = new Color('#2a3450')
const GREY = new Color('#dfe3e8')

export function WindowFrame({
  width,
  height,
  sill = 0.28,
  strap = height + 0.4,
}: {
  width: number
  height: number
  sill?: number
  strap?: number
}) {
  return (
    <group>
      <Block
        at={[0, height / 2 + 0.16, 0.03]}
        size={[width + 0.2, 0.26, 0.1]}
        color={WHITE}
        rough={0.6}
      />
      <Block
        at={[0, -height / 2 - 0.03, sill / 2 - 0.02]}
        size={[width + 0.16, 0.035, sill]}
        color="#e6e2da"
        rough={0.25}
        round={0.01}
      />
      <Block
        at={[width / 2 + 0.16, height / 2 + 0.05 - strap / 2, 0.02]}
        size={[0.02, strap, 0.008]}
        color="#b9ad94"
        round={0.002}
      />
      <Block
        at={[width / 2 + 0.16, height / 2 + 0.15 - strap, 0.03]}
        size={[0.05, 0.16, 0.03]}
        color={WHITE}
      />
    </group>
  )
}

const now = {
  lying: { value: 0 },
  clouds: { value: 0 },
  snow: { value: 0 },
  rain: { value: 0 },
  time: { value: 0 },
}

function throughWeather(shader: WebGLProgramParametersWithUniforms) {
  Object.assign(shader.uniforms, now)
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
        uniform float lying;
        uniform float clouds;
        uniform float snow;
        uniform float rain;
        uniform float time;
        float dice( vec2 p ) {
          return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
        }
        float falling( vec2 at, float much, vec2 size ) {
          vec2 cell = floor( at );
          vec2 in2 = fract( at ) - 0.25 - 0.5 * vec2( dice( cell ), dice( cell + 7.0 ) );
          return step( dice( cell + 3.0 ), much ) * ( 1.0 - smoothstep( 0.5, 1.0, length( in2 / size ) * ( 1.0 + dice( cell + 5.0 ) ) ) );
        }`,
    )
    .replace(
      '#include <map_fragment>',
      `#include <map_fragment>
        vec3 c = diffuseColor.rgb;
        float light = dot( c, vec3( 0.3, 0.5, 0.2 ) );
        float blue = smoothstep( 0.0, 0.12, c.b - c.r ) * smoothstep( 0.18, 0.28, vMapUv.y );
        c = mix( c, vec3( 0.5, 0.53, 0.57 ) * ( 0.75 + light * 0.5 ), blue * clouds );
        float green = smoothstep( 0.0, 0.03, c.g - max( c.r * 0.96, c.b ) );
        float tiles = smoothstep( 0.12, 0.3, c.r - c.b ) * smoothstep( 0.24, 0.4, c.r );
        float ground = ( 1.0 - smoothstep( 0.16, 0.22, vMapUv.y ) ) * 0.55;
        c = mix( c, vec3( 0.66, 0.71, 0.78 ) * ( 0.7 + light * 1.1 ), lying * max( ground, max( green * 0.72, tiles * 0.9 ) ) );
        vec2 sheet = vMapUv * vec2( 2.0, 1.0 );
        float flakes = falling( sheet * 16.0 + vec2( sin( time * 0.7 ) * 0.3, time * 1.3 ), snow * 0.7, vec2( 0.09 ) )
          + falling( sheet * 27.0 + vec2( time * 0.3, time * 1.7 ), snow * 0.7, vec2( 0.1 ) ) * 0.7;
        float drops = falling( sheet * vec2( 46.0, 7.0 ) + vec2( 0.0, time * 6.0 ), rain * 0.6, vec2( 0.05, 0.24 ) );
        c = mix( c, vec3( 0.95 ), min( 1.0, flakes ) * 0.9 );
        diffuseColor.rgb = mix( c, vec3( 0.75, 0.8, 0.85 ), drops * 0.35 );`,
    )
}

export function Outside({ map }: { map: Texture }) {
  const picture = useRef<MeshBasicMaterial>(null)
  useFrame(() => {
    const { dark, glow, clouds } = daylight()
    const { lying, snow, rain } = weatherAt(serverNow())
    picture.current?.color
      .copy(DAY)
      .lerp(GREY, clouds)
      .lerp(DUSK, glow)
      .lerp(NIGHT, dark)
    now.lying.value = lying
    now.clouds.value = clouds
    now.snow.value = snow
    now.rain.value = rain
    now.time.value = (performance.now() / 1000) % 3600
  })
  return (
    <meshBasicMaterial
      ref={picture}
      map={map}
      toneMapped={false}
      onBeforeCompile={throughWeather}
    />
  )
}

export function View({
  of,
  width,
  height,
}: {
  of: string
  width: number
  height: number
}) {
  const view = useLoader(PictureLoader, asset(`/textures/${of}.webp`))
  view.colorSpace = SRGBColorSpace
  return (
    <mesh position={[0, height / 2 - 0.95, -0.4]}>
      <planeGeometry args={[width + 1.4, 1.9]} />
      <Outside map={view} />
    </mesh>
  )
}

export const sashOf = (width: number) => width / 2 - 0.05

export function Sash({
  width,
  height,
  children,
}: {
  width: number
  height: number
  children?: ReactNode
}) {
  return (
    <group>
      <Baked>
        {[-1, 1].map((edge) => (
          <Block
            key={edge}
            at={[(edge * (width - 0.07)) / 2, height / 2, 0]}
            size={[0.07, height, 0.07]}
            color={WHITE}
            rough={0.35}
          />
        ))}
        {[0.035, height - 0.035].map((y) => (
          <Block
            key={y}
            at={[0, y, 0]}
            size={[width, 0.07, 0.07]}
            color={WHITE}
            rough={0.35}
          />
        ))}
      </Baked>
      <mesh position={[0, height / 2, 0]}>
        <planeGeometry args={[width - 0.1, height - 0.1]} />
        <meshStandardMaterial
          color="#dbeaf0"
          transparent
          depthWrite={false}
          opacity={0.16}
          roughness={0.05}
        />
      </mesh>
      {children}
    </group>
  )
}

export const Handle = ({
  sash,
  height,
  ref,
}: {
  sash: number
  height: number
  ref?: Ref<Group>
}) => (
  <group ref={ref} position={[-sash / 2 + 0.035, height / 2 + 0.04, 0.055]}>
    <Block
      at={[0, -0.04, 0]}
      size={[0.025, 0.13, 0.03]}
      color={STEEL}
      rough={0.3}
      metal={0.8}
    />
  </group>
)

export function Window({
  width,
  height,
  ...around
}: Parameters<typeof WindowFrame>[0]) {
  const sash = sashOf(width)
  return (
    <group>
      <View of="view" width={width} height={height} />
      <WindowFrame width={width} height={height} {...around} />
      {[-1, 1].map((side) => (
        <group key={side} position={[(side * width) / 4, -height / 2, 0]}>
          <Sash width={sash} height={height}>
            {side === 1 && <Handle sash={sash} height={height} />}
          </Sash>
        </group>
      ))}
    </group>
  )
}
