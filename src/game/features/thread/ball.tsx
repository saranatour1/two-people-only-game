import { useMemo } from 'react'
import { CatmullRomCurve3, TubeGeometry, Vector3 } from 'three'
import { HAND_FROM_FEET } from './thread'

export const WOOL = '#c4402f'
/** Half of how wide the ball is, in metres. */
export const BALL_RADIUS_M = 0.075
const TURNS = 9
const THICK = 0.0075

/** Thread that goes round and round, a little further over with every turn. */
function wind() {
  const points = Array.from({ length: TURNS * 24 }, (_, index) => {
    const share = index / (TURNS * 24)
    const round = share * TURNS * Math.PI * 2
    const over = share * Math.PI * 2.6
    return new Vector3(Math.cos(round), Math.sin(round), 0)
      .applyAxisAngle(new Vector3(0, 1, 0), over)
      .applyAxisAngle(new Vector3(1, 0, 0), over * 0.6)
      .multiplyScalar(BALL_RADIUS_M - THICK * 0.4)
  })
  return new TubeGeometry(
    new CatmullRomCurve3(points),
    TURNS * 28,
    THICK,
    5,
    false,
  )
}

/** The ball itself, around the middle of it. */
export function Ball() {
  const wound = useMemo(wind, [])
  return (
    <group>
      <mesh castShadow receiveShadow>
        <sphereGeometry args={[BALL_RADIUS_M - THICK * 0.6, 24, 16]} />
        <meshStandardMaterial color="#a93425" roughness={0.95} />
      </mesh>
      <mesh geometry={wound} castShadow receiveShadow>
        <meshStandardMaterial color={WOOL} roughness={0.9} />
      </mesh>
    </group>
  )
}

/** In somebody's right hand. */
export default function InHand() {
  return (
    <group
      position={[-HAND_FROM_FEET.side, HAND_FROM_FEET.y, HAND_FROM_FEET.z]}
    >
      <Ball />
    </group>
  )
}
