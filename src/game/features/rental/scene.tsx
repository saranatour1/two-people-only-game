import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  DoubleSide,
  MathUtils,
  Matrix4,
  MeshStandardMaterial,
  SRGBColorSpace,
  ShaderMaterial,
  Vector3,
} from 'three'
import type { Group, Mesh } from 'three'
import {
  BAD_SPOTS,
  BRAND,
  KINDS,
  PER_HOUR,
  STANDS,
} from '../../../../convex/lib/rental'
import type { Kind, Stand, Vehicle } from '../../../../convex/lib/rental'
import { night } from '../../outdoors/hour'
import { watcher } from '../../outdoors/viewer'
import { makeShade } from '../../world/footing'
import { Held } from '../../world/items'
import { isBottleBag } from '../feature'
import { roughAt } from '../driving/roads'
import { POST } from './places'
import { forkTurn, pedalAt, riderOf } from './riders'
import { BASKET, BRAND_COLOR, FRAMES, REAR_RACK, piecesOf } from './shape'
import { bump, whirr } from './sound'

const RIDES_DRAWN_WITHIN_M = 130
const EARSHOT = 26
const LEAN_ON_STAND: Record<Kind, number> = {
  'e-bike': 0.09,
  'e-scooter': 0.1,
  bike: 0.06,
}

function surface() {
  const material = new MeshStandardMaterial({ vertexColors: true })
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        `float stuff = vColor.a;
        float roughnessFactor = stuff > 0.75 ? 0.32 : stuff > 0.25 ? 0.3 : 0.88;`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `float metalnessFactor = stuff > 0.75 ? 0.12 : stuff > 0.25 ? 0.8 : 0.0;`,
      )
  }
  material.customProgramCacheKey = () => 'rental'
  return material
}

function written(
  [wide, high]: readonly [number, number],
  draw: (pen: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = wide
  canvas.height = high
  draw(canvas.getContext('2d')!)
  const picture = new CanvasTexture(canvas)
  picture.colorSpace = SRGBColorSpace
  picture.anisotropy = 8
  return picture
}
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'

const label = () =>
  written([256, 96], (pen) => {
    pen.fillStyle = BRAND_COLOR
    pen.fillRect(0, 0, 256, 96)
    pen.fillStyle = '#fff6e8'
    pen.font = `italic 900 78px ${FONT}`
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.fillText(BRAND, 124, 52, 232)
  })

const poster = () =>
  written([512, 640], (pen) => {
    pen.fillStyle = BRAND_COLOR
    pen.fillRect(0, 0, 512, 640)
    pen.fillStyle = '#fff6e8'
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.font = `italic 900 150px ${FONT}`
    pen.fillText(BRAND, 250, 130, 450)
    pen.font = `700 44px ${FONT}`
    ;[KINDS['e-bike'], KINDS['e-scooter']].forEach(({ name }, row) =>
      pen.fillText(`${name}s`, 256, 262 + row * 62),
    )
    pen.fillRect(56, 378, 400, 5)
    pen.font = `900 84px ${FONT}`
    pen.fillText(`€${PER_HOUR} an hour`, 256, 460, 420)
    pen.font = `700 38px ${FONT}`
    const { street, grass } = BAD_SPOTS
    pen.fillText(
      `Fines: road €${street.fine}, grass €${grass.fine}`,
      256,
      566,
      450,
    )
  })

const paint = () =>
  written([1024, 512], (pen) => {
    pen.strokeStyle = '#fff6e8'
    pen.lineWidth = 16
    pen.setLineDash([64, 34])
    pen.strokeRect(20, 20, 984, 472)
    pen.fillStyle = '#fff6e8'
    pen.font = `italic 900 100px ${FONT}`
    pen.textAlign = 'center'
    pen.fillText(BRAND, 512, 456)
  })

const LABELS: Partial<
  Record<
    Kind,
    { at: readonly [number, number, number]; size: readonly [number, number] }
  >
> = {
  'e-bike': { at: [0.0705, 0.37, -0.51], size: [0.24, 0.09] },
  'e-scooter': { at: [0.0905, 0.112, -0.03], size: [0.066, 0.02] },
}

const REACH = 9
const beam = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    toneMapped: false,
    uniforms: { on: { value: 0 }, warm: { value: new Color('#fff1d0') } },
    vertexShader: `
      varying vec2 at;
      void main() {
        at = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }`,
    fragmentShader: `
      varying vec2 at;
      uniform float on;
      uniform vec3 warm;
      void main() {
        float wide = 0.12 + at.y * 0.38;
        float across = 1.0 - smoothstep( 0.0, 1.0, abs( at.x - 0.5 ) / wide );
        float along = smoothstep( 0.0, 0.25, at.y ) * pow( 1.0 - at.y, 1.3 );
        gl_FragColor = vec4( warm, across * along * 0.6 * on );
      }`,
  })

