import { useMutation } from 'convex/react'
import { lazy, useEffect, useState } from 'react'
import { api } from '../../../../convex/_generated/api'
import { TREATS } from '../../../../convex/lib/catalog'
import { closedNow } from '../../../../convex/lib/hours'
import { wareName, wareOf } from '../../../../convex/lib/store'
import { beside, inStore, parcelSpot } from '../../world/levels'
import type { Spot } from '../../world/spot'
import { handsFree } from '../feature'
import type { Additions, FeatureGame } from '../feature'
import { BasketIcon } from './icons'
import {
  BASKETS,
  ENTRANCE,
  EXIT,
  GROCERIES,
  OUTSIDE,
  SHELVES,
  TILL,
  TREAT_STAND,
} from './places'
import { useHome } from '../../use-home'
import { useClosing } from '../../use-closing'
import { useNow } from '../../use-now'
import { onDemand } from '../../ui/on-demand'

const BasketSheet = onDemand(async () => (await import('./sheets')).BasketSheet)
const LookSheet = onDemand(async () => (await import('./sheets')).LookSheet)

const Room = lazy(() => import('./room'))

export const BASKET = 'shopping-basket'
export const BAG = 'shopping-bag'

type View = { kind: 'look'; itemId: string } | { kind: 'basket' | 'till' }

export function useStore(game: FeatureGame | null): Additions | null {
  const state = useHome(
    'store',
    game ? { householdId: game.house._id } : 'skip',
  )
  const enter = useMutation(api.store.enter)
  const [view, setView] = useState<View>({ kind: 'basket' })
  const closed = closedNow('market', useNow())

  // Baskets stay in the store, whatever it was that took you out of there.
  const { place, carrying } = game ?? {}
  useEffect(() => {
    if (place !== 'store' && carrying === BASKET) game?.carry(null)
    // `game` is new with every drawing of the page.
  }, [place, carrying])

  // Whoever has something in the basket may still pay for it.
  useClosing(
    'market',
    place === 'store' && !game?.isOpen && state?.basket.length === 0,
    () => game?.go('town', beside(OUTSIDE, game.outfit)),
  )

  if (!game || !state || game.doing.state !== 'free') return null
  const { house, partner, outfit, go, carry, run } = game
  const { basket } = state
  const show = (next: View) => {
    setView(next)
    game.open()
  }

  if (place === 'town')
    return {
      spots: [
        {
          id: 'store-in',
          ...ENTRANCE,
          y: 2,
          reach: 3,
          label: closed ?? 'Go into the supermarket',
          off: closed !== null,
          run: () =>
            !closed &&
            void run(async () => {
              await enter()
              const taken =
                partner?.spot?.place === 'store' &&
                partner.spot.carrying === BASKET
              // One basket for both. Other things stay in your hands.
              if (handsFree(carrying) && !taken) carry(BASKET)
              go('store', inStore(outfit))
            }),
        },
      ],
    }

  if (place === 'flat' && carrying === BAG)
    return {
      spots: [
        {
          id: 'unpack',
          ...parcelSpot(1),
          y: 1.1,
          reach: 1.6,
          label: 'Put the shopping down',
          run: () => carry(null),
        },
      ],
    }

  if (place !== 'store') return null

  const spots: Array<Spot> = [
    ...[
      ...SHELVES.map((shelf) => ({ ...shelf, z: shelf.z + 0.75 })),
      ...GROCERIES,
      ...TREATS.map(({ id }) => ({
        id,
        x: TREAT_STAND.x + 0.75,
        z: TREAT_STAND.z,
        // Both stand at the same place, one above the other.
        group: 'treats',
        name: 'Schlabbini',
      })),
    ].map(({ id, x, z, ...shared }) => ({
      ...shared,
      id: `shelf-${id}`,
      x,
      z,
      y: 1.65,
      reach: 1,
      label: wareName(wareOf(id)!, house.species),
      run: () => show({ kind: 'look', itemId: id }),
    })),
    {
      id: 'till',
      ...TILL,
      y: 1.6,
      reach: 1.5,
      label: 'Checkout',
      run: () => show({ kind: 'till' }),
    },
    {
      id: 'store-out',
      ...EXIT,
      y: 1.9,
      reach: 1.2,
      label: 'Leave',
      run: () => {
        if (carrying === BASKET) carry(null)
        go('town', beside(OUTSIDE, outfit))
      },
    },
  ]
  if (!carrying && partner?.spot?.carrying !== BASKET)
    spots.push({
      id: 'basket',
      ...BASKETS,
      y: 1,
      label: 'Take a basket',
      run: () => carry(BASKET),
    })

  const ware = view.kind === 'look' ? wareOf(view.itemId) : null
  return {
    spots,
    scenes: { store: <Room species={house.species} /> },
    icon:
      basket.length > 0
        ? {
            label: 'Pay for your basket',
            detail: closed
              ? 'They are closing. Take it to the till.'
              : 'Take it to the till.',
            Icon: BasketIcon,
            leads: true,
            run: () => show({ kind: 'basket' }),
          }
        : null,
    sheet: !game.isOpen ? null : ware ? (
      <LookSheet
        ware={ware}
        house={house}
        basket={basket}
        onTake={game.run}
        onClose={game.close}
      />
    ) : (
      <BasketSheet
        house={house}
        basket={basket}
        atTill={view.kind === 'till'}
        onPaid={() => {
          if (!carrying || carrying === BASKET) carry(BAG)
          game.close()
        }}
        onClose={game.close}
      />
    ),
  }
}
