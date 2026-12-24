import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import type { Group, Mesh, PointLight } from 'three'
import { EMPTY_AFTER_MS } from '../../../../convex/lib/treats'
import { CreamTube, TUBE_SIZE } from '../../world/items'
import type { Flavour } from '../../world/items'
import { touches } from '../../world/touch'
import type { Whose } from '../../world/touch'
import { catSpot, walker } from '../../world/walker'
import { hand } from '../care/hand'
import { mouthOf } from '../care/parts'
import { purr } from '../care/sounds'
import { heard } from '../sound/room'
import { lap } from './sounds'
import { LICKS_PER_SECOND, licksNow, tube } from './tube'

/** Under the palm, in metres, and how large it is in there. */
const BELOW_PALM_M = 0.012
const SIZE = 0.95
/** How far in front of its opening the hand is around it. */
const HAND_FROM_OPENING_M = 0.135
/** Its opening stays out of the mouth, for the tongue to reach, in metres. */
const OPENING_TO_MOUTH_M = { ahead: 0.035, below: 0.025 }
/** How thin an empty one is. */
const EMPTY_TUBE_THICKNESS = 0.3
/** How far away it is half as loud, in metres. */
const HALF_AS_LOUD_AT_M = 3

const UP = new Vector3(0, 1, 0)
const way = new Vector3()
const side = new Vector3()
const edge = new Vector3()
const basis = new Matrix4()
const turned = new Quaternion()

/** The tube in either of your hands, and what the pet does to it. */
export default function Treat({
  species,
  flavours,
  way,
  onEmpty,
}: {
  species: 'cat' | 'dog'
  /** What each of you holds, if it is a tube. */
  flavours: Record<Whose, Flavour | undefined>
  /** From where you look at it, while the tube is yours. */
  way: number | null
  /** The one in your own hand. */
  onEmpty: () => void
}) {
  const licked = useRef(0)
  const isOver = useRef(false)
  useFrame((_, delta) => {
    if (tube.left === 1) isOver.current = false
    if (tube.meter) {
      tube.meter.style.transform = `scaleX(${tube.left})`
      tube.meter.parentElement!.setAttribute(
        'aria-valuenow',
        `${Math.round(tube.left * 100)}`,
      )
    }
    if (!licksNow()) return
    const seconds = Math.min(delta, 0.1)
    tube.left = Math.max(
      0,
      tube.left - (seconds * 1_000) / EMPTY_AFTER_MS[species],
    )
    const before = Math.floor(licked.current)
    licked.current += seconds * LICKS_PER_SECOND[species]
    if (Math.floor(licked.current) > before && heard()) {
      const away = Math.hypot(catSpot.x - walker.x, catSpot.z - walker.z)
      lap(
        species,
        HALF_AS_LOUD_AT_M /
          (HALF_AS_LOUD_AT_M + (tube.whose === 'own' ? 0 : away)),
      )
      if (species === 'cat' && tube.whose === 'own') purr()
    }
    if (tube.left > 0 || tube.whose !== 'own' || isOver.current) return
    isOver.current = true
    onEmpty()
  })
  return (
    <>
      <InHand whose="own" flavour={flavours.own} />
      <InHand whose="partner" flavour={flavours.partner} />
      <Glow way={way} />
    </>
  )
}

/** How bright it is, how far from it, and how high, in metres. */
const GLOW = { bright: 2.6, away: 1.1, high: 1.15 }

/**
 * Lights up the two of you while you look from close by. For most of the day the
 * sun and the lamps are behind you. It is always there, because a light that comes and goes
 * makes every material start over.
 */
function Glow({ way }: { way: number | null }) {
  const light = useRef<PointLight>(null)
  useFrame((_, delta) => {
    const { current: glow } = light
    if (!glow) return
    const { x, z } = catSpot
    if (way !== null)
      glow.position.set(
        x + Math.sin(way) * GLOW.away,
        GLOW.high,
        z + Math.cos(way) * GLOW.away,
      )
    glow.intensity = MathUtils.damp(
      glow.intensity,
      way === null ? 0 : GLOW.bright,
      5,
      Math.min(delta, 0.1),
    )
  })
  return <pointLight ref={light} color="#ffd9a8" intensity={0} distance={3.5} />
}

function InHand({ whose, flavour }: { whose: Whose; flavour?: Flavour }) {
  const thing = useRef<Group>(null)
  const drop = useRef<Mesh>(null)
  useFrame((_, delta) => {
    const { current: held } = thing
    if (!held || !drop.current) return
    const touch = touches[whose]
    const mouth = hand.body && mouthOf(hand.body)
    held.visible = tube.whose === whose && touch.reach > 0.35 && mouth !== null
    if (!held.visible || !mouth) return
    held.position.copy(touch.at).addScaledVector(touch.out, -BELOW_PALM_M)
    way
      .copy(mouth.at)
      .addScaledVector(mouth.ahead, OPENING_TO_MOUTH_M.ahead)
      .setY(mouth.at.y - OPENING_TO_MOUTH_M.below)
      .sub(held.position)
      .normalize()
    // The label to the side, where the camera is.
    side.crossVectors(way, UP).normalize()
    basis.makeBasis(edge.crossVectors(way, side), way, side)
    held.quaternion.slerp(turned.setFromRotationMatrix(basis), 0.4)
    held.position.addScaledVector(
      way,
      HAND_FROM_OPENING_M - TUBE_SIZE.high * SIZE,
    )
    held.scale.set(
      SIZE,
      SIZE,
      SIZE * MathUtils.lerp(EMPTY_TUBE_THICKNESS, 1, tube.left),
    )
    // What comes out, less whenever the tongue has just been there.
    const seconds = Math.min(delta, 0.1)
    const comes = tube.squeezes && tube.left > 0 ? 1 : 0
    const wide = MathUtils.damp(drop.current.scale.x, comes, 9, seconds)
    drop.current.scale.setScalar(Math.max(0.001, wide))
  })
  return (
    <group ref={thing} visible={false}>
      <CreamTube flavour={flavour} />
      <mesh ref={drop} position={[0, TUBE_SIZE.high + 0.004, 0]} scale={0.001}>
        <sphereGeometry args={[0.0125, 16, 12]} />
        <meshStandardMaterial color="#f0c4a4" roughness={0.25} />
      </mesh>
    </group>
  )
}
