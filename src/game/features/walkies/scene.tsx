import { useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CylinderGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  MathUtils,
  Object3D,
  Quaternion,
  Vector3,
} from 'three'
import type { Group } from 'three'
import { findPetLook } from '../../../../convex/lib/petLooks'
import {
  HIDEOUTS,
  DOG_SQUATS_MS,
  STRANGERS,
} from '../../../../convex/lib/walkies'
import type { Happening, Lost } from '../../../../convex/lib/walkies'
import { serverNow } from '../../clock'
import { stopTalkingTo, talkTo } from '../../outdoors/company'
import { roundOthers } from '../../world/bodies'
import { PetBody, petTraits } from '../../world/pet-body'
import type { PetMotion } from '../../world/pet-body'
import { play } from '../../sounds/play'
import {
  SHARED_PLACES,
  FLAT_EITHER_WAY,
  stairsHeight,
} from '../../world/levels'
import { findPath, nearestFree } from '../../world/path'
import { petRadius } from '../../world/pet-places'
import { canStand, catSpot, mover, strike, walker } from '../../world/walker'
import type { Partner } from '../feature'
import { SPEED_CHANGE_RATE, follow } from '../moves/movement'
import { aim } from '../moves/poses'
import { besideLeader, besideYou, holdHand } from './led'
import { isOn, noseTo, pal, pileAt, staysAt, strangerAt } from './pal'
import { call, growl } from './sounds'
import {
  isClear,
  note,
  placeBeside,
  reachOf,
  setDown,
  standable,
  toward,
  walkTo,
} from './steer'
import type { Walking } from './steer'
import { LEAD, Pile } from './things'

type Point = { x: number; z: number }
type Side = 'L' | 'R'
type Spot = NonNullable<Partner['spot']>

/** Somebody who walks: you, or your partner as your screen shows them. */
function useLeader(partner: Spot | null) {
  const shown = useRef(partner && { ...partner, speed: 0 })
  const target = useRef(partner)
  target.current = partner
  if (!partner) shown.current = null
  else shown.current ??= { ...partner, speed: 0 }
  return useCallback((seconds: number) => {
    if (!shown.current || !target.current)
      return {
        x: walker.x,
        z: walker.z,
        turn: walker.turn,
        speed: mover.speed,
        sits: mover.doing?.id.startsWith('sit') ?? false,
      }
    follow(shown.current, target.current, seconds)
    const { x, z, turn, speed } = besideYou(shown.current)
    const sits = target.current.gesture?.id.startsWith('sit') ?? false
    return { x, z, turn, speed, sits }
  }, [])
}

/** Which side of a body that is, for placeBeside. */
const SIDES: Record<Side, 1 | -1> = { L: 1, R: -1 }
/** Half of how wide it is, beside somebody. */
const PET_HALF_WIDTH_M = 0.16
/** More than this between the two, and the pet comes along whatever is going on. */
const PET_FOLLOWS_BEYOND_M = 2.7

