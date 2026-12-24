import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  LineSegments,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three'
import { serverNow } from '../clock'
import { weatherAt } from '../world/weather'
import { night } from './hour'

/** Rain and snow only fall around the camera, in a box that comes along. */
const BOX_AROUND_CAMERA = new Vector3(34, 17, 34)
const FLAKES = 5200
const DROPS = 2600

/** Puts each drop somewhere in the box. Those with a high `turn` fall last. */
const PLACE_IN_BOX = `
  attribute float turn;
  uniform vec3 box;
  uniform float time;
  uniform float much;
  uniform float night;
  varying float seen;
  vec3 around( vec3 drift ) {
    vec3 at = position * box + drift - cameraPosition;
    return cameraPosition + mod( at, box ) - box * 0.5;
  }`

const snowfall = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: uniforms(),
    vertexShader: `${PLACE_IN_BOX}
      uniform float tall;
      void main() {
        vec3 at = around( vec3( time * 0.5, - time * ( 1.1 + turn * 0.7 ), time * 0.2 ) );
        at.x += sin( time * 1.1 + turn * 40.0 ) * 0.25;
        at.z += cos( time * 0.9 + turn * 70.0 ) * 0.25;
        vec4 eye = viewMatrix * vec4( at, 1.0 );
        gl_Position = projectionMatrix * eye;
        float away = - eye.z;
        gl_PointSize = clamp( ( 0.022 + turn * 0.02 ) * tall * projectionMatrix[ 1 ][ 1 ] / max( 0.1, away ), 1.2, 9.0 );
        seen = step( turn, much ) * smoothstep( 0.6, 2.0, away ) * ( 1.0 - smoothstep( 11.0, 17.0, away ) );
      }`,
    fragmentShader: `
      uniform float night;
      varying float seen;
      void main() {
        float soft = 1.0 - smoothstep( 0.2, 0.5, length( gl_PointCoord - 0.5 ) );
        gl_FragColor = vec4( mix( vec3( 0.95 ), vec3( 0.62, 0.64, 0.68 ), night ), soft * seen * mix( 0.9, 0.5, night ) );
      }`,
  })

const rainfall = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: uniforms(),
    vertexShader: `${PLACE_IN_BOX}
      attribute float tail;
      void main() {
        vec3 at = around( vec3( time * 1.2, - time * ( 9.0 + turn * 3.0 ), 0.0 ) );
        at += vec3( - 0.05, 0.42, 0.0 ) * tail;
        vec4 eye = viewMatrix * vec4( at, 1.0 );
        gl_Position = projectionMatrix * eye;
        seen = step( turn, much ) * smoothstep( 0.8, 2.5, - eye.z ) * ( 1.0 - tail * 0.8 );
      }`,
    fragmentShader: `
      uniform float night;
      varying float seen;
      void main() {
        gl_FragColor = vec4( mix( vec3( 0.75, 0.8, 0.86 ), vec3( 0.3, 0.33, 0.4 ), night ), seen * 0.34 );
      }`,
  })

const uniforms = () => ({
  box: { value: BOX_AROUND_CAMERA },
  time: { value: 0 },
  much: { value: 0 },
  tall: { value: 600 },
  night,
})

/** `ends` is how many corners each drop has. */
function drops(count: number, ends: number) {
  const position = new Float32Array(count * ends * 3)
  const turn = new Float32Array(count * ends)
  const tail = new Float32Array(count * ends)
  for (let drop = 0; drop < count; drop++) {
    const at = [Math.random(), Math.random(), Math.random()]
    for (let end = 0; end < ends; end++) {
      const index = drop * ends + end
      position.set(at, index * 3)
      turn[index] = drop / count
      tail[index] = end
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('turn', new BufferAttribute(turn, 1))
  geometry.setAttribute('tail', new BufferAttribute(tail, 1))
  return geometry
}

/** Whatever comes down from the sky right now. */
export function Fall() {
  const { snow, rain } = useMemo(
    () => ({
      snow: new Points(drops(FLAKES, 1), snowfall()),
      rain: new LineSegments(drops(DROPS, 2), rainfall()),
    }),
    [],
  )
  useEffect(
    () => () => {
      for (const { geometry, material } of [snow, rain]) {
        geometry.dispose()
        material.dispose()
      }
    },
    [snow, rain],
  )
  const time = useRef(0)
  useFrame(({ gl }, delta) => {
    time.current += Math.min(delta, 0.1)
    const weather = weatherAt(serverNow())
    for (const [mesh, much] of [
      [snow, weather.snow],
      [rain, weather.rain],
    ] as const) {
      mesh.visible = much > 0
      const { uniforms: now } = mesh.material
      now.time.value = time.current
      now.much.value = much
      now.tall.value = gl.domElement.height
    }
  })
  return (
    <>
      <primitive object={snow} frustumCulled={false} renderOrder={20} />
      <primitive object={rain} frustumCulled={false} renderOrder={20} />
    </>
  )
}
