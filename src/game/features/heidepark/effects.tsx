import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three'
import { night } from '../../outdoors/hour'
import { SPLASHES } from './coaster-scene'
import { kalmarTrack } from './coasters'
import { rideTime } from './clock'
import { indexIn } from './course'
import { FOUNTAINS, HEAD, HEAD_LIFT_M, MIDDLE, seededDice } from './layout'
import { KALMAR, kalmarRide } from './rides'

type Drop = (now: number, into: Vector3) => number

const falls = (t: number, up: number) => up * t - 4.9 * t * t

const PER_JET = 14
function fountainDrops(): Array<Drop> {
  return FOUNTAINS.flatMap(({ x, z, r }, index) => {
    const [cx, cz] = [x - MIDDLE.x, z - MIDDLE.z]
    const jets = index ? 18 : 14
    const from = index ? 2.4 : 1.35
    const up = index ? 5.4 : 3.9
    return Array.from({ length: jets * PER_JET + 30 }, (_, i): Drop => {
      const isMiddle = i >= jets * PER_JET
      const angle = ((i % jets) / jets) * Math.PI * 2
      const lasts = isMiddle ? 1.35 : 1.12
      const offset = isMiddle
        ? seededDice(i, index)
        : Math.floor(i / jets) / PER_JET
      const far = isMiddle ? 0.25 : r - 0.75
      return (now, into) => {
        const share = (now / 1000 / lasts + offset) % 1
        const t = share * lasts
        into.set(
          cx + Math.sin(angle) * far * share,
          Math.max(
            0.42,
            isMiddle ? from + falls(t, up * 1.25) : 0.7 + falls(t, up),
          ),
          cz + Math.cos(angle) * far * share,
        )
        return isMiddle ? 0.055 : 0.04
      }
    })
  })
}

const SPLASH = { from: 158, to: 186, lasts: 2.6 }
function splashDrops(): Array<Drop> {
  const { along, times } = kalmarTrack()
  const timeAt = (metres: number) => times[indexIn(along, metres)]
  const passed = [0, 1].map((group) => {
    let [seen, gone] = [0, -1]
    return (now: number, metres: number) => {
      if (now !== seen) {
        const train = kalmarRide.train(group, now)
        seen = now
        gone = train.isIn ? -1 : timeAt(train.metres)
      }
      return gone < 0 ? -1 : gone - metres
    }
  })
  const drops: Array<Drop> = []
  for (let i = 0; i < 190; i++) {
    const dice = (salt: number) => seededDice(i * 1.7, salt * 3.1, salt)
    const metres = SPLASH.from + dice(1) * (SPLASH.to - SPLASH.from)
    const at = kalmarTrack().spots[Math.round(metres / 0.5)]
    const side = i % 2 ? 1 : -1
    const [up, away] = [5 + dice(2) * 5.5, 1.4 + dice(3) * 3.4]
    const since = passed[i % 4 < 2 ? 0 : 1]
    const reachedAt = timeAt(metres + KALMAR.nose + 4)
    drops.push((now, into) => {
      const t = since(now, reachedAt)
      if (t < 0 || t > SPLASH.lasts) return 0
      const y = 0.2 + falls(t, up)
      if (y < 0) return 0
      into.set(
        at.x - t * (1.5 + dice(4) * 2),
        y,
        at.z + side * (2.2 + away * t),
      )
      return 0.13 + dice(5) * 0.16
    })
  }
  for (const [x, z] of SPLASHES)
    for (let i = 0; i < 12; i++) {
      const wide = seededDice(x + i, z, 4) - 0.5
      drops.push((now, into) => {
        const t = ((now / 1000 + i / 12) % 1) * 1.9
        into.set(x + wide * t * 0.9, falls(t, 9.2), z + wide * t * 0.7)
        return into.y > 0 ? 0.11 + t * 0.05 : 0
      })
    }
  return drops
}