const glow = (color: string) =>
  new MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0,
    roughness: 0.3,
  })

const make = () => ({
  surface: surface(),
  label: new MeshStandardMaterial({ map: label(), roughness: 0.4 }),
  poster: new MeshStandardMaterial({ map: poster(), roughness: 0.5 }),
  paint: new MeshStandardMaterial({
    map: paint(),
    transparent: true,
    opacity: 0.85,
    roughness: 0.9,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  }),
})
let made: ReturnType<typeof make> | undefined
const materials = () => (made ??= make())

const away = (at: { x: number; z: number }) =>
  Math.hypot(at.x - watcher().x, at.z - watcher().z)

function Names({ kind }: { kind: Kind }) {
  const label = LABELS[kind]
  if (!label) return null
  const { at, size } = label
  return [1, -1].map((side) => (
    <mesh
      key={side}
      position={[side * at[0], at[1], at[2]]}
      rotation={[0, (side * Math.PI) / 2, 0]}
      material={materials().label}
    >
      <planeGeometry args={[...size]} />
    </mesh>
  ))
}

function useShade(kind: Kind) {
  const shade = useMemo(() => {
    const long = kind === 'e-scooter' ? 1.3 : 1.9
    const made = makeShade(0.6, long)
    made.mesh.renderOrder = 4
    return made
  }, [kind])
  useEffect(() => {
    shade.lie(0)
    return shade.dispose
  }, [shade])
  return shade.mesh
}

export const Bike = () => (
  <mesh
    geometry={piecesOf('bike').whole}
    material={materials().surface}
    castShadow
    receiveShadow
  />
)

export function Parked({ kind, x, z, turn }: Vehicle) {
  const root = useRef<Group>(null)
  const shade = useShade(kind)
  useFrame(() => {
    if (root.current)
      root.current.visible = away({ x, z }) < RIDES_DRAWN_WITHIN_M
  })
  return (
    <group ref={root} position={[x, 0, z]} rotation={[0, turn, 0]}>
      <primitive object={shade} />
      <group rotation={[0, 0, -LEAN_ON_STAND[kind]]}>
        <mesh
          geometry={piecesOf(kind).whole}
          material={materials().surface}
          castShadow
          receiveShadow
        />
        <Names kind={kind} />
      </group>
    </group>
  )
}

const BAG_HOOK = [0, 0.42, 0.52] as const

const pedalPlace = new Vector3()
const forkPlace = new Matrix4()

