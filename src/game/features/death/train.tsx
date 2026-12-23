import { Block } from '../../world/parts'

const CAR = 26

/** Half of a local train, along x, with its nose at the origin or its tail. */
export const Car = ({ last = false }: { last?: boolean }) => (
  <group position={[-CAR / 2, 0, 0]} rotation={[0, last ? Math.PI : 0, 0]}>
    <Block at={[0, 1.05, 0]} size={[25.6, 1.1, 2.8]} color="#1f3f86" />
    <Block at={[-0.6, 2.4, 0]} size={[24.4, 1.8, 2.8]} color="#eceeef" />
    <Block at={[-0.8, 3.4, 0]} size={[23.6, 0.3, 2.4]} color="#4b4f53" />
    <Block at={[0, 0.5, 0]} size={[21, 0.5, 2.3]} color="#26282a" />
    <Block
      at={[11.6, 2.35, 0]}
      size={[0.12, 1.3, 2.3]}
      color="#14191d"
      rough={0.15}
    />
    {[-1.41, 1.41].map((side) => (
      <group key={side}>
        <Block
          at={[-0.6, 2.5, side]}
          size={[23, 1, 0.03]}
          color="#14191d"
          rough={0.15}
        />
        {[-6.4, 5.4].map((x) => (
          <Block
            key={x}
            at={[x, 1.95, side * 1.01]}
            size={[2.4, 2.5, 0.03]}
            color="#f0c419"
          />
        ))}
        <Block
          at={[12.8, 1.15, side * 0.62]}
          size={[0.06, 0.18, 0.3]}
          color="#fff6dc"
          glow={2}
        />
      </group>
    ))}
  </group>
)
