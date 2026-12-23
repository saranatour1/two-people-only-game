import { cn } from 'cn'
import type { Id } from '../../../../convex/_generated/dataModel'
import { findArrival } from '../../../../convex/lib/arrivals'
import { whyText, worth } from '../../../../convex/lib/favourite'
import type { Deed, Pick } from '../../../../convex/lib/favourite'
import {
  BowlIcon,
  BoxIcon,
  CheckIcon,
  CrossIcon,
  HandIcon,
  HeartIcon,
  HomeIcon,
  PlayIcon,
  RunIcon,
  TreeIcon,
} from '../../ui/icons'
import { Sheet } from '../../ui/sheet'
import type { FeatureGame, Icon } from '../feature'
import { ShowerIcon } from '../bath/icons'

/** What it remembers, as a picture. A wish is in there as something else. */
const PICTURES: Record<Exclude<Deed, 'wish'>, { means: string; Icon: Icon }> = {
  loved: { means: 'Served what it loves', Icon: HeartIcon },
  ate: { means: 'Fed it', Icon: BowlIcon },
  played: { means: 'Brought the right toy', Icon: PlayIcon },
  box: { means: 'Gave it a box', Icon: BoxIcon },
  walked: { means: 'Took it for a walk', Icon: TreeIcon },
  stroked: { means: 'Stroked it where it likes it', Icon: HandIcon },
  chore: { means: 'Did a chore', Icon: HomeIcon },
  refused: { means: 'Served something awful', Icon: BowlIcon },
  hated: { means: 'Touched it in the wrong place', Icon: HandIcon },
  enough: { means: 'Did not stop stroking', Icon: HandIcon },
  bathed: { means: 'Gave it a bath', Icon: ShowerIcon },
  gotUp: { means: 'Got up with it on the lap', Icon: RunIcon },
}

/** Who it picked and what it remembered, for the two of you to argue about. */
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
  // Whoever came first is on the left, in the same colour as everywhere.
  const players = house.players.map(({ _id, name }, index) => ({
    id: _id,
    name: _id === me._id ? 'You' : (name ?? 'Your partner'),
    second: index > 0,
    deeds: pick.deeds[_id] ?? {},
    wins: wins[_id] ?? 0,
  }))
  const nameOf = (id: string) =>
    house.players.find(({ _id }) => _id === id)?.name ?? 'whoever that was'
  const won = pick.winner === me._id
  const arrival = findArrival(pick.brings)
  return (
    <Sheet
      title={`${house.petName} picked ${won ? 'you' : nameOf(pick.winner)}`}
      // Beside the sofa, which stays in view.
      className="mr-4 w-[min(20rem,calc(100vw-2rem))] backdrop:bg-transparent max-sm:mb-4"
      onClose={onClose}
    >
      <p className="text-muted-foreground">{whyText(pick, nameOf)}</p>
      <ul className="mt-4 grid grid-cols-2 gap-3">
        {players.map((player) => (
          <li
            key={player.id}
            className={cn(
              'rounded-xl p-3',
              player.id === pick.winner ? 'bg-muted' : 'border',
            )}
          >
            <p className="flex items-center gap-2 font-semibold">
              <span
                className={cn(
                  'size-2.5 shrink-0 rounded-full',
                  player.second ? 'bg-[#a34f28]' : 'bg-primary',
                )}
              />
              <span className="truncate">{player.name}</span>
            </p>
            <Memories deeds={player.deeds} />
            <p
              className="mt-3 flex items-center gap-1.5 text-sm tabular-nums"
              aria-label={`Picked ${player.wins} times so far`}
            >
              <HeartIcon className="size-4 text-destructive" />
              {player.wins}
            </p>
          </li>
        ))}
      </ul>
      {arrival && (
        <p className="mt-4 text-sm text-muted-foreground">
          <strong className="block text-base font-semibold text-foreground">
            New from now on: {arrival.name}
          </strong>
          {arrival.says}
        </p>
      )}
      <button
        type="button"
        onClick={onClose}
        className="mt-4 h-11 w-full rounded-xl bg-primary font-semibold text-primary-foreground hover:brightness-110 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {won ? 'Of course it did' : 'Tomorrow it will be me'}
      </button>
    </Sheet>
  )
}

function Memories({ deeds }: { deeds: Record<string, number> }) {
  const list = Object.entries(PICTURES).filter(([deed]) => deeds[deed])
  if (list.length === 0)
    return <p className="mt-2 text-sm text-muted-foreground">Nothing at all</p>
  return (
    <ul className="mt-2 flex flex-wrap gap-2">
      {list.map(([deed, { means, Icon }]) => {
        const good = worth(deed, 1) > 0
        const Mark = good ? CheckIcon : CrossIcon
        return (
          <li
            key={deed}
            title={means}
            aria-label={`${means}${deeds[deed] > 1 ? `, ${deeds[deed]} times` : ''}`}
            className={cn(
              'relative grid size-10 place-items-center rounded-full bg-card shadow-sm',
              good ? 'text-primary' : 'text-destructive',
            )}
          >
            <Icon className="size-5" />
            <span className="absolute -right-1 -bottom-1 grid size-4.5 place-items-center rounded-full border bg-card">
              <Mark className="size-3" />
            </span>
          </li>
        )
      })}
    </ul>
  )
}
