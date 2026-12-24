import { Block, Floor, Rod } from '../../world/parts'

/** Five marks make a bundle, and this many bundles fit in a row. */
const BUNDLES_PER_ROW = 6

/** The visitors' side of the bars, and what you left on the wall. */
export default function CellScene({ marks }: { marks: number }) {
  return (
    <group>
      <Floor at={[0, 0, 2.85]} size={[4.8, 1.9]} scan="stone" color="#8f9a94" />
      <Block at={[0, -0.23, 2.9]} size={[4.96, 0.24, 1.8]} color="#6f6d64" />
      {/* Stand behind it. Nobody does. */}
      <Block
        at={[0, 0.004, 2.25]}
        size={[4.8, 0.008, 0.07]}
        color="#d9b23a"
        round={0.002}
      />
      <group position={[-1.5, 0, 3.35]}>
        <Block
          at={[0, 0.45, 0]}
          size={[1.2, 0.05, 0.36]}
          color="#7a5c3e"
          scan="oak"
        />
        {[-0.5, 0.5].map((x) => (
          <Rod
            key={x}
            at={[x, 0.21, 0]}
            radius={0.025}
            height={0.43}
            color="#3c4245"
            metal={0.6}
          />
        ))}
      </group>
      {Array.from({ length: marks }, (_, index) => {
        const bundle = Math.floor(index / 5)
        const inBundle = index % 5
        const row = Math.floor(bundle / BUNDLES_PER_ROW)
        const z = 0.5 - (bundle % BUNDLES_PER_ROW) * 0.3
        const y = 1.52 + row * 0.22
        return inBundle < 4 ? (
          <Block
            key={index}
            at={[-2.388, y, z - inBundle * 0.05]}
            size={[0.006, 0.14, 0.014]}
            color="#6a6659"
            round={0.001}
          />
        ) : (
          <Block
            key={index}
            at={[-2.387, y, z - 0.075]}
            size={[0.006, 0.24, 0.014]}
            tilt={1.1}
            color="#6a6659"
            round={0.001}
          />
        )
      })}
    </group>
  )
}
