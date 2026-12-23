/**
 * Everything a body can do besides standing and going somewhere. To add a move,
 * put its animation in `public/models/moves-*.glb` and a line in here.
 */
type Move = {
  /** The animation's name in `public/models/moves-a.glb` and `moves-b.glb`. */
  clip: string
  /** Goes on until the player does something else. */
  loops?: true
  /** Blends in and out in an instant, because the body is already moving. */
  quick?: true
}

export const MOVES = {
  jump: { clip: 'Jump', quick: true },
  roll: { clip: 'Roll', quick: true },
  hop: { clip: 'Hop', quick: true },
  wave: { clip: 'Wave' },
  cheer: { clip: 'Cheer' },
  clap: { clip: 'Clap', loops: true },
  laugh: { clip: 'Laugh', loops: true },
  dance: { clip: 'Dance', loops: true },
  groove: { clip: 'Groove', loops: true },
  shrug: { clip: 'Shrug' },
  no: { clip: 'No' },
  sulk: { clip: 'Sulk', loops: true },
  argue: { clip: 'Argue', loops: true },
  sad: { clip: 'Sad', loops: true },
  stretch: { clip: 'Stretch' },
  sit: { clip: 'Sit', loops: true },
  phone: { clip: 'Phone', loops: true },
} satisfies Record<string, Move>

export type MoveId = keyof typeof MOVES
/** `count` tells two waves in a row apart from one. */
export type Doing = { id: MoveId; count: number }

export const moveOf = (id: MoveId): Move => MOVES[id]
const isMove = (id: string): id is MoveId => Object.hasOwn(MOVES, id)

/** What the partner's browser is told, besides where you are. */
export type Signal = { id: string; count: number }
export const CROUCH = 'crouch'

/** Reads a signal. Moves this version does not know yet are left out. */
export const readSignal = (signal: Signal | null | undefined) => ({
  crouching: signal?.id === CROUCH,
  doing:
    signal && isMove(signal.id) ? { id: signal.id, count: signal.count } : null,
})