export function Water() {
  const { mesh, drops } = useMemo(() => {
    const drops = [...fountainDrops(), ...splashDrops()]
    const mesh = new InstancedMesh(
      new IcosahedronGeometry(1, 0),
      new MeshStandardMaterial({
        color: '#e8f4f8',
        roughness: 0.15,
        emissive: '#6f97a6',
        emissiveIntensity: 0.25,
      }),
      drops.length,
    )
    mesh.frustumCulled = false
    return { mesh, drops }
  }, [])
  useEffect(() => () => mesh.geometry.dispose(), [mesh])
  useFrame(({ camera }) => {
    mesh.visible =
      Math.hypot(camera.position.x - MIDDLE.x, camera.position.z - MIDDLE.z) <
      330
    if (!mesh.visible) return
    const now = rideTime()
    drops.forEach((drop, i) => {
      const size = drop(now, spot)
      mesh.setMatrixAt(
        i,
        matrix.makeScale(size, size * 1.9, size).setPosition(spot),
      )
    })
    mesh.instanceMatrix.needsUpdate = true
  })
  return <primitive object={mesh} />
}
const spot = new Vector3()
const matrix = new Matrix4()

const FIRE_EVERY_MS = 21_000
const FIRE_LASTS_MS = 3_400
export function Embers() {
  const { eyes, flames, glow, fire } = useMemo(() => {
    const glow = new MeshStandardMaterial({
      color: '#3a0d08',
      emissive: '#ff3a1c',
      emissiveIntensity: 2,
    })
    const fire = new MeshStandardMaterial({
      color: '#ffb03a',
      emissive: '#ff7a1c',
      emissiveIntensity: 3,
      transparent: true,
      opacity: 0.86,
    })
    const [x, z] = [HEAD.x - MIDDLE.x, HEAD.z - MIDDLE.z]
    const ball = new IcosahedronGeometry(1, 2)
    const eyes = [-1, 1].map((side) => {
      const mesh = new Mesh(ball, glow)
      mesh.position.set(x - 3.4, 8.65 + HEAD_LIFT_M, z + side * 2)
      mesh.scale.set(0.5, 0.62, 0.72)
      return mesh
    })
    const flames = new InstancedMesh(ball, fire, 26)
    flames.frustumCulled = false
    return { eyes, flames, glow, fire }
  }, [])
  useEffect(() => () => void (glow.dispose(), fire.dispose()), [glow, fire])
  useFrame(() => {
    const now = rideTime()
    const [x, z] = [HEAD.x - MIDDLE.x, HEAD.z - MIDDLE.z]
    const since = now % FIRE_EVERY_MS
    const burns =
      since < FIRE_LASTS_MS ? Math.sin((since / FIRE_LASTS_MS) * Math.PI) : 0
    glow.emissiveIntensity =
      1.2 + night.value * 1.4 + burns * 4 + Math.sin(now / 300) * 0.3
    for (let i = 0; i < flames.count; i++) {
      const share = (now / 620 + i / 26) % 1
      const size = burns * (0.35 + Math.sin(share * Math.PI) * 0.75)
      spot.set(
        x + Math.sin(i * 2.4 + now / 400) * (1.7 - share),
        HEAD_LIFT_M + 12.4 + share * 6.4 * burns,
        z + Math.cos(i * 2.4 + now / 330) * (1.7 - share),
      )
      flames.setMatrixAt(
        i,
        matrix.makeScale(size, size * 1.6, size).setPosition(spot),
      )
    }
    flames.visible = burns > 0.01
    flames.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      {eyes.map((mesh, i) => (
        <primitive key={i} object={mesh} />
      ))}
      <primitive object={flames} />
    </>
  )
}

const SHELLS = 6
const SPARKS = 130
const SHELL_LASTS_S = 3.4
const SHELL_EVERY_S = 0.75
const SHOW = { every: 900, lasts: 150 }
const TINTS = ['#ffd27a', '#ff6f61', '#7fd6ff', '#c78bff', '#9dffb0', '#ffffff']

export function Fireworks() {
  const { points, uniforms } = useMemo(() => {
    const position: Array<number> = []
    const shell: Array<number> = []
    for (let s = 0; s < SHELLS; s++)
      for (let i = 0; i < SPARKS; i++) {
        const y = 1 - ((i + 0.5) / SPARKS) * 2
        const angle = i * 2.39996
        const r = Math.sqrt(1 - y * y)
        position.push(Math.cos(angle) * r, y, Math.sin(angle) * r)
        shell.push(s)
      }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(position, 3))
    geometry.setAttribute('shell', new Float32BufferAttribute(shell, 1))
    const uniforms = {
      starts: { value: Array.from({ length: SHELLS }, () => new Vector3()) },
      ages: { value: Array.from({ length: SHELLS }, () => 1) },
      tints: { value: Array.from({ length: SHELLS }, () => new Color()) },
      tall: { value: 800 },
    }
    const material = new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
        attribute float shell;
        uniform vec3 starts[ ${SHELLS} ];
        uniform float ages[ ${SHELLS} ];
        uniform vec3 tints[ ${SHELLS} ];
        uniform float tall;
        varying vec4 vGlow;
        void main() {
          int one = int( shell + 0.5 );
          float age = ages[ one ];
          float burst = max( 0.0, age - 0.26 ) / 0.74;
          float grown = 1.0 - exp( - burst * 4.2 );
          vec3 at = starts[ one ];
          at.y *= age < 0.26 ? sin( age / 0.26 * 1.5708 ) : 1.0;
          at += position * grown * 19.0;
          at.y -= burst * burst * 13.0;
          vec4 seen = modelViewMatrix * vec4( at, 1.0 );
          gl_Position = projectionMatrix * seen;
          float flick = 0.72 + 0.28 * sin( age * 90.0 + position.x * 40.0 );
          float fades = age < 0.26 ? 0.05 : pow( 1.0 - burst, 1.1 ) * flick;
          vGlow = vec4( mix( vec3( 1.0 ), tints[ one ], min( 1.0, burst * 9.0 ) ), age >= 1.0 ? 0.0 : fades );
          gl_PointSize = clamp( tall * 1.3 / - seen.z, 2.5, 26.0 );
        }`,
      fragmentShader: `
        varying vec4 vGlow;
        void main() {
          float far = length( gl_PointCoord - 0.5 ) * 2.0;
          gl_FragColor = vec4( vGlow.rgb * 2.6, vGlow.a * smoothstep( 1.0, 0.1, far ) );
        }`,
    })
    const points = new Points(geometry, material)
    points.frustumCulled = false
    points.renderOrder = 20
    return { points, uniforms }
  }, [])
  useEffect(() => () => points.geometry.dispose(), [points])
  useFrame(({ size }) => {
    const seconds = rideTime() / 1000
    points.visible = night.value > 0.6 && seconds % SHOW.every < SHOW.lasts
    if (!points.visible) return
    uniforms.tall.value = size.height
    for (let s = 0; s < SHELLS; s++) {
      const since = seconds + s * SHELL_EVERY_S
      const count = Math.floor(since / (SHELLS * SHELL_EVERY_S))
      const dice = (salt: number) => seededDice(count % 991, s * 7.7, salt)
      uniforms.ages.value[s] = Math.min(
        1,
        (since % (SHELLS * SHELL_EVERY_S)) / SHELL_LASTS_S,
      )
      uniforms.starts.value[s].set(
        30 + dice(1) * 80,
        46 + dice(2) * 26,
        -56 + dice(3) * 40,
      )
      uniforms.tints.value[s].set(TINTS[Math.floor(dice(4) * TINTS.length)])
    }
  })
  return <primitive object={points} />
}
