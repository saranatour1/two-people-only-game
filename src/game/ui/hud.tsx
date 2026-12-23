import type { ComponentProps } from 'react'
import {
  DELIVERY_MS,
  FULL_LEVEL,
  NEED_ALARM_LEVEL,
  needLevel,
} from '../../../convex/lib/catalog'
import type { FeatureIcon } from '../features/feature'
import type { House, Me } from '../types'
import { useNow } from '../use-now'
import {
  BarsIcon,
  BoxIcon,
  BowlIcon,
  DiaryIcon,
  DoorIcon,
  HangerIcon,
  PhoneIcon,
  PlayIcon,
  RunIcon,
  WorkIcon,
} from './icons'
import { Key } from './key'
import { InviteButton } from './invite-button'
import { formatLeft, formatMoney } from '~/lib/format'
import { cn } from 'cn'

const chip =
  'flex h-11 items-center rounded-xl bg-card text-card-foreground shadow-md'

export function Hud({
  me,
  house,
  jailUntil,
  icons,
  onMoves,
  onPhone,
  onDiary,
  onWardrobe,
  onLeave,
}: {
  me: Me
  house: House
  /** When a player gets out of jail, or null if they are not in it. */
  jailUntil: (userId: string) => number | null
  /** What is happening right now, from the features. */
  icons: ReadonlyArray<FeatureIcon>
  onMoves: () => void
  onPhone: () => void
  onDiary: () => void
  onWardrobe: () => void
  onLeave: () => void
}) {
  const now = useNow()
  return (
    <>
      <div className="absolute top-4 left-4 z-20 grid justify-items-start gap-2">
        <div className={cn(chip, 'gap-4 px-4')}>
          <h1 className="max-w-40 truncate text-base font-semibold">
            {house.petName}
          </h1>
          <Need
            label="Food"
            Icon={BowlIcon}
            level={needLevel('food', house.needs.food, now)}
          />
          <Need
            label="Fun"
            Icon={PlayIcon}
            level={needLevel('fun', house.needs.fun, now)}
          />
        </div>
        {house.deliveries.length > 0 && (
          <ul aria-label="On the way" className="flex gap-2">
            {house.deliveries.map((parcel) => (
              <li key={parcel.id} className={cn(chip, 'h-9 gap-2 px-2.5')}>
                <BoxIcon className="size-4" />
                <Bar
                  share={1 - (parcel.arrivesAt - now) / DELIVERY_MS}
                  className="w-12"
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="absolute top-4 right-4 z-20 grid justify-items-end gap-2">
        <div className="flex gap-2">
          <p
            aria-label="Money"
            className={cn(chip, 'px-4 text-xl font-semibold tabular-nums')}
          >
            {formatMoney(house.wallet)}
          </p>
          <IconButton label="Moves" onClick={onMoves}>
            <RunIcon />
          </IconButton>
          <IconButton label="Phone" onClick={onPhone}>
            <PhoneIcon />
          </IconButton>
          <IconButton label="Diary" onClick={onDiary}>
            <DiaryIcon />
          </IconButton>
          <IconButton label="Wardrobe" onClick={onWardrobe}>
            <HangerIcon />
          </IconButton>
          <IconButton label="Leave" onClick={onLeave}>
            <DoorIcon />
          </IconButton>
        </div>
        {house.players.length > 1 ? (
          <ul aria-label="Living here" className="flex gap-2">
            {house.players.map((player, index) => {
              const freeAt = jailUntil(player._id)
              return (
                <li
                  key={player._id}
                  className={cn(
                    chip,
                    'h-9 max-w-56 gap-2 pr-3 pl-1.5 text-sm font-medium',
                    !player.online && player._id !== me._id && 'opacity-60',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold text-white',
                      index ? 'bg-[#a34f28]' : 'bg-primary',
                    )}
                  >
                    {player.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="truncate">{player.name}</span>
                  {player.shift && <WorkIcon className="size-4 shrink-0" />}
                  {freeAt !== null && (
                    <span
                      title="In jail"
                      className="flex items-center gap-1 text-destructive tabular-nums"
                    >
                      <BarsIcon className="size-4 shrink-0" />
                      <span className="sr-only">In jail, free in</span>
                      {formatLeft(freeAt - now)}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        ) : (
          <InviteButton joinCode={house.joinCode} />
        )}
        {icons.length > 0 && (
          <div className="flex gap-2">
            {icons.map(({ label, Icon, run, urgent }) => (
              <IconButton
                key={label}
                label={label}
                onClick={run}
                className={
                  urgent
                    ? 'bg-destructive text-white hover:bg-destructive hover:brightness-110'
                    : undefined
                }
              >
                <Icon className="size-5" />
              </IconButton>
            ))}
          </div>
        )}
      </div>
    </>
  )
}

export function IconButton({
  label,
  className,
  ...button
}: { label: string } & ComponentProps<'button'>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        chip,
        'w-11 justify-center hover:bg-muted focus-visible:outline-3 focus-visible:outline-accent',
        className,
      )}
      {...button}
    />
  )
}

function Need({
  label,
  Icon,
  level,
}: {
  label: string
  Icon: typeof BowlIcon
  level: number
}) {
  const low = level <= NEED_ALARM_LEVEL
  const amount = Math.round(level)
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuenow={amount}
      aria-valuemin={0}
      aria-valuemax={100}
      title={`${label} ${amount}%${level >= FULL_LEVEL ? ', full' : ''}`}
      className={cn('flex items-center gap-2', low && 'text-destructive')}
    >
      <Icon className="size-5" />
      <Bar share={level / 100} className="w-24" low={low} />
    </div>
  )
}

function Bar({
  share,
  className,
  low = false,
}: {
  share: number
  className?: string
  low?: boolean
}) {
  return (
    <span
      className={cn(
        'block h-2 overflow-hidden rounded-full bg-border',
        className,
      )}
    >
      <span
        className={cn(
          'block h-full origin-left',
          low ? 'bg-destructive' : 'bg-primary',
        )}
        style={{ transform: `scaleX(${Math.min(1, Math.max(0, share))})` }}
      />
    </span>
  )
}

/** The only instructions in the game. They go once you have walked a metre. */
export function WalkKeys() {
  return (
    <div
      role="img"
      aria-label="Walk with W, A, S and D or the arrow keys"
      className="absolute bottom-6 left-1/2 z-20 grid -translate-x-1/2 grid-cols-3 gap-1 rounded-2xl bg-card p-3 shadow-lg"
    >
      <span />
      <Key>W</Key>
      <span />
      <Key>A</Key>
      <Key>S</Key>
      <Key>D</Key>
    </div>
  )
}

/** One short line at the bottom, also read out by screen readers. */
export function Note({
  text,
  raised,
}: {
  text: string | null
  /** Goes above the card that shows your shift. */
  raised: boolean
}) {
  return (
    <p
      role="status"
      className={cn(
        'absolute left-1/2 z-30 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl bg-card px-4 py-2.5 font-medium text-card-foreground shadow-lg',
        raised ? 'bottom-26' : 'bottom-6',
        !text && 'sr-only',
      )}
    >
      {text}
    </p>
  )
}
