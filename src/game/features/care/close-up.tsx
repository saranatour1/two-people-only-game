import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3 } from 'three'
import type { Object3D } from 'three'
import type { Place } from '../../../../convex/lib/care'
import { FLAT_EITHER_WAY } from '../../world/levels'
import { isClear } from '../../world/path'
import { SEATS } from '../../world/seats'
import { catSpot, walker } from '../../world/walker'
import { bondNow, hand } from './hand'

/** The camera, seen from the pet. */
const AWAY = 1.75
/** Further up and back, for a pet on a lap: whose lap is part of the picture. */
const LAP = { further: 0.3, higher: 0.13 }
const ABOVE = 0.85
const WAYS = 24

const at = (body: Object3D, ...names: Array<string>) => {
  for (const name of names) {
    const bone = body.getObjectByName(name)
    if (bone) return bone.getWorldPosition(new Vector3())
  }
  return body.getWorldPosition(new Vector3())
}

/** Where its parts are in the room, whatever model it is. */
function partsOf(body: Object3D): Record<Place, Vector3> {
  const head = at(body, 'head', 'Head')
  const chest = at(body, 'chest', 'Chest')
  const hips = at(body, 'hips', 'Hips')
  const tail = at(body, 'tail3', 'Tail3', 'tail2')
  const ahead = head.clone().sub(hips).setY(0).normalize()
  const middle = chest.clone().lerp(hips, 0.5)
  return {
    chin: head
      .clone()
      .addScaledVector(ahead, 0.09)
      .setY(head.y - 0.05),
    cheeks: head
      .clone()
      .addScaledVector(ahead, 0.05)
      .setY(head.y + 0.03),
    back: middle.clone().setY(middle.y + 0.08),
    belly: middle.clone().setY(middle.y - 0.13),
    tail,
  }
}

/** From the side the pet looks to, past people and furniture. */
function bestWay(body: Object3D) {
  const parts = partsOf(body)
  const faces = Math.atan2(
    parts.cheeks.x - parts.back.x,
    parts.cheeks.z - parts.back.z,
  )
  const pet = parts.back
  const you = Math.atan2(walker.x - pet.x, walker.z - pet.z)
  const near = Math.hypot(walker.x - pet.x, walker.z - pet.z) < 1.6
  const other = hand.partner ?? { x: 99, z: 99 }
  const partnerIsNear = Math.hypot(other.x - pet.x, other.z - pet.z) < 1.6
  // Never over the shoulder of whoever has it on their lap.
  const seat = SEATS.find(
    ({ group, pose }) => group === catSpot.on && pose === 'sit',
  )
  let best = { score: -Infinity, way: 0 }
  for (let i = 0; i < WAYS; i++) {
    const way = (i / WAYS) * Math.PI * 2
    const eye = {
      x: pet.x + Math.sin(way) * AWAY,
      z: pet.z + Math.cos(way) * AWAY,
    }
    // Between its face and its side.
    const aside = Math.abs(
      Math.atan2(Math.sin(way - faces), Math.cos(way - faces)),
    )
    let score = Math.cos(aside - 1.1) * 1.5
    if (near) score -= Math.max(0, Math.cos(way - you)) * 2.5
    // Nor of a partner who is stroking it too.
    if (partnerIsNear)
      score -=
        Math.max(
          0,
          Math.cos(way - Math.atan2(other.x - pet.x, other.z - pet.z)),
        ) * 2
    if (seat) score -= Math.max(0, -Math.cos(way - seat.turn)) * 2.5
    // The walls behind it stand. The others are cut away.
    if (eye.x < -6.8 || eye.z < -4.8) score -= 3
    if (!isClear(FLAT_EITHER_WAY, eye, pet, 0.05)) score -= 0.5
    if (score > best.score) best = { score, way }
  }
  return best.way
}

/** Brings the camera close, and works out where on the screen its parts are. */
export default function CloseUp() {
  const camera = useThree((state) => state.camera)
  const canvas = useThree((state) => state.gl.domElement)
  const eye = useRef(camera.position.clone())
  const look = useRef<Vector3 | null>(null)
  const way = useRef<number | null>(null)
  const from = useRef<Vector3 | null>(null)
  const partner = useRef(hand.partner)
  useEffect(
    () => () => {
      hand.places = {}
    },
    [],
  )
  // Runs after the game has put the camera where it usually is.
  useFrame((_, delta) => {
    const { body } = hand
    if (!body) return
    const parts = partsOf(body)
    const middle = parts.back.clone().lerp(parts.cheeks, 0.45)
    // Chosen once, unless the pet was still on its way somewhere.
    // When it leaves, the camera only looks after it.
    const leaves = bondNow() === 'cross'
    // Or your partner came to stroke it as well.
    const [was, is] = [partner.current, hand.partner]
    const joined = was && is && Math.hypot(is.x - was.x, is.z - was.z) > 0.6
    const moved =
      joined || (from.current && from.current.distanceTo(middle) > 0.6)
    if (!from.current || (moved && !leaves)) {
      from.current = middle.clone()
      partner.current = is && { ...is }
      way.current = bestWay(body)
    }
    const high = catSpot.on !== null
    const away = AWAY + (high ? LAP.further : 0)
    if (high) middle.y += LAP.higher
    const stand = leaves ? from.current : middle
    const goal = new Vector3(
      stand.x + Math.sin(way.current!) * away,
      stand.y + ABOVE,
      stand.z + Math.cos(way.current!) * away,
    )
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const share = still ? 1 : 1 - Math.exp(-5 * Math.min(delta, 0.1))
    look.current ??= new Vector3(walker.x, 0.8, walker.z)
    eye.current.lerp(goal, share)
    look.current.lerp(middle, share)
    camera.position.copy(eye.current)
    camera.lookAt(look.current)
    camera.updateMatrixWorld()

    const { left, top, width, height } = canvas.getBoundingClientRect()
    const onScreen = (point: Vector3) => {
      const { x, y } = point.clone().project(camera)
      return {
        x: left + ((x + 1) / 2) * width,
        y: top + ((1 - y) / 2) * height,
      }
    }
    for (const [place, point] of Object.entries(parts))
      hand.places[place as Place] = onScreen(point)
    const higher = onScreen(parts.back.clone().setY(parts.back.y + 0.24))
    hand.reach = Math.max(40, hand.places.back!.y - higher.y)
  })
  return null
}
