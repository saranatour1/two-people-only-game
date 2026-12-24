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

/** What someone is doing, and when it ends if that is known. */
export type State = { state: Doing; until: number | null }

export type Partner = {
  id: Id<'users'>
  name: string
  look: Look
  online: boolean
  doing: State
  /** Where they walk right now. Null while they are away or at work. */
  spot: {
    place: Place
    x: number
    z: number
    turn: number
    carrying: string | null
    gesture?: Signal
  } | null
  /** The same for every frame, without anything having to render for it. */
  now: () => Partner['spot']
}

/** The bags of bottles, by size. One is with you in the street without being asked. */
export const BOTTLE_BAGS = [
  'pfand-bag',
  'pfand-bag-big',
  'pfand-bag-huge',
] as const
export const isBottleBag = (itemId: string | null | undefined) =>
  BOTTLE_BAGS.some((id) => id === itemId)
/** Whether you could take something. The bottles never stand in the way. */
export const handsFree = (carrying: string | null | undefined) =>
  !carrying || isBottleBag(carrying)

/** What a feature gets to know about the game, and what it can do to it. */
export type FeatureGame = {
  me: Me
  house: House
  partner: Partner | null
  /** People from other flats, while they and you are in the same place outside. */
  neighbours: ReadonlyArray<Neighbour>
  /** What you are doing yourself. */
  doing: State
  /** Null until the server has answered. */
  petAt: PetPlace | null
  place: Place
  /** 0 for whoever moved in first. Keeps two players off the same spot. */
  outfit: 0 | 1
  carrying: string | null
  seat: Seat | null

  /** Calls the server, one call at a time, and shows its reason if it refuses. */
  run: Run
  /** You hear the door on the way, unless you go `silently`. */
  go: (
    place: Place,
    at: { x: number; z: number; turn: number },
    how?: 'silently',
  ) => void
  carry: (itemId: string | null) => void
  /** Sits or lies down on the nearest free seat of a group, if there is one. */
  sit: (group: string) => void
  getUp: () => void
  /** Holds a pose until you do something else. Null lets go of it. */
  pose: (id: MoveId | null) => void

  /** Whether your own sheet was asked for. Return it as `sheet` while it is. */
  isOpen: boolean
  open: () => void
  close: () => void
  openMap: () => void
}

export type Icon = ComponentType<{ className?: string }>

/** A picture to press on the phone, the computer or both. */
export type App = {
  id: string
  label: string
  Icon: Icon
  on: 'phone' | 'computer' | 'both'
  /** Where it goes on the phone. Among the things for every day without it. */
  group?: 'together' | 'paperwork' | 'you'
  /** How many new things wait in it. */
  count?: number
  run: () => void
}

/** A place on the town map. Pressing it takes you there, unless it has a `run`. */
export type MapPin = {
  id: string
  name: string
  /** What it is or what waits there, in a word or two. Only the list shows it. */
  detail?: string
  /** When it opens, while it is shut. The list shows it instead of `detail`. */
  opens?: string | null
  Icon?: Icon
  /** Listed with the offices instead of among the places to go. */
  office?: boolean
  x: number
  z: number
  /** Height of the label above the street. */
  y?: number
  /** Its name waits at the edge of the picture while it is outside. */
  stays?: boolean
  /** Comes first in the list and stands out, for a place to go to now. */
  strong?: boolean
  run?: () => void
}

/** Something to do, or to know about, in the list under the pet. */
export type FeatureIcon = {
  label: string
  /** What the next step is, or where. */
  detail?: string
  Icon: Icon
  /** Left out where only walking there helps. */
  run?: () => void
  /** Goes before the others, in red. */
  urgent?: boolean
  /** You are in the middle of it, or somebody waits. Goes before the next goal. */
  leads?: boolean
}

/** What the bar at the bottom says about something in your hands or your bag. */
export type InHand = {
  name: string
  /** What it is for: what to do with it, or where to take it. */
  hint?: string
  Icon?: Icon
}

/** A button and a key to call the pet with. */
export type Beckoning = { name: string; label: string; run: () => void }

/** What a feature adds to the game right now. All of it is optional. */
export type Additions = {
  /**
   * Something of yours is under way here, such as money that you are owed. It
   * keeps a feature going that is parked. See convex/lib/parked.ts.
   */
  pending?: boolean
  /** Things to press E on, in the place you are. */
  spots?: ReadonlyArray<Spot>
  /** Only your own spots count for now, because you sit in a car. */
  alone?: boolean
  /** 3D objects for each place. Load them with `lazy`, from `scene.tsx`. */
  scenes?: Partial<Record<Place, ReactNode>>
  /** Where nobody can walk because of them. */
  blocks?: Partial<Record<Place, ReadonlyArray<Block>>>
  pins?: ReadonlyArray<MapPin>
  apps?: ReadonlyArray<App>
  /** Only while something is happening. All but the next step are folded away. */
  icon?: FeatureIcon | null
  /** What your partner feels about you, under their name. */
  mood?: { text: string; run: () => void } | null
  /**
   * More about what you hold than its item can say by itself, or something in
   * your bag while your hands are free.
   */
  inHand?: (InHand & { inBag?: boolean; run?: () => void }) | null
  /** A choice at the bottom, instead of the bar about your hands. */
  panel?: ReactNode
  /** Something that cannot wait, such as a call, above the phone. */
  call?: ReactNode
  /** A dialog or anything else that covers the game. Nobody walks while it shows. */
  sheet?: ReactNode
  /**
   * You look at the town from inside your flat. The town fills the screen, with
   * this over it, and nobody walks. A scene in the town has the camera.
   */
  lookout?: ReactNode
  /** One short line at the top, for as long as you return it. */
  notice?: string | null
  /** Picks up the phone instead of opening it, while it rings. */
  onPhone?: (() => void) | null
  /** Calls the pet, while it can hear you. */
  beckon?: Beckoning | null
}

/** Something in somebody's arms, and what the bar at the bottom says about it. */
export type Carried = Partial<InHand> & {
  /** What Q does with it. Null for what you cannot let go of. */
  putBack?: string | null
  /** How far apart the hands are, in metres. */
  width: number
  /**
   * For what is too big for that and stands on the floor instead. Where the
   * right hand goes: how far to the side, up and ahead, in metres.
   */
  beside?: { side: number; y: number; z: number }
  Body: ComponentType
}

export type Feature = {
  /**
   * A React hook that runs with every drawing of the page. `game` is null while
   * you have no flat, so skip your queries then: `useQuery(..., game ? {} : 'skip')`.
   * What the flat has stored comes from `useHome`, which costs no query of its own.
   */
  use?: (game: FeatureGame | null) => Additions | null
  /**
   * Things to carry that the shop does not sell, for both browsers to draw. Load
   * a `Body` with `lazy`, like scenes. Lying down, work and jail empty your hands.
   */
  items?: Record<string, Carried>
  /**
   * The same for things that are put together while you play, such as an armful.
   * Gives the same `Body` every time for the same id, and null for any other id.
   */
  madeItem?: (itemId: string) => Carried | null
  /** More places to sit or lie down, for both browsers to know. */
  seats?: ReadonlyArray<Seat>
}
