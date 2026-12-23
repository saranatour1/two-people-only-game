import type { ComponentType } from 'react'
import {
  FURIOUS,
  GIFTS,
  SORRIES,
  grudgeTitle,
} from '../../../../convex/lib/anger'
import type { GiftId, Grudge, SorryId } from '../../../../convex/lib/anger'
import { Sheet } from '../../ui/sheet'
import { ChocolatesIcon, CurtainIcon, FlowersIcon } from './icons'
import { Button } from '~/components/ui/button'
import { formatMoney } from '~/lib/format'

export type Act = {
  id: string
  label: string
  Icon: ComponentType<{ className?: string }>
  run: () => void
}

/** Everything between the two of you, on one screen. */
export function Phone({
  partnerName,
  species,
  anger,
  theirAnger,
  grudges,
  yours,
  sorry,
  acts,
  canSaySorry,
  canBuy,
  onAngry,
  onShow,
  onAnswer,
  onSorry,
  onBuy,
  onClose,
}: {
  /** Null while you live alone. */
  partnerName: string | null
  species: string
  anger: number
  theirAnger: number
  grudges: ReadonlyArray<Grudge>
  /** The last thing you did, while they are still angry. */
  yours: Grudge | null
  /** Their apology, waiting for your answer. */
  sorry: SorryId | null
  acts: ReadonlyArray<Act>
  canSaySorry: boolean
  canBuy: boolean
  onAngry: () => void
  onShow: (grudge: Grudge) => void
  onAnswer: (forgive: boolean) => void
  onSorry: (sorry: SorryId) => void
  onBuy: (gift: GiftId) => void
  onClose: () => void
}) {
  if (!partnerName)
    return (
      <Sheet title="Anger" className={WIDTH} onClose={onClose}>
        <p>Invite your partner first. Then you can get angry at them.</p>
      </Sheet>
    )
  return (
    <Sheet title="Anger" className={WIDTH} onClose={onClose}>
      <div className="grid gap-5">
        {(anger > 0 || theirAnger > 0) && (
          <div className="grid grid-cols-2 gap-5">
            <Meter name="You" level={anger} />
            <Meter name={partnerName} level={theirAnger} />
          </div>
        )}

        {yours && (
          <section>
            <h3 className={HEADING}>Why {partnerName} is angry</h3>
            <p>{grudgeTitle(yours, species, 'culprit')}</p>
          </section>
        )}

        {sorry && (
          <section className="grid gap-3 rounded-xl bg-accent p-4 text-accent-foreground">
            <p className="font-medium">
              {partnerName}: “{SORRIES[sorry].text}”
            </p>
            <div className="flex gap-2">
              <Button className="h-10 px-4" onClick={() => onAnswer(true)}>
                Forgive
              </Button>
              <Button
                variant="outline"
                className="h-10 px-4"
                onClick={() => onAnswer(false)}
              >
                Not yet
              </Button>
            </div>
          </section>
        )}

        {grudges.length > 0 && (
          <section>
            <h3 className={HEADING}>What {partnerName} did</h3>
            <ul className="grid gap-3">
              {[...grudges].reverse().map((grudge) => (
                <li key={grudge.id}>
                  <button
                    type="button"
                    onClick={() => onShow(grudge)}
                    className="flex w-full items-center gap-3 press rounded-xl bg-white px-3 py-2 text-left focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-ring"
                  >
                    <span className="min-w-0 flex-1">
                      {grudgeTitle(grudge, species)}
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-primary">
                      <CurtainIcon className="size-4" />
                      Replay
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {acts.length > 0 && (
          <section>
            <h3 className={HEADING}>Let it out</h3>
            <ul className="grid grid-cols-3 gap-3.5">
              {acts.map(({ id, label, Icon, run }) => (
                <li key={id}>
                  <Tile label={label} Icon={Icon} onClick={run} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {anger === 0 && (
          <Button variant="outline" className="h-11" onClick={onAngry}>
            Get angry for no reason
          </Button>
        )}

        {canSaySorry && (
          <section>
            <h3 className={HEADING}>Say sorry</h3>
            <div className="grid gap-3">
              {(Object.keys(SORRIES) as Array<SorryId>).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSorry(id)}
                  className="press rounded-xl bg-white px-3 py-2 text-left focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-ring"
                >
                  “{SORRIES[id].text}”
                </button>
              ))}
            </div>
          </section>
        )}
        {canBuy && (
          <section>
            <h3 className={HEADING}>Bring a gift</h3>
            <div className="grid grid-cols-2 gap-3.5">
              {(Object.keys(GIFTS) as Array<GiftId>).map((id) => (
                <Tile
                  key={id}
                  label={`${GIFTS[id].name}, ${formatMoney(GIFTS[id].price)}`}
                  Icon={id === 'flowers' ? FlowersIcon : ChocolatesIcon}
                  onClick={() => onBuy(id)}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </Sheet>
  )
}

const WIDTH = 'w-[min(27rem,calc(100vw-2rem))]'
const HEADING = 'mb-2 text-sm font-semibold text-muted-foreground'

const moodOf = (level: number) =>
  level <= 0
    ? 'Fine'
    : level < 25
      ? 'Annoyed'
      : level < FURIOUS
        ? 'Angry'
        : 'Furious'

function Meter({ name, level }: { name: string; level: number }) {
  return (
    <div
      role="meter"
      aria-label={`How angry: ${name}`}
      aria-valuenow={Math.round(level)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={moodOf(level)}
      className="min-w-0"
    >
      <p className="flex justify-between gap-2 text-sm">
        <span className="truncate font-semibold">{name}</span>
        <span>{moodOf(level)}</span>
      </p>
      <span className="mt-1.5 block h-3 overflow-hidden rounded-full bg-white shadow-sm">
        <span
          className="block h-full origin-left bg-destructive"
          style={{ transform: `scaleX(${level / 100})` }}
        />
      </span>
    </div>
  )
}

const Tile = ({
  label,
  Icon,
  onClick,
}: {
  label: string
  Icon: Act['Icon']
  onClick: () => void
}) => (
  <button
    type="button"
    onClick={onClick}
    className="grid h-full w-full justify-items-center gap-1.5 press rounded-xl bg-white px-2 py-3 text-center text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-ring"
  >
    <Icon className="size-7" />
    {label}
  </button>
)
