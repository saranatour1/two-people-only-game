import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group, MeshStandardMaterial } from 'three'
import {
  COIN,
  TRAIN_ARRIVES_MS,
  railwayLight,
} from '../../../../convex/lib/death'
import { serverNow } from '../../clock'
import { Baked } from '../../world/baked'
import { Block, Rod } from '../../world/parts'
import { canStand, standAt, walker } from '../../world/walker'
import {
  SIGNAL_POST,
  TRAIN_LENGTH,
  besideRails,
  isInTrain,
  onTrack,
  trainFront,
} from './railway'
import { announcement, horn } from './sound'
import { Car } from './train'

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const STATION_HEARD_WITHIN_M = 90

export default function Railway({
  coin,
  onHit,
}: {
  coin: boolean
  onHit: (() => void) | null
}) {
  const cars = useRef<Array<Group | null>>([])
  const red = useRef<MeshStandardMaterial>(null)
  const green = useRef<MeshStandardMaterial>(null)
  const floating = useRef<Group>(null)
  const before = useRef<number | null>(null)
  const met = useRef(false)
  useFrame(({ clock: { elapsedTime } }) => {
    const now = serverNow()
    const front = trainFront(now)
    if (front === null) met.current = false
    else if (onHit && isInTrain(walker, front)) {
      const aside = besideRails(walker, canStand)
      if (aside) standAt({ ...aside, turn: walker.turn })
      if (!met.current) onHit()
      met.current = true
    }
    cars.current.forEach((car, index) => {
      if (!car) return
      car.visible = front !== null
      if (front === null) return
      const at = front - (index * TRAIN_LENGTH) / 2
      const { x, z } = onTrack(at)
      car.position.set(x, 0, z)
      car.rotation.y = onTrack(at - TRAIN_LENGTH / 4).turn
    })
    const light = railwayLight(now)
    if (red.current) red.current.emissiveIntensity = light.red ? 1.1 : 0
    if (green.current) green.current.emissiveIntensity = light.red ? 0 : 0.9
    if (floating.current && !calm()) {
      floating.current.position.y = 1.1 + Math.sin(elapsedTime * 3) * 0.08
      floating.current.rotation.y = elapsedTime * 1.5
    }
    const since = before.current
    before.current = light.since
    if (since === null) return
    const away = Math.hypot(walker.x - COIN.x, walker.z - COIN.z)
    const volume = Math.max(0, 1 - away / STATION_HEARD_WITHIN_M)
    if (volume === 0) return
    if (light.since < since) announcement(volume)
    const warnAt = TRAIN_ARRIVES_MS - 2_500
    if (since < warnAt && light.since >= warnAt) horn(volume)
  })
  return (
    <>
      {[false, true].map((last, index) => (
        <group
          key={index}
          ref={(car) => {
            cars.current[index] = car
          }}
          visible={false}
        >
          <Baked>
            <Car last={last} />
          </Baked>
        </group>
      ))}
      <group
        position={[SIGNAL_POST.x, 0, SIGNAL_POST.z]}
        rotation={[0, Math.PI, 0]}
      >
        <Rod at={[0, 1.4, 0]} radius={0.06} height={2.8} color="#aeb4b5" />
        <Block at={[0, 2.7, 0]} size={[0.5, 1, 0.24]} color="#17191b" />
        {[
          { y: 2.94, glass: '#2b0805', color: '#ff2a1c', light: red },
          { y: 2.46, glass: '#05200f', color: '#1fd15f', light: green },
        ].map(({ y, glass, color, light }) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.15, 0.15, 0.28, 24]} />
            <meshStandardMaterial ref={light} color={glass} emissive={color} />
          </mesh>
        ))}
      </group>
      {coin && (
        <group position={[COIN.x, 0, COIN.z]}>
          <group ref={floating} position={[0, 1.1, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.2, 0.2, 0.04, 32]} />
              <meshStandardMaterial
                color="#d8dadb"
                metalness={0.9}
                roughness={0.3}
              />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.13, 0.13, 0.046, 32]} />
              <meshStandardMaterial
                color="#e2b04a"
                metalness={0.9}
                roughness={0.3}
              />
            </mesh>
          </group>
        </group>
      )}
    </>
  )
}
