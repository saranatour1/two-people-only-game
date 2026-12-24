import { useFrame } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { BufferGeometry, Line, LineBasicMaterial, Vector3 } from 'three'
import type { Group } from 'three'
import type { ThingId } from '../../../../convex/lib/errands'
import type { Look } from '../../../../convex/lib/look'
import type { PetLook } from '../../../../convex/lib/petLooks'
import { stopTalkingTo, talkTo } from '../../outdoors/company'
import { watcher } from '../../outdoors/viewer'
import { inLoose } from '../../outdoors/obstacles'
import { FOLK } from '../../../../convex/lib/people'
import { Block, Rod } from '../../world/parts'
import { Person, faceHeight } from '../../world/person'
import { PERSON_ROOM_M, roundOthers, trail } from '../../world/bodies'
import { PetBody } from '../../world/pet-body'
import { follow } from '../moves/movement'
import { Coin } from '../sleep/town'
import { Bubble } from './bubble'
import { MAD_SKIN, STEAM_OVER, Steam } from './cookies'
import { EGG_SPOTS } from './eggs'
import { useGesture } from './gesture'
import { bodyOf, catchUp, liveOn } from './folk'
import type { Speech } from './folk'
import { WINDOW } from './grandma'
import type { HerDay } from './grandma'
import { Suspicion } from './suspicion'
import type { Watching } from './witnesses'
import { Baked } from '../../world/baked'
import { EGG_SHAPES, Thing } from './things'

type Looks = Readonly<Record<string, Look>>
type Drink = {
  itemId: string
  isEmpty: boolean
  /** They would give it to you, which a coin over their head says. */
  isYours: boolean
}

/** Seconds from one sip to the next, and how long one takes. */
const SIPPING_S = { every: 9, takes: 2.6 }
/** How far over their eyes the coin turns, in metres. It floats 1.3 over its place. */
const COIN_ABOVE_EYES_M = 0.75 - 1.3

/** Every body costs time to draw, so only the closest exist. */
const MAX_BODIES_DRAWN = 5
const APPEAR = 55
const VANISH = 65
/** They stop for you when you are this close. */
const POLITE_DISTANCE = 2.3

/** What they do while they tell on you. The number belongs to nothing else. */
const ON_THE_PHONE = { id: 'phone', count: -0.5 } as const

const faceFor = (watches: Watching[string] | undefined) =>
  watches === 'calls' ? 'annoyed' : watches ? 'jealous' : null

/** Metres a second at most, on the way round somebody. */
const MAX_SIDESTEP_SPEED = 2.6
/** Half of how wide the dachshund is. */
const DACHSHUND_HALF_WIDTH = 0.16

const awayFrom = (id: string) => {
  const { x, z } = bodyOf(id)
  const you = watcher()
  return Math.hypot(x - you.x, z - you.z)
}

/** Whether a car has come to stand right where they are going. */
const isBlocked = ({ x, z, turn }: { x: number; z: number; turn: number }) =>
  inLoose({ x: x + Math.sin(turn) * 0.5, z: z + Math.cos(turn) * 0.5 }, 0.3) &&
  !inLoose({ x, z }, 0.01)

/** Whoever is close enough to be seen, checked a few times a second. */
function useClosest(hers: boolean) {
  const latest = useRef(hers)
  latest.current = hers
  const [ids, setIds] = useState<ReadonlyArray<string>>([])
  const wait = useRef(0)
  useFrame((_, delta) => {
    wait.current -= delta
    if (wait.current > 0) return
    wait.current = 0.4
    const next = Object.keys(FOLK)
      .filter((id) => id !== 'grandma' || latest.current)
      .map((id) => ({ id, away: awayFrom(id) }))
      .filter(({ id, away }) => away < (ids.includes(id) ? VANISH : APPEAR))
      .sort((one, other) => one.away - other.away)
      .slice(0, MAX_BODIES_DRAWN)
      .map(({ id }) => id)
      .sort()
    if (next.join() !== ids.join()) setIds(next)
  })
  return ids
}

