import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Line as ThreeLine,
  LineBasicMaterial,
  MathUtils,
  MeshStandardMaterial,
  Quaternion,
  RingGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three'
import type { Group, Mesh, MeshBasicMaterial } from 'three'
import { WATERS } from '../../../../convex/lib/fishing'
import type { TackleId, Water } from '../../../../convex/lib/fishing'
import { isDark } from '../../../../convex/lib/fishing'
import { serverNow } from '../../clock'
import { flightTime, isNibble, lying } from './line'
import type { Phase } from './line'
import { own } from './own'
import { pictureOf } from './paint'
import { BUCKET, from, middleOf, signOf } from './places'
import { SHOWS, hasRod, newRod, pose, rods } from './rod'
import type { Rod } from './rod'
import { plop, ring, splash } from './sounds'
import { Warden } from './warden'

export type Angler = {
  /** `you`, `partner`, or the id of a neighbour. */
  who: string
  /** Where they are and what they do in this frame. */
  now: () => { x: number; z: number; turn: number; move?: string } | null
}

export default function Fishing({
  flat,
  anglers,
  tackle,
}: {
  flat: string
  anglers: ReadonlyArray<Angler>
  /** What you two have, which shows on the rod and on the float. */
  tackle: ReadonlyArray<TackleId>
}) {
  return (
    <>
      {WATERS.map((water) => (
        <Bank key={water.id} water={water} />
      ))}
      <Warden flat={flat} />
      {anglers.map((angler) => {
        const has = (id: TackleId) =>
          ['you', 'partner'].includes(angler.who) && tackle.includes(id)
        return (
          <Tackle
            // The colour is part of its shape.
            key={`${angler.who} ${has('gold')}`}
            {...angler}
            isGold={has('gold')}
            glows={has('glow')}
          />
        )
      })}
    </>
  )
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** What tells you from afar that this is a place to fish. */
function Bank({ water }: { water: Water }) {
  const board = useMemo(() => signBoard(water.closed), [water.closed])
  const middle = middleOf(water)
  const { ahead, left } = signOf(water)
  const sign = from(middle, water.turn, ahead, left)
  const bucket = from(middle, water.turn, BUCKET.ahead, BUCKET.left)
  return (
    <>
      <group position={[sign.x, 0, sign.z]} rotation={[0, water.turn, 0]}>
        <mesh position={[0, 0.75, 0]} castShadow>
          <boxGeometry args={[0.09, 1.5, 0.09]} />
          <meshStandardMaterial color="#7a5a3a" roughness={0.9} />
        </mesh>
        {/* It is read from behind the bank. */}
        <group position={[0, 1.3, -0.07]} rotation={[0, Math.PI, 0]}>
          <mesh position={[0, 0, -0.018]} castShadow>
            <boxGeometry args={[0.92, 0.6, 0.03]} />
            <meshStandardMaterial color="#5d4329" roughness={0.9} />
          </mesh>
          <mesh>
            <planeGeometry args={[0.86, 0.54]} />
            <meshStandardMaterial map={board} roughness={0.7} />
          </mesh>
        </group>
      </group>
      <group position={[bucket.x, 0, bucket.z]}>
        <mesh position={[0, 0.15, 0]} castShadow>
          <cylinderGeometry args={[0.17, 0.13, 0.3, 24, 1, true]} />
          <meshStandardMaterial
            color="#3f86a8"
            roughness={0.45}
            side={DoubleSide}
          />
        </mesh>
        <mesh position={[0, 0.24, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.155, 24]} />
          <meshStandardMaterial color="#35505a" roughness={0.1} />
        </mesh>
        <mesh position={[0, 0.3, 0]} rotation={[0.9, 0.5, 0]}>
          <torusGeometry args={[0.165, 0.007, 8, 28, Math.PI]} />
          <meshStandardMaterial
            color="#d8dcdc"
            metalness={0.7}
            roughness={0.3}
          />
        </mesh>
      </group>
    </>
  )
}

function signBoard(isClosed = false) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 320
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#f6ecd6'
  pen.fillRect(0, 0, 512, 320)
  pen.drawImage(pictureOf('perch', 400), 56, -14)
  if (isClosed) {
    pen.strokeStyle = '#d3352a'
    pen.lineWidth = 20
    pen.beginPath()
    pen.arc(256, 118, 98, 0, Math.PI * 2)
    pen.moveTo(256 - 69, 118 - 69)
    pen.lineTo(256 + 69, 118 + 69)
    pen.stroke()
  }
  pen.fillStyle = '#2a1e20'
  pen.font = '900 64px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  pen.textAlign = 'center'
  pen.fillText(isClosed ? 'Angeln verboten' : 'Angelstelle', 256, 286, 480)
  const board = new CanvasTexture(canvas)
  board.colorSpace = SRGBColorSpace
  board.anisotropy = 8
  return board
}

