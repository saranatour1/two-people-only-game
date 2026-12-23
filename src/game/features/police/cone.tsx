import { Block, Rod } from '../../world/parts'

const ORANGE = '#e2551f'
const STRIPE = '#f2efe6'

/** A traffic cone, standing on its foot. */
export function Cone() {
  return (
    <group>
      <Block
        at={[0, 0.015, 0]}
        size={[0.3, 0.03, 0.3]}
        color="#2b2c2d"
        round={0.01}
      />
      {[
        { from: 0.125, to: 0.093, y: 0.115, high: 0.17, color: ORANGE },
        { from: 0.093, to: 0.074, y: 0.25, high: 0.1, color: STRIPE },
        { from: 0.074, to: 0.055, y: 0.35, high: 0.1, color: ORANGE },
        { from: 0.055, to: 0.041, y: 0.435, high: 0.07, color: STRIPE },
        { from: 0.041, to: 0.026, y: 0.51, high: 0.08, color: ORANGE },
      ].map(({ from, to, y, high, color }) => (
        <Rod
          key={y}
          at={[0, y, 0]}
          radius={from}
          top={to}
          height={high}
          color={color}
          rough={0.5}
        />
      ))}
    </group>
  )
}
