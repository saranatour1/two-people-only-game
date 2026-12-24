import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { Matrix4, Quaternion, Vector3 } from 'three'
import type { Group, InstancedMesh } from 'three'
import type { Block } from '../../world/levels'
import { FLAT_LEVEL } from '../../world/levels'
import { BALL_RADIUS_M, Ball, WOOL } from './ball'
import { ON_TABLE } from './places'
import { drag, handOf, thread } from './thread'

/** Half of how thick it is, in metres. Real thread would not show from here. */
const THREAD_RADIUS_M = 0.009
const MOST = 40

const UP = new Vector3(0, 1, 0)
const from = new Vector3()
const to = new Vector3()
const size = new Vector3()
const spin = new Quaternion()
const place = new Matrix4()

/** The ball on the coffee table, or the thread behind whoever has it. */
export default function Thread({
  isOut,
  blocks,
}: {
  isOut: boolean
  /** What stands in its way besides the furniture. */
  blocks: ReadonlyArray<Block>
}) {
  return isOut ? (
    <Line blocks={blocks} />
  ) : (
    <group position={[ON_TABLE.x, ON_TABLE.y + BALL_RADIUS_M, ON_TABLE.z]}>
      <Ball />
    </group>
  )
}

function Line({ blocks }: { blocks: ReadonlyArray<Block> }) {
  const pieces = useRef<InstancedMesh>(null)
  const end = useRef<Group>(null)
  useFrame((_, delta) => {
    const { current: line } = pieces
    if (!line || !end.current) return
    const holder = thread.holder()
    line.visible = end.current.visible = holder !== null
    if (!holder) return
    drag(
      { ...FLAT_LEVEL, blocks: [...FLAT_LEVEL.blocks, ...blocks] },
      handOf(holder),
      delta,
    )
    const { points } = thread
    line.count = points.length - 1
    for (let index = 1; index < points.length; index++) {
      from.copy(points[index - 1])
      to.copy(points[index]).sub(from)
      const long = to.length()
      from.addScaledVector(to, 0.5)
      if (long > 0.0001) spin.setFromUnitVectors(UP, to.divideScalar(long))
      // Long enough to close the gap where it bends.
      place.compose(
        from,
        spin,
        size.set(THREAD_RADIUS_M, long + THREAD_RADIUS_M, THREAD_RADIUS_M),
      )
      line.setMatrixAt(index - 1, place)
    }
    line.instanceMatrix.needsUpdate = true
    const last = points[points.length - 1]
    end.current.position.set(last.x, last.y + 0.018, last.z)
  })
  return (
    <>
      <instancedMesh
        ref={pieces}
        args={[undefined, undefined, MOST]}
        castShadow
        frustumCulled={false}
      >
        <cylinderGeometry args={[1, 1, 1, 6]} />
        <meshStandardMaterial color={WOOL} roughness={0.9} />
      </instancedMesh>
      {/* A knot with loose ends, which is what it is after. */}
      <group ref={end}>
        <mesh castShadow>
          <sphereGeometry args={[0.03, 14, 10]} />
          <meshStandardMaterial color={WOOL} roughness={0.95} />
        </mesh>
        {[0.6, 2.5, 4.6].map((way) => (
          <mesh
            key={way}
            position={[Math.sin(way) * 0.038, -0.008, Math.cos(way) * 0.038]}
            rotation={[Math.PI / 2 - 0.2, 0, -way, 'YXZ']}
            castShadow
          >
            <capsuleGeometry args={[0.008, 0.045, 3, 6]} />
            <meshStandardMaterial color="#e0705f" roughness={0.95} />
          </mesh>
        ))}
      </group>
    </>
  )
}
