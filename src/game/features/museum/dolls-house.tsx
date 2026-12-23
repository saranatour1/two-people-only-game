import { Suspense } from 'react'
import type { Look } from '../../../../convex/lib/look'
import { Baked } from '../../world/baked'
import { Block, Rod } from '../../world/parts'
import { Person } from '../../world/person'
import { Stock } from '../store/stock'
import type { Ware } from '../store/stock'
import type { Doing } from '../moves/moves'
import { HALL } from './places'
import { BRASS, DARK, Sign } from './shell'

/**
 * Dingley Hall, the museum's pride: three metres wide, two metres high, with
 * fifteen rooms. In the real one nobody looks like you.
 */
const PLINTH = 0.3
const WIDE = 0.57
const TALL = 0.44
const DEEP = 0.66
const COLUMNS = [-2, -1, 0, 1, 2]

type Piece = readonly [
  shape: Ware['shape'],
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  color: string,
]
const GOLD = '#d8b04c'
const WOOD = '#7a4b2c'
const WHITE = '#f6f1e6'

const bed = (cover: string, x = -0.12): Array<Piece> => [
  ['box', x, 0, -0.1, 0.2, 0.06, 0.34, WOOD],
  ['box', x, 0.06, -0.06, 0.19, 0.03, 0.28, cover],
  ['box', x, 0.06, -0.23, 0.15, 0.04, 0.07, WHITE],
  ['box', x, 0, -0.285, 0.21, 0.19, 0.02, WOOD],
]
const table = (x: number, z: number, width = 0.2): Array<Piece> => [
  ['box', x, 0.1, z, width, 0.014, 0.14, WOOD],
  ['jar', x, 0, z, 0.03, 0.1, 0.03, WOOD],
]
const chair = (x: number, z: number, color: string): Array<Piece> => [
  ['box', x, 0, z, 0.07, 0.06, 0.07, color],
  ['box', x, 0.06, z - 0.03, 0.07, 0.08, 0.012, color],
]
const lamp = (x: number, z: number): Array<Piece> => [
  ['jar', x, 0, z, 0.012, 0.17, 0.012, GOLD],
  ['jar', x, 0.16, z, 0.07, 0.05, 0.07, '#fff0c0'],
]
const picture = (x: number, y: number, color: string): Array<Piece> => [
  ['box', x, y, -0.318, 0.13, 0.1, 0.012, GOLD],
  ['box', x, y + 0.012, -0.31, 0.105, 0.076, 0.01, color],
]
const books = (x: number): Array<Piece> => [
  ['box', x, 0, -0.27, 0.2, 0.34, 0.07, WOOD],
  ...[0.04, 0.14, 0.24].flatMap((y) =>
    [0, 1, 2, 3, 4, 5].map((index): Piece => [
      'box',
      x - 0.075 + index * 0.03,
      y,
      -0.235,
      0.024,
      0.06 + ((index * 3) % 4) * 0.007,
      0.02,
      ['#a33b32', '#2f5d7c', '#c79a3b', '#4d7a4a'][(index * 7 + y * 100) % 4 | 0],
    ]),
  ),
]