/** How far out the float of somebody else lies, and how long they pull. */
const THEIRS = { far: 9, reels: 0.45, nearest: 3 }

/** What the line of somebody else would look like, going by their move. */
function guess(move: string, time: number): Phase {
  switch (move) {
    case 'fish-back':
      return { is: 'swing', time, power: Math.min(0.85, time * 1.1) }
    case 'fish':
      return time < flightTime(THEIRS.far)
        ? { is: 'fly', time, far: THEIRS.far }
        : { is: 'wait', time }
    case 'fish-reel':
      return {
        is: 'fight',
        time,
        far: Math.max(THEIRS.nearest, THEIRS.far - time * THEIRS.reels),
        strain: 0.5 + 0.25 * Math.sin(time * 2.1),
        slack: 0,
        left: 1,
        spin: 0.5,
        clean: false,
        runs: Math.sin(time * 1.3) > 0.5,
      }
    default:
      return { is: move === SHOWS ? 'landed' : 'ready' }
  }
}

const SIDES = 6
const THREAD = 18
const RINGS = 6
const DROPS = 12

/** The rod as a tube that is bent anew for every frame. */
function newTube(pieces: number, isGold: boolean) {
  const tube = new BufferGeometry()
  const count = (pieces + 1) * SIDES
  tube.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(count * 3), 3),
  )
  tube.setAttribute(
    'normal',
    new BufferAttribute(new Float32Array(count * 3), 3),
  )
  const colors = new Float32Array(count * 3)
  const corners: Array<number> = []
  const color = new Color()
  for (let piece = 0; piece <= pieces; piece++)
    for (let side = 0; side < SIDES; side++) {
      const here = piece * SIDES + side
      const around = piece * SIDES + ((side + 1) % SIDES)
      color.set(
        piece <= 2
          ? isGold
            ? '#7d1f1c'
            : '#b98a57'
          : piece >= pieces - 1
            ? '#f4efe2'
            : isGold
              ? '#f2b92c'
              : '#1f4a3c',
      )
      color.toArray(colors, here * 3)
      if (piece < pieces) corners.push(here, around, here + SIDES)
      if (piece < pieces) corners.push(around, around + SIDES, here + SIDES)
    }
  tube.setAttribute('color', new BufferAttribute(colors, 3))
  tube.setIndex(corners)
  return tube
}

const along = new Vector3()
const right = new Vector3()
const up = new Vector3()
const out = new Vector3()
const STRAIGHT = new Vector3(0, 1, 0)

