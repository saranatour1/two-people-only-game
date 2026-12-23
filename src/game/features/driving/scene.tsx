import { useFrame, useLoader } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  CanvasTexture,
  MathUtils,
  MeshStandardMaterial,
  SRGBColorSpace,
  TextureLoader,
} from 'three'
import type { Group } from 'three'
import { watcher } from '../../outdoors/viewer'
import { mover } from '../../world/walker'
import type { carNow } from './car'
import { isSeat, own } from './car'
import { AXLES, WHEEL } from './drive'
import { Lights } from './lights'
import { readStreets } from './roads'
import { bodyShape, panelShape, trimShape } from './shape'
import { hum } from './sound'

/** From here on the car counts as standing still, in metres a second. */
const STILL = 0.25
/** How far away the engine can be heard, in metres. */
const EARSHOT = 45
/** Wheels this far to the side would come through the steel. */
const MOST_TURN = 0.38
const PLATE = 'HK·OM 62'

const THEIR_PLATE = 'SFA·H 4'

function plate(says: string) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 112
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#f4f5f2'
  pen.fillRect(0, 0, 512, 112)
  pen.fillStyle = '#1f4fa3'
  pen.fillRect(0, 0, 44, 112)
  pen.fillStyle = '#141414'
  pen.font = '700 84px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.fillText(says, 278, 60, 440)
  const picture = new CanvasTexture(canvas)
  picture.colorSpace = SRGBColorSpace
  return picture
}

const paint = (color: string) =>
  new MeshStandardMaterial({
    color,
    vertexColors: true,
    roughness: 0.24,
    metalness: 0.3,
  })

function make() {
  return {
    body: bodyShape(),
    panels: panelShape(),
    trim: trimShape(),
    paint: paint('#ffffff'),
    // On top of the mint, this makes an olive green.
    theirPaint: paint('#ffd08a'),
    rest: new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }),
    plate: new MeshStandardMaterial({ map: plate(PLATE), roughness: 0.5 }),
    theirPlate: new MeshStandardMaterial({
      map: plate(THEIR_PLATE),
      roughness: 0.5,
    }),
  }
}
let made: ReturnType<typeof make> | undefined

