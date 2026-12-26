import { Baked } from '../../world/baked'
import { Block, Rod } from '../../world/parts'
import { BENCH, TABLE } from './places'

const WOOD = '#b9854f'
const STEEL = '#2f4a3b'
const LEGS = [-1, 1]
const LANTERNS = [-0.7, 0.7]

export default function Table() {
  return (
    <group position={[TABLE.x, 0, TABLE.z]}>
      <Baked>
        <Block
          at={[0, TABLE.top - 0.02, 0]}
          size={[TABLE.wide, 0.04, TABLE.long]}
          color={WOOD}
          scan="oak"
        />
        {LANTERNS.map((z) => (
          <group key={z} position={[0, TABLE.top, z]}>
            <Rod at={[0, 0.01, 0]} radius={0.05} height={0.02} color={STEEL} />
            <Rod
              at={[0, 0.07, 0]}
              radius={0.035}
              height={0.1}
              color="#ffdf9e"
              glow={1.6}
            />
            <Rod at={[0, 0.13, 0]} radius={0.05} height={0.02} color={STEEL} />
          </group>
        ))}
        {LEGS.map((end) => (
          <Block
            key={end}
            at={[0, TABLE.top / 2 - 0.02, end * (TABLE.long / 2 - 0.3)]}
            size={[TABLE.wide - 0.12, TABLE.top - 0.04, 0.05]}
            color={STEEL}
            rough={0.5}
          />
        ))}
        {LEGS.map((side) => (
          <group key={side} position={[side * BENCH.away, 0, 0]}>
            <Block
              at={[0, BENCH.top - 0.02, 0]}
              size={[BENCH.deep, 0.04, BENCH.long]}
              color={WOOD}
              scan="oak"
            />
            {LEGS.map((end) => (
              <Block
                key={end}
                at={[0, BENCH.top / 2 - 0.02, end * (BENCH.long / 2 - 0.3)]}
                size={[BENCH.deep - 0.06, BENCH.top - 0.04, 0.05]}
                color={STEEL}
                rough={0.5}
              />
            ))}
          </group>
        ))}
      </Baked>
    </group>
  )
}