/** The pet on its way beside whoever took it out, and the lead between them. */
export function Companion({
  look,
  partner,
  now,
  side,
  onStairs = false,
}: {
  look: string
  /** Where the partner is if they have the lead, or null if you do. */
  partner: Spot | null
  now: Happening | undefined
  /** The hand that is free for the lead. */
  side: Side
  /** In the stairwell, where the floor is not the same height everywhere. */
  onStairs?: boolean
}) {
  const floor = useRef<Group>(null)
  const leader = useLeader(partner)
  const traits = petTraits(look)
  const isDog = findPetLook(look).species === 'dog'
  const pet = useRef<Walking | null>(null)
  const [body, setBody] = useState<Object3D | null>(null)
  useEffect(() => () => void Object.assign(pal, { x: Infinity }), [])
  /** The side it walks on now, which it keeps until something is in the way. */
  const way = useRef<1 | -1>(SIDES[side])
  useEffect(() => {
    way.current = SIDES[side]
  }, [side])

  const motion = (seconds: number, time: number): PetMotion => {
    const by = leader(seconds)
    // Nobody can walk to a seat, only up to it.
    const ground = by.sits ? standable(placeBeside(by, 0, 1), canStand) : by
    const beside = by.sits ? ground : placeBeside(by, SIDES[side] * -0.1, -0.7)
    pet.current ??= setDown(
      // Just found, or let out where it was.
      Math.hypot(pal.x - by.x, pal.z - by.z) < 16
        ? pal
        : { ...standable(beside, canStand), turn: by.turn },
    )
    if (!note(pet.current, ground))
      pet.current = setDown({ ...standable(beside, canStand), turn: by.turn })
    const it = pet.current
    note(it, ground)

    const along = nextTo(by, isDog, way.current, it)
    if (along.side) way.current = along.side
    let goal: Point = along.at
    let most = Math.max(traits.speed * 1.5, by.speed * 1.35)
    let does: PetMotion['does'] = ['Sit', 'Idle']
    let feels: PetMotion['feels'] = isDog ? 'glad' : undefined
    let looksAt: Point | null = null
    const age = now ? serverNow() - now.at : 0
    const far = Math.hypot(it.x - by.x, it.z - by.z)
    const stays = isOn(now) ? staysAt(now) : null
    if (
      isOn(now) &&
      Math.hypot(now.x - by.x, now.z - by.z) < 14 &&
      (stays || far < PET_FOLLOWS_BEYOND_M)
    ) {
      const { kind, ends } = now
      if (kind === 'sit' && !ends) {
        goal = stays ?? goal
        does = ['Sit']
        feels = 'cross'
      } else if (kind === 'pile' && !ends && age < DOG_SQUATS_MS) {
        goal = pileAt(now)
        does = ['Sit']
        feels = undefined
      } else if (kind === 'smell') {
        does = ['Eat']
        if (!ends) {
          // Away from you, as far as the lead goes, whichever way you walk.
          goal = nose({ ...by, turn: scent(now) })
          most = Math.max(most, 2.6)
        } else if (ends === 'dug') goal = it
        else if (ends === 'rolled') goal = round(by, time * 3, 1.2)
      } else if (kind === 'meet') {
        const other = strangerAt(now)
        looksAt = other
        goal = noseTo(now)
        does = ends === 'friends' ? ['Sit'] : ['Idle']
        if (ends === 'played') {
          goal = round(other, time * 2.4, 0.95)
          most = 2.4
        }
        if (ends === 'growled') feels = 'cross'
        else feels = 'glad'
      }
    } else if (far > PET_FOLLOWS_BEYOND_M) most = Math.max(most, by.speed + 3)
    const comesAlong = by.speed > 0 && !isOn(now)
    const before = { x: it.x, z: it.z }
    walkTo(it, goal, canStand, most, seconds, comesAlong ? by.speed : 0)
    // Past everybody's legs, and not through them.
    const past = roundOthers(pal, PET_HALF_WIDTH_M, before, it)
    if (canStand(past.x, past.z)) Object.assign(it, past)
    const stands = it.speed === 0
    if (looksAt && stands)
      it.turn = Math.atan2(looksAt.x - it.x, looksAt.z - it.z)
    else if (stands && by.speed === 0 && does[0] === 'Sit' && !isOn(now))
      it.turn = turned(it.turn, by.turn, seconds)
    Object.assign(pal, { x: it.x, z: it.z, turn: it.turn })
    if (floor.current)
      floor.current.position.y = onStairs ? stairsHeight(it.x, it.z) : 0
    return {
      x: it.x,
      z: it.z,
      turn: it.turn,
      speed: Math.min(it.speed, traits.speed * 2.5),
      does,
      feels,
    }
  }
  return (
    <>
      <group ref={floor}>
        <PetBody look={look} motion={motion} onBody={setBody} who={pal} />
      </group>
      <Rope
        leader={() => leader(0)}
        floorAt={onStairs ? stairsHeight : undefined}
        side={side}
        neck={useMemo(
          () => body?.getObjectByName(traits.lie.neck) ?? null,
          [body, traits],
        )}
      />
    </>
  )
}

const turned = (from: number, to: number, seconds: number) => {
  const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  return from + gap * Math.min(1, seconds * 2)
}
const nose = (by: Point & { turn: number }) => {
  const far = reachOf(by, by.turn, 1.7, canStand)
  return placeBeside(by, 0, Math.max(0.5, far))
}
const round = (middle: Point, angle: number, far: number): Point => ({
  x: middle.x + Math.sin(angle) * far,
  z: middle.z + Math.cos(angle) * far,
})

