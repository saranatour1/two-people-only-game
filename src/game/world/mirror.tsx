import { OrbitControls } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { Suspense, useDeferredValue, useRef } from 'react'
import type { ComponentRef } from 'react'
import { NeutralToneMapping, Vector3 } from 'three'
import type { Look } from '../../../convex/lib/look'
import { Person, faceHeight } from './person'
import { PlaceLight } from './real'

const STILL = { x: 0, z: 0, turn: 0, speed: 0, crouching: false, doing: null }
const WHOLE = { look: new Vector3(0, 0.7, 0), far: 3.8 }

/** You, life size, in the light of the flat. Drag to turn around. */
export default function Mirror({
  look,
  close,
}: {
  look: Look
  /** Steps up to the mirror, to see the face. */
  close: boolean
}) {
  return (
    <Canvas
      shadows
      role="img"
      aria-label="How you look. Drag to turn around."
      className="cursor-grab touch-none active:cursor-grabbing"
      dpr={[1, 2]}
      gl={{ toneMapping: NeutralToneMapping, toneMappingExposure: 1.2 }}
      camera={{ position: [0.8, 1.1, 3.7], fov: 29, near: 0.1, far: 20 }}
    >
      <Suspense>
        <PlaceLight name="room" intensity={0.45} />
        <Reflection look={look} />
      </Suspense>
      <directionalLight
        position={[-2, 4, 3]}
        intensity={1.5}
        color="#fff8ee"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-1.5}
        shadow-camera-right={1.5}
        shadow-camera-top={2}
        shadow-camera-bottom={-1}
        shadow-normalBias={0.02}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.75, 64]} />
        <meshStandardMaterial color="#b3aa9b" roughness={0.9} />
      </mesh>
      <Eye look={look} close={close} />
    </Canvas>
  )
}

/** The last person stays in the mirror until the next one has arrived. */
function Reflection({ look }: { look: Look }) {
  const shown = useDeferredValue(look)
  return <Person look={shown} motion={() => STILL} carrying={null} />
}

function Eye({ look, close }: { look: Look; close: boolean }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const face = useRef(new Vector3())
  useFrame(({ camera }, delta) => {
    if (!controls.current) return
    const { target } = controls.current
    face.current.set(0, faceHeight(look), 0.04)
    const share = 1 - Math.exp(-7 * Math.min(delta, 0.1))
    const away = camera.position.clone().sub(target)
    const far = away.length()
    target.lerp(close ? face.current : WHOLE.look, share)
    away.setLength(far + ((close ? 1.7 : WHOLE.far) - far) * share)
    camera.position.copy(target).add(away)
  })
  return (
    <OrbitControls
      ref={controls}
      enablePan={false}
      enableZoom={false}
      minPolarAngle={1.1}
      maxPolarAngle={1.55}
    />
  )
}
