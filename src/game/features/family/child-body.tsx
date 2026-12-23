import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useRef } from 'react'
import { BackSide, MathUtils, Mesh, MeshBasicMaterial } from 'three'
import type { Group, Object3D } from 'three'
import type { Age } from '../../../../convex/lib/family'
import { INK } from '../../world/blob/draw'
import { Ball, Block, Rod } from '../../world/parts'
import type { Does } from './child-life'

export type ChildMotion = {
  x: number
  z: number
  turn: number
  walking: boolean
  does: Does | null
  sulks: boolean
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The same pencil line as around everybody else, only that these parts are
 * stretched, so it is measured where the camera sees it.
 */
const ink = new MeshBasicMaterial({ color: INK, side: BackSide })
ink.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace(
    '#include <project_vertex>',
    `#include <project_vertex>
    mvPosition.xyz += normalize(normalMatrix * normal) * 0.0062 * clamp(-mvPosition.z / 4.0, 0.7, 3.0);
    gl_Position = projectionMatrix * mvPosition;`,
  )
}
ink.customProgramCacheKey = () => 'child-ink'

/** Draws a line around every part, except in the face. */
function outline(body: Group) {
  const lines: Array<Mesh> = []
  const look = (part: Object3D) => {
    if (part.name === FACE) return
    part.children.forEach(look)
    if (part instanceof Mesh) lines.push(part)
  }
  look(body)
  const drawn = lines.map((part) => {
    const line = new Mesh(part.geometry, ink)
    part.add(line)
    return line
  })
  return () => drawn.forEach((line) => line.removeFromParent())
}
const FACE = 'face'

/** How tall it is, in metres. */
export const HEIGHTS: Record<Age, number> = {
  small: 0.68,
  school: 0.9,
  teen: 1.12,
}

/** A small round person. One unit high, and scaled to its age. */
export function ChildBody({
  color,
  age,
  motion,
}: {
  color: string
  age: Age
  motion: (seconds: number) => ChildMotion
}) {
  const all = useRef<Group>(null)
  const body = useRef<Group>(null)
  const eyes = useRef<Group>(null)
  const feet = [useRef<Group>(null), useRef<Group>(null)]
  const arms = [useRef<Group>(null), useRef<Group>(null)]
  const shown = useRef({ turn: 0, step: 0, isNew: true })
  useFrame(({ clock }, delta) => {
    const seconds = Math.min(delta, 0.1)
    const { x, z, turn, walking, does, sulks } = motion(seconds)
    const now = shown.current
    const still = calm()
    const time = still ? 0 : clock.elapsedTime
    // The short way round.
    const away = Math.atan2(
      Math.sin(turn - now.turn),
      Math.cos(turn - now.turn),
    )
    now.turn += now.isNew ? away : away * (1 - Math.exp(-9 * seconds))
    now.isNew = false
    now.step += walking ? seconds * 11 : 0
    const stride = walking ? Math.sin(now.step) : 0
    const hop =
      walking || still
        ? Math.abs(stride) * 0.05
        : does === 'jumps'
          ? Math.abs(Math.sin(time * 5)) * 0.24
          : 0
    const spin = does === 'spins' && !still ? time * 3.2 : 0
    all.current?.position.set(x, 0, z)
    all.current?.rotation.set(0, now.turn + spin, 0)
    if (body.current) {
      const breath = Math.sin(time * 2.2) * 0.012
      const squash = hop > 0 ? Math.min(0.07, hop * 0.4) : 0
      body.current.position.y = hop + (does === 'draws' ? -0.1 : 0)
      body.current.scale.set(
        1 - breath - squash / 2,
        (sulks ? 0.9 : 1) + breath + squash,
        1 - breath - squash / 2,
      )
      body.current.rotation.set(
        does === 'draws' ? 0.42 : sulks ? 0.22 : 0,
        0,
        stride * 0.09,
      )
    }
    feet.forEach((foot, index) => {
      if (!foot.current) return
      const own = Math.sin(now.step + index * Math.PI)
      foot.current.position.z = 0.05 + (walking ? own * 0.12 : 0)
      foot.current.position.y =
        0.05 +
        hop +
        (walking ? Math.max(0, Math.cos(now.step + index * Math.PI)) * 0.06 : 0)
    })
    arms.forEach((arm, index) => {
      if (!arm.current) return
      const side = index ? 1 : -1
      const up =
        does === 'jumps' || does === 'spins'
          ? 1.9
          : does === 'draws'
            ? 0.35 + (index ? Math.sin(time * 7) * 0.25 : 0)
            : 0.25 + stride * side * 0.4
      arm.current.rotation.z = MathUtils.lerp(
        arm.current.rotation.z,
        side * up,
        1 - Math.exp(-10 * seconds),
      )
    })
    // It blinks, a bit too seldom.
    if (eyes.current)
      eyes.current.scale.y = sulks ? 0.45 : time % 4.3 > 4.15 ? 0.1 : 1
  })
  useLayoutEffect(() => (all.current ? outline(all.current) : undefined), [age])
  return (
    <group ref={all}>
      <group scale={HEIGHTS[age]}>
        {feet.map((foot, index) => (
          <group
            key={index}
            ref={foot}
            position={[index ? 0.13 : -0.13, 0.05, 0.05]}
          >
            <Ball at={[0, 0, 0]} size={[0.1, 0.06, 0.14]} color="#4a3f3a" />
          </group>
        ))}
        <group ref={body}>
          {/* Narrow at the top and heavy at the bottom, like a drop. */}
          <Ball
            at={[0, 0.36, 0]}
            size={[0.34, 0.31, 0.31]}
            color={color}
            rough={1}
          />
          <Ball
            at={[0, 0.62, 0]}
            size={[0.27, 0.31, 0.26]}
            color={color}
            rough={1}
          />
          {arms.map((arm, index) => (
            <group
              key={index}
              ref={arm}
              position={[index ? 0.27 : -0.27, 0.48, 0.02]}
            >
              <Ball
                at={[0, -0.1, 0.02]}
                size={[0.065, 0.14, 0.07]}
                color={color}
                rough={1}
              />
            </group>
          ))}
          <group ref={eyes} name={FACE} position={[0, 0.66, 0]}>
            {[-1, 1].map((side) => (
              <group key={side} position={[side * 0.1, 0, 0.232]}>
                <Ball
                  at={[0, 0, 0]}
                  size={[0.036, 0.052, 0.024]}
                  color="#1b1718"
                  rough={0.2}
                />
                <Ball
                  at={[0.012, 0.02, 0.02]}
                  size={0.011}
                  color="#ffffff"
                  glow={0.5}
                />
              </group>
            ))}
          </group>
          <group name={FACE}>
            {[-1, 1].map((side) =>
              // Rosy cheeks, scribbled.
              [-1.5, -0.5, 0.5, 1.5].map((stroke) => (
                <Rod
                  key={`${side} ${stroke}`}
                  at={[
                    side * 0.165 + stroke * 0.014,
                    0.585,
                    0.203 - side * stroke * 0.009,
                  ]}
                  radius={0.0045}
                  height={0.04}
                  rotation={[0, 0, -0.35]}
                  color="#e8706c"
                />
              )),
            )}
            <Ball
              at={[0, 0.575, 0.247]}
              size={[0.026, 0.014, 0.012]}
              color="#7a2f35"
            />
          </group>
          <Extras age={age} />
        </group>
      </group>
    </group>
  )
}

