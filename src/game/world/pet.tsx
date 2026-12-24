import { useDeferredValue, useEffect, useState } from 'react'
import { MathUtils } from 'three'
import type { Object3D } from 'three'
import { sitsInBox } from '../../../convex/lib/box'
import { findPetLook } from '../../../convex/lib/petLooks'
import { calledNow, comeTo } from '../features/care/come'
import { bondNow, hand } from '../features/care/hand'
import type { Bond } from '../features/care/hand'
import { lapOf } from '../features/care/lap'
import { petInBath, shakeNow, wetNow } from '../features/bath/pet'
import { HUNTING_SPEED_TIMES, chase, giveUp } from '../features/thread/chase'
import { endOf, thread } from '../features/thread/thread'
import { declines, pawUp, trick } from '../features/trick/paw'
import { licksNow, tube } from '../features/treats/tube'
import { PERSON_ROOM_M, asBlocks, isTaken, roundOthers } from './bodies'
import { FLAT, FLAT_LEVEL } from './levels'
import type { Block } from './levels'
import { SHORT_MOODS, isPlaying } from './mood'
import type { Mood } from './mood'
import { findPath, isFree as hasRoom, nearestFree } from './path'
import type { Point } from './path'
import {
  RESTING_PLACES,
  FURNITURE,
  SULKING_PLACES,
  boxScene,
  petRadius,
  sceneFor,
} from './pet-places'
import type { Scene } from './pet-places'
import { PetBody, petTraits } from './pet-body'
import type { Clip, PetMotion } from './pet-body'
import type { Seat } from './seats'
import { HANDS } from './touch'
import { catSpot } from './walker'

type Height = Point & { y: number }
type Jump = {
  from: Height
  to: Height
  /** How high it goes above the way there, to clear an edge. */
  over: number
  done: number
}

const JUMP_SECONDS = 0.5
/** What it may cut off a corner, in metres. */
const MAY_CUT_CORNER_M = 0.04
/** As close to somebody as it can get, give or take. */
const ARRIVED_WITHIN_M = 0.06
/** The edge of the bathtub, against that of a box. */
const TUB_EDGE_TO_BOX = 0.9

const EVERYWHERE = [...RESTING_PLACES, ...FURNITURE]
const MIND_CHANGES_MS = 30_000
/** In the box it sits up now and then, to see what it is missing. */
const LOOKS_UP_MS = 20_000

/** Nobody gets sat on. */
const isFree = ({ x, z }: Scene, people: ReadonlyArray<Seat>) =>
  people.every((seat) => Math.hypot(seat.x - x, seat.z - z) > 0.75)

function useFavourite(
  climbs: boolean,
  people: ReadonlyArray<Seat>,
  inBox: Scene | null,
) {
  const usual = climbs ? EVERYWHERE : RESTING_PLACES
  const places = inBox ? [...usual, inBox] : usual
  // From the clock rather than at random, so both players see the same thing.
  const [turn, setTurn] = useState(() =>
    Math.floor(Date.now() / MIND_CHANGES_MS),
  )
  useEffect(() => {
    const timer = setInterval(
      () => setTurn(Math.floor(Date.now() / MIND_CHANGES_MS)),
      1_000,
    )
    return () => clearInterval(timer)
  }, [])
  // With someone on the sofa, it takes the next place.
  const order = places.map((_, index) => places[(turn + index) % places.length])
  return order.find((place) => isFree(place, people)) ?? places[0]
}

/** What it does once it has arrived. Not every body can beg. */
function pose(mood: Mood): ReadonlyArray<Clip> {
  if (mood === 'hungry') return ['Ask', 'Sit']
  if (mood === 'bored') return ['Ask', 'Idle']
  if (mood === 'ate' || mood === 'loved') return ['Eat']
  if (mood === 'content' || mood === 'box') return ['Sit']
  return ['Idle']
}

/** The pet at home, doing what its mood tells it to. */
export function Pet(props: {
  look: string
  mood: Mood
  /** Seats with somebody on them. */
  people?: ReadonlyArray<Seat>
  /** The seat of whoever has it on their lap. */
  lap?: Seat | null
  /** Things of the features that stand in the way. */
  blocks?: ReadonlyArray<Block>
  /** The open box on the floor, and since when it has been there. */
  box?: { since: number } | null
  /** Sits here instead of living its life, while you choose. */
  at?: Scene
  /** Somebody else's, and nothing that happens to yours counts for it. */
  strange?: Strange
}) {
  // Keeps the last one in view until the next one has arrived.
  const look = useDeferredValue(props.look)
  // Another body is another pet, which starts from the carrier again.
  return <Living key={findPetLook(look).body} {...props} look={look} />
}

/** What a guest knows about the pet of the flat they are in. */
export type Strange = {
  bond: Bond
  /** Where it holds still for somebody's hand, or for a bath. */
  held: Scene | null
}

