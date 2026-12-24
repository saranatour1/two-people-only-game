import { Canvas, useFrame } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import { AgXToneMapping, CanvasTexture, MathUtils, SRGBColorSpace } from 'three'
import type { Group } from 'three'
import type { Look } from '../../../../convex/lib/look'
import { Block, Floor, Rod } from '../../world/parts'
import { Person } from '../../world/person'
import { Model, PlaceLight } from '../../world/real'
import { heartbeat } from './sound'
import { BEAT_S, traceAt } from './trace'

/** Whoever lies here, and how they are. */
export type Patient = { look: Look; heart: 'still' | 'beats' }

const BED = { long: 2, wide: 0.92, high: 0.56 }
/** How far up the head end is, asleep and awake, in radians. */
const [LIES_AT, SITS_AT] = [0.3, 0.72]
/** Where the mattress bends, from its middle towards the feet. */
const MATTRESS_BENDS_AT = 0.12
/** Seconds until somebody who wakes up is up. */
const WAKES_UP_IN_S = 2.2
/** Only the first few beats are heard. The nurse turns it down. */
const BEATS_HEARD = 4
const [STEEL, WHITE, LINEN] = ['#b9c3c6', '#eef1ee', '#8fb7c4']

/** The hospital: a bed for each of them, and somebody to visit if one is well. */
export default function Ward({
  patients,
  visitor,
  awake,
}: {
  patients: ReadonlyArray<Patient>
  visitor: Look | null
  awake: boolean
}) {
  const two = patients.length > 1
  return (
    <Canvas
      shadows
      // The sheet is still growing when this opens, so its size on screen is too small.
      resize={{ offsetSize: true }}
      role="img"
      aria-label={
        awake
          ? 'A room in the hospital. You are awake.'
          : 'A room in the hospital, with a machine beside each bed'
      }
      dpr={[1, 1.5]}
      gl={{ toneMapping: AgXToneMapping, toneMappingExposure: 1.1 }}
      camera={{ position: [0.5, 2.75, 5.9], fov: 27, near: 0.5, far: 40 }}
      onCreated={({ camera }) => camera.lookAt(0, 0.82, -0.3)}
    >
      <color attach="background" args={['#20282a']} />
      <Suspense>
        <PlaceLight name="room" intensity={0.6} />
        <directionalLight
          position={[-3.5, 6, 4]}
          intensity={2}
          color="#eef6ff"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={5}
          shadow-camera-bottom={-5}
          shadow-normalBias={0.03}
        />
        <Room two={two} />
        {patients.map((patient, index) => (
          <group
            key={index}
            position={[two ? (index ? 1.2 : -1.35) : -0.35, 0, -0.45]}
          >
            <Bed {...patient} awake={awake} beeps={index === 0} />
          </group>
        ))}
        {visitor && <Visitor look={visitor} />}
      </Suspense>
    </Canvas>
  )
}

function Room({ two }: { two: boolean }) {
  return (
    <>
      <Floor at={[0, 0, 0]} size={[12, 7]} scan="plaster" color="#a9b8b4" />
      <Block
        at={[0, 2, -1.75]}
        size={[12, 4, 0.1]}
        color="#e9eee9"
        scan="plaster"
        round={0.004}
      />
      {/* The green stripe that every hospital has. */}
      <Block
        at={[0, 0.62, -1.69]}
        size={[12, 1.24, 0.03]}
        color="#8db3a4"
        rough={0.5}
        round={0.004}
      />
      <Block
        at={[0, 1.26, -1.68]}
        size={[12, 0.06, 0.05]}
        color="#5f8d7e"
        round={0.01}
      />
      <Model name="clock" at={[two ? -0.08 : 1.55, 2.05, -1.68]} />
      {two && <Curtain x={-0.1} />}
      {!two && (
        <>
          <Block
            at={[-2.35, 2, -1.68]}
            size={[1.3, 1.25, 0.06]}
            color="#ffffff"
            rough={0.4}
          />
          <Block
            at={[-2.35, 2, -1.66]}
            size={[1.14, 1.09, 0.06]}
            color="#bcd9ea"
            glow={0.45}
            round={0.004}
          />
          <Block
            at={[-2.35, 2, -1.63]}
            size={[0.05, 1.1, 0.05]}
            color="#ffffff"
          />
          <Model name="plant-small" at={[-2.05, 1.4, -1.55]} />
        </>
      )}
    </>
  )
}

