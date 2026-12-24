import { asset } from '~/assets'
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
import { makeShade } from '../../world/footing'
import { mover } from '../../world/walker'
import type { carNow } from './car'
import { isSeat, own } from './car'
import { AXLES, MAX_WHEEL_ANGLE, WHEEL } from './drive'
import { TRUNK_HOLDS } from '../../../../convex/lib/sleep'
import { BottleBag } from '../sleep/things'
import { Lights } from './lights'
import { readStreets, roughAt } from './roads'
import { WHEEL_ARCH, bodyShape, panelShape, trimShape } from './shape'
import { hum } from './sound'
import { rock, swayed } from './sway'
import { STEERING, wheelTurn } from './wheel'

/** From here on the car counts as standing still, in metres a second. */
const STANDS_STILL_BELOW_SPEED = 0.25
/** How far away the engine can be heard, in metres. */
const ENGINE_HEARD_WITHIN_M = 45
/** The middle of the leaning body stays put, so everything else goes round it. */
const LEAN_PIVOT = [0, 0, 0] as const
/** How dark it is under the car, as wide and as long as that is, in metres. */
const SHADOW_UNDER_CAR = { wide: 2.5, long: 5.3 }
/** Bags of bottles stand side by side behind the seats. */
const SACK_PLACES = [-0.36, 0.36]
const SACK_FLOOR = 0.78
const SACK_BEHIND = -0.81
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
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

/** Steel with four round openings, so that the front wheels have room to turn. */
function paint(color: string) {
  const material = new MeshStandardMaterial({
    color,
    vertexColors: true,
    roughness: 0.24,
    metalness: 0.3,
  })
  const [front, back] = [AXLES.front, AXLES.back].map((z) => z.toFixed(3))
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSteel;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvSteel = position;',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSteel;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float axle = vSteel.z > 0.0 ? ${front} : ${back};
        if ( distance( vSteel.yz, vec2( ${WHEEL_ARCH.up.toFixed(3)}, axle ) ) < ${WHEEL_ARCH.radius.toFixed(3)} ) discard;`,
      )
  }
  material.customProgramCacheKey = () => 'steel'
  return material
}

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
  bottles = 0,
}: {
  /** Where it is, asked for every frame. */
  at: () => ReturnType<typeof carNow>
  driver: 'me' | 'other' | null
  /** Told whenever it sets off, and when it stands still again. */
  onMoving?: (isMoving: boolean) => void
  /** Belongs to neighbours, who painted it. You do not hear it. */
  isTheirs?: boolean
  /** How many bottles for the machine are behind the seats. */
  bottles?: number
}) {
  const streets = useLoader(TextureLoader, asset('/soltau/surfaces.webp'))
  useEffect(() => readStreets(streets), [streets])
  const parts = useMemo(() => (made ??= make()), [])
  const root = useRef<Group>(null)
  const steel = useRef<Group>(null)
  const shade = useMemo(() => {
    const made = makeShade(SHADOW_UNDER_CAR.wide, SHADOW_UNDER_CAR.long)
    // After the streets, which would cover it.
    made.mesh.renderOrder = 4
    return made
  }, [])
  useEffect(() => {
    shade.lie(0)
    return shade.dispose
  }, [shade])
  const wheels = useRef<Array<Group | null>>([])
  const rims = useRef<Array<Group | null>>([])
  const steering = useRef<Group>(null)
  const last = useRef<ReturnType<typeof carNow> | null>(null)
  const rolled = useRef(0)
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
    const { body } = car
    let goal = body.steer
    if (driver === 'me') goal = own.steer
    else if (!driver) goal = 0
    else if (Math.abs(metres) > 0.01) {
      const turned = Math.sin(before.turn - car.turn)
      goal = MathUtils.clamp(
        Math.atan((turned * (AXLES.front - AXLES.back)) / metres),
        -MAX_WHEEL_ANGLE,
        MAX_WHEEL_ANGLE,
      )
    }
    body.steer = MathUtils.damp(
      body.steer,
      goal,
      driver === 'me' ? 30 : 7,
      seconds,
    )
    wheels.current.forEach((wheel, index) => {
      if (wheel) wheel.rotation.y = index < 2 ? -body.steer : 0
    })
    const { sway } = body
    const rough = calm() ? 0 : roughAt(car)
    rock(sway, car, { rough, metres: rolled.current * WHEEL }, seconds)
    if (steel.current) {
      steel.current.position.set(...swayed(sway, LEAN_PIVOT))
      steel.current.rotation.set(sway.pitch, 0, sway.roll, 'YXZ')
    }
    rims.current.forEach((rim) => {
      if (rim) rim.rotation.x = rolled.current
    })
    if (steering.current) steering.current.rotation.z = wheelTurn(body.steer)

    const isMoving = Math.abs(car.speed) > STANDS_STILL_BELOW_SPEED
    if (isMoving !== moving.current) {
      moving.current = isMoving
      onMoving?.(isMoving)
    }
    if (isTheirs) return
    const away = isSeat(mover.doing?.id)
      ? 0
      : Math.hypot(car.x - watcher().x, car.z - watcher().z)
    const volume = driver
      ? Math.max(0, 1 - away / ENGINE_HEARD_WITHIN_M) ** 2
      : 0
    hum(Math.abs(car.speed), volume)
  })

  return (
    <group ref={root}>
      <primitive object={shade.mesh} />
      <group ref={steel}>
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
        {SACK_PLACES.slice(
          0,
          Math.ceil((bottles / TRUNK_HOLDS) * SACK_PLACES.length),
        ).map((x, index) => (
          <group
            key={x}
            position={[x, SACK_FLOOR, SACK_BEHIND]}
            rotation={[0, index % 2 ? 0.06 : -0.05, 0]}
          >
            <BottleBag size={2} />
          </group>
        ))}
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
        <group
          position={[STEERING.left, STEERING.up, STEERING.ahead]}
          rotation={[STEERING.tilt, 0, 0]}
        >
          <group ref={steering}>
            <mesh castShadow>
              <torusGeometry args={[STEERING.radius, 0.015, 10, 36]} />
              <meshStandardMaterial color="#efe6d2" roughness={0.35} />
            </mesh>
            {[0, 2.1, -2.1].map((angle) => (
              <mesh
                key={angle}
                position={[
                  Math.sin(angle) * 0.085,
                  -Math.cos(angle) * 0.085,
                  0,
                ]}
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
          <mesh position={[0, 0, 0.17]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.34, 10]} />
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
      {/* The wheels stay on the ground while the rest leans. */}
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
