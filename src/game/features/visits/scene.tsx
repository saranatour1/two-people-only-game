import { Suspense } from 'react'
import type { ComponentProps } from 'react'
import { DIAL } from '../../../../convex/lib/air'
import type { WindowIs } from '../../../../convex/lib/air'
import { Baked } from '../../world/baked'
import { Covers, Flat, TableLamp } from '../../world/flat'
import { OpenBox } from '../../world/items'
import { FLAT, TUB } from '../../world/levels'
import type { Block } from '../../world/levels'
import { Pet } from '../../world/pet'
import { petTraits } from '../../world/pet-body'
import type { Seat } from '../../world/seats'
import { Neighbours } from '../../world/stage'
import type { Neighbour } from '../../world/stage'
import Air from '../air/scene'
import type { ChairIs } from '../air/places'
import { Tub } from '../bath/tub'
import Hands from '../care/hands'
import Kitchen from '../kitchen/scene'
import { shelvesOf } from '../kitchen/view'
import { Thought } from './thought'

/** The guests in your own flat. */
export const Guests = ({ list }: { list: ReadonlyArray<Neighbour> }) => (
  <Neighbours list={list} />
)

/**
 * The flat of a neighbour, with everybody in it. It has the furniture that every
 * flat has, and of the rest only what a guest may see.
 */
export default function NeighboursFlat({
  boxes,
  hasBox,
  window,
  chair,
  kitchen,
  panIsOut,
  seats,
  people,
  pet,
  thinks,
  blocks,
}: {
  boxes: number
  /** The open one on the rug. */
  hasBox: boolean
  window: WindowIs
  chair: ChairIs
  kitchen: ComponentProps<typeof Kitchen>['kitchen']
  /** One of the hosts carries the dinner around. */
  panIsOut: boolean
  /** Those with somebody on them. */
  seats: ReadonlyArray<Seat>
  people: ReadonlyArray<Neighbour>
  /** Null while it is out. */
  pet: Omit<ComponentProps<typeof Pet>, 'people' | 'blocks'> | null
  thinks: ComponentProps<typeof Thought>['thinks']
  blocks: ReadonlyArray<Block>
}) {
  const size = hasBox && pet && petTraits(pet.look).box
  return (
    <>
      <Flat
        boxes={boxes}
        lovedToys={[]}
        parcels={[]}
        bowl="empty"
        sofaTaken={seats.some(({ group }) => group === 'sofa')}
      />
      <Suspense>
        <TableLamp />
        <Covers seats={seats} />
        <Air
          window={window}
          dial={DIAL.length / 2}
          steam={0}
          chair={chair}
          mine={false}
        />
        <group position={[TUB.x, 0, TUB.z]}>
          <Baked>
            <Tub />
          </Baked>
        </group>
        <Kitchen
          kitchen={kitchen}
          shelves={shelvesOf(kitchen, [])}
          panIsOut={panIsOut}
          platesAreOut={false}
          bowlIsDirty={false}
          bagWaits={false}
          partner={null}
          here
          looking={null}
        />
        {size && (
          <group
            position={[FLAT.floorBox.x, 0.03, FLAT.floorBox.z]}
            rotation={[0, FLAT.floorBox.turn, 0]}
            scale={size}
          >
            <OpenBox />
          </group>
        )}
      </Suspense>
      <Suspense>
        {pet && (
          <>
            <Pet {...pet} people={seats} blocks={blocks} />
            <Hands />
            <Thought thinks={thinks} />
          </>
        )}
      </Suspense>
      <Neighbours list={people} />
    </>
  )
}
