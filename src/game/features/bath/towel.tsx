import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { DoubleSide, MathUtils, Matrix4, PlaneGeometry, Vector3 } from 'three'
import type { Mesh, Object3D, Vector4 } from 'three'
import { pointsOf, trunkOf } from '../../world/soak'
import { touches } from '../../world/touch'
import type { Whose } from '../../world/touch'
import { hand } from '../care/hand'

/** How large it is, in metres along the pet and across it, and its corners. */
const SIZE = { along: 0.38, across: 0.58 }
const CORNERS = { along: 18, across: 28 }
/** From here on it hangs straight down, in radians from the top. */
const HANGS_FROM_ANGLE = 1.75
/** How far down it hangs from there at most, in metres. */
const MAX_HANG_M = 0.075
/** How far it lies above the fur, and under the palm, in metres. */
const ABOVE_FUR_M = 0.03
const PRESSED = 0.06
/** How wide the hand is that lies on it, and how soon the cloth rises beside it. */
const HAND = { inside: 0.09, outside: 0.17, rises: 0.09 }
/** It is drawn this much closer than it is, so that no hair shows through. */
const DRAWN_CLOSER_M = 0.02
/** It comes along a little later than the hand. */
const FOLLOWS_HAND_SPEED = 7
/** The part under the hand goes along with it at once, up to here, in metres. */
const MAX_DRAG_M = 0.05
const CATCHES_UP = 9

/** Cells of the shape of a back. */
const CELLS_ALONG = 26
const ROUND = 17

/** How far the coat is from the middle of the body, along it and over the back. */
function backOf(body: Object3D) {
  const points = pointsOf(body)
  const trunk = trunkOf(points)
  const { hips, neck, towels } = body.userData.trunk as Trunk
  /** How far the legs and the belly stick out to the side, along the body. */
  const sides = new Float32Array(CELLS_ALONG)
  const cells = new Float32Array(CELLS_ALONG * ROUND).fill(0.03)
  for (const { x, y, z } of points) {
    if (y < trunk.middle && z < neck) {
      const cell = Math.floor(
        ((z - trunk.from) / trunk.length) * (CELLS_ALONG - 0.01),
      )
      for (const near of [cell - 2, cell - 1, cell, cell + 1, cell + 2])
        if (near >= 0 && near < CELLS_ALONG)
          sides[near] = Math.max(sides[near], Math.abs(x))
    }
    const turn = Math.atan2(x, y - trunk.middle)
    if (Math.abs(turn) > HANGS_FROM_ANGLE) continue
    const along = Math.floor(
      ((z - trunk.from) / trunk.length) * (CELLS_ALONG - 0.01),
    )
    const round = Math.floor(
      (turn / HANGS_FROM_ANGLE / 2 + 0.5) * (ROUND - 0.01),
    )
    const cell = round * CELLS_ALONG + along
    cells[cell] = Math.max(cells[cell], Math.hypot(x, y - trunk.middle))
  }
  const cellOf = (z: number) =>
    Math.floor(((z - trunk.from) / trunk.length) * CELLS_ALONG)
  // It lies on the back alone, and reaches past it without the tail or the head.
  const [first, last] = [cellOf(hips - 0.02) + 1, cellOf(neck - 0.05) - 1]
  const at = (along: number, round: number) =>
    cells[
      MathUtils.clamp(round, 0, ROUND - 1) * CELLS_ALONG +
        MathUtils.clamp(along, first, last)
    ]
  // Where the neck and the hips begin, it is as wide as in the middle.
  for (let round = 0; round < ROUND; round++) {
    const row = cells.subarray(
      round * CELLS_ALONG + first,
      round * CELLS_ALONG + last + 1,
    )
    const usual = [...row].sort((a, b) => a - b)[row.length >> 1]
    for (const [index, far] of row.entries())
      row[index] = Math.min(far, usual * 1.12)
  }
  /** Every cell with those around it. */
  const around = (cell: number) =>
    [-1, 0, 1].flatMap((l) =>
      [-1, 0, 1].map((r) =>
        at((cell % CELLS_ALONG) + l, Math.floor(cell / CELLS_ALONG) + r),
      ),
    )
  // Nothing sticks out of it, and no dent of the body shows.
  const smooth = cells.map((_, cell) => Math.max(...around(cell)))
  return {
    ...trunk,
    hips,
    neck,
    towels,
    sideAt: (z: number) =>
      sides[MathUtils.clamp(cellOf(z), 0, CELLS_ALONG - 1)],
    /** How far out the fur is there. */
    far(z: number, turn: number) {
      const l = MathUtils.clamp(
        ((z - trunk.from) / trunk.length) * CELLS_ALONG - 0.5,
        0,
        CELLS_ALONG - 1.001,
      )
      const r = MathUtils.clamp(
        (turn / HANGS_FROM_ANGLE / 2 + 0.5) * ROUND - 0.5,
        0,
        ROUND - 1.001,
      )
      const [l0, r0] = [Math.floor(l), Math.floor(r)]
      const cell = (a: number, b: number) =>
        smooth[(r0 + b) * CELLS_ALONG + l0 + a]
      return MathUtils.lerp(
        MathUtils.lerp(cell(0, 0), cell(1, 0), l - l0),
        MathUtils.lerp(cell(0, 1), cell(1, 1), l - l0),
        r - r0,
      )
    },
  }
}

