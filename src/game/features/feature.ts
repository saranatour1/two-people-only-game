import type { ComponentType, ReactNode } from 'react'
import type { Id } from '../../../convex/_generated/dataModel'
import type { Doing } from '../../../convex/lib/doing'
import type { Look } from '../../../convex/lib/look'
import type { PetPlace } from '../../../convex/lib/pet'
import type { House, Me } from '../types'
import type { Run } from '../use-action'
import type { Block, Place } from '../world/levels'
import type { Seat } from '../world/seats'
import type { Spot } from '../world/spot'
import type { Neighbour } from '../world/stage'
import type { MoveId, Signal } from './moves/moves'

export type State = { state: Doing; until: number | null }

export type Partner = {
  id: Id<'users'>
  name: string
  look: Look
  online: boolean
  doing: State
  place: Place | null
  spot: {
    place: Place
    x: number
    z: number
    turn: number
    carrying: string | null
    gesture?: Signal
  } | null
  now: () => Partner['spot']
}

export const BOTTLE_BAGS = [
  'pfand-bag',
  'pfand-bag-big',
  'pfand-bag-huge',
] as const
export const isBottleBag = (itemId: string | null | undefined) =>
  BOTTLE_BAGS.some((id) => id === itemId)
export const handsFree = (carrying: string | null | undefined) =>
  !carrying || isBottleBag(carrying)

export type FeatureGame = {
  me: Me
  house: House
  partner: Partner | null
  neighbours: ReadonlyArray<Neighbour>
  doing: State
  petAt: PetPlace | null
  place: Place
  outfit: 0 | 1
  carrying: string | null
  seat: Seat | null

  run: Run
  go: (
    place: Place,
    at: { x: number; z: number; turn: number },
    how?: 'silently',
  ) => void
  carry: (itemId: string | null) => void
  sit: (group: string) => void
  getUp: () => void
  pose: (id: MoveId | null) => void

  isOpen: boolean
  open: () => void
  close: () => void
  openMap: () => void
}

export type Icon = ComponentType<{ className?: string }>

export type App = {
  id: string
  label: string
  Icon: Icon
  on: 'phone' | 'computer' | 'both'
  group?: 'together' | 'paperwork' | 'you'
  count?: number
  run: () => void
}

export type MapPin = {
  id: string
  name: string
  detail?: string
  opens?: string | null
  Icon?: Icon
  office?: boolean
  x: number
  z: number
  y?: number
  stays?: boolean
  strong?: boolean
  run?: () => void
}

export type FeatureIcon = {
  label: string
  detail?: string
  Icon: Icon
  run?: () => void
  urgent?: boolean
  leads?: boolean
}

export type InHand = {
  name: string
  hint?: string
  Icon?: Icon
}

export type Meter = { label: string; Icon: Icon; time: string; price: string }

export type TrickButton = {
  id: string
  label: string
  isAlwaysShown?: boolean
} & ({ run: () => void } | { hold: (isDown: boolean) => void })

export type Work = {
  label: string
  now: number
  of: number
  stop: () => void
}

export type Beckoning = { name: string; label: string; run: () => void }

export type Additions = {
  pending?: boolean
  spots?: ReadonlyArray<Spot>
  alone?: boolean
  scenes?: Partial<Record<Place, ReactNode>>
  blocks?: Partial<Record<Place, ReadonlyArray<Block>>>
  pins?: ReadonlyArray<MapPin>
  apps?: ReadonlyArray<App>
  icon?: FeatureIcon | null
  mood?: { text: string; run: () => void } | null
  inHand?: (InHand & { inBag?: boolean; run?: () => void }) | null
  meter?: Meter | null
  dash?: ReactNode
  tricks?: ReadonlyArray<TrickButton> | null
  work?: Work | null
  panel?: ReactNode
  call?: ReactNode
  sheet?: ReactNode
  lookout?: ReactNode
  notice?: string | null
  onPhone?: (() => void) | null
  beckon?: Beckoning | null
  chat?: {
    panel: ReactNode
    isOpen: boolean
    unread: number
    write: () => void
    swap: () => void
  } | null
  strangersMessage?: (() => void) | null
}

export type Carried = Partial<InHand> & {
  putBack?: string | null
  width: number
  beside?: { side: number; y: number; z: number }
  Body: ComponentType
}

export type Feature = {
  use?: (game: FeatureGame | null) => Additions | null
  items?: Record<string, Carried>
  madeItem?: (itemId: string) => Carried | null
  seats?: ReadonlyArray<Seat>
}
