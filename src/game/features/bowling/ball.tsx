import { BALL_RADIUS_M } from '../../../../convex/lib/bowling'
import { Ball, Rod } from '../../world/parts'

const HOLES = [
  [-0.022, 0.018],
  [0.022, 0.018],
  [0, -0.028],
] as const

export const BowlingBall = ({ color }: { color: string }) => (
  <group>
    <Ball at={[0, 0, 0]} size={BALL_RADIUS_M} color={color} rough={0.18} />
    {HOLES.map(([x, z]) => (
      <Rod
        key={`${x}`}
        at={[x, BALL_RADIUS_M - 0.004, z]}
        radius={0.011}
        height={0.012}
        color="#17191b"
        sides={12}
      />
    ))}
  </group>
)

export const BALL_COLOR = '#b8402f'
export const BallBody = () => <BowlingBall color={BALL_COLOR} />