function bendTube(tube: BufferGeometry, { points }: Rod) {
  const place = tube.getAttribute('position')
  const normal = tube.getAttribute('normal')
  const last = points.length - 1
  points.forEach((point, piece) => {
    along
      .subVectors(
        points[Math.min(last, piece + 1)],
        points[Math.max(0, piece - 1)],
      )
      .normalize()
    right.set(along.z, 0, -along.x).normalize()
    up.crossVectors(along, right).normalize()
    // The cork is thicker than the rest.
    const thick = piece <= 2 ? 0.019 : 0.012 - 0.009 * (piece / last)
    for (let side = 0; side < SIDES; side++) {
      const angle = (side / SIDES) * Math.PI * 2
      out
        .copy(right)
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(up, Math.sin(angle))
      const index = piece * SIDES + side
      normal.setXYZ(index, out.x, out.y, out.z)
      out.multiplyScalar(thick).add(point)
      place.setXYZ(index, out.x, out.y, out.z)
    }
  })
  place.needsUpdate = normal.needsUpdate = true
}

function newTackle(isGold: boolean) {
  const rod = newRod()
  const thread = new BufferGeometry()
  thread.setAttribute(
    'position',
    new BufferAttribute(new Float32Array((THREAD + 1) * 3), 3),
  )
  const line = new ThreeLine(
    thread,
    new LineBasicMaterial({
      color: '#f7f5ec',
      transparent: true,
      opacity: 0.75,
    }),
  )
  // Both change shape all the time, and nobody works out how large they are.
  line.frustumCulled = false
  return {
    rod,
    tube: newTube(rod.points.length - 1, isGold),
    skin: new MeshStandardMaterial({
      vertexColors: true,
      roughness: isGold ? 0.25 : 0.45,
      metalness: isGold ? 0.35 : 0,
    }),
    line,
    thread,
    ring: new RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2),
  }
}