/** Between two beds, for people who live together anyway. */
function Curtain({ x }: { x: number }) {
  const folds = Array.from({ length: 11 }, (_, index) => index)
  return (
    <group position={[x, 0, -1.6]}>
      <Rod
        at={[0, 1.86, 0.5]}
        radius={0.014}
        height={1.1}
        rotation={[Math.PI / 2, 0, 0]}
        color={STEEL}
        metal={0.7}
      />
      {folds.map((fold) => (
        <Block
          key={fold}
          at={[fold % 2 ? 0.025 : -0.025, 1.1, 0.06 + fold * 0.085]}
          size={[0.05, 1.48, 0.1]}
          color={fold % 2 ? '#d9e4dc' : '#cbdad1'}
          rough={0.95}
          round={0.024}
        />
      ))}
    </group>
  )
}

function Bed({
  look,
  heart,
  awake,
  beeps,
}: Patient & { awake: boolean; beeps: boolean }) {
  const head = useRef<Group>(null)
  const body = useRef<Group>(null)
  const woke = useRef(0)
  useFrame((_, delta) => {
    woke.current = awake ? woke.current + Math.min(delta, 0.1) : 0
    const up = MathUtils.smoothstep(woke.current, 0.6, WAKES_UP_IN_S)
    const angle = MathUtils.lerp(LIES_AT, SITS_AT, up)
    if (head.current) head.current.rotation.x = angle
    if (body.current) body.current.rotation.x = angle
  })
  const { high, wide, long } = BED
  return (
    <group>
      {[-1, 1].flatMap((side) =>
        [-0.85, 0.85].map((z) => (
          <Rod
            key={`${side}${z}`}
            at={[side * 0.38, 0.2, z]}
            radius={0.025}
            height={0.4}
            color={STEEL}
            metal={0.7}
            rough={0.35}
          />
        )),
      )}
      <Block
        at={[0, 0.38, 0]}
        size={[wide, 0.07, long]}
        color={STEEL}
        metal={0.5}
        rough={0.4}
      />
      <Block
        at={[0, 0.62, long / 2 + 0.02]}
        size={[wide, 0.5, 0.05]}
        color={WHITE}
        rough={0.45}
        round={0.04}
      />
      <Block
        at={[0, 0.8, -long / 2 - 0.05]}
        size={[wide, 0.86, 0.05]}
        color={WHITE}
        rough={0.45}
        round={0.04}
      />
      <Block
        at={[0, high - 0.08, 0.55 + MATTRESS_BENDS_AT / 2]}
        size={[wide - 0.06, 0.16, 0.88]}
        color="#ffffff"
        round={0.06}
      />
      {/* The part that goes up, with whoever leans against it. */}
      <group ref={head} position={[0, high - 0.08, MATTRESS_BENDS_AT]}>
        <Block
          at={[0, 0, -0.54]}
          size={[wide - 0.06, 0.16, 1.1]}
          color="#ffffff"
          round={0.06}
        />
        <Block
          at={[0, 0.12, -0.84]}
          size={[0.66, 0.16, 0.4]}
          color="#fbfbf6"
          round={0.075}
        />
      </group>
      <group ref={body} position={[0, high, MATTRESS_BENDS_AT]}>
        <Person
          look={{ ...look, glasses: null }}
          motion={() => ({
            x: 0,
            z: -0.08,
            turn: 0,
            speed: 0,
            crouching: false,
            doing: null,
            seat: { y: 0, pose: 'lie' },
            ill: { share: awake ? 0.45 : 1, kind: 'belly' },
            awake: woke.current > 0.4,
            mood: 'ill',
          })}
          carrying={null}
        />
      </group>
      <Block
        at={[0, high + 0.19, 0.49]}
        size={[wide + 0.05, 0.46, 1]}
        color={LINEN}
        rough={0.95}
        round={0.17}
      />
      <Block
        at={[0, high + 0.2, 0.06]}
        size={[wide + 0.06, 0.45, 0.2]}
        color="#f7f9f6"
        rough={0.95}
        round={0.09}
      />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * (wide / 2 + 0.03), high, 0.35]}>
          <Rod
            at={[0, 0.24, 0]}
            radius={0.016}
            height={0.8}
            rotation={[Math.PI / 2, 0, 0]}
            color={STEEL}
            metal={0.7}
            rough={0.3}
          />
          {[-0.36, 0, 0.36].map((z) => (
            <Rod
              key={z}
              at={[0, 0.08, z]}
              radius={0.012}
              height={0.34}
              color={STEEL}
              metal={0.7}
              rough={0.3}
            />
          ))}
        </group>
      ))}
      <Drip />
      <Monitor heart={heart} beeps={beeps && awake} />
    </group>
  )
}