type Room = { wall: string; floor: string; things: ReadonlyArray<Piece> }
/** From the cellar up, and from left to right. */
const ROOMS: ReadonlyArray<Room> = [
  // A kitchen with more copper than food.
  {
    wall: '#dfe7dc',
    floor: '#a9a394',
    things: [
      ['box', -0.15, 0, -0.22, 0.2, 0.15, 0.14, '#2f3335'],
      ['jar', -0.18, 0.15, -0.22, 0.06, 0.05, 0.06, '#c0703a'],
      ['jar', -0.1, 0.15, -0.2, 0.05, 0.03, 0.05, '#c0703a'],
      ['box', -0.15, 0.15, -0.28, 0.05, 0.29, 0.05, '#2f3335'],
      ...table(0.1, 0.02),
      ['ball', 0.07, 0.114, 0.02, 0.04, 0.04, 0.04, '#b8402f'],
      ['ball', 0.12, 0.114, 0.0, 0.05, 0.03, 0.04, '#e2ae3c'],
      ...[0, 1, 2, 3].map((index): Piece => [
        'jar',
        0.02 + index * 0.06,
        0.26,
        -0.29,
        0.045,
        0.045 - index * 0.006,
        0.045,
        '#c0703a',
      ]),
      ['box', 0.11, 0.245, -0.29, 0.28, 0.012, 0.06, WOOD],
    ],
  },
  // The dining room, laid for people who never come.
  {
    wall: '#8c3b36',
    floor: '#8a5a38',
    things: [
      ...table(0, 0, 0.36),
      ...[-0.13, 0, 0.13].flatMap((x): Array<Piece> => [
        ...chair(x, -0.13, '#3f2c20'),
        ['jar', x, 0.114, 0, 0.045, 0.005, 0.045, WHITE],
      ]),
      ['jar', -0.06, 0.114, -0.01, 0.01, 0.06, 0.01, WHITE],
      ['jar', 0.06, 0.114, -0.01, 0.01, 0.06, 0.01, WHITE],
      ...picture(-0.13, 0.22, '#3f5d4a'),
      ...picture(0.13, 0.22, '#7d6a4a'),
    ],
  },
  // This one. The sofa, the shelf, the bowl by the wall.
  {
    wall: '#e9e1cf',
    floor: '#b98f62',
    things: [
      ['box', 0.0, 0, -0.24, 0.3, 0.07, 0.12, '#5f7f86'],
      ['box', 0.0, 0.07, -0.285, 0.3, 0.08, 0.035, '#5f7f86'],
      ['box', -0.16, 0, -0.24, 0.03, 0.1, 0.12, '#54727a'],
      ['box', 0.16, 0, -0.24, 0.03, 0.1, 0.12, '#54727a'],
      ['box', 0, 0, 0.02, 0.4, 0.004, 0.26, '#d9cdb5'],
      ['jar', 0.23, 0, 0.18, 0.05, 0.015, 0.05, '#d0654a'],
      ['box', -0.22, 0, 0.17, 0.08, 0.06, 0.07, '#c39a62'],
      ...picture(-0.12, 0.24, '#4d7a8a'),
      ...picture(0.12, 0.24, '#c98a4a'),
    ],
  },
  // The library, with a ladder to the good ones.
  {
    wall: '#3f5d4a',
    floor: '#6f4a30',
    things: [
      ...books(-0.13),
      ...books(0.1),
      ...chair(0.12, 0.08, '#8c3b36'),
      ...table(-0.05, 0.1, 0.12),
      ...lamp(-0.05, 0.13),
    ],
  },
  // The wash house. One sock is missing.
  {
    wall: '#c9d6da',
    floor: '#8f8d84',
    things: [
      ['jar', -0.12, 0, -0.1, 0.17, 0.12, 0.17, '#a5a9a8'],
      ['jar', -0.12, 0.11, -0.1, 0.15, 0.015, 0.15, '#e8f2f4'],
      ['box', 0.03, 0.33, -0.05, 0.5, 0.006, 0.006, '#6f6a5e'],
      ...['#d6574a', WHITE, '#5b8bcb', '#e2ae3c'].map((color, index): Piece => [
        'box',
        -0.12 + index * 0.1,
        0.24,
        -0.05,
        0.06,
        0.09,
        0.008,
        color,
      ]),
    ],
  },
  // A drawing room with a piano nobody can play.
  {
    wall: '#5b7f9b',
    floor: '#9a6a42',
    things: [
      ['box', -0.12, 0, -0.24, 0.24, 0.2, 0.09, '#241d1a'],
      ['box', -0.12, 0.1, -0.18, 0.22, 0.014, 0.05, WHITE],
      ['jar', -0.12, 0, -0.05, 0.07, 0.07, 0.07, '#8c3b36'],
      ...chair(0.14, 0.02, '#c79a3b'),
      ...lamp(0.2, -0.22),
      ...picture(0.13, 0.22, '#c9b98a'),
    ],
  },
  // The ballroom.
  {
    wall: '#e6cf9c',
    floor: '#d9c08e',
    things: [
      ['jar', 0, 0.3, 0, 0.16, 0.015, 0.16, GOLD],
      ['jar', 0, 0.31, 0, 0.01, 0.13, 0.01, GOLD],
      ...[0, 1, 2, 3, 4, 5].map((index): Piece => [
        'ball',
        Math.cos(index * 1.05) * 0.07,
        0.31,
        Math.sin(index * 1.05) * 0.07,
        0.022,
        0.034,
        0.022,
        '#fff6d8',
      ]),
      ...chair(-0.21, -0.2, '#a33b32'),
      ...chair(0.21, -0.2, '#a33b32'),
      ['box', 0, 0.08, -0.315, 0.17, 0.27, 0.012, GOLD],
      ['box', 0, 0.095, -0.308, 0.145, 0.24, 0.012, '#dceef0'],
    ],
  },
  // The hall, with a clock that is right twice a day.
  {
    wall: '#7f9a6c',
    floor: '#5c4630',
    things: [
      ['box', -0.17, 0, -0.26, 0.08, 0.32, 0.07, WOOD],
      ['jar', -0.17, 0.24, -0.222, 0.05, 0.05, 0.008, WHITE],
      ...[0, 1, 2, 3, 4, 5, 6].map((index): Piece => [
        'box',
        0.0 + index * 0.038,
        0,
        -0.22,
        0.04,
        0.05 + index * 0.05,
        0.14,
        WOOD,
      ]),
    ],
  },
  // A bathroom.
  {
    wall: '#a9d0cf',
    floor: '#e6e6e0',
    things: [
      ['box', -0.08, 0.02, -0.16, 0.28, 0.1, 0.14, WHITE],
      ['box', -0.08, 0.115, -0.16, 0.24, 0.01, 0.1, '#8fc9d6'],
      ['ball', -0.02, 0.12, -0.16, 0.035, 0.03, 0.03, '#f4c93c'],
      ['jar', 0.19, 0, -0.2, 0.06, 0.08, 0.06, WHITE],
      ['box', 0.19, 0.08, -0.25, 0.08, 0.09, 0.03, WHITE],
    ],
  },
  // The study. All of it is unanswered mail.
  {
    wall: '#6b4a5c',
    floor: '#7d5434',
    things: [
      ['box', 0, 0, -0.1, 0.28, 0.12, 0.13, WOOD],
      ...[0, 1, 2, 3].map((index): Piece => [
        'box',
        -0.08 + index * 0.055,
        0.12,
        -0.1,
        0.045,
        0.02 + ((index * 5) % 4) * 0.018,
        0.06,
        WHITE,
      ]),
      ...chair(0, -0.22, '#3f2c20'),
      ...picture(0, 0.24, '#8d9a6a'),
    ],
  },
  // Four bedrooms and a nursery under the roof.
  {
    wall: '#e3b7b0',
    floor: '#b98f62',
    things: [...bed('#b8402f'), ...lamp(0.16, -0.24)],
  },
  {
    wall: '#b9c7a2',
    floor: '#a67b50',
    things: [...bed('#4d7a4a', 0.1), ...books(-0.15)],
  },
  {
    wall: '#f0dfae',
    floor: '#b98f62',
    things: [
      ['box', -0.13, 0.03, -0.18, 0.13, 0.07, 0.18, WHITE],
      ['box', -0.13, 0.1, -0.15, 0.11, 0.015, 0.12, '#f2a3bd'],
      ['ball', 0.05, 0, 0.05, 0.07, 0.07, 0.07, '#5b8bcb'],
      ['box', 0.15, 0, -0.1, 0.05, 0.05, 0.05, '#e2ae3c'],
      ['box', 0.15, 0.05, -0.1, 0.045, 0.045, 0.045, '#b8402f'],
      ['box', 0.15, 0.095, -0.1, 0.04, 0.04, 0.04, '#548f62'],
      // A doll's house inside the doll's house. Better not think about it.
      ['box', 0.02, 0, -0.25, 0.13, 0.12, 0.06, '#f6f1e6'],
      ['box', 0.02, 0.12, -0.25, 0.1, 0.03, 0.05, '#7d4a3a'],
      ['box', -0.01, 0.02, -0.218, 0.03, 0.03, 0.004, '#8c3b36'],
      ['box', 0.05, 0.02, -0.218, 0.03, 0.03, 0.004, '#5b7f9b'],
      ['box', -0.01, 0.07, -0.218, 0.03, 0.03, 0.004, '#e2ae3c'],
      ['box', 0.05, 0.07, -0.218, 0.03, 0.03, 0.004, '#548f62'],
    ],
  },
  {
    wall: '#a9b6d6',
    floor: '#a67b50',
    things: [...bed('#3b4c74'), ...chair(0.15, -0.05, '#c79a3b')],
  },
  {
    wall: '#cdb3d6',
    floor: '#b98f62',
    things: [...bed('#8a63ab', 0.12), ...lamp(-0.16, -0.24)],
  },
]
/** Whose room looks a lot like yours. */
const YOURS = 2

