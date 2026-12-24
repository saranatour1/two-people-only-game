import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  MathUtils,
  MeshStandardMaterial,
  Object3D,
  ShaderMaterial,
} from 'three'
import type { SpotLight } from 'three'
import { night } from '../../outdoors/hour'
import { HEADLIGHTS, lampShapes } from './shape'

const WARM = '#ffe2ad'
/** How far the headlights reach along the street, in metres. */
const HEADLIGHTS_REACH_M = 34

const glass = (emissive: string) =>
  new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.3,
    emissive,
    emissiveIntensity: 0,
  })

/** The two bright cones on the asphalt. `at` is in metres, from the bumper. */
const beam = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    toneMapped: false,
    uniforms: { on: { value: 0 }, warm: { value: new Color(WARM) } },
    vertexShader: `
      varying vec2 at;
      void main() {
        at = vec2( position.x, position.y + ${(HEADLIGHTS_REACH_M / 2).toFixed(1)} );
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }`,
    fragmentShader: `
      varying vec2 at;
      uniform float on;
      uniform vec3 warm;
      float cone( float aside ) {
        float wide = 0.25 + at.y * 0.3;
        float across = 1.0 - smoothstep( 0.0, 1.0, abs( at.x - aside ) / wide );
        float along = smoothstep( 0.0, 9.0, at.y ) * pow( 1.0 - at.y / ${HEADLIGHTS_REACH_M.toFixed(1)}, 1.2 );
        return across * along;
      }
      void main() {
        float light = cone( ${HEADLIGHTS.aside} ) + cone( -${HEADLIGHTS.aside} );
        gl_FragColor = vec4( warm, light * 0.42 * on );
      }`,
  })

let shapes: ReturnType<typeof lampShapes> | undefined

/** On from dusk till dawn, while somebody sits at the wheel. */
export function Lights({
  driven,
  shines,
}: {
  driven: boolean
  /**
   * Lights up houses and people too, and not only the street. A car that comes
   * and goes must not: with every light more, the whole town is prepared again.
   */
  shines: boolean
}) {
  const { front, back } = useMemo(() => (shapes ??= lampShapes()), [])
  const made = useMemo(
    () => ({ front: glass(WARM), back: glass('#ff1c10'), beam: beam() }),
    [],
  )
  useEffect(
    () => () => Object.values(made).forEach((material) => material.dispose()),
    [made],
  )
  const target = useMemo(() => new Object3D(), [])
  const spot = useRef<SpotLight>(null)
  useFrame(() => {
    const on = driven ? MathUtils.smoothstep(night.value, 0.15, 0.5) : 0
    made.front.emissiveIntensity = on * 3
    made.back.emissiveIntensity = on * 1.4
    made.beam.uniforms.on.value = on
    made.beam.visible = on > 0
    if (spot.current) spot.current.intensity = on * 22
  })
  const { y, z } = HEADLIGHTS
  return (
    <>
      <mesh geometry={front} material={made.front} />
      <mesh geometry={back} material={made.back} />
      <mesh
        material={made.beam}
        position={[0, 0.07, z + HEADLIGHTS_REACH_M / 2]}
        rotation={[Math.PI / 2, 0, 0]}
        renderOrder={5}
      >
        <planeGeometry args={[HEADLIGHTS_REACH_M * 0.7, HEADLIGHTS_REACH_M]} />
      </mesh>
      {shines && (
        <>
          <primitive object={target} position={[0, 0.45, z + 14]} />
          <spotLight
            ref={spot}
            target={target}
            position={[0, y + 0.05, z + 0.1]}
            color={WARM}
            intensity={0}
            decay={1}
            distance={45}
            angle={0.5}
            penumbra={0.8}
          />
        </>
      )}
    </>
  )
}