function Drip() {
  return (
    <group position={[-0.68, 0, -0.78]}>
      <Rod at={[0, 0.02, 0]} radius={0.17} height={0.04} color={STEEL} />
      <Rod
        at={[0, 0.95, 0]}
        radius={0.014}
        height={1.86}
        color={STEEL}
        metal={0.8}
        rough={0.3}
      />
      <Block
        at={[0.06, 1.86, 0]}
        size={[0.22, 0.02, 0.02]}
        color={STEEL}
        metal={0.8}
      />
      <Block
        at={[0.14, 1.67, 0]}
        size={[0.16, 0.27, 0.06]}
        color="#d6ecf2"
        rough={0.15}
        round={0.028}
        glow={0.15}
      />
      <Rod
        at={[0.2, 1.3, 0.06]}
        radius={0.006}
        height={0.5}
        rotation={[-0.25, 0, 0.22]}
        color="#dff0f3"
        rough={0.2}
      />
    </group>
  )
}

const SCREEN = { w: 320, h: 208 }
const GREEN = '#59f08a'

/** Draws the line from the left, over and over, with a gap that wipes the old one. */
function Monitor({
  heart,
  beeps,
}: {
  heart: Patient['heart']
  beeps: boolean
}) {
  const { canvas, texture } = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = SCREEN.w
    canvas.height = SCREEN.h
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    return { canvas, texture }
  }, [])
  useEffect(() => () => texture.dispose(), [texture])
  const time = useRef(0)
  const beats = useRef(0)
  useFrame((_, delta) => {
    time.current += Math.min(delta, 0.1)
    const now = time.current
    const beat = Math.floor(now / BEAT_S)
    if (
      beeps &&
      heart === 'beats' &&
      beat > beats.current &&
      beat <= BEATS_HEARD
    )
      heartbeat()
    beats.current = beat
    const pen = canvas.getContext('2d')!
    const { w, h } = SCREEN
    pen.fillStyle = '#0d1a17'
    pen.fillRect(0, 0, w, h)
    pen.strokeStyle = 'rgba(120, 220, 170, 0.12)'
    pen.lineWidth = 1
    pen.beginPath()
    for (let x = 0; x <= w; x += 32) {
      pen.moveTo(x, 0)
      pen.lineTo(x, h)
    }
    for (let y = 16; y <= h; y += 32) {
      pen.moveTo(0, y)
      pen.lineTo(w, y)
    }
    pen.stroke()
    const SWEEP_S = 3.2
    const front = ((now % SWEEP_S) / SWEEP_S) * w
    pen.strokeStyle = GREEN
    pen.lineWidth = 4
    pen.lineJoin = 'round'
    pen.beginPath()
    let draws = false
    for (let x = 0; x <= w; x += 2) {
      // What lies ahead of the front was drawn a whole sweep ago.
      const behind = (front - x + w) % w
      if (behind > w - 26) {
        draws = false
        continue
      }
      const at = now - (behind / w) * SWEEP_S
      const y = 128 - (heart === 'beats' ? traceAt(at) : 0) * 78
      if (draws) pen.lineTo(x, y)
      else pen.moveTo(x, y)
      draws = true
    }
    pen.stroke()
    pen.fillStyle = heart === 'beats' ? GREEN : '#ff7a66'
    pen.font = 'bold 46px system-ui, sans-serif'
    pen.textAlign = 'right'
    pen.fillText(heart === 'beats' ? '58' : '0', w - 14, 48)
    texture.needsUpdate = true
  })
  return (
    <group position={[0.72, 0, -0.95]}>
      <Rod
        at={[0, 0.6, 0]}
        radius={0.02}
        height={1.2}
        color={STEEL}
        metal={0.7}
      />
      <Rod at={[0, 0.02, 0]} radius={0.17} height={0.04} color={STEEL} />
      <group position={[0, 1.38, 0]} rotation={[-0.08, -0.12, 0]}>
        <Block
          at={[0, 0, 0]}
          size={[0.62, 0.43, 0.12]}
          color="#dfe4e1"
          rough={0.5}
          round={0.035}
        />
        <mesh position={[0, 0, 0.064]}>
          <planeGeometry args={[0.54, 0.35]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

/** Came as soon as they could, and found the wifi. */
const Visitor = ({ look }: { look: Look }) => (
  <Person
    look={look}
    motion={() => ({
      x: 1.35,
      z: 0.25,
      turn: -0.95,
      speed: 0,
      crouching: false,
      doing: { id: 'text', count: 1 },
    })}
    carrying={null}
  />
)