export default function Crowd({
  looks,
  speech,
  watching,
  drinks,
  waiting,
  her,
  isMad,
  atDoor,
}: {
  looks: Looks
  speech: Speech | null
  /** Whoever thinks that you are up to something. */
  watching: Watching
  /** Who holds a bottle, by id. */
  drinks: Readonly<Record<string, Drink>>
  /** What you came to fetch for somebody. */
  waiting: { thing: ThingId; x: number; z: number } | null
  her: HerDay
  /** Somebody broke grandma's cookies. */
  isMad: boolean
  /** Somebody rang, so she is not at her window. */
  atDoor: boolean
}) {
  const looksOut = her.at === 'window' && !atDoor
  const isOut = her.at === 'out'
  const ids = useClosest(looksOut || isOut).filter(
    (id) => id !== 'grandma' || looksOut || isOut,
  )
  return (
    <>
      <BayWindow
        drawn={her.at === 'home'}
        lit={looksOut || (atDoor && her.at === 'window')}
      />
      {ids.map((id) => {
        const says = speech?.id === id ? speech : null
        const steams = isMad && id === 'grandma'
        const look = steams ? { ...looks[id], skin: MAD_SKIN } : looks[id]
        return (
          // One that is still loading does not take the others away.
          <Suspense key={id}>
            {id === 'grandma' && looksOut ? (
              <InWindow
                look={look}
                speech={says}
                watches={watching[id]}
                isMad={steams}
              />
            ) : (
              <Somebody
                id={id}
                look={look}
                speech={says}
                watches={watching[id]}
                drink={drinks[id] ?? null}
                isMad={steams}
              />
            )}
            {id === 'dogwalker' && (
              <Dog look="red-dachshund" of={() => bodyOf(id)} />
            )}
          </Suspense>
        )
      })}
      {waiting && (
        <group position={[waiting.x, 0, waiting.z]}>
          {/* On a crate, or it would be lost on the pavement. */}
          <Block
            at={[0, 0.2, 0]}
            size={[0.5, 0.4, 0.4]}
            color="#a5794a"
            rough={0.9}
          />
          <group position={[0, 0.4, 0]}>
            <Thing id={waiting.thing} />
          </group>
        </group>
      )}
      {EGG_SPOTS.map(({ id, place, x, z, turn = 0 }) => {
        const Shape = EGG_SHAPES[id]
        return place === 'town' && Shape ? (
          <group key={id} position={[x, 0, z]} rotation={[0, turn, 0]}>
            <Baked>
              <Shape />
            </Baked>
          </group>
        ) : null
      })}
    </>
  )
}