const floorOf = (row: number) => PLINTH + 0.03 + row * (TALL + 0.03)
const middleOf = (column: number) => COLUMNS[column] * (WIDE + 0.025)

const WARES: ReadonlyArray<Ware> = ROOMS.flatMap(({ things }, index) =>
  things.map(([shape, x, y, z, width, height, depth, color]) => ({
    shape,
    at: [
      middleOf(index % 5) + x,
      floorOf(Math.floor(index / 5)) + y,
      z,
    ] satisfies Ware['at'],
    size: [width, height, depth] satisfies Ware['size'],
    color,
  })),
)

const ROOF = floorOf(3)
const FULL = 5 * (WIDE + 0.025) + 0.03
/** How far the front of the house is from its middle. */
const FRONT = 0.36
/** How much smaller the dolls are than who they look like. */
const DOLL = 0.235

export type Copied = {
  look: Look
  /** What they are doing right now, somewhere in the museum. */
  doing: () => Doing | null
}

/** Where to stand the camera to see all of it, and where it looks. */
export const HALL_VIEW = {
  eye: [HALL.x - 0.25, 1.3, HALL.z + 3.6],
  look: [HALL.x, 1.02, HALL.z],
} as const

export function DollsHouse({ dolls }: { dolls: ReadonlyArray<Copied> }) {
  return (
    <group position={[HALL.x, 0, HALL.z]}>
      <Baked>
        <Block
          at={[0, PLINTH / 2, 0.05]}
          size={[FULL + 0.3, PLINTH, 0.95]}
          color={DARK}
          scan="oak"
        />
        <Sign
          text="Dingley Hall"
          at={[0, PLINTH / 2, 0.53]}
          width={0.8}
          ink="#f3ead4"
          paper="#3a2c22"
        />
        <Block
          at={[0, (ROOF + PLINTH) / 2, -FRONT + 0.005]}
          size={[FULL, ROOF - PLINTH, 0.03]}
          color="#efe3c8"
          round={0.004}
        />
        {ROOMS.map(({ wall, floor }, index) => {
          const x = middleOf(index % 5)
          const y = floorOf(Math.floor(index / 5))
          return (
            <group key={index}>
              <Block
                at={[x, y + TALL / 2, -0.325]}
                size={[WIDE, TALL, 0.01]}
                color={wall}
                rough={0.9}
                round={0.002}
              />
              <Block
                at={[x, y - 0.01, 0]}
                size={[WIDE, 0.02, DEEP]}
                color={floor}
                round={0.002}
              />
              {/* A dado in the colour of the walls, only deeper. */}
              <Block
                at={[x, y + 0.02, -0.315]}
                size={[WIDE, 0.04, 0.012]}
                color="#fbf5e6"
                round={0.002}
              />
            </group>
          )
        })}
        {[0, 1, 2, 3].map((row) => (
          <Block
            key={row}
            at={[0, floorOf(row) - 0.025, 0.01]}
            size={[FULL, 0.03, DEEP + 0.03]}
            color="#f3e9d2"
            round={0.004}
          />
        ))}
        {[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((wall) => (
          <Block
            key={wall}
            at={[wall * (WIDE + 0.025), (ROOF + PLINTH) / 2, 0.01]}
            size={[0.026, ROOF - PLINTH, DEEP + 0.03]}
            color="#f3e9d2"
            round={0.004}
          />
        ))}
        {/* A stepped gable in the middle, chimneys at the ends. */}
        {[1.4, 1, 0.6].map((width, step) => (
          <Block
            key={width}
            at={[0, ROOF + 0.05 + step * 0.1, 0.28]}
            size={[width, 0.12, 0.06]}
            color="#e9dcc0"
            round={0.006}
          />
        ))}
        <Block
          at={[0, ROOF + 0.09, -0.02]}
          size={[FULL + 0.08, 0.16, DEEP - 0.06]}
          color="#6b4238"
          round={0.05}
        />
        {[-1.28, 1.28].flatMap((x) =>
          [-0.07, 0.07].map((side) => (
            <Rod
              key={`${x}${side}`}
              at={[x + side, ROOF + 0.24, -0.06]}
              radius={0.04}
              height={0.24}
              color="#a4583f"
              sides={10}
            />
          )),
        )}
        {/* Do not touch. Everybody does. */}
        {[-1.55, 0, 1.55].map((x) => (
          <group key={x} position={[x, 0, 0.86]}>
            <Rod at={[0, 0.3, 0]} radius={0.022} height={0.6} color={BRASS} metal={0.7} rough={0.35} sides={12} />
            <Rod at={[0, 0.015, 0]} radius={0.1} height={0.03} color={BRASS} metal={0.7} rough={0.35} />
          </group>
        ))}
        <Rope from={-1.55} to={0} />
        <Rope from={0} to={1.55} />
      </Baked>
      <Stock wares={WARES} />
      {/* Candlelight on every floor. */}
      {[0, 1, 2].map((row) => (
        <pointLight
          key={row}
          position={[row % 2 ? 0.6 : -0.6, floorOf(row) + 0.36, 0.5]}
          color="#ffdc9e"
          intensity={0.7}
          distance={2.2}
        />
      ))}
      <Suspense>
        {dolls.map(({ look, doing }, index) => (
          <group
            key={index}
            position={[
              middleOf(YOURS) + (index ? 0.13 : -0.13),
              floorOf(0),
              0.1,
            ]}
            scale={DOLL}
          >
            <Person
              look={look}
              carrying={null}
              motion={() => ({
                x: 0,
                z: 0,
                turn: index ? -0.25 : 0.25,
                speed: 0,
                crouching: false,
                doing: doing(),
              })}
            />
          </group>
        ))}
      </Suspense>
    </group>
  )
}

/** Hangs a little between two posts. */
function Rope({ from, to }: { from: number; to: number }) {
  const parts = 9
  const point = (index: number) => {
    const along = index / parts
    return [
      from + (to - from) * along,
      0.56 - Math.sin(along * Math.PI) * 0.17,
    ] as const
  }
  return Array.from({ length: parts }, (_, index) => {
    const [x0, y0] = point(index)
    const [x1, y1] = point(index + 1)
    return (
      <Rod
        key={index}
        at={[(x0 + x1) / 2, (y0 + y1) / 2, 0.86]}
        radius={0.018}
        height={Math.hypot(x1 - x0, y1 - y0) + 0.012}
        rotation={[0, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2]}
        color="#8c2f2a"
        rough={0.95}
        sides={8}
      />
    )
  })
}
