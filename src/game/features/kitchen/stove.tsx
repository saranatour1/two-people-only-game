import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { DataTexture, MathUtils, Quaternion, Vector3 } from 'three'
import type { Group, Mesh, MeshBasicMaterial, Sprite } from 'three'
import { DONE_MS, dishOf, stageOf } from '../../../../convex/lib/cooking'
import type { Meal, Pan as InThePan } from '../../../../convex/lib/cooking'
import { useNow } from '../../use-now'
import { Ball, Rod } from '../../world/parts'
import { Cooked, Grease, InPan, Pan } from './cooked'
import { PAN_AT } from './places'
import { scream, sizzle } from './sound'
import { spoonHand, spoonTip, stirTurn } from './spoon'

const STEAM = {
  cooking: { count: 5, color: '#ffffff', opacity: 0.3, high: 0.4, wide: 0.05 },
  done: { count: 7, color: '#ffffff', opacity: 0.42, high: 0.5, wide: 0.06 },
  burnt: { count: 14, color: '#3a3634', opacity: 0.6, high: 1.4, wide: 0.19 },
}

/** The pan on its burner, with what is in it, for as long as it is there. */
export function Stove({
  pan,
  meal,
  isGreasy,
  here,
  isStirred,
  isInSink,
}: {
  pan: InThePan | undefined
  /** Off the heat, and still standing here. */
  meal: Meal | undefined
  /** Eaten out of, and not washed up yet. */
  isGreasy: boolean | undefined
  here: boolean
  isStirred: () => boolean
  /** Whether what is dirty is being washed up right now. */
  isInSink: () => boolean
}) {
  const now = useNow()
  const stage = stageOf(pan, now)
  const isHot = stage === 'cooking' || stage === 'done' || stage === 'burnt'
  const half = pan?.hotAt !== undefined && now - pan.hotAt > DONE_MS * 0.6
  const ring = useRef<Mesh>(null)
  const food = useRef<Group>(null)
  const whole = useRef<Group>(null)
  const turned = useRef(0)
  const nextSound = useRef(0)
  useFrame(({ clock }) => {
    if (whole.current) whole.current.visible = !isGreasy || !isInSink()
    if (ring.current)
      (ring.current.material as MeshBasicMaterial).opacity = isHot ? 0.7 : 0
    // Food goes along with the spoon, only not as fast.
    const turn = stirTurn()
    if (food.current && isStirred())
      food.current.rotation.y +=
        MathUtils.euclideanModulo(turn - turned.current, Math.PI * 2) * 0.35
    turned.current = turn
    if (!here || !isHot || clock.elapsedTime < nextSound.current) return
    nextSound.current = clock.elapsedTime + 1.3
    sizzle(stage === 'cooking' ? 0.035 : 0.05)
    if (stage === 'burnt') scream()
  })
  return (
    <group position={[...PAN_AT]}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]}>
        <ringGeometry args={[0.03, 0.098, 40]} />
        <meshBasicMaterial
          color="#e8380c"
          transparent
          opacity={0}
          toneMapped={false}
        />
      </mesh>
      <group ref={whole} rotation={[0, 0.5, 0]} position={[0, 0.004, 0]}>
        <Pan>
          {isGreasy && <Grease />}
          <group ref={food}>
            {meal ? (
              <Cooked {...meal} />
            ) : pan && half ? (
              <Cooked
                dish={dishOf(pan.in)}
                how={stage === 'burnt' || stage === 'out' ? 'burnt' : 'good'}
              />
            ) : (
              pan && <InPan foods={pan.in} />
            )}
          </group>
          {stage === 'cooking' && dishOf(pan!.in) === 'boiled' && (
            <mesh position={[0, 0.021, 0]}>
              <cylinderGeometry args={[0.075, 0.072, 0.004, 32]} />
              <meshStandardMaterial
                color="#cfe6ec"
                roughness={0.08}
                transparent
                opacity={0.45}
              />
            </mesh>
          )}
        </Pan>
      </group>
      {isHot && <Spoon isStirred={isStirred} />}
      {isHot && <Steam key={stage} {...STEAM[stage]} />}
    </group>
  )
}

const PAN = new Vector3(...PAN_AT)
const UP = new Vector3(0, 1, 0)
/** Leaning on the edge while nobody holds it, from the middle of the pan. */
const LEFT_IN = {
  tip: new Vector3(0.02, 0.018, -0.01),
  end: new Vector3(-0.15, 0.115, 0.07),
}

/** A wooden spoon, in the pan or in the hand of whoever stirs. */
function Spoon({ isStirred }: { isStirred: () => boolean }) {
  const spoon = useRef<Group>(null)
  const held = useRef(0)
  const at = useMemo(
    () => ({ tip: new Vector3(), end: new Vector3(), turn: new Quaternion() }),
    [],
  )
  useFrame((_, delta) => {
    if (!spoon.current) return
    held.current = MathUtils.damp(
      held.current,
      Number(isStirred()),
      12,
      Math.min(delta, 0.1),
    )
    spoonTip(at.tip)
      .sub(PAN)
      .lerp(LEFT_IN.tip, 1 - held.current)
    spoonHand(at.end)
      .sub(PAN)
      .lerp(LEFT_IN.end, 1 - held.current)
    spoon.current.position.copy(at.tip)
    spoon.current.quaternion.setFromUnitVectors(
      UP,
      at.end.sub(at.tip).normalize(),
    )
  })
  return (
    <group ref={spoon}>
      <Ball
        at={[0, 0.004, 0]}
        size={[0.018, 0.024, 0.009]}
        color="#b98652"
        rough={0.8}
      />
      <Rod
        at={[0, 0.14, 0]}
        radius={0.0055}
        top={0.007}
        height={0.25}
        color="#b98652"
        rough={0.8}
        sides={10}
      />
    </group>
  )
}

/** White in the middle, and nothing at the edge. */
function softPuff() {
  const size = 64
  const pixels = new Uint8Array(size * size * 4).fill(255)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const away = Math.hypot(x - size / 2, y - size / 2) / (size / 2)
      pixels[(y * size + x) * 4 + 3] = 255 * Math.max(0, 1 - away) ** 1.6
    }
  const texture = new DataTexture(pixels, size, size)
  texture.needsUpdate = true
  return texture
}

/** Soft puffs that rise, spread and are gone. */
export function Steam({
  count,
  color,
  opacity,
  high,
  wide,
}: (typeof STEAM)['done']) {
  const puffs = useRef<Group>(null)
  const soft = useMemo(softPuff, [])
  useEffect(() => () => soft.dispose(), [soft])
  useFrame(({ clock }) => {
    puffs.current?.children.forEach((puff, index) => {
      const share = (clock.elapsedTime * 0.42 + index / count) % 1
      const sway = Math.sin(index * 2.1 + share * 4)
      puff.position.set(
        sway * wide * (0.3 + share),
        0.05 + share * high,
        Math.cos(index * 3.3) * wide * 0.6,
      )
      puff.scale.setScalar(wide * (1.4 + share * 3))
      ;(puff as Sprite).material.opacity = opacity * Math.sin(share * Math.PI)
    })
  })
  return (
    <group ref={puffs}>
      {Array.from({ length: count }, (_, index) => (
        <sprite key={index}>
          <spriteMaterial
            map={soft}
            color={color}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </sprite>
      ))}
    </group>
  )
}