function Somebody({
  id,
  look,
  speech,
  watches,
  drink,
  isMad,
}: {
  id: string
  look: Look
  speech: Speech | null
  watches: Watching[string] | undefined
  drink: Drink | null
  isMad: boolean
}) {
  const sips = useRef(0)
  const over = useRef<Group>(null)
  const ears = useRef<Group>(null)
  const gesture = useGesture(speech)
  const doing = useRef<ReturnType<typeof gesture>>(null)
  /** Where they are drawn: beside whoever stands on their way for too long. */
  const shown = useRef<{ x: number; z: number } | null>(null)
  const isTalking = speech !== null
  useEffect(() => () => void catchUp(id), [id])
  useEffect(() => {
    if (!isTalking) return
    const spot = {
      get x() {
        return bodyOf(id).x
      },
      get z() {
        return bodyOf(id).z
      },
    }
    talkTo(spot)
    return () => stopTalkingTo(spot)
  }, [id, isTalking])
  useFrame((_, delta) => {
    const seconds = Math.min(delta, 0.1)
    const isNear = awayFrom(id) < POLITE_DISTANCE
    const body = liveOn(id, {
      isNear,
      isTalking,
      isWatching: watches !== undefined,
      isBlocked: isBlocked(bodyOf(id)),
    })
    const { x, z, turn, does, round, waits } = body
    body.facing =
      waits && (isNear || isTalking || watches)
        ? Math.atan2(watcher().x - x, watcher().z - z)
        : turn
    sips.current = (sips.current + seconds) % SIPPING_S.every
    const own = drink
      ? // With a bottle in their hands they do nothing else.
        !drink.isEmpty && sips.current < SIPPING_S.takes
        ? 'drink'
        : null
      : waits
        ? null
        : does
    doing.current =
      gesture(seconds) ??
      (watches === 'calls' ? ON_THE_PHONE : null) ??
      // Gestures of their own have negative numbers, apart from the answers.
      (own && { id: own, count: -1 - round })
    shown.current = trail(
      shown,
      PERSON_ROOM_M,
      shown.current ?? body,
      body,
      seconds * MAX_SIDESTEP_SPEED,
    )
    over.current?.position.set(shown.current.x, 0, shown.current.z)
    if (ears.current) ears.current.rotation.y = body.facing
  })
  return (
    <>
      <Person
        look={look}
        motion={() => {
          const { speed, facing } = bodyOf(id)
          const { x, z } = shown.current ?? bodyOf(id)
          return {
            x,
            z,
            speed,
            turn: facing,
            crouching: false,
            doing: doing.current,
            mood: isMad ? 'furious' : faceFor(watches),
          }
        }}
        // One hand has to be free for the phone.
        carrying={watches === 'calls' ? null : (drink?.itemId ?? null)}
        who={shown}
      />
      <group ref={over}>
        {isMad && (
          <group ref={ears}>
            <Steam y={faceHeight(look) + STEAM_OVER} />
          </group>
        )}
        {speech ? (
          <Bubble speech={speech} y={faceHeight(look) + 0.4} />
        ) : (
          watches && (
            <Suspicion
              id={id}
              isCalling={watches === 'calls'}
              y={faceHeight(look) + 0.45}
            />
          )
        )}
        {drink?.isYours && !speech && !watches && (
          <Coin x={0} y={faceHeight(look) + COIN_ABOVE_EYES_M} z={0} />
        )}
      </group>
    </>
  )
}

/** On a lead beside somebody, and a little behind when it suits him. */
export function Dog({
  look,
  of,
}: {
  look: PetLook['id']
  /** Whoever holds the lead, in this frame. */
  of: () => {
    x: number
    z: number
    turn: number
    speed: number
    facing: number
  }
}) {
  const shown = useRef({ x: 0, z: 0, turn: 0, speed: 0 })
  const lead = useMemo(() => {
    const line = new Line(
      new BufferGeometry().setFromPoints([new Vector3(), new Vector3()]),
      new LineBasicMaterial({ color: '#7d1f1c' }),
    )
    line.frustumCulled = false
    return line
  }, [])
  useEffect(
    () => () => {
      lead.geometry.dispose()
      lead.material.dispose()
    },
    [lead],
  )
  return (
    <>
      <PetBody
        look={look}
        who={shown}
        motion={(seconds) => {
          const { x, z, turn, speed, facing } = of()
          const beside = { x: Math.cos(turn), z: -Math.sin(turn) }
          const before = { ...shown.current }
          follow(
            shown.current,
            {
              x: x + beside.x * 0.75 + Math.sin(turn) * 0.35,
              z: z + beside.z * 0.75 + Math.cos(turn) * 0.35,
              turn,
            },
            seconds,
          )
          const dog = shown.current
          Object.assign(
            dog,
            roundOthers(shown, DACHSHUND_HALF_WIDTH, before, dog),
          )
          const { position } = lead.geometry.attributes
          // It stays in the hand when they turn around to you.
          position.setXYZ(
            0,
            x + Math.cos(facing) * 0.3,
            0.56,
            z - Math.sin(facing) * 0.3,
          )
          position.setXYZ(1, dog.x, 0.28, dog.z)
          position.needsUpdate = true
          return {
            ...dog,
            speed: speed ? Math.max(dog.speed, 0.1) : 0,
            does: ['Sit', 'Idle'],
            feels: 'glad',
          }
        }}
      />
      <primitive object={lead} />
    </>
  )
}

const WOOD = '#efece4'

