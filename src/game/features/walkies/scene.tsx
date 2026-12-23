import { useFrame, useThree } from '@react-three/fiber'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CylinderGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  Vector3,
} from 'three'
import { findPetLook } from '../../../../convex/lib/petLooks'
import { HIDEOUTS, STRANGERS } from '../../../../convex/lib/walkies'
import type { Happening, Lost } from '../../../../convex/lib/walkies'
import { serverNow } from '../../clock'
import { PetBody, petTraits } from '../../world/pet-body'
import type { PetMotion } from '../../world/pet-body'
import { canStand, mover, strike, walker } from '../../world/walker'
import type { Partner } from '../feature'
import { follow } from '../moves/movement'
import { isOn, pal, pileAt, sitAt, strangerAt } from './pal'
import { call, growl } from './sounds'
import {
  isClear,
  note,
  placeBeside,
  reachOf,
  setDown,
  standable,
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
    const { x, z, turn, speed } = shown.current
    const sits = target.current.gesture?.id.startsWith('sit') ?? false
    return { x, z, turn, speed, sits }
  }, [])
}

/** Which side of a body that is, for placeBeside. */
const SIDES: Record<Side, 1 | -1> = { L: 1, R: -1 }
/** How long a dog needs, with everybody looking the other way. */
const SQUATS_MS = 4_500
/** From when on they stand nose to nose. */
const NOSE = 0.75