/** Whose towel is where in what the coat knows about. */
const SLOTS: Record<Whose, number> = { own: 0, partner: 1 }

type Trunk = { hips: number; neck: number; towels: Array<Vector4> }

const palm = new Vector3()
const drag = new Vector3()
const facing = new Vector3()
const away = new Vector3()
const inverse = new Matrix4()
const point = new Vector3()
const spot = new Vector3()

/**
 * A towel that lies over the back, hangs down on both sides and comes along
 * with the hand that rubs it. The hand is on top of it.
 */
export function Towel({ whose }: { whose: Whose }) {
  const mesh = useRef<Mesh>(null)
  const known = useRef<{ body: Object3D; back: ReturnType<typeof backOf> }>(
    null,
  )
  /** Where its middle is, along the pet and round it. */
  const lies = useRef<{ z: number; turn: number } | null>(null)
  /** Where the hand was a moment ago. */
  const was = useRef(new Vector3())
  const cloth = useMemo(
    () => new PlaneGeometry(1, 1, CORNERS.along, CORNERS.across),
    [],
  )
  useEffect(() => () => cloth.dispose(), [cloth])
  useEffect(
    () => () => {
      known.current?.back.towels[SLOTS[whose]].setW(0)
    },
    [whose],
  )
  useFrame((_, delta) => {
    if (!mesh.current) return
    const { at, out, reach } = touches[whose]
    const { body } = hand
    mesh.current.visible = reach > 0.3 && body !== null
    if (!body || reach <= 0.3) {
      known.current?.back.towels[SLOTS[whose]].setW(0)
      lies.current = null
      return
    }
    if (known.current?.body !== body)
      known.current = { body, back: backOf(body) }
    const { back } = known.current
    mesh.current.matrix.copy(body.matrixWorld)
    body.worldToLocal(palm.copy(at))
    // A small pet gets a small towel.
    const along = Math.min(SIZE.along, (back.neck - back.hips) * 1.05)
    const goal = {
      z: MathUtils.clamp(
        palm.z,
        Math.min(back.hips + 0.34 * along, back.neck - 0.5 * along),
        back.neck - 0.5 * along,
      ),
      turn: MathUtils.clamp(
        Math.atan2(palm.x, palm.y - back.middle) * 0.3,
        -0.4,
        0.4,
      ),
    }
    const seconds = Math.min(delta, 0.1)
    if (!lies.current) was.current.copy(palm)
    const middle = (lies.current ??= goal)
    was.current.lerp(palm, 1 - Math.exp(-CATCHES_UP * seconds))
    drag.subVectors(palm, was.current).clampLength(0, MAX_DRAG_M)
    facing.copy(out).transformDirection(inverse.copy(body.matrixWorld).invert())
    middle.z = MathUtils.damp(middle.z, goal.z, FOLLOWS_HAND_SPEED, seconds)
    middle.turn = MathUtils.damp(
      middle.turn,
      goal.turn,
      FOLLOWS_HAND_SPEED,
      seconds,
    )
    // What the hand has pushed ahead of it lies in folds.
    const pushed = goal.z - middle.z
    // It unfolds while the arm reaches out.
    const open = MathUtils.smoothstep(reach, 0.3, 0.95)
    // The same all along, so that its hems hang straight.
    const around = back.far(middle.z, middle.turn) + ABOVE_FUR_M
    // Over a large back it hangs down on both sides too.
    const wide = Math.max(
      Math.min(SIZE.across, 2 * (HANGS_FROM_ANGLE * around + MAX_HANG_M)),
      around * 3.6,
    )
    // How far round it goes on the longer side.
    const reaches = (wide * open) / 2 / around + Math.abs(middle.turn)
    // It hangs straight, over the widest part under it.
    let side = 0
    for (let share = -0.5; share <= 0.5; share += 0.125)
      side = Math.max(side, back.sideAt(middle.z + share * along))
    back.towels[SLOTS[whose]].set(
      middle.z - (along * open) / 2,
      middle.z + (along * open) / 2,
      back.middle +
        Math.cos(Math.min(reaches, HANGS_FROM_ANGLE)) * around -
        Math.max(0, reaches - HANGS_FROM_ANGLE) * around,
      1,
    )
    const { position, uv } = cloth.attributes
    for (let index = 0; index < position.count; index++) {
      const off = (uv.getX(index) - 0.5) * along * open
      const across = (uv.getY(index) - 0.5) * wide * open
      const z = middle.z + off * (1 - Math.min(0.35, Math.abs(pushed) * 2))
      const wanted = middle.turn + across / around
      const turn = MathUtils.clamp(wanted, -HANGS_FROM_ANGLE, HANGS_FROM_ANGLE)
      const hangs = Math.abs(wanted - turn) * around
      point.set(Math.sin(turn), Math.cos(turn), 0)
      const near = Math.hypot(
        z - palm.z,
        (point.x * around - palm.x) * 0.8,
        (point.y * around + back.middle - palm.y) * 0.8,
      )
      const folds =
        (Math.sin(off * 48 + across * 9 + pushed * 60) * 0.5 +
          Math.sin(off * 27 - across * 21) * 0.5) *
        (0.004 + hangs * 0.06 + Math.abs(pushed) * 0.09)
      const far = back.far(z, turn)
      // Creases gather around the hand, and it takes the cloth along.
      const held = Math.exp(-((near / 0.09) ** 2))
      const creases =
        Math.sin(near * 130) *
        drag.length() *
        0.22 *
        held *
        MathUtils.smoothstep(near, 0.03, 0.07)
      const high = far + ABOVE_FUR_M + folds + creases
      const place = spot.set(
        MathUtils.lerp(
          point.x * high,
          Math.sign(point.x) * Math.max(Math.abs(point.x) * high, side + 0.02),
          MathUtils.smoothstep(hangs, 0, 0.07),
        ) +
          point.x * folds * hangs * 6 +
          drag.x * held * 0.5,
        back.middle + point.y * high - hangs + drag.y * held * 0.5,
        z + drag.z * held * 0.8,
      )
      // Never through the palm.
      const above = away.subVectors(place, palm).dot(facing)
      const beside = Math.sqrt(Math.max(0, away.lengthSq() - above * above))
      const most =
        HAND.rises * MathUtils.smoothstep(beside, HAND.inside, HAND.outside) -
        PRESSED
      if (beside < HAND.outside && above > most)
        place.addScaledVector(facing, most - above)
      position.setXYZ(index, place.x, place.y, place.z)
    }
    position.needsUpdate = true
    cloth.computeVertexNormals()
  })
  return (
    <mesh
      ref={mesh}
      geometry={cloth}
      matrixAutoUpdate={false}
      frustumCulled={false}
      visible={false}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial
        color="#d9826b"
        roughness={1}
        side={DoubleSide}
        onBeforeCompile={asTerry}
      />
    </mesh>
  )
}

/** Loops of cotton, and a flat band near both ends. */
const asTerry: NonNullable<
  import('three').MeshStandardMaterial['onBeforeCompile']
> = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec2 weave;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nweave = uv;')
    .replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      gl_Position = projectionMatrix * vec4(
        mvPosition.xyz * (1.0 - ${DRAWN_CLOSER_M} / length(mvPosition.xyz)), 1.0
      );`,
    )
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec2 weave;')
    .replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      {
        vec2 loops = weave * vec2(90.0, 140.0);
        float grain = 0.5 + 0.5 * sin(loops.x * 6.28) * sin(loops.y * 6.28);
        float seen = 1.0 - smoothstep(0.3, 0.9, length(fwidth(loops)));
        diffuseColor.rgb *= mix(0.93, 0.82 + 0.24 * grain, seen);
        float end = min(weave.y, 1.0 - weave.y);
        float band = step(0.07, end) * step(end, 0.1) + step(0.115, end) * step(end, 0.125);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.86, 0.78), band * 0.8);
      }`,
    )
}