/** Somewhere for grandma to look out of, when she has time for it. */
function BayWindow({ drawn, lit }: { drawn: boolean; lit: boolean }) {
  return (
    <group
      position={[WINDOW.x, WINDOW.y, WINDOW.z]}
      rotation={[0, WINDOW.turn, 0]}
    >
      <Block
        at={[0, 0, 0.3]}
        size={[1.6, 0.12, 0.8]}
        color={WOOD}
        rough={0.6}
      />
      <Block
        at={[0, 2.12, 0.32]}
        size={[1.7, 0.14, 0.9]}
        color="#5d626b"
        rough={0.8}
      />
      <Block
        at={[0, 1.06, 0.03]}
        size={[1.5, 2, 0.02]}
        color="#3b2f28"
        rough={1}
      />
      <Block
        at={[0, 0.5, 0.66]}
        size={[1.6, 0.92, 0.06]}
        color={WOOD}
        rough={0.6}
      />
      {[-0.77, 0.77].map((x) => (
        <group key={x}>
          <Block
            at={[x, 0.5, 0.33]}
            size={[0.06, 0.92, 0.66]}
            color={WOOD}
            rough={0.6}
          />
          <Block
            at={[x, 1.5, 0.66]}
            size={[0.07, 1.15, 0.07]}
            color={WOOD}
            rough={0.6}
          />
        </group>
      ))}
      <Block
        at={[0, 1, 0.7]}
        size={[1.7, 0.06, 0.24]}
        color={WOOD}
        rough={0.6}
      />
      {/* The cushion is for the elbows. She is here for the long run. */}
      <Block
        at={[0, 1.07, 0.68]}
        size={[0.9, 0.11, 0.24]}
        color="#8c3b4a"
        scan="teddy"
        round={0.05}
      />
      {drawn && <Curtains />}
      <pointLight
        position={[0, 1.9, 0.45]}
        color="#ffd9a0"
        intensity={lit ? 1.6 : 0}
        distance={2.2}
      />
    </group>
  )
}

/** Shut for the Mittagsruhe, in folds from side to side. */
function Curtains() {
  return (
    <>
      {Array.from({ length: 15 }, (_, index) => (
        <Rod
          key={index}
          at={[-0.7 + index * 0.1, 1.55, 0.5 + (index % 2) * 0.03]}
          radius={0.056}
          height={1.1}
          color={index % 2 ? '#efe7d6' : '#e6dcc8'}
          rough={0.95}
        />
      ))}
    </>
  )
}

function InWindow({
  look,
  speech,
  watches,
  isMad,
}: {
  look: Look
  speech: Speech | null
  watches: Watching[string] | undefined
  isMad: boolean
}) {
  const gesture = useGesture(speech)
  const doing = useRef<ReturnType<typeof gesture>>(null)
  useFrame((_, delta) => {
    const move = gesture(Math.min(delta, 0.1))
    // There is no room for more between the window and the sill.
    doing.current =
      move && move.id !== 'wave'
        ? { ...move, id: 'no' }
        : (move ?? (watches === 'calls' ? ON_THE_PHONE : null))
  })
  return (
    <group
      // On a box, or only her hair would show above the sill.
      position={[WINDOW.x, WINDOW.y + 0.42, WINDOW.z]}
      rotation={[0, WINDOW.turn, 0]}
    >
      <Person
        look={look}
        motion={() => ({
          x: 0,
          z: 0.3,
          // She follows you with her eyes, and the rest of her.
          turn: Math.max(
            -1.2,
            Math.min(
              1.2,
              wrapped(
                Math.atan2(watcher().x - WINDOW.x, watcher().z - WINDOW.z) -
                  WINDOW.turn,
              ),
            ),
          ),
          speed: 0,
          crouching: false,
          doing: doing.current,
          mood: isMad ? 'furious' : faceFor(watches),
        })}
        carrying={null}
      />
      {isMad && (
        <group position={[0, 0, 0.3]}>
          <Steam y={faceHeight(look) + STEAM_OVER} />
        </group>
      )}
      {!speech && watches && (
        <group position={[0, 0, 0.7]}>
          <Suspicion id="grandma" isCalling={watches === 'calls'} y={-0.8} />
        </group>
      )}
      {speech && (
        <group position={[0, 0, 0.7]}>
          {/* Below her, where you can read it without looking up. */}
          <Bubble speech={speech} y={-0.8} />
        </group>
      )}
    </group>
  )
}

const wrapped = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