/** The pet on its way beside whoever took it out, and the lead between them. */
export function Companion({
  look,
  partner,
  now,
  side,
}: {
  look: string
  /** Where the partner is if they have the lead, or null if you do. */
  partner: Spot | null
  now: Happening | undefined
  /** The hand that is free for the lead. */
  side: Side
}) {
  const leader = useLeader(partner)
  const traits = petTraits(look)
  const isDog = findPetLook(look).species === 'dog'
  const pet = useRef<Walking | null>(null)
  const [body, setBody] = useState<Object3D | null>(null)
  useEffect(() => () => void Object.assign(pal, { x: Infinity }), [])

  const motion = (seconds: number, time: number): PetMotion => {
    const by = leader(seconds)
    const beside = placeBeside(by, SIDES[side] * -0.1, -0.7)
    pet.current ??= setDown(
      // Just found, or let out where it was.
      Math.hypot(pal.x - by.x, pal.z - by.z) < 16
        ? pal
        : { ...standable(beside, canStand), turn: by.turn },
    )
    if (!note(pet.current, by))
      pet.current = setDown({ ...standable(beside, canStand), turn: by.turn })
    const it = pet.current
    note(it, by)

    let goal = nextTo(by, isDog, SIDES[side], it)
    let most = Math.max(traits.speed * 1.5, by.speed * 1.35)
    let does: PetMotion['does'] = ['Sit', 'Idle']
    let feels: PetMotion['feels'] = isDog ? 'glad' : undefined
    let looksAt: Point | null = null
    const age = now ? serverNow() - now.at : 0
    if (isOn(now) && Math.hypot(now.x - by.x, now.z - by.z) < 14) {
      const { kind, ends } = now
      if (kind === 'sit' && !ends) {
        goal = sitAt(now)
        does = ['Sit']
        feels = 'cross'
      } else if (kind === 'pile' && !ends && age < SQUATS_MS) {
        goal = pileAt(now)
        does = ['Sit']
        feels = undefined
      } else if (kind === 'smell') {
        does = ['Eat']
        if (!ends) {
          goal = nose(by)
          most = Math.max(most, 2.6)
        } else if (ends === 'dug') goal = it
      } else if (kind === 'meet') {
        const other = strangerAt(now)
        looksAt = other
        goal = standable(toward(other, now, NOSE), canStand)
        does = ends === 'friends' ? ['Sit'] : ['Idle']
        if (ends === 'played') {
          goal = round(other, time * 2.4, 0.95)
          most = 2.4
        }
        if (ends === 'growled') feels = 'cross'
        else feels = 'glad'
      }
    }
    const comesAlong = by.speed > 0 && !isOn(now)
    walkTo(it, goal, canStand, most, seconds, comesAlong ? by.speed : 0)
    const stands = it.speed === 0
    if (looksAt && stands)
      it.turn = Math.atan2(looksAt.x - it.x, looksAt.z - it.z)
    else if (stands && by.speed === 0 && does[0] === 'Sit' && !isOn(now))
      it.turn = turned(it.turn, by.turn, seconds)
    Object.assign(pal, { x: it.x, z: it.z, turn: it.turn })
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
      <PetBody look={look} motion={motion} onBody={setBody} />
      <Rope
        leader={() => leader(0)}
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
const toward = (from: Point, to: Point, metres: number): Point => {
  const far = Math.hypot(to.x - from.x, to.z - from.z) || 1
  return {
    x: from.x + ((to.x - from.x) / far) * metres,
    z: from.z + ((to.z - from.z) / far) * metres,
  }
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
): Point {
  const [out, ahead] = by.sits ? [0.7, 0.9] : isDog ? [0.55, 0.8] : [0.6, -0.2]
  for (const way of [side, -side]) {
    const at = placeBeside(by, way * out, ahead)
    if (canStand(at.x, at.z) && isClear(by, at, canStand)) return at
  }
  return pet.crumbs.at(-3) ?? by
}

const LINKS = 16
/** How long a lead is, in metres. What is left over hangs down. */
const LENGTH = 2.3
const from = new Vector3()
const to = new Vector3()
const here = new Vector3()
const next = new Vector3()
const UP = new Vector3(0, 1, 0)
const link = new Object3D()
const lean = new Quaternion()

/** From the hand that holds it to the neck, over the ground in between. */
function Rope({
  leader,
  side,
  neck,
}: {
  leader: () => Point & { turn: number }
  side: Side
  neck: Object3D | null
}) {
  const scene = useThree((state) => state.scene)
  const hand = useRef<Object3D | null>(null)
  const wait = useRef(0)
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
  useEffect(() => {
    hand.current = null
  }, [side])

  useFrame((_, delta) => {
    const by = leader()
    const isTheirs = (bone: Object3D) => {
      bone.getWorldPosition(from)
      return Math.hypot(from.x - by.x, from.z - by.z)
    }
    wait.current -= delta
    if (hand.current && wait.current <= 0 && isTheirs(hand.current) > 1.2)
      hand.current = null
    if (!hand.current && wait.current <= 0) {
      wait.current = 0.5
      let best = 1.2
      scene.traverse((part) => {
        if (part.name !== `Bip01_${side}_Hand`) return
        const away = isTheirs(part)
        if (away < best) {
          best = away
          hand.current = part
        }
      })
    }
    mesh.visible = neck !== null
    if (!neck) return
    if (hand.current) hand.current.getWorldPosition(from)
    // Until there is a body with hands.
    else {
      const { x, z } = placeBeside(by, SIDES[side] * 0.27, 0.1)
      from.set(x, 0.82, z)
    }
    neck.getWorldPosition(to)
    const spare = Math.max(0, LENGTH - from.distanceTo(to))
    const sag = Math.min(spare * 0.45, 0.6)
    const at = (into: Vector3, share: number) => {
      into.lerpVectors(from, to, share)
      into.y = Math.max(0.03, into.y - sag * 4 * share * (1 - share))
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

/** How hard a dog pulls, in metres a second, and how long it takes. */
const PULL = 3
const PULLS_MS = 6_500
/** How far you get from a cat that sits. */
const TETHER = 2.2
/** They took the map, and it had to come along. */
const GONE = 12

/** What the other end of the lead does to you. Only on the walker's screen. */
export function Pull({
  now,
  onAlong,
  onGone,
  onKneel,
}: {
  now: Happening
  onAlong: () => void
  onGone: () => void
  /** You have been down beside it for a while. */
  onKneel: () => void
}) {
  const way = useRef<{ x: number; z: number } | null>(null)
  const last = useRef({ x: walker.x, z: walker.z })
  const down = useRef(0)
  const told = useRef(false)
  const once = (what: () => void) => {
    if (told.current) return
    told.current = true
    what()
  }
  useFrame((_, delta) => {
    if (now.ends || !isOn(now)) return
    const seconds = Math.min(delta, 0.1)
    const away = Math.hypot(walker.x - now.x, walker.z - now.z)
    if (now.kind === 'smell') {
      if (!way.current) {
        const turn = scent(now)
        way.current = { x: Math.sin(turn), z: Math.cos(turn) }
      }
      const age = serverNow() - now.at
      if (age > PULLS_MS) return once(onAlong)
      if (mover.busy > 0 || mover.doing?.id.startsWith('sit')) return
      const { x, z } = way.current
      // `way` changes when you walk yourself: against it, that is hard work.
      if (walker.walking && mover.way !== way.current) {
        if (mover.way.x * x + mover.way.z * z < 0)
          mover.speed = Math.min(mover.speed, 0.9)
        return
      }
      mover.way = way.current
      mover.speed = PULL
      walker.turn = Math.atan2(x, z)
    } else if (away > GONE) once(onGone)
    else if (now.kind === 'sit') {
      const cat = sitAt(now)
      const far = Math.hypot(walker.x - cat.x, walker.z - cat.z)
      if (far > TETHER) {
        const back = toward(cat, walker, TETHER)
        const at = canStand(back.x, back.z) ? back : last.current
        walker.x = at.x
        walker.z = at.z
        mover.speed = 0
      }
      down.current =
        mover.crouching && far < 1.5 && !walker.walking
          ? down.current + seconds
          : 0
      if (down.current > 2.6) {
        down.current = 0
        onKneel()
      }
    }
    last.current = { x: walker.x, z: walker.z }
  })
  return null
}

/** The way it wants to go: not yours, and with room to go there. */
function scent({ turn }: Happening) {
  const ways = [1, -1, 1.8, -1.8, 0.3, -0.3, 2.6, -2.6].map((off) => turn + off)
  const reach = (way: number) => reachOf(walker, way, 9, canStand)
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
    if (growls) growl()
  }, [growls])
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

const RUNS_MS = 4_500
const RUNS = 6
/** How far its voice carries, and how often it says something. */
const HEARD = 75
const CALLS_MS = 3_400
/** A cat runs from anybody who comes closer than this on their feet. */
const SHY = 5.5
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
      call(species, Math.max(0, 1 - away / HEARD) ** 2)
    }
    if (
      species === 'cat' &&
      settled &&
      !startled.current &&
      away < SHY &&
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

/** Side by side: how far apart two people are, holding hands. */
const APART = 0.68
/** Whoever took the hand did so with a key. It does not count as leaving. */
const HOLD_ON_MS = 900
const LOSES_TOUCH = 9

/** Keeps you beside whoever leads you, until you walk off yourself. */
export function Hands({
  partner,
  leads,
  onLetGo,
}: {
  partner: Spot
  /** You go ahead, and they come along. */
  leads: boolean
  onLetGo: () => void
}) {
  const leader = useLeader(partner)
  const way = useRef({ x: 0, z: 1 })
  const since = useRef<number | null>(null)
  const done = useRef(false)
  const pose = leads ? 'hand-left' : 'hand-right'
  useEffect(
    () => () => {
      if (mover.doing?.id === pose) strike(null)
    },
    [pose],
  )
  useFrame(({ clock }, delta) => {
    if (done.current) return
    const seconds = Math.min(delta, 0.1)
    const them = leader(seconds)
    since.current ??= clock.elapsedTime
    const age = (clock.elapsedTime - since.current) * 1000
    const letGo = () => {
      done.current = true
      onLetGo()
    }
    const far = Math.hypot(them.x - walker.x, them.z - walker.z)
    if (far > LOSES_TOUCH && age > HOLD_ON_MS) return letGo()
    if (!mover.doing && !mover.crouching && mover.busy === 0 && far < 1.4)
      strike(pose)
    if (leads) return
    // The keys put a way of their own there.
    if (mover.way !== way.current && walker.walking && age > HOLD_ON_MS)
      return letGo()
    // On your partner's left.
    let goal = placeBeside(them, APART, 0)
    if (!canStand(goal.x, goal.z)) goal = placeBeside(them, 0, -0.7)
    const [x, z] = [goal.x - walker.x, goal.z - walker.z]
    const away = Math.hypot(x, z)
    if (away > 0.1) {
      way.current = { x: x / away, z: z / away }
      mover.way = way.current
      mover.speed = Math.min(6.5, them.speed + away * 4)
      if (away > 0.7) {
        walker.turn = Math.atan2(x, z)
        return
      }
    } else mover.way = way.current
    walker.turn = them.turn
  })
  return null
}
