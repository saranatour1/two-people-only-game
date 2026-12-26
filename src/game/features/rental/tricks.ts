import type { Kind } from '../../../../convex/lib/rental'

export const TRICKS = {
  hop: { name: 'Hop', key: 'Space', seconds: 0.75, faster: 1.5, flies: 0.5 },
  spin: { name: 'Spin', key: 'KeyG', seconds: 1, faster: 2.5, flies: 0.85 },
  wheelie: { name: 'Wheelie', key: 'KeyF', seconds: 2.4, faster: 2.5 },
  hands: { name: 'Hands up', key: 'KeyH', seconds: 2.4, faster: 2.5 },
} satisfies Record<
  string,
  { name: string; key: string; seconds: number; faster: number; flies?: number }
>
export type TrickId = keyof typeof TRICKS
export const TRICK_IDS = Object.keys(TRICKS) as Array<TrickId>
export type TrickMove = `${Kind}+${TrickId}`

const ENDS_IN_S = 0.3
const TAKES_OFF_S = 0.08
const TOUCHES_DOWN_S = 0.1

export type Trick = { id: TrickId; count: number; time: number }

export type TrickPose = {
  up: number
  nose: number
  yaw: number
  hands: number
  crouch: number
}
const PLAIN: TrickPose = { up: 0, nose: 0, yaw: 0, hands: 0, crouch: 0 }

export const trickOf = (move: string | undefined): TrickId | null => {
  const id = move?.split('+')[1]
  return id !== undefined && Object.hasOwn(TRICKS, id) ? (id as TrickId) : null
}

export const flies = (id: TrickId) => 'flies' in TRICKS[id]

export const isOver = ({ id, time }: Trick) => time >= TRICKS[id].seconds

export function cutShort(trick: Trick) {
  if (flies(trick.id)) return
  const { seconds } = TRICKS[trick.id]
  const down = Math.min(trick.time, ENDS_IN_S)
  trick.time = Math.max(trick.time, seconds - down)
}

const smooth = (share: number) => {
  const part = Math.min(1, Math.max(0, share))
  return part * part * (3 - 2 * part)
}

export function poseOf(trick: Trick | null): TrickPose {
  if (!trick || isOver(trick)) return PLAIN
  const { id, time } = trick
  const { seconds } = TRICKS[id]
  const held = smooth(time / ENDS_IN_S) * smooth((seconds - time) / ENDS_IN_S)
  if (id === 'wheelie')
    return {
      ...PLAIN,
      nose: held * (0.62 + 0.05 * Math.sin(time * 9)),
      crouch: held * 0.3,
    }
  if (id === 'hands') return { ...PLAIN, hands: held }

  const air = seconds - TAKES_OFF_S - TOUCHES_DOWN_S
  const share = Math.min(1, Math.max(0, (time - TAKES_OFF_S) / air))
  const isDown = share === 0 || share === 1
  return {
    ...PLAIN,
    up: 4 * TRICKS[id].flies * share * (1 - share),
    nose: 0.28 * Math.sin(share * Math.PI * 2),
    yaw: id === 'spin' ? smooth(share) * Math.PI * 2 : 0,
    crouch: isDown ? 0.22 : 0.12,
  }
}
