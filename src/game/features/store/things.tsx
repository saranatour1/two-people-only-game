import { useQuery } from 'convex/react'
import { api } from '../../../../convex/_generated/api'
import { isFood } from '../../../../convex/lib/kitchen'
import { SUPERMARKET } from '../../outdoors/places'
import { Held } from '../../world/items'
import { Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'
import { itemOf } from '../kitchen/items'
import { useHome } from '../../use-home'

const RED = '#ad0c13'
const SHOWN = 5

/** Red plastic with slots, and what you both put in it. */
export function Basket() {
  const household = useQuery(api.households.current, {})
  const state = useHome(
    'store',
    household ? { householdId: household._id } : 'skip',
  )
  const inside = (state?.basket ?? []).slice(-SHOWN)
  return (
    <group position={[0, -0.12, 0]}>
      <EmptyBasket />
      {inside.map((itemId, index) => (
        <group
          key={index}
          position={[
            -0.13 + (index % 3) * 0.13,
            0.04,
            index < 3 ? 0.05 : -0.07,
          ]}
          rotation={[0, index * 1.3, 0]}
          scale={0.5}
        >
          <Held itemId={isFood(itemId) ? itemOf(itemId) : itemId} />
        </group>
      ))}
    </group>
  )
}

export function EmptyBasket() {
  const plastic = { color: RED, rough: 0.45, round: 0.012 }
  return (
    <group>
      <Block at={[0, 0.02, 0]} size={[0.4, 0.03, 0.26]} {...plastic} />
      {[-1, 1].map((side) => (
        <group key={side}>
          {[0.06, 0.12, 0.19].map((y, row) => (
            <group key={y}>
              <Block
                at={[0, y, side * 0.14]}
                size={[0.43, row === 2 ? 0.045 : 0.025, 0.015]}
                {...plastic}
              />
              <Block
                at={[side * 0.215, y, 0]}
                size={[0.015, row === 2 ? 0.045 : 0.025, 0.28]}
                {...plastic}
              />
            </group>
          ))}
          {[-0.2, -0.1, 0, 0.1, 0.2].map((x) => (
            <Block
              key={x}
              at={[x, 0.11, side * 0.139]}
              size={[0.02, 0.18, 0.012]}
              {...plastic}
            />
          ))}
          <Rod
            at={[side * 0.215, 0.235, 0]}
            radius={0.011}
            height={0.2}
            rotation={[Math.PI / 2, 0, 0]}
            color="#25282a"
            sides={10}
          />
        </group>
      ))}
    </group>
  )
}

/** Paper, for the way home. */
export function PaperBag() {
  return (
    <group position={[0, -0.1, 0]}>
      <Block
        at={[0, 0.2, 0]}
        size={[0.3, 0.4, 0.17]}
        color="#b98d5a"
        rough={0.95}
        round={0.008}
      />
      <mesh position={[0, 0.2, 0.087]}>
        <planeGeometry args={[0.26, 0.065]} />
        <meshStandardMaterial
          map={sign(SUPERMARKET, '#ffffff', RED)}
          roughness={0.9}
        />
      </mesh>
      {/* Leeks, because every shopping bag has leeks. */}
      {[-0.07, -0.03, 0.02].map((x, index) => (
        <Rod
          key={x}
          at={[x, 0.43 + index * 0.02, 0.01]}
          radius={0.013}
          top={0.022}
          height={0.22}
          rotation={[0, 0, 0.12 - index * 0.13]}
          color={index % 2 ? '#8fae5a' : '#5f8a3c'}
          sides={10}
        />
      ))}
    </group>
  )
}