/** Dogs go ahead, cats come along. In a narrow place both walk behind you. */
function nextTo(
  by: Point & { turn: number; sits: boolean },
  isDog: boolean,
  side: 1 | -1,
  pet: Walking,
): { at: Point; side?: 1 | -1 } {
  // At your feet, or wherever there is room in front of the seat.
  if (by.sits)
    return {
      at: standable(placeBeside(by, side * 0.7, 0.9), canStand),
      side,
    }
  const [out, ahead] = isDog ? [0.55, 0.8] : [0.6, -0.2]
  for (const way of [side, side === 1 ? -1 : 1] as const) {
    const at = placeBeside(by, way * out, ahead)
    if (canStand(at.x, at.z) && isClear(by, at, canStand))
      return { at, side: way }
  }
  return { at: pet.crumbs.at(-3) ?? by }
}

const LINKS = 16
/** How long a lead is, in metres. What is left over hangs down. */
const LEAD_LENGTH_M = 2.3
const from = new Vector3()
const to = new Vector3()
const here = new Vector3()
const next = new Vector3()
const UP = new Vector3(0, 1, 0)
const link = new Object3D()
const lean = new Quaternion()

/** Where a hand hangs, in metres to the side of whoever it belongs to. */
const HAND_ASIDE_M = 0.3

/** Finds one hand of whoever stands there. */
function useHand(side: Side) {
  const scene = useThree((state) => state.scene)
  const bone = useRef<Object3D | null>(null)
  const wait = useRef(0)
  const at = useRef(new Vector3())
  useEffect(() => {
    bone.current = null
    wait.current = 0
  }, [side])
  return useCallback(
    (by: Point & { turn: number }, seconds: number) => {
      wait.current -= seconds
      if (wait.current > 0) return bone.current
      wait.current = 0.5
      // Looked up again and again, on the right side: hand in hand, somebody
      // else's is just as close.
      const { x, z } = placeBeside(by, SIDES[side] * HAND_ASIDE_M, 0)
      let best = 0.9
      bone.current = null
      scene.traverse((part) => {
        if (part.name !== `Bip01_${side}_Hand`) return
        part.getWorldPosition(at.current)
        const far = Math.hypot(at.current.x - x, at.current.z - z)
        if (far >= best) return
        best = far
        bone.current = part
      })
      return bone.current
    },
    [scene, side],
  )
}

