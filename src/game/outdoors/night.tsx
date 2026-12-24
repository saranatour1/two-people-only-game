import { asset } from '~/assets'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BackSide,
  CircleGeometry,
  Color,
  Fog,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  SRGBColorSpace,
  ShaderMaterial,
  Vector3,
} from 'three'
import type { Mesh, PointLight } from 'three'
import { PictureLoader } from '../world/pictures'
import { daylight } from '../world/daylight'
import type { Vec } from './builder'
import type { ShopLight } from './lanterns'
import { serverNow } from '../clock'
import { weatherAt } from '../world/weather'
import { awake, bare, clouds, lying, night, wet } from './hour'
import { watcher } from './viewer'

/** Where the sun stands in the photographed sky, as an angle on the ground. */
const SUN_ANGLE_IN_PHOTO = Math.atan2(0.3767, 0.5546)
const HAZE = {
  day: new Color('#a9b4c4'),
  dusk: new Color('#c4937c'),
  night: new Color('#222b3f'),
  grey: new Color('#b3b9c1'),
}

/**
 * The photographed sky by day. The rest is worked out: the red around a low
 * sun, the stars and the moon. The photo turns with the sun, and its clouds
 * stay there at night.
 */
const drawSky = () =>
  new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    toneMapped: false,
    fog: false,
    uniforms: {
      photo: { value: null },
      turn: { value: 0 },
      dark: { value: 0 },
      glow: { value: 0 },
      clouds,
      sun: { value: new Vector3() },
      moon: { value: new Vector3() },
    },
    vertexShader: `
      varying vec3 way;
      void main() {
        way = position;
        gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 );
        // Behind everything, however far away that is.
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `
      varying vec3 way;
      uniform sampler2D photo;
      uniform float turn;
      uniform float dark;
      uniform float glow;
      uniform float clouds;
      uniform vec3 sun;
      uniform vec3 moon;
      float dice( vec3 p ) {
        p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
        p += dot( p, p.yxz + 33.33 );
        return fract( ( p.x + p.y ) * p.z );
      }
      void main() {
        vec3 to = normalize( way );
        float c = cos( turn );
        float s = sin( turn );
        vec3 at = vec3( c * to.x - s * to.z, to.y, s * to.x + c * to.z );
        vec2 sheet = vec2( atan( at.z, at.x ) * 0.15915494 + 0.5, asin( clamp( at.y, -1.0, 1.0 ) ) * 0.31830989 + 0.5 );
        vec3 day = textureLod( photo, sheet, 0.0 ).rgb;
        float cloud = smoothstep( 0.1, 0.6, day.r );
        float up = max( 0.0, to.y );

        vec3 space = mix( vec3( 0.026, 0.036, 0.07 ), vec3( 0.006, 0.01, 0.026 ), smoothstep( 0.0, 0.55, up ) );
        space = mix( space, vec3( 0.034, 0.04, 0.06 ), cloud * 0.7 );
        float clear = ( 1.0 - cloud ) * smoothstep( 0.02, 0.3, to.y );
        vec3 cell = floor( to * 170.0 );
        float star = step( 0.9965, dice( cell ) ) * ( 1.0 - smoothstep( 0.1, 0.45, length( fract( to * 170.0 ) - 0.5 ) ) );
        space += star * clear * ( 0.35 + 0.65 * dice( cell + 7.0 ) ) * vec3( 0.9, 0.95, 1.0 );
        float near = dot( to, moon );
        space += ( smoothstep( 0.99984, 0.99989, near ) * 0.9 + pow( max( 0.0, near ), 900.0 ) * 0.12 ) * vec3( 0.95, 0.95, 0.86 );

        // The lower the sun, the more of its light is red, most of all around it.
        float round2 = 0.5 + 0.5 * dot( normalize( to.xz + 1e-5 ), normalize( sun.xz ) );
        vec3 red = mix( vec3( 0.95, 0.36, 0.11 ), vec3( 0.42, 0.2, 0.32 ), smoothstep( 0.0, 0.32, up ) );
        float band = exp( - abs( to.y ) * 3.4 ) * ( 0.22 + 0.78 * round2 * round2 );
        vec3 sky = mix( day, space, dark );
        sky = mix( sky, sky * vec3( 1.1, 0.74, 0.62 ), glow * ( 0.4 + 0.6 * cloud ) );
        sky = mix( sky, red, glow * band * 0.75 );
        sky += red * cloud * glow * round2 * 0.25 * ( 1.0 - dark );
        float facing = max( 0.0, dot( to, sun ) );
        float low = glow * step( 0.0, to.y );
        sky += low * ( smoothstep( 0.99965, 0.9998, facing ) * vec3( 1.0, 0.75, 0.42 ) + pow( facing, 120.0 ) * vec3( 0.5, 0.22, 0.06 ) );
        // A lid of cloud, a little brighter low down and never quite even.
        vec3 lid = mix( vec3( 0.5, 0.53, 0.58 ), vec3( 0.34, 0.37, 0.42 ), smoothstep( 0.0, 0.7, up ) ) * ( 0.88 + 0.24 * cloud );
        lid = mix( lid, vec3( 0.03, 0.033, 0.045 ) * ( 0.8 + 0.5 * cloud ), dark );
        sky = mix( sky, lid, clouds * 0.96 );
        gl_FragColor = vec4( sky, 1.0 );
        #include <colorspace_fragment>
      }`,
  })

/** The sky, the haze far away, and how much light comes from all around. */
export function Sky() {
  const scene = useThree((state) => state.scene)
  const photo = useLoader(PictureLoader, asset('/soltau/sky.webp'))
  const material = useMemo(drawSky, [])
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => {
    photo.colorSpace = SRGBColorSpace
    photo.needsUpdate = true
    material.uniforms.photo.value = photo
    scene.fog = new Fog(HAZE.day, 200, 5000)
    return () => {
      scene.fog = null
    }
  }, [scene, photo, material])
  useFrame(() => {
    const { sun, moon, dark, glow, awake: lit } = daylight()
    night.value = dark
    awake.value = lit
    const weather = weatherAt(serverNow())
    clouds.value = weather.clouds
    lying.value = weather.lying
    wet.value = weather.wet
    bare.value = weather.bare ? 1 : 0
    const turn = SUN_ANGLE_IN_PHOTO - Math.atan2(sun.z, sun.x)
    Object.assign(material.uniforms.turn, { value: turn })
    Object.assign(material.uniforms.dark, { value: dark })
    Object.assign(material.uniforms.glow, { value: glow })
    material.uniforms.sun.value.copy(sun)
    material.uniforms.moon.value.copy(moon)
    scene.environmentRotation.y = turn
    if (scene.fog)
      scene.fog.color
        .copy(HAZE.day)
        .lerp(HAZE.grey, weather.clouds)
        .lerp(HAZE.dusk, glow * 0.8)
        .lerp(HAZE.night, dark)
  })
  return (
    // After the houses, so that only what they leave free has to be worked out.
    <mesh material={material} renderOrder={10} frustumCulled={false}>
      <sphereGeometry args={[1, 32, 16]} />
    </mesh>
  )
}

/** Every lamp more would cost time in every pixel of the town. */
const LIT_LAMPS = 3
/** How far a lamp lights up the ground, in metres. */
const LAMP_LIGHTS_UP_M = 6.5
/** And a shop window the pavement. */
const SHOP_LIGHTS_UP_M = 4.5
const WARM = '#ffb562'

/** Lamps on at dusk. All of them light the ground, and the closest everything. */
export function LampLight({
  lamps,
  spills,
}: {
  lamps: ReadonlyArray<Vec>
  spills: ReadonlyArray<ShopLight>
}) {
  const pools = useMemo(() => {
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
      uniforms: { night, warm: { value: new Color(WARM) } },
      vertexShader: `
        attribute float strength;
        varying vec2 at;
        varying float strong;
        void main() {
          at = position.xy;
          strong = strength;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 );
        }`,
      fragmentShader: `
        varying vec2 at;
        varying float strong;
        uniform float night;
        uniform vec3 warm;
        void main() {
          float rest = 1.0 - min( 1.0, length( at ) );
          gl_FragColor = vec4( warm, rest * rest * strong * night );
        }`,
    })
    const circle = new CircleGeometry(1, 24)
    circle.setAttribute(
      'strength',
      new InstancedBufferAttribute(
        new Float32Array([...lamps.map(() => 0.2), ...spills.map(() => 0.42)]),
        1,
      ),
    )
    const mesh = new InstancedMesh(
      circle,
      material,
      lamps.length + spills.length,
    )
    const flat = new Matrix4()
      .makeRotationX(-Math.PI / 2)
      .scale(new Vector3(LAMP_LIGHTS_UP_M, LAMP_LIGHTS_UP_M, 1))
    lamps.forEach(([x, , z], index) =>
      mesh.setMatrixAt(index, flat.clone().setPosition(x, 0.06, z)),
    )
    // The half that lies inside the shop is under its floor.
    spills.forEach(({ x, z, turn, width }, index) =>
      mesh.setMatrixAt(
        lamps.length + index,
        new Matrix4()
          .makeRotationY(turn)
          .multiply(new Matrix4().makeRotationX(-Math.PI / 2))
          .scale(new Vector3(width * 0.7, SHOP_LIGHTS_UP_M, 1))
          .setPosition(x, 0.07, z),
      ),
    )
    mesh.renderOrder = 5
    mesh.computeBoundingSphere()
    return mesh
  }, [lamps, spills])
  useEffect(
    () => () => {
      pools.geometry.dispose()
      ;(pools as Mesh<CircleGeometry, ShaderMaterial>).material.dispose()
      pools.dispose()
    },
    [pools],
  )
  const lights = useRef<Array<PointLight | null>>([])
  useFrame(() => {
    pools.visible = night.value > 0
    if (!pools.visible) {
      lights.current.forEach((light) => light && (light.intensity = 0))
      return
    }
    const { x, z } = watcher()
    const near = lamps
      .map((lamp) => ({ lamp, far: Math.hypot(lamp[0] - x, lamp[2] - z) }))
      .sort((a, b) => a.far - b.far)
      .slice(0, LIT_LAMPS + 1)
    // The last one is only here to fade the others before it takes their place.
    const edge = near.at(-1)?.far ?? 1
    lights.current.forEach((light, index) => {
      const one = near.at(index)
      if (!light || !one) return
      light.position.set(...one.lamp)
      const fades = Math.min(1, Math.max(0, (edge - one.far) / 6))
      light.intensity = 34 * night.value * fades
    })
  })
  return (
    <>
      <primitive object={pools} />
      {Array.from({ length: LIT_LAMPS }, (_, index) => (
        <pointLight
          key={index}
          ref={(light) => {
            lights.current[index] = light
          }}
          color={WARM}
          intensity={0}
          distance={22}
        />
      ))}
    </>
  )
}