/** What it wears says how old it is. */
function Extras({ age }: { age: Age }) {
  if (age === 'small')
    // One hair, and a bow for it.
    return (
      <>
        <Rod
          at={[0.01, 0.97, 0]}
          radius={0.014}
          top={0.006}
          height={0.14}
          rotation={[0, 0, -0.35]}
          color="#4a3f3a"
        />
        {[-1, 1].map((side) => (
          <Ball
            key={side}
            at={[side * 0.055, 0.925, 0.03]}
            size={[0.055, 0.035, 0.03]}
            color="#d1495b"
          />
        ))}
        <Ball at={[0, 0.925, 0.045]} size={0.022} color="#f3efe4" />
      </>
    )
  if (age === 'school')
    return (
      <>
        {/* A satchel bigger than its owner, as is the custom. */}
        <Block
          at={[0, 0.5, -0.34]}
          size={[0.46, 0.44, 0.2]}
          round={0.05}
          color="#c0392b"
        />
        <Block
          at={[0, 0.58, -0.45]}
          size={[0.4, 0.2, 0.03]}
          round={0.012}
          color="#ecca52"
        />
        <Rod
          at={[0, 0.93, 0]}
          radius={0.2}
          top={0.1}
          height={0.09}
          color="#2f6f96"
        />
        <Block
          at={[0, 0.89, 0.17]}
          size={[0.26, 0.025, 0.18]}
          round={0.012}
          color="#2f6f96"
        />
      </>
    )
  return (
    <>
      {/* A hat indoors, and headphones over it. */}
      <Ball
        at={[0, 0.82, -0.02]}
        size={[0.27, 0.17, 0.26]}
        color="#30343a"
        rough={0.95}
      />
      {[-1, 1].map((side) => (
        <Rod
          key={side}
          at={[side * 0.27, 0.7, 0]}
          radius={0.075}
          height={0.07}
          rotation={[0, 0, Math.PI / 2]}
          color="#e8e4da"
        />
      ))}
      <mesh position={[0, 0.72, 0]} castShadow>
        <torusGeometry args={[0.28, 0.018, 8, 24, Math.PI]} />
        <meshStandardMaterial color="#e8e4da" roughness={0.5} />
      </mesh>
    </>
  )
}