/** From the hand that holds it to the neck, over the ground in between. */
function Rope({
  leader,
  floorAt = () => 0,
  side,
  neck,
}: {
  leader: () => Point & { turn: number }
  floorAt?: (x: number, z: number) => number
  side: Side
  neck: Object3D | null
}) {
  const handOf = useHand(side)
  const mesh = useMemo(() => {
    const rope = new InstancedMesh(
      new CylinderGeometry(0.009, 0.009, 1, 6),
      new MeshStandardMaterial({ color: LEAD, roughness: 0.7 }),
      LINKS,
    )
    rope.frustumCulled = false
    rope.castShadow = true
    rope.visible = false
    return rope
  }, [])
  useEffect(
    () => () => {
      mesh.geometry.dispose()
      ;(mesh.material as MeshStandardMaterial).dispose()
      mesh.dispose()
    },
    [mesh],
  )
  useFrame((_, delta) => {
    const by = leader()
    const hand = handOf(by, delta)
    mesh.visible = neck !== null
    if (!neck) return
    if (hand) hand.getWorldPosition(from)
    // Until there is a body with hands.
    else {
      const { x, z } = placeBeside(by, SIDES[side] * HAND_ASIDE_M, 0.1)
      from.set(x, floorAt(x, z) + 0.56, z)
    }
    neck.getWorldPosition(to)
    const spare = Math.max(0, LEAD_LENGTH_M - from.distanceTo(to))
    const sag = Math.min(spare * 0.45, 0.6)
    const at = (into: Vector3, share: number) => {
      into.lerpVectors(from, to, share)
      into.y = Math.max(
        floorAt(into.x, into.z) + 0.03,
        into.y - sag * 4 * share * (1 - share),
      )
      return into
    }
    for (let i = 0; i < LINKS; i++) {
      at(here, i / LINKS)
      at(next, (i + 1) / LINKS)
      link.position.lerpVectors(here, next, 0.5)
      next.sub(here)
      const length = next.length()
      link.scale.set(1, length * 1.04, 1)
      link.quaternion.copy(lean.setFromUnitVectors(UP, next.normalize()))
      link.updateMatrix()
      mesh.setMatrixAt(i, link.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })
  return <primitive object={mesh} />
}

/** How hard it pulls, in metres a second, and how long it takes. */
const PULL_OF_LEAD = 3
const PULLS_MS = 6_500
/** Walking against it for this long, in seconds, is holding on. */
const HOLDS_ON_AFTER_S = 1.5
/** How far you get from a pet that stays where it is. */
const TETHER_LENGTH_M = 2.2
/** They took the map, and it had to come along. */
const TOO_FAR_TO_WALK_M = 12
/** An answer that has not changed anything by then is given again. */
const ANSWER_AGAIN_MS = 3_000
const HEAVE = { time: 0.3, speed: 2 }

/** Nobody is dragged about behind a dialog. */
const isCovered = () => document.querySelector('dialog[open]') !== null

/** The way the lead takes you, which is not one that you chose. */
let towed: { x: number; z: number } | null = null

/** What the other end of the lead does to you. Only on the walker's screen. */
export function Pull({
  now,
  isLed,
  onAlong,
  onHold,
  onGone,
  onKneel,
}: {
  now: Happening
  /** Somebody has you by the hand, and they are stronger. */
  isLed: boolean
  onAlong: () => void
  onHold: () => void
  onGone: () => void
  /** You have been down beside it for a while. */
  onKneel: () => void
}) {
  const last = useRef({ x: walker.x, z: walker.z })
  const down = useRef(0)
  const against = useRef(0)
  const told = useRef(-Infinity)
  const heaved = useRef(false)
  const answer = (what: () => void) => {
    if (performance.now() - told.current < ANSWER_AGAIN_MS) return
    told.current = performance.now()
    what()
  }
  useEffect(
    () => () => {
      towed = null
    },
    [],
  )
  const sits = now.kind === 'sit' && !now.ends
  useEffect(() => {
    if (!sits) return
    // The view turns to it once you stand still.
    const cat = staysAt(now)
    if (!cat) return
    talkTo(cat)
    return () => stopTalkingTo(cat)
  }, [sits, now.id])

  useFrame((_, delta) => {
    if (!isOn(now)) return
    const seconds = Math.min(delta, 0.1)
    if (now.ends) {
      towed = null
      if (now.ends !== 'held' || heaved.current) return
      heaved.current = true
      const far = Math.hypot(pal.x - walker.x, pal.z - walker.z)
      if (mover.busy > 0 || isLed || far > 5 || isCovered()) return
      // One good pull, with your heels on the ground.
      const back = toward(pal, walker, 1)
      mover.busy = HEAVE.time
      mover.thrown = {
        way: { x: back.x - pal.x, z: back.z - pal.z },
        speed: HEAVE.speed,
      }
      walker.turn = Math.atan2(pal.x - walker.x, pal.z - walker.z)
      return
    }
    const stays = staysAt(now)
    const away = Math.hypot(walker.x - now.x, walker.z - now.z)
    if (now.kind === 'smell') {
      if (serverNow() - now.at > PULLS_MS) return answer(onAlong)
      towed ??= wayOf(scent(now))
      if (isLed || isCovered() || mover.busy > 0) return
      if (mover.doing?.id.startsWith('sit')) return
      // `way` changes when you walk yourself: against it, that is hard work.
      if (walker.walking && mover.way !== towed) {
        if (mover.way.x * towed.x + mover.way.z * towed.z > -0.2) return
        mover.speed = Math.min(mover.speed, 0.7)
        against.current += seconds
        if (against.current > HOLDS_ON_AFTER_S) answer(onHold)
        return
      }
      mover.way = towed
      mover.speed = PULL_OF_LEAD
      walker.turn = Math.atan2(towed.x, towed.z)
    } else if (away > TOO_FAR_TO_WALK_M) answer(onGone)
    else if (stays) {
      const far = Math.hypot(walker.x - stays.x, walker.z - stays.z)
      if (far > TETHER_LENGTH_M) {
        const back = toward(stays, walker, TETHER_LENGTH_M)
        const at = canStand(back.x, back.z) ? back : last.current
        walker.x = at.x
        walker.z = at.z
        mover.speed = 0
      }
      if (
        now.kind === 'sit' &&
        !walker.walking &&
        far < TETHER_LENGTH_M + 0.1
      ) {
        const bends = mover.crouching || mover.doing?.id === 'bend'
        if (bends)
          walker.turn = Math.atan2(stays.x - walker.x, stays.z - walker.z)
        down.current = mover.crouching ? down.current + seconds : 0
        if (down.current > 2.6) {
          down.current = 0
          onKneel()
        }
      } else down.current = 0
    }
    last.current = { x: walker.x, z: walker.z }
  })
  return null
}

const wayOf = (turn: number) => ({ x: Math.sin(turn), z: Math.cos(turn) })

/** The way it wants to go, the same on both screens: not yours, and with room. */
function scent({ x, z, turn }: Happening) {
  const ways = [1, -1, 1.8, -1.8, 0.3, -0.3, 2.6, -2.6].map((off) => turn + off)
  const reach = (way: number) => reachOf({ x, z }, way, 9, canStand)
  return (
    ways.find((way) => reach(way) >= 9) ??
    ways.reduce((best, way) => (reach(way) > reach(best) ? way : best))
  )
}

/** A street animal comes along, stays for a moment, and goes its own way. */
export function Stranger({ now }: { now: Happening }) {
  const it = useRef<Walking | null>(null)
  const from = useRef<Point>({ x: 0, z: 0 })
  const { look } = STRANGERS[now.who!]
  const traits = petTraits(look)
  const growls = now.ends === 'growled'
  useEffect(() => {
    if (growls) growl(findPetLook(look).species)
  }, [growls, look])
  return (
    <PetBody
      look={look}
      motion={(seconds, time) => {
        const meeting = strangerAt(now)
        if (!it.current) {
          const ways = [0, 1, 2, 3, 4, 5, 6, 7].map((part) => {
            const turn = now.turn + (part * Math.PI) / 4
            const far = reachOf(meeting, turn, 8, canStand)
            return { turn, far }
          })
          const { turn, far } = ways.reduce((best, one) =>
            one.far > best.far + 1 ? one : best,
          )
          from.current = placeBeside({ ...meeting, turn }, 0, far)
          it.current = setDown({ ...from.current, turn: turn + Math.PI })
        }
        const { ends } = now
        // The last seconds are for leaving, at once if they did not get along.
        const left = now.until - serverNow()
        const leaves =
          ends === 'growled' || (ends !== undefined && left < 2_800)
        const goal = leaves
          ? from.current
          : ends === 'played'
            ? round(meeting, time * 2.4 + Math.PI, 0.95)
            : meeting
        walkTo(it.current, goal, canStand, leaves ? 4 : 2.6, seconds)
        const { x, z, speed } = it.current
        if (speed === 0) it.current.turn = Math.atan2(pal.x - x, pal.z - z)
        return {
          x,
          z,
          turn: it.current.turn,
          speed: Math.min(speed, traits.speed * 2.5),
          does: ends === 'friends' ? ['Sit'] : ['Idle'],
          feels: ends === 'growled' ? 'cross' : 'glad',
        }
      }}
    />
  )
}

/** What nobody has picked up yet. */
export const Piles = ({
  piles,
}: {
  piles: ReadonlyArray<Point & { turn: number; at: number }>
}) => piles.map((pile) => <OnGround key={pile.at} pile={pile} />)

function OnGround({ pile }: { pile: Point & { turn: number } }) {
  const group = useRef<Object3D>(null)
  const placed = useRef(false)
  // The town says where one can stand from the first frame on.
  useFrame(() => {
    if (placed.current || !group.current) return
    placed.current = true
    const { x, z } = pileAt(pile)
    group.current.position.set(x, 0, z)
    group.current.visible = true
  })
  return (
    <group
      ref={(it) => {
        group.current = it
      }}
      visible={false}
    >
      <Pile />
    </group>
  )
}

/** How much faster than usual it goes, with nobody looking. */
const SNEAKING_SPEED_TIMES = 1.6
/** However far it is, it is out by then. */
const OUT_SECONDS = 4.5
const RUNS_MS = 4_500
const RUNS = 6
/** How far its voice carries, and how often it says something. */
const VOICE_CARRIES = 75
const CALLS_MS = 3_400
/** A cat runs from anybody who comes closer than this on their feet. */
const CAT_RUNS_WITHIN_M = 5.5
const TIPTOE = 1.4

/** It runs off, and then sits in its corner and calls. */
export function Runaway({
  look,
  lost,
  onStartle,
}: {
  look: string
  lost: Lost
  /** Somebody came too fast. */
  onStartle: () => void
}) {
  const { species } = findPetLook(look)
  const home = HIDEOUTS[lost.hideout]
  const flight = useRef<Walking | null>(null)
  const startled = useRef(false)
  const wait = useRef(1)
  useEffect(() => {
    startled.current = false
    flight.current = null
  }, [lost.at])

  useFrame((_, delta) => {
    const away = Math.hypot(walker.x - home.x, walker.z - home.z)
    const settled = serverNow() - lost.at > RUNS_MS
    wait.current -= delta
    if (settled && wait.current <= 0) {
      wait.current = CALLS_MS / 1000
      call(species, Math.max(0, 1 - away / VOICE_CARRIES) ** 2)
    }
    if (
      species === 'cat' &&
      settled &&
      !startled.current &&
      away < CAT_RUNS_WITHIN_M &&
      mover.speed > TIPTOE &&
      !mover.crouching
    ) {
      startled.current = true
      onStartle()
    }
  })
  return (
    <PetBody
      look={look}
      motion={(seconds) => {
        const runs = serverNow() - lost.at < RUNS_MS
        if (runs) {
          if (!flight.current) {
            // Away from whoever is there, where there is room to run.
            const start = standable(lost.from, canStand)
            const ways = Array.from({ length: 12 }, (_, part) => part * 0.52)
            const off = (way: number) => reachOf(start, way, 26, canStand)
            const way = ways.reduce((best, one) =>
              off(one) > off(best) ? one : best,
            )
            flight.current = setDown({ ...start, turn: way })
          }
          const it = flight.current
          const [x, z] = [
            it.x + Math.sin(it.turn) * RUNS * seconds,
            it.z + Math.cos(it.turn) * RUNS * seconds,
          ]
          if (canStand(x, z)) {
            Object.assign(it, { x, z })
            return { x, z, turn: it.turn, speed: 3.4, does: ['Idle'] }
          }
        }
        // Where the next one with a lead finds it.
        Object.assign(pal, { x: home.x, z: home.z })
        const near = Math.hypot(walker.x - home.x, walker.z - home.z) < 9
        return {
          x: home.x,
          z: home.z,
          turn: near
            ? Math.atan2(walker.x - home.x, walker.z - home.z)
            : home.turn,
          speed: 0,
          does: ['Sit'],
          feels: near && species === 'dog' ? 'glad' : undefined,
        }
      }}
    />
  )
}

/** It walks to the front door by itself, and the door falls shut behind it. */
export function SlipsOut({ look }: { look: string }) {
  const traits = petTraits(look)
  const [isOut, setOut] = useState(false)
  const [way] = useState(() => {
    const radius = petRadius(traits.climbs)
    const start = nearestFree(FLAT_EITHER_WAY, catSpot, radius)
    const door = nearestFree(FLAT_EITHER_WAY, SHARED_PLACES.door, radius)
    const left = [
      start,
      ...(findPath(FLAT_EITHER_WAY, start, door, radius) ?? [door]),
    ]
    const metres = left
      .slice(1)
      .reduce(
        (sum, { x, z }, index) =>
          sum + Math.hypot(x - left[index].x, z - left[index].z),
        0,
      )
    return {
      at: { x: catSpot.x, z: catSpot.z, y: catSpot.y, turn: catSpot.turn },
      left,
      speed: Math.max(
        traits.speed * SNEAKING_SPEED_TIMES,
        metres / OUT_SECONDS,
      ),
    }
  })
  useEffect(() => {
    if (isOut) play('door', { volume: 0.7 })
  }, [isOut])
  if (isOut) return null
  return (
    <PetBody
      look={look}
      motion={(seconds) => {
        const { at, left, speed } = way
        // Down from wherever it was lying.
        at.y = Math.max(0, at.y - 2 * seconds)
        let metres = speed * seconds
        while (metres > 0 && left.length > 0) {
          const [next] = left
          const away = Math.hypot(next.x - at.x, next.z - at.z)
          const share = away > metres ? metres / away : 1
          if (away > 0.01) at.turn = Math.atan2(next.x - at.x, next.z - at.z)
          at.x += (next.x - at.x) * share
          at.z += (next.z - at.z) * share
          metres -= away
          if (share === 1) left.shift()
        }
        if (left.length === 0) setOut(true)
        return { ...at, speed, does: ['Idle'] }
      }}
    />
  )
}

/** Beside a door, until whoever has the lead comes out again. */
export const Waiting = ({
  look,
  at,
}: {
  look: string
  at: Point & { turn: number }
}) => (
  <PetBody
    look={look}
    motion={() => ({
      ...standable(at, canStand),
      turn: at.turn,
      speed: 0,
      does: ['Sit', 'Idle'],
    })}
  />
)

/** Whoever took the hand did so with a key. It does not count as leaving. */
const HOLD_ON_MS = 900
/** Further than anybody is behind on a slow connection. */
const LETS_GO_BEYOND_M = 14
/** Hands that are further apart than this do not reach. */
const HANDS_REACH_M = 1.15

const middle = new Vector3()
const mine = new Vector3()
const theirs = new Vector3()

/** Keeps you beside whoever leads you, until you walk off yourself. */
export function Hands({
  partner,
  leads,
  isFull,
  onLetGo,
}: {
  partner: Spot
  /** You go ahead, and they come along. */
  leads: boolean
  /** One of you carries something with both hands. */
  isFull: boolean
  onLetGo: () => void
}) {
  const leader = useLeader(partner)
  const way = useRef({ x: 0, z: 1 })
  const since = useRef<number | null>(null)
  const told = useRef(-Infinity)
  const grip = useRef(0)
  const pose = leads ? 'hand-left' : 'hand-right'
  const myHand = useHand(leads ? 'L' : 'R')
  const theirHand = useHand(leads ? 'R' : 'L')
  useEffect(() => {
    if (leads) holdHand(true, canStand)
    return () => {
      holdHand(false)
      if (mover.doing?.id === pose) strike(null)
    }
  }, [leads, pose])
  useFrame(({ clock }, delta) => {
    const seconds = Math.min(delta, 0.1)
    const them = leader(seconds)
    since.current ??= clock.elapsedTime
    const age = (clock.elapsedTime - since.current) * 1000
    const letGo = () => {
      if (performance.now() - told.current < ANSWER_AGAIN_MS) return
      told.current = performance.now()
      onLetGo()
    }
    const near = Math.hypot(them.x - walker.x, them.z - walker.z)
    // Where they really are, which is not where your hand is.
    const far = Math.hypot(partner.x - walker.x, partner.z - walker.z)
    if (far > LETS_GO_BEYOND_M && age > HOLD_ON_MS) letGo()
    if (!mover.doing && !mover.crouching && mover.busy === 0 && near < 1.4)
      strike(pose)

    // Both arms to one point, whatever size the two are.
    const [one, other] = [myHand(walker, delta), theirHand(them, delta)]
    const holds = mover.doing?.id === pose && !isFull && near < HANDS_REACH_M
    grip.current = MathUtils.damp(grip.current, holds ? 1 : 0, 8, seconds)
    if (one && other && holds) {
      shoulderOf(one).getWorldPosition(mine)
      shoulderOf(other).getWorldPosition(theirs)
      middle.lerpVectors(mine, theirs, 0.5)
      middle.y = Math.min(mine.y, theirs.y) - 0.23
      for (const hand of [one, other]) reach(hand, middle, grip.current)
    }

    if (leads || isCovered()) return
    // The keys put a way of their own there, and so does a dog.
    const isOwn = mover.way !== way.current && mover.way !== towed
    if (isOwn && walker.walking && age > HOLD_ON_MS) return letGo()
    const goal = besideLeader(them, canStand)
    const [x, z] = [goal.x - walker.x, goal.z - walker.z]
    const away = Math.hypot(x, z)
    if (away > 0.04) {
      way.current = { x: x / away, z: z / away }
      mover.way = way.current
      // Never further than the place itself, or they would tremble there.
      const speed = Math.min(8, them.speed + away * 5, (away / seconds) * 0.8)
      // Without a key down, they slow down before the next step.
      mover.speed = speed * Math.exp(SPEED_CHANGE_RATE * seconds)
      if (away > 0.7) {
        walker.turn = Math.atan2(x, z)
        return
      }
    } else mover.way = way.current
    walker.turn = them.turn
  })
  return null
}

const shoulderOf = (hand: Object3D) => hand.parent!.parent!
/** Brings a hand to a point, by turning the arm a few times. */
function reach(hand: Object3D, to: Vector3, share: number) {
  const lower = hand.parent!
  const upper = lower.parent!
  for (let i = 0; i < 4; i++) {
    aim(lower, hand, to, share)
    aim(upper, hand, to, share)
  }
}