export default function Car({
  at,
  driver,
  onMoving,
  isTheirs = false,
}: {
  /** Where it is, asked for every frame. */
  at: () => ReturnType<typeof carNow>
  driver: 'me' | 'other' | null
  /** Told whenever it sets off, and when it stands still again. */
  onMoving?: (isMoving: boolean) => void
  /** Belongs to neighbours, who painted it. You do not hear it. */
  isTheirs?: boolean
}) {
  const streets = useLoader(TextureLoader, '/soltau/surfaces.webp')
  useEffect(() => readStreets(streets), [streets])
  const parts = useMemo(() => (made ??= make()), [])
  const root = useRef<Group>(null)
  const wheels = useRef<Array<Group | null>>([])
  const rims = useRef<Array<Group | null>>([])
  const steering = useRef<Group>(null)
  const last = useRef<ReturnType<typeof carNow> | null>(null)
  const rolled = useRef(0)
  const steer = useRef(0)
  const moving = useRef(false)
  useEffect(() => () => onMoving?.(false), [onMoving])

  useFrame((_, delta) => {
    if (!root.current) return
    const seconds = Math.min(delta, 0.1)
    const car = at()
    root.current.position.set(car.x, 0, car.z)
    root.current.rotation.y = car.turn

    const before = last.current ?? car
    last.current = car
    const metres =
      (car.x - before.x) * Math.sin(car.turn) +
      (car.z - before.z) * Math.cos(car.turn)
    if (Math.abs(metres) < 3) rolled.current += metres / WHEEL
    let goal = steer.current
    if (driver === 'me') goal = own.steer
    else if (!driver) goal = 0
    else if (Math.abs(metres) > 0.01) {
      const turned = Math.sin(before.turn - car.turn)
      goal = Math.atan((turned * (AXLES.front - AXLES.back)) / metres)
    }
    steer.current = MathUtils.damp(steer.current, goal, 10, seconds)
    const turn = MathUtils.clamp(-steer.current, -MOST_TURN, MOST_TURN)
    wheels.current.forEach((wheel, index) => {
      if (wheel) wheel.rotation.y = index < 2 ? turn : 0
    })
    rims.current.forEach((rim) => {
      if (rim) rim.rotation.x = rolled.current
    })
    if (steering.current) steering.current.rotation.z = steer.current * 4

    const isMoving = Math.abs(car.speed) > STILL
    if (isMoving !== moving.current) {
      moving.current = isMoving
      onMoving?.(isMoving)
    }
    if (isTheirs) return
    const away = isSeat(mover.doing?.id)
      ? 0
      : Math.hypot(car.x - watcher().x, car.z - watcher().z)
    const volume = driver ? Math.max(0, 1 - away / EARSHOT) ** 2 : 0
    hum(Math.abs(car.speed), volume)
  })

  return (
    <group ref={root}>
      {[parts.body, parts.panels].map((geometry) => (
        <mesh
          key={geometry.uuid}
          geometry={geometry}
          material={isTheirs ? parts.theirPaint : parts.paint}
          castShadow
          receiveShadow
        />
      ))}
      <mesh
        geometry={parts.trim}
        material={parts.rest}
        castShadow
        receiveShadow
      />
      <Lights driven={driver !== null} shines={!isTheirs} />
      {/* The windscreen leans back between its two posts. */}
      <mesh position={[0, 1.18, 0.72]} rotation={[-0.62, 0, 0]}>
        <planeGeometry args={[1.34, 0.54]} />
        <meshStandardMaterial
          color="#dfeef2"
          transparent
          opacity={0.16}
          roughness={0.05}
          side={2}
          depthWrite={false}
        />
      </mesh>
      {[AXLES.front, AXLES.back].flatMap((z, axle) =>
        [1, -1].map((side, index) => {
          const at = axle * 2 + index
          return (
            <group
              key={at}
              ref={(wheel) => void (wheels.current[at] = wheel)}
              position={[side * 0.79, WHEEL + 0.01, z]}
            >
              <group ref={(rim) => void (rims.current[at] = rim)}>
                <Wheel side={side} />
              </group>
            </group>
          )
        }),
      )}
      <group position={[0.36, 0.86, 0.42]} rotation={[0.42, 0, 0]}>
        <group ref={steering}>
          <mesh castShadow>
            <torusGeometry args={[0.17, 0.014, 10, 36]} />
            <meshStandardMaterial color="#efe6d2" roughness={0.35} />
          </mesh>
          {[0, 2.1, -2.1].map((angle) => (
            <mesh
              key={angle}
              position={[Math.sin(angle) * 0.085, -Math.cos(angle) * 0.085, 0]}
              rotation={[0, 0, angle]}
            >
              <boxGeometry args={[0.018, 0.17, 0.01]} />
              <meshStandardMaterial
                color="#c9ced0"
                metalness={0.8}
                roughness={0.3}
              />
            </mesh>
          ))}
        </group>
        <mesh position={[0, 0, 0.13]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.26, 10]} />
          <meshStandardMaterial color="#2a2b2d" roughness={0.6} />
        </mesh>
      </group>
      {[1, -1].map((end) => (
        <mesh
          key={end}
          position={[0, end > 0 ? 0.42 : 0.6, end > 0 ? 2.185 : -2.125]}
          rotation={[0, end > 0 ? 0 : Math.PI, 0]}
          material={isTheirs ? parts.theirPlate : parts.plate}
        >
          <planeGeometry args={[0.52, 0.114]} />
        </mesh>
      ))}
    </group>
  )
}

function Wheel({ side }: { side: number }) {
  const across = [0, 0, Math.PI / 2] as const
  return (
    <>
      <mesh rotation={across} castShadow>
        <cylinderGeometry args={[WHEEL, WHEEL, 0.19, 28]} />
        <meshStandardMaterial color="#1d1e20" roughness={0.9} />
      </mesh>
      {/* White walls, as it was done back then. */}
      <mesh rotation={across} position={[side * 0.096, 0, 0]}>
        <cylinderGeometry args={[0.255, 0.255, 0.006, 28]} />
        <meshStandardMaterial color="#e9e6dc" roughness={0.7} />
      </mesh>
      <mesh rotation={across} position={[side * 0.1, 0, 0]}>
        <cylinderGeometry args={[0.185, 0.195, 0.016, 28]} />
        <meshStandardMaterial
          color="#c9ced0"
          metalness={0.85}
          roughness={0.25}
        />
      </mesh>
      {[0, 1, 2, 3].map((step) => {
        const angle = (step / 4) * Math.PI * 2
        return (
          <mesh
            key={step}
            position={[
              side * 0.107,
              Math.cos(angle) * 0.13,
              Math.sin(angle) * 0.13,
            ]}
            rotation={[-angle, 0, 0]}
          >
            <boxGeometry args={[0.008, 0.045, 0.02]} />
            <meshStandardMaterial color="#3a3d40" roughness={0.6} />
          </mesh>
        )
      })}
    </>
  )
}