export function Ridden({
  who,
  kind,
  carrying,
}: {
  who: string
  kind: Kind
  carrying: string | null
}) {
  const pieces = piecesOf(kind)
  const { crank, wheel, front, back, lamp, tail } = FRAMES[kind]
  const root = useRef<Group>(null)
  const fork = useRef<Group>(null)
  const wheels = useRef<Array<Mesh | null>>([])
  const arms = useRef<Mesh>(null)
  const pedals = useRef<Array<Mesh | null>>([])
  const stand = useRef<Mesh>(null)
  const flew = useRef(false)
  const shade = useShade(kind)
  const under = useRef<Group>(null)
  const lights = useMemo(
    () => ({ front: glow('#fff1d0'), back: glow('#ff2a1c'), beam: beam() }),
    [],
  )
  useEffect(
    () => () => Object.values(lights).forEach((light) => light.dispose()),
    [lights],
  )

  useFrame(() => {
    const rider = riderOf(who)
    if (!root.current || !under.current) return
    root.current.visible = under.current.visible = rider !== null
    if (!rider) return
    const { place, motion, pose, shows } = rider
    root.current.matrix.copy(place)
    root.current.matrixWorldNeedsUpdate = true
    under.current.position.set(pose.x, 0, pose.z)
    under.current.rotation.y = pose.turn + shows.yaw
    if (fork.current) {
      fork.current.matrix.copy(forkTurn(kind, motion.steer, forkPlace))
      fork.current.matrixWorldNeedsUpdate = true
    }
    for (const one of wheels.current) if (one) one.rotation.x = motion.rolled
    if (arms.current) arms.current.rotation.x = motion.crank + Math.PI
    pedals.current.forEach((one, index) =>
      one?.position.copy(
        pedalAt(motion.crank, index === 0 ? 'L' : 'R', pedalPlace),
      ),
    )
    const on = MathUtils.smoothstep(night.value, 0.15, 0.5)
    lights.front.emissiveIntensity = 0.15 + on * 3
    lights.back.emissiveIntensity = on * 1.2 + (motion.push < -2 ? 1.6 : 0.1)
    lights.beam.uniforms.on.value = on
    const far = who === 'you' ? 0 : away(pose)
    const volume = Math.max(0, 1 - far / EARSHOT) ** 2
    if (flew.current && !shows.up) bump(3, volume)
    flew.current = shows.up > 0
    whirr(who, kind, {
      isLifted: shows.up > 0,
      speed: pose.speed,
      push: motion.push,
      pedals: motion.pedals,
      rough: roughAt(pose),
      volume,
    })
  })

  const solid = {
    material: materials().surface,
    castShadow: true,
    receiveShadow: true,
  }
  return (
    <>
      <group ref={under}>
        <primitive object={shade} />
        <mesh
          material={lights.beam}
          position={[0, 0.06, front + REACH / 2]}
          rotation={[Math.PI / 2, 0, 0]}
          renderOrder={5}
        >
          <planeGeometry args={[4.5, REACH]} />
        </mesh>
      </group>
      <group ref={root} matrixAutoUpdate={false}>
        <mesh geometry={pieces.frame} {...solid} />
        <mesh
          ref={(one) => void (wheels.current[1] = one)}
          geometry={pieces.backWheel}
          position={[0, wheel, back]}
          {...solid}
        />
        {crank && (
          <>
            <mesh
              ref={arms}
              geometry={pieces.crank}
              position={[...crank.at]}
              {...solid}
            />
            {[0, 1].map((index) => (
              <mesh
                key={index}
                ref={(one) => void (pedals.current[index] = one)}
                geometry={pieces.pedal}
                {...solid}
              />
            ))}
          </>
        )}
        <mesh ref={stand} visible={false} geometry={pieces.stand} {...solid} />
        <mesh
          position={[tail[0], tail[1], tail[2] - 0.014]}
          material={lights.back}
        >
          <sphereGeometry args={[0.014, 10, 8]} />
        </mesh>
        <Names kind={kind} />
        {carrying && kind === 'bike' && (
          <group position={[0, REAR_RACK.up, REAR_RACK.ahead]} scale={0.72}>
            <Held itemId={carrying} />
          </group>
        )}
        <group ref={fork} matrixAutoUpdate={false}>
          <mesh geometry={pieces.fork} {...solid} />
          <mesh
            ref={(one) => void (wheels.current[0] = one)}
            geometry={pieces.frontWheel}
            position={[0, wheel, front]}
            {...solid}
          />
          <mesh
            position={[lamp[0], lamp[1], lamp[2] + 0.018]}
            material={lights.front}
          >
            <sphereGeometry args={[0.02, 12, 10]} />
          </mesh>
          {kind === 'e-scooter' && isBottleBag(carrying) && (
            <group position={BAG_HOOK} scale={0.62}>
              <Held itemId={carrying!} />
            </group>
          )}
          {carrying && kind === 'e-bike' && (
            <group position={[0, BASKET.up + 0.02, BASKET.ahead]} scale={0.72}>
              <Held itemId={carrying} />
            </group>
          )}
        </group>
      </group>
    </>
  )
}

export function Row({ x, z, turn }: Stand) {
  const root = useRef<Group>(null)
  useFrame(() => {
    if (root.current)
      root.current.visible = away({ x, z }) < RIDES_DRAWN_WITHIN_M * 1.5
  })
  const { paint, poster } = materials()
  return (
    <group ref={root} position={[x, 0, z]} rotation={[0, turn, 0]}>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0.05, 0.035, 0.1]}
        material={paint}
        renderOrder={3}
        receiveShadow
      >
        <planeGeometry args={[3.5, 2.1]} />
      </mesh>
      <group position={[POST.left, 0, POST.ahead]}>
        <mesh position={[0, 0.9, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 1.8, 14]} />
          <meshStandardMaterial
            color="#c4c9cc"
            metalness={0.8}
            roughness={0.35}
          />
        </mesh>
        <mesh position={[0, 1.5, 0.035]} castShadow>
          <boxGeometry args={[0.56, 0.7, 0.03]} />
          <meshStandardMaterial color="#a81a48" roughness={0.5} />
        </mesh>
        {[1, -1].map((side) => (
          <mesh
            key={side}
            position={[0, 1.5, 0.035 + side * 0.017]}
            rotation={[0, side > 0 ? 0 : Math.PI, 0]}
            material={poster}
          >
            <planeGeometry args={[0.52, 0.65]} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

export const Rows = () =>
  STANDS.map((stand) => <Row key={stand.id} {...stand} />)
