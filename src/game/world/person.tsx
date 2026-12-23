import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { AnimationMixer, MathUtils, Quaternion, Vector3 } from 'three'
import type { Group, Object3D } from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { Held, heldWidth } from './items'
import { castShadows, useModel } from './real'
import { SPEED } from './walker'

/** `pace` is how fast each walk was recorded, in metres a second. */
const BODIES = [
  { model: 'person-a', pace: 1.4 },
  { model: 'person-b', pace: 1.3 },
] as const

type Motion = { x: number; z: number; turn: number; walking: boolean }

function useBody(outfit: 0 | 1) {
  const { scene, animations } = useModel(BODIES[outfit].model)
  return useMemo(() => {
    const figure = castShadows(clone(scene))
    // Its box is measured standing still, so it would vanish mid-stride.
    figure.traverse((part) => (part.frustumCulled = false))
    const mixer = new AnimationMixer(figure)
    const [idle, walk] = ['Idle', 'Walk'].map((name) =>
      mixer.clipAction(animations.find((clip) => clip.name === name)!).play(),
    )
    walk.setEffectiveWeight(0)
    walk.timeScale = SPEED / BODIES[outfit].pace
    const arms = [1, -1].map((side) => {
      const bone = (name: string) =>
        figure.getObjectByName(`Bip01_${side > 0 ? 'L' : 'R'}_${name}`)!
      return {
        upper: bone('UpperArm'),
        lower: bone('Forearm'),
        hand: bone('Hand'),
        elbow: new Vector3(side * 0.3, 1.1, 0.02),
        side,
      }
    })
    return { figure, mixer, idle, walk, arms }
  }, [scene, animations, outfit])
}

const from = new Vector3()
const to = new Vector3()
const start = new Vector3()
const swing = new Quaternion()
const parent = new Quaternion()
const own = new Quaternion()
/** Points a bone at a place in the room, by `share` of the way. */
function aim(bone: Object3D, end: Object3D, target: Vector3, share: number) {
  bone.updateWorldMatrix(true, true)
  bone.getWorldPosition(start)
  end.getWorldPosition(from).sub(start).normalize()
  to.copy(target).sub(start).normalize()
  swing.setFromUnitVectors(from, to)
  bone.parent!.getWorldQuaternion(parent).invert()
  bone.getWorldQuaternion(own).premultiply(swing).premultiply(parent)
  bone.quaternion.slerp(own, share)
}

/** A person, life size. `motion` is read on every frame. */
export function Person({
  outfit,
  motion,
  carrying,
}: {
  outfit: 0 | 1
  motion: () => Motion
  carrying: string | null
}) {
  const root = useRef<Group>(null)
  const { figure, mixer, idle, walk, arms } = useBody(outfit)
  const holding = useRef(0)
  const target = useRef(new Vector3())
  const grip = useRef(new Vector3())

  useFrame((_, delta) => {
    if (!root.current) return
    const { x, z, turn, walking } = motion()
    const seconds = Math.min(delta, 0.1)
    root.current.position.set(x, 0, z)
    // The short way round, so nobody spins when they turn past north.
    const gap = MathUtils.euclideanModulo(
      turn - root.current.rotation.y + Math.PI,
      Math.PI * 2,
    )
    root.current.rotation.y += (gap - Math.PI) * Math.min(1, seconds * 12)

    const stride = MathUtils.damp(
      walk.getEffectiveWeight(),
      walking ? 1 : 0,
      12,
      seconds,
    )
    walk.setEffectiveWeight(stride)
    idle.setEffectiveWeight(1 - stride)
    mixer.update(seconds)

    holding.current = MathUtils.damp(
      holding.current,
      carrying ? 1 : 0,
      12,
      seconds,
    )
    if (holding.current < 0.01) return
    root.current.updateWorldMatrix(true, false)
    const reach = carrying ? heldWidth(carrying) / 2 + 0.02 : 0.2
    for (const { upper, lower, hand, elbow, side } of arms) {
      grip.current.set(side * reach, 1.06, 0.36)
      for (const [bone, end, place] of [
        [upper, lower, elbow],
        [lower, hand, grip.current],
      ] as const)
        aim(
          bone,
          end,
          target.current.copy(place).applyMatrix4(root.current.matrixWorld),
          holding.current,
        )
    }
  })

  return (
    <group ref={root}>
      <primitive object={figure} />
      {carrying && (
        <group position={[0, 0.96, 0.44]}>
          <Held itemId={carrying} />
        </group>
      )}
    </group>
  )
}