const NOTHING: ReadonlyArray<never> = []
/** How much faster it goes where it was told to go. */
const HURRYING_SPEED_TIMES = 1.7
/** The same when it was called, which is no reason to run. */
const CALLED_SPEED_TIMES = 1.35
/** Nobody waits longer than this beside an empty bathtub. */
const COMES_IN_SECONDS = 2

function Living({
  look,
  mood,
  people = NOTHING,
  lap: lapSeat = null,
  blocks = NOTHING,
  box = null,
  at: waiting,
  strange,
}: {
  look: string
  mood: Mood
  people?: ReadonlyArray<Seat>
  lap?: Seat | null
  blocks?: ReadonlyArray<Block>
  box?: { since: number } | null
  at?: Scene
  strange?: Strange
}) {
  const traits = petTraits(look)
  const radius = petRadius(traits.climbs)
  const { species } = findPetLook(look)
  const isOwn = !waiting && !strange
  const inBox = box && boxScene(traits.box, traits.back)
  const resting = useFavourite(traits.climbs, people, inBox)
  const lap = lapOf(lapSeat, look)
  const elsewhere =
    waiting ?? (mood === 'content' ? resting : sceneFor(mood, traits.reach))
  /** Hungry or bored, it complains from in there. */
  const staysInBox = () =>
    box !== null &&
    (mood === 'box' ||
      (!SHORT_MOODS.includes(mood) &&
        sitsInBox(species, box.since, Date.now())))
  const [now] = useState(() => {
    // Whoever comes in finds it on the lap or in the box, and not on its way.
    const at: Scene =
      waiting ??
      lap ??
      (inBox && staysInBox() ? inBox : { ...FLAT.carrier, turn: 0 })
    return {
      x: at.x,
      z: at.z,
      y: at.y ?? 0,
      turn: at.turn,
      /** Where it is going or already is, and what that was worked out from. */
      target: at,
      goal: '',
      /** Along the floor, and up at the end if the target is high. */
      way: [] as Array<Point>,
      /** There is no way round, so it goes straight there. */
      squeezes: false,
      /** How much faster than usual it goes there. */
      hurry: 1,
      /** Where it went to be left alone. */
      sulks: null as Scene | null,
      jump: null as null | Jump,
    }
  })

  const motion = (seconds: number, time: number): PetMotion => {
    const floor = { ...FLAT_LEVEL, blocks: [...FLAT_LEVEL.blocks, ...blocks] }
    // Whoever is in the bath has no other plans.
    const inBath = isOwn ? petInBath(traits.climbs, floor) : null
    const wet = isOwn ? wetNow() : undefined
    if (inBath?.race) {
      const { runs, ...at } = inBath.race
      Object.assign(now, at, { goal: '', way: [], jump: null })
      now.target = inBath.scene
      hand.at = { x: at.x, z: at.z, turn: at.turn }
      Object.assign(catSpot, at, { top: traits.top, on: null })
      return {
        ...at,
        speed: runs ? traits.speed : 0,
        does: ['Idle'],
        ...inBath.more,
      }
    }
    const bond = strange ? strange.bond : waiting || inBath ? null : bondNow()
    const usual = !waiting && inBox && staysInBox() ? inBox : elsewhere
    const called = isOwn && !inBath ? calledNow() : null
    const goesTo = called?.goesTo
    const holds = strange ? strange.held : hand.held
    const held = holds?.on === 'box' ? inBox : holds
    /** Somebody drags a thread over the floor, and nothing matters more. */
    const plays =
      isOwn &&
      !inBath &&
      !lap &&
      !held &&
      bond !== 'cross' &&
      !SHORT_MOODS.includes(mood) &&
      thread.whose !== null &&
      (!called || !(goesTo || called.isDeciding) || thread.hasCalled)
    if (isOwn && !plays) giveUp()
    const hunts =
      plays && !now.jump && now.y < 0.02
        ? chase(
            floor,
            now,
            {
              radius,
              reach: traits.reach,
              isTaken: (at) => isTaken(now, radius, at),
            },
            seconds,
          )
        : null
    if (hunts && 'at' in hunts) {
      const { at, turn, does } = hunts
      Object.assign(now, at, { turn, y: 0, goal: '', way: [] })
      now.target = { x: at.x, z: at.z, turn }
      hand.at = now.target
      Object.assign(catSpot, at, { turn, top: traits.top, on: null })
      const leaps = does === 'leap'
      return {
        ...at,
        turn,
        speed: leaps ? traits.speed : 0,
        races: leaps,
        does: [does === 'has' ? 'Eat' : does === 'watches' ? 'Sit' : 'Idle'],
        // Down at the front and wiggling, as they do before they jump.
        ducks: does === 'crouch' ? 1 : 0,
        shakes: does === 'crouch' ? 0.18 : 0,
        feels: 'glad',
        wet,
      }
    }
    const end = plays ? endOf() : null
    const prey = hunts?.runs ?? end
    // For the bowl or a toy it leaves any lap, corner or hand, and comes back
    // afterwards.
    const wanted: Scene = inBath
      ? inBath.scene
      : waiting || SHORT_MOODS.includes(mood)
        ? usual
        : lap && lapSeat
          ? { ...lap, on: lapSeat.group }
          : bond === 'cross'
            ? (now.sulks ??= furthest(SULKING_PLACES, now))
            : held
              ? !held.y || isFree(held, people)
                ? held
                : // Somebody sat down there. It waits for the hand beside it.
                  nearest(RESTING_PLACES, held)
              : prey
                ? { x: prey.x, z: prey.z, turn: now.turn }
                : goesTo
                  ? comeTo(floor, goesTo, { radius, reach: traits.reach })
                  : usual
    const isTreat =
      isOwn && held !== null && wanted === held && tube.whose !== null
    /** The same for a hand that waits for its paw. */
    const isPupil =
      isOwn && held !== null && wanted === held && trick.whose !== null
    if (bond !== 'cross') now.sulks = null
    const goal = `${wanted.x} ${wanted.z} ${wanted.y ?? 0} ${blocks.length}`
    const before = { x: now.x, z: now.z }

    /** Stops where it is to find out who that was. */
    const stops = called?.isDeciding && !now.jump && !plays
    if (goal !== now.goal && !now.jump && !stops) {
      now.goal = goal
      // Off a lap past the knees, the way it came.
      const { foot: off, box: left, on: from } = now.target
      const crowded = { ...floor, blocks: [...floor.blocks, ...asBlocks(now)] }
      const foot = nearestFree(crowded, wanted.foot ?? wanted, radius)
      now.target = wanted.y ? wanted : { ...wanted, ...foot }
      now.way = []
      now.hurry = prey
        ? HUNTING_SPEED_TIMES
        : inBath || isTreat || isPupil
          ? HURRYING_SPEED_TIMES
          : goesTo
            ? CALLED_SPEED_TIMES
            : 1
      if (!settled(now, now.target)) {
        const start = nearestFree(floor, (now.y > 0.02 && off) || now, radius)
        const found =
          findPath(crowded, start, foot, radius) ??
          findPath(floor, start, foot, radius)
        now.way = [start, ...(found ?? [foot])]
        now.squeezes = !found
        if (wanted.on === 'tub')
          now.hurry = Math.max(
            HURRYING_SPEED_TIMES,
            lengthOf(now.way) / COMES_IN_SECONDS / traits.speed,
          )
        if (now.y > 0.02)
          jump(
            now,
            { ...start, y: 0 },
            left ?? (from === 'tub' ? TUB_EDGE_TO_BOX : 0),
          )
      }
    }
    if (now.jump) {
      const { from, to, over } = now.jump
      const share = Math.min(1, now.jump.done + seconds / JUMP_SECONDS)
      const up = to.y > from.y
      now.jump.done = share
      now.x = MathUtils.lerp(from.x, to.x, share)
      now.z = MathUtils.lerp(from.z, to.z, share)
      now.y =
        // High early on the way up and until late on the way down, past the
        // edge of whatever it is and over any knees.
        MathUtils.lerp(from.y, to.y, up ? 1 - (1 - share) ** 2 : share ** 2) +
        Math.sin(share * Math.PI) * over
      if (share === 1) Object.assign(now, to, { jump: null })
    } else if (!stops) {
      let left = traits.speed * now.hurry * seconds
      while (left > 0 && now.way.length > 0) {
        const [next] = now.way
        const away = Math.hypot(next.x - now.x, next.z - now.z)
        const share = away > left ? left / away : 1
        const step = {
          x: now.x + (next.x - now.x) * share,
          z: now.z + (next.z - now.z) * share,
        }
        const round = roundOthers(now, radius, now, step)
        const slim = radius - MAY_CUT_CORNER_M
        const at = hasRoom(floor, round, slim) ? round : step
        // Pushed off its way, it has to look for another one.
        if (
          !now.squeezes &&
          hasRoom(floor, now, slim) &&
          !hasRoom(floor, at, slim)
        ) {
          now.goal = ''
          break
        }
        Object.assign(now, at)
        left -= away
        // Somebody stands right where it wants to be. Beside them will do.
        const there =
          share < 1 &&
          away < radius + PERSON_ROOM_M + ARRIVED_WITHIN_M &&
          isTaken(now, radius, next)
        if (there && now.way.length === 1 && !now.target.y)
          now.target = { ...now.target, x: now.x, z: now.z }
        if (share === 1 || there) now.way = now.way.slice(1)
      }
      const { x, z, y = 0, box: into } = now.target
      if (!now.way.length && !settled(now, now.target))
        jump(
          now,
          { x, z, y },
          into ?? (now.target.on === 'tub' ? TUB_EDGE_TO_BOX : 0),
        )
    }

    const { target } = now
    const high = (target.y ?? 0) > 0
    const arrived = settled(now, target)
    if (isOwn) {
      tube.isThere = arrived && isTreat
      trick.isThere = arrived && isPupil
    }
    const boxed = arrived && target.on === 'box'
    const washed = arrived && target.on === 'tub'
    /** Down in there, with only its ears over the edge. */
    const curled =
      boxed &&
      mood === 'content' &&
      !hand.held &&
      Math.floor(Date.now() / LOOKS_UP_MS) % 3 > 0
    const dx = now.x - before.x
    const dz = now.z - before.z
    const walking = Math.hypot(dx, dz) > 0.0001
    if (walking) now.turn = Math.atan2(dx, dz)
    const hops =
      arrived && isPlaying(mood) && !lap && bond !== 'cross' && !inBath
    const y = now.y + (hops ? Math.abs(Math.sin(time * 6)) * 0.16 : 0)
    if (!waiting) {
      const lands = now.jump ? now.jump.to.y > 0 : high && arrived
      hand.at = lands
        ? target
        : now.jump
          ? { x: now.jump.to.x, z: now.jump.to.z, turn: now.turn }
          : { x: now.x, z: now.z, turn: arrived ? target.turn : now.turn }
      Object.assign(catSpot, {
        x: now.x,
        z: now.z,
        y,
        turn: arrived ? target.turn : now.turn,
        // Lower, when it lies there.
        top:
          traits.top *
          (arrived && high && !washed && (curled || !boxed) ? 0.6 : 1),
        on: arrived ? (target.on ?? null) : null,
      })
    }
    return {
      x: now.x,
      z: now.z,
      y,
      turn: arrived ? target.turn : now.turn,
      // In the bath it goes too fast for its usual steps.
      speed: walking ? traits.speed * (inBath ? 1 : now.hurry) : 0,
      listens: called?.looksAt
        ? Math.atan2(called.looksAt.x - now.x, called.looksAt.z - now.z)
        : undefined,
      does:
        !arrived || inBath
          ? ['Idle']
          : curled || (high && !boxed)
            ? ['Lie']
            : bond === 'cross'
              ? ['Sit']
              : isTreat
                ? [traits.stands ? 'Idle' : 'Sit']
                : isPupil
                  ? ['Sit']
                  : pose(mood),
      feels:
        bond === 'loves' ||
        bond === 'likes' ||
        mood === 'loved' ||
        isPlaying(mood)
          ? 'glad'
          : bond === 'cross' || mood === 'refused' || mood === 'bored'
            ? 'cross'
            : undefined,
      refuses: (mood === 'refused' && !bond) || (isPupil && declines()),
      paw: isPupil && pawUp() ? 1 : 0,
      snug: boxed,
      licks: arrived && isTreat ? (licksNow() ? 1 : 0) : undefined,
      hand: bond === 'cross' || bond === null ? undefined : bond,
      hands: waiting ? undefined : HANDS,
      wet,
      shakes: isOwn ? shakeNow() : 0,
      ...inBath?.more,
      // Too fast for its usual steps.
      ...((inBath || prey) &&
        walking &&
        now.hurry > HURRYING_SPEED_TIMES && { races: true }),
    }
  }

  return (
    <PetBody
      look={look}
      motion={motion}
      onBody={waiting ? undefined : holdBody}
      who={waiting ? undefined : now}
    />
  )
}

const lengthOf = (way: ReadonlyArray<Point>) =>
  way
    .slice(1)
    .reduce(
      (sum, { x, z }, index) =>
        sum + Math.hypot(x - way[index].x, z - way[index].z),
      0,
    )

const nearest = (places: ReadonlyArray<Scene>, from: Point) =>
  furthest(places, from, -1)

const furthest = (places: ReadonlyArray<Scene>, from: Point, way = 1) =>
  [...places].sort(
    (one, other) =>
      way *
      (Math.hypot(other.x - from.x, other.z - from.z) -
        Math.hypot(one.x - from.x, one.z - from.z)),
  )[0]

const holdBody = (body: Object3D | null) => {
  hand.body = body
}

const settled = (now: Height, { x, z, y = 0 }: Scene) =>
  Math.hypot(x - now.x, z - now.z) < 0.02 && Math.abs(y - now.y) < 0.02

/** Over the edge, if it goes into a box of this size or out of it. */
function jump(now: Height & { jump: null | Jump }, to: Height, box = 0) {
  const over = 0.12 + 0.35 * box
  now.jump = { from: { x: now.x, z: now.z, y: now.y }, to, over, done: 0 }
}