/** Somebody's rod, their line, and what happens at the end of it. */
function Tackle({
  who,
  now,
  isGold,
  glows,
}: Angler & { isGold: boolean; glows: boolean }) {
  const tackle = useMemo(() => newTackle(isGold), [isGold])
  const light = useRef<Group>(null)
  const all = useRef<Group>(null)
  const float = useRef<Group>(null)
  const reel = useRef<Group>(null)
  const shadow = useRef<Mesh>(null)
  const alarm = useRef<Mesh>(null)
  const rings = useRef<Array<Mesh | null>>([])
  const drops = useRef<Array<Mesh | null>>([])
  const state = useRef({
    move: '',
    is: 'ready',
    /** Seconds that they have been doing this. */
    time: 0,
    /** Where the float left the tip, and where it is. */
    left: new Vector3(),
    at: new Vector3(),
    wasNibbling: false,
    nextRing: 0,
    ringing: Array.from({ length: RINGS }, () => ({ age: 9, wide: 1 })),
    wet: Array.from({ length: DROPS }, () => ({ age: 9, way: new Vector3() })),
  })

  useEffect(() => {
    const { rod, tube, skin, line, thread, ring } = tackle
    rods.set(who, rod)
    return () => {
      if (rods.get(who) === rod) rods.delete(who)
      for (const one of [tube, skin, thread, ring]) one.dispose()
      ;(line.material as LineBasicMaterial).dispose()
    }
  }, [tackle, who])

  useFrame(({ camera }, delta) => {
    const seconds = Math.min(delta, 0.1)
    const you = now()
    const is = state.current
    const { rod, tube, line, thread } = tackle
    const isOwn = who === 'you'
    if (!all.current || !float.current) return

    const ripple = (wide: number) => {
      const index = is.ringing.reduce(
        (oldest, one, at, list) => (one.age > list[oldest].age ? at : oldest),
        0,
      )
      is.ringing[index] = { age: 0, wide }
      rings.current[index]?.position.set(is.at.x, 0.03, is.at.z)
    }
    const spray = (hard: number) => {
      is.wet.forEach((drop, index) => {
        drop.age = 0
        const angle = (index / DROPS) * Math.PI * 2 + Math.random()
        const fast = hard * (0.4 + 0.6 * Math.random())
        drop.way.set(
          Math.sin(angle) * fast * 0.5,
          1.4 * fast + 0.6,
          Math.cos(angle) * fast * 0.5,
        )
        drops.current[index]?.position.set(is.at.x, 0.03, is.at.z)
      })
    }

    // Whatever is on the water already goes on without them.
    is.ringing.forEach((one, index) => {
      const ring = rings.current[index]
      if (!ring) return
      one.age += seconds / 1.5
      ring.visible = one.age < 1
      ring.scale.setScalar(0.1 + one.wide * one.age)
      ;(ring.material as MeshBasicMaterial).opacity = 0.6 * (1 - one.age)
    })
    is.wet.forEach((one, index) => {
      const drop = drops.current[index]
      if (!drop) return
      one.age += seconds
      one.way.y -= 9.8 * seconds
      if (drop.visible) drop.position.addScaledVector(one.way, seconds)
      drop.visible = one.age < 1 && drop.position.y > 0
    })

    const move = you?.move
    all.current.visible = you !== null && hasRod(move)
    if (!you || !move) return
    if (is.move !== move) {
      is.move = move
      is.time = 0
    }
    is.time += seconds
    const phase = isOwn ? own.line.phase : guess(move, is.time)
    const hasLanded = phase.is === 'landed' && is.is === 'fight'
    if (hasLanded) {
      spray(2.2)
      ripple(1.8)
      if (isOwn) splash()
    }
    if (phase.is === 'fly' && is.is !== 'fly')
      is.left.copy(rod.points[rod.points.length - 1])
    const isIn = phase.is === 'wait' && is.is === 'fly'
    const isTaken =
      (phase.is === 'bite' || phase.is === 'fight') && is.is === 'wait'
    is.is = phase.is
    if (!hasRod(move)) return

    // The rod.
    let steep = 0.62
    let bend = 0.04
    let aside = 0
    let pace = 7
    switch (phase.is) {
      case 'swing':
        steep = 0.75 + 1.45 * phase.power
        pace = 14
        break
      case 'fly':
        steep = phase.time < 0.3 ? 0.25 : 0.5
        pace = 16
        break
      case 'wait':
        steep = 0.45
        break
      case 'bite':
        steep = 0.42
        bend = 0.16
        break
      case 'fight':
        steep = 0.95 + 0.12 * Math.sin(phase.time * 2.4)
        bend = 0.22 + 0.75 * phase.strain
        aside = sideOf(phase) * 0.05
    }
    rod.up = MathUtils.damp(rod.up, steep, pace, seconds)
    rod.bend = MathUtils.damp(rod.bend, bend, 12, seconds)
    rod.aside = MathUtils.damp(rod.aside, aside, 5, seconds)
    pose(rod, you)
    bendTube(tube, rod)
    if (reel.current) {
      const [first, second, , third] = rod.points
      along.subVectors(second, first).normalize()
      reel.current.position.copy(first).lerp(third, 0.62)
      reel.current.quaternion.copy(turned.setFromUnitVectors(STRAIGHT, along))
    }
    const tip = rod.points[rod.points.length - 1]

    // The float.
    const { at } = is
    const far = isOwn ? lying(own.line).far : THEIRS.far
    let sinks = 0
    let sag = 0
    let isNibbling = false
    switch (phase.is) {
      case 'ready':
      case 'swing':
        at.set(tip.x, tip.y - 0.75, tip.z)
        break
      case 'fly': {
        const share = Math.min(1, phase.time / flightTime(phase.far))
        const goal = from(you, you.turn, phase.far)
        at.set(
          MathUtils.lerp(is.left.x, goal.x, share),
          is.left.y * (1 - share) + Math.sin(share * Math.PI) * phase.far * 0.2,
          MathUtils.lerp(is.left.z, goal.z, share),
        )
        sag = 0.2
        break
      }
      case 'wait':
      case 'bite': {
        const goal = from(you, you.turn, far)
        isNibbling =
          phase.is === 'wait' &&
          (isOwn ? isNibble(own.line, phase.time) : phase.time % 5 > 4.7)
        sinks =
          phase.is === 'bite'
            ? 0.34 + 0.05 * Math.sin(is.time * 21)
            : isNibbling
              ? 0.09 + 0.07 * Math.sin(is.time * 34)
              : 0.015 * Math.sin(is.time * 2.2)
        at.set(goal.x, -sinks, goal.z)
        sag = phase.is === 'bite' ? 0.1 : 0.55
        break
      }
      case 'fight': {
        const goal = from(you, you.turn, phase.far, sideOf(phase))
        at.set(goal.x, -0.08, goal.z)
      }
    }
    if (isIn) {
      ripple(1)
      spray(0.9)
      if (isOwn) plop()
    }
    if (isTaken) {
      ripple(1.5)
      spray(1.5)
      if (isOwn) splash()
      if (isOwn && own.line.tackle.includes('bell')) ring()
    }
    if (isNibbling && !is.wasNibbling) {
      ripple(0.7)
      if (isOwn) plop(0.45)
    }
    is.wasNibbling = isNibbling
    if (phase.is === 'fight' && !calm()) {
      is.nextRing -= seconds
      if (is.nextRing < 0) {
        ripple(phase.runs ? 1.7 : 0.9)
        if (phase.runs) spray(1.3)
        is.nextRing = phase.runs ? 0.3 : 0.6
      }
    }
    float.current.position.copy(at)
    float.current.visible = phase.is !== 'fight'
    if (light.current) light.current.visible = glows && isDark(serverNow())
    // Far away it grows, or nobody would see it dip.
    const grows = MathUtils.clamp(camera.position.distanceTo(at) / 8, 1, 2.2)
    float.current.scale.setScalar(grows)
    // On the water it leans a little towards whoever holds it.
    float.current.rotation.set(0, you.turn, 0)
    float.current.rotateX(phase.is === 'wait' ? -0.22 : 0)
    if (shadow.current) {
      shadow.current.visible = phase.is === 'fight' || phase.is === 'bite'
      const cm = isOwn ? (own.line.caught?.cm ?? 30) : 40
      const long = Math.min(1.5, 0.25 + cm / 100)
      shadow.current.position.set(at.x, 0.02, at.z)
      shadow.current.rotation.set(
        -Math.PI / 2,
        0,
        you.turn + Math.sin(is.time * 5) * 0.5,
      )
      shadow.current.scale.set(long * 0.14, long * 0.5, 1)
    }
    if (alarm.current) {
      alarm.current.visible = isOwn && phase.is === 'bite'
      alarm.current.position.set(at.x, 0.75 * grows, at.z)
      alarm.current.quaternion.copy(camera.quaternion)
      const size = grows * 0.8 + (calm() ? 0 : 0.12 * Math.sin(is.time * 18))
      alarm.current.scale.setScalar(size)
    }

    // The line.
    const place = thread.getAttribute('position')
    for (let index = 0; index <= THREAD; index++) {
      const share = index / THREAD
      const hangs = Math.sin(share * Math.PI) * sag
      const y = MathUtils.lerp(tip.y, at.y + 0.07, share) - hangs
      place.setXYZ(
        index,
        MathUtils.lerp(tip.x, at.x, share),
        phase.is === 'ready' || phase.is === 'swing' ? y : Math.max(y, -0.05),
        MathUtils.lerp(tip.z, at.z, share),
      )
    }
    place.needsUpdate = true
    line.visible = true

    // They look at the float, or up at the rod behind them.
    rod.sees.set(at.x, Math.max(0, at.y), at.z)
    if (phase.is === 'ready' || phase.is === 'swing') {
      const ahead = from(you, you.turn, THEIRS.far)
      rod.sees.set(ahead.x, 0.2, ahead.z)
    }
  })

  return (
    <>
      <group ref={all} visible={false}>
        <mesh
          geometry={tackle.tube}
          material={tackle.skin}
          frustumCulled={false}
          castShadow
        />
        <group ref={reel}>
          <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.035, 0.035, 0.045, 18]} />
            <meshStandardMaterial
              color="#c9cdd0"
              metalness={0.7}
              roughness={0.3}
            />
          </mesh>
        </group>
        <primitive object={tackle.line} />
        <group ref={float}>
          {/* White below, red on top, and as large as it has to be to see it. */}
          <mesh castShadow>
            <sphereGeometry args={[0.085, 20, 14]} />
            <meshStandardMaterial color="#fbf8f0" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.004, 0]}>
            <sphereGeometry
              args={[0.087, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]}
            />
            <meshStandardMaterial
              color="#e2321f"
              emissive="#e2321f"
              emissiveIntensity={0.25}
              roughness={0.35}
            />
          </mesh>
          <mesh position={[0, 0.17, 0]}>
            <cylinderGeometry args={[0.013, 0.018, 0.2, 8]} />
            <meshStandardMaterial
              color="#ffb01f"
              emissive="#ffb01f"
              emissiveIntensity={0.4}
            />
          </mesh>
          <group ref={light} visible={false}>
            <mesh position={[0, 0.2, 0]}>
              <capsuleGeometry args={[0.03, 0.16, 6, 12]} />
              <meshBasicMaterial color="#b6ff5c" toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.2, 0]}>
              <sphereGeometry args={[0.2, 18, 12]} />
              <meshBasicMaterial
                color="#b6ff5c"
                transparent
                opacity={0.22}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
          </group>
        </group>
        <mesh ref={shadow} visible={false} renderOrder={2}>
          <circleGeometry args={[1, 24]} />
          <meshBasicMaterial
            color="#0c1a1c"
            transparent
            opacity={0.45}
            depthWrite={false}
          />
        </mesh>
        <mesh ref={alarm} visible={false} renderOrder={9}>
          <planeGeometry args={[0.75, 0.75]} />
          <meshBasicMaterial
            map={alarmSign()}
            transparent
            depthTest={false}
            toneMapped={false}
          />
        </mesh>
      </group>
      {Array.from({ length: RINGS }, (_, index) => (
        <mesh
          key={index}
          ref={(ring) => void (rings.current[index] = ring)}
          geometry={tackle.ring}
          visible={false}
          renderOrder={3}
        >
          <meshBasicMaterial color="#ffffff" transparent depthWrite={false} />
        </mesh>
      ))}
      {Array.from({ length: DROPS }, (_, index) => (
        <mesh
          key={index}
          ref={(drop) => void (drops.current[index] = drop)}
          visible={false}
        >
          <sphereGeometry args={[0.028, 8, 6]} />
          <meshStandardMaterial color="#eaf6fa" roughness={0.1} />
        </mesh>
      ))}
    </>
  )
}

const turned = new Quaternion()
/** Metres to the left that a fish on the line has got to. */
const sideOf = ({ time, far }: { time: number; far: number }) =>
  Math.sin(time * 1.15) * Math.min(1.4, far * 0.22)

let sign: CanvasTexture | undefined
/** The mark over a float that has gone under. */
function alarmSign() {
  if (sign) return sign
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const pen = canvas.getContext('2d')!
  pen.fillStyle = '#ffc93c'
  pen.strokeStyle = '#2a1e20'
  pen.lineWidth = 9
  pen.beginPath()
  pen.arc(64, 64, 54, 0, Math.PI * 2)
  pen.fill()
  pen.stroke()
  pen.fillStyle = '#2a1e20'
  pen.fill(new Path2D('M54 28H74L70 76H58Z'))
  pen.beginPath()
  pen.arc(64, 92, 9, 0, Math.PI * 2)
  pen.fill()
  sign = new CanvasTexture(canvas)
  sign.colorSpace = SRGBColorSpace
  return sign
}
