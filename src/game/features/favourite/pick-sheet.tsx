import { cn } from 'cn'
import type { Id } from '../../../../convex/_generated/dataModel'
import { findArrival } from '../../../../convex/lib/arrivals'
import { pointsFor, whyText, wishesOf } from '../../../../convex/lib/favourite'
import type { Deed, Pick } from '../../../../convex/lib/favourite'
import {
  BowlIcon,
  BoxIcon,
  CheckIcon,
  CrossIcon,
  HandIcon,
  HeartIcon,
  HomeIcon,
  PinIcon,
  PlayIcon,
  RunIcon,
  TreeIcon,
} from '../../ui/icons'
import { Sheet } from '../../ui/sheet'
import type { FeatureGame, Icon } from '../feature'
import { StormIcon } from '../anger/icons'
import { ShowerIcon } from '../bath/icons'
import { ThreadIcon } from '../thread/icons'
import { TubeIcon } from '../treats/icons'
import { PawIcon } from '../walkies/icons'
import { formatCount } from '~/lib/format'

const PICTURES: Record<Exclude<Deed, 'wish'>, { means: string; Icon: Icon }> = {
  loved: { means: 'Served what it loves', Icon: HeartIcon },
  ate: { means: 'Fed it', Icon: BowlIcon },
  played: { means: 'Brought the right toy', Icon: PlayIcon },
  box: { means: 'Gave it a box', Icon: BoxIcon },
  chased: { means: 'Pulled the thread for it', Icon: ThreadIcon },
  walked: { means: 'Took it for a walk', Icon: TreeIcon },
  found: { means: 'Found it when it was gone', Icon: PinIcon },
  stroked: { means: 'Stroked it where it likes it', Icon: HandIcon },
  licked: { means: 'Held the cream tube', Icon: TubeIcon },
  paw: { means: 'Got its paw', Icon: PawIcon },
  chore: { means: 'Did a chore', Icon: HomeIcon },
  refused: { means: 'Served something awful', Icon: BowlIcon },
  hated: { means: 'Touched it in the wrong place', Icon: HandIcon },
  enough: { means: 'Did not stop stroking', Icon: HandIcon },
  bathed: { means: 'Gave it a bath', Icon: ShowerIcon },
  gotUp: { means: 'Got up with it on the lap', Icon: RunIcon },
  scolded: { means: 'Shouted at it', Icon: StormIcon },
}

export function PickSheet({
  game: { me, house },
  pick,
  wins,
  onClose,
}: {
  game: FeatureGame
  pick: Pick
  wins: Record<Id<'users'>, number>
  onClose: () => void
}) {
  const players = house.players.map(({ _id, name }) => ({
    id: _id,
    name: _id === me._id ? 'You' : (name ?? 'Your partner'),
    deeds: pick.deeds[_id] ?? {},
    wishes: wishesOf(pick, _id),
    wins: wins[_id] ?? 0,
  }))
  const nameOf = (id: string) =>
    house.players.find(({ _id }) => _id === id)?.name ?? 'whoever that was'
  const won = pick.winner === me._id
  const arrival = findArrival(pick.brings)
  return (
    <Sheet
      title={`${house.petName} picked ${won ? 'you' : nameOf(pick.winner)}`}
      className="mr-4 w-[min(20rem,calc(100vw-2rem))] backdrop:bg-transparent max-sm:mb-4"
      onClose={onClose}
    >
      <p className="text-muted-foreground">{whyText(pick, nameOf, me._id)}</p>
      <ul className="mt-4 grid grid-cols-2 gap-3">
        {players.map((player) => (
          <li
            key={player.id}
            className={cn(
              'rounded-xl p-3',
              player.id === pick.winner ? 'bg-secondary' : 'bg-muted',
            )}
          >
            <p className="truncate font-semibold">{player.name}</p>
            <p className="text-sm text-muted-foreground">
              Picked {times(player.wins)}
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold">
              <PawIcon className="size-4.5" />
              {wishes(player.wishes)}
            </p>
            <Memories deeds={player.deeds} />
          </li>
        ))}
      </ul>
      {arrival && (
        <p className="mt-4 text-sm text-muted-foreground">
          <strong className="block text-base font-semibold text-foreground">
            New: {arrival.name}
          </strong>
          {arrival.says}
        </p>
      )}
    </Sheet>
  )
}

const wishes = (count: number) =>
  count === 0
    ? 'No wishes'
    : count === 1
      ? '1 wish'
      : `${formatCount(count)} wishes`

const times = (count: number) =>
  count === 1 ? 'once' : `${formatCount(count)} times`

function Memories({ deeds }: { deeds: Record<string, number> }) {
  const list = Object.entries(PICTURES).filter(([deed]) => deeds[deed])
  if (list.length === 0) return null
  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {list.map(([deed, { means, Icon }]) => {
        const good = pointsFor(deed, 1) > 0
        const Mark = good ? CheckIcon : CrossIcon
        return (
          <li
            key={deed}
            title={means}
            aria-label={`${means}${deeds[deed] > 1 ? `, ${deeds[deed]} times` : ''}`}
            className={cn(
              'relative grid size-10 place-items-center rounded-full bg-card',
              good ? 'text-primary' : 'text-destructive',
            )}
          >
            <Icon className="size-5" />
            <span className="absolute -right-1 -bottom-1 grid size-4.5 place-items-center rounded-full bg-card">
              <Mark className="size-3" />
            </span>
          </li>
        )
      })}
    </ul>
  )
}
