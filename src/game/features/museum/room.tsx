import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Floor, Game, Home } from '../../../../convex/lib/museum'
import { mover, walker } from '../../world/walker'
import { BoardGame } from './board'
import { Camera } from './close-up'
import type { View } from './close-up'
import type { Copied } from './dolls-house'
import { Ground } from './ground'
import { LAMPS, floorAt } from './places'
import { Top } from './top'
import { Upper } from './upper'

/** The whole house. All floors stay built, and only yours is drawn. */
export default function Museum({
  floor,
  museum,
  game,
  dolls,
  view,
  onClimb,
  onLeave,
  onBoard,
}: {
  floor: Floor
  museum: Home
  game: {
    colors: readonly [string, string]
    yours: number | null
    current: Game | undefined
    onShown: (step: string) => void
  }
  dolls: ReadonlyArray<Copied>
  view: View | null
  /** You are far enough up or down the stairs for the next floor. */
  onClimb: (floor: Floor, at: { x: number; z: number; turn: number }) => void
  onLeave: () => void
  /** You came to the board, or left it. */
  onBoard: (isThere: boolean) => void
}) {
  const climbed = useRef(floor)
  useFrame(() => {
    const next = floorAt(floor, walker.x, walker.z)
    if (next === floor) {
      climbed.current = floor
      return
    }
    if (climbed.current === next) return
    climbed.current = next
    // Doors stop whatever you are doing. Stairs let you walk and jump on.
    const going = { ...mover }
    onClimb(next, { x: walker.x, z: walker.z, turn: walker.turn })
    Object.assign(mover, going)
  })
  return (
    <>
      <Ground active={floor === 'museum'} toys={museum.toys} dolls={dolls} />
      <Upper active={floor === 'museum-up'} toys={museum.toys}>
        <BoardGame
          game={game.current}
          colors={game.colors}
          yours={game.yours}
          active={floor === 'museum-up'}
          onShown={game.onShown}
        />
      </Upper>
      <Top
        active={floor === 'museum-top'}
        chalk={museum.chalk}
        honoured={museum.honoured ?? false}
      />
      <ambientLight color="#ffe6c8" intensity={0.55} />
      {LAMPS[floor].map((at, index) => (
        <pointLight
          key={index}
          position={at}
          color="#ffdc9e"
          intensity={0.9}
          distance={1.3}
        />
      ))}
      <Camera
        floor={floor}
        view={view}
        plays={game.yours !== null && game.current?.winner === undefined}
        onLeave={onLeave}
        onBoard={onBoard}
      />
    </>
  )
}
