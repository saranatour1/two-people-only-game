import { cn } from 'cn'
import { useId, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import {
  DELIVERY_MS,
  FULL_LEVEL,
  NEED_ALARM_LEVEL,
  needLevel,
} from '../../../convex/lib/catalog'
import type { Additions, FeatureIcon, Icon, Partner } from '../features/feature'
import { SUPERMARKET } from '../outdoors/places'
import type { House } from '../types'
import { useNow } from '../use-now'
import type { Place } from '../world/levels'
import { BoxIcon, MapIcon, PhoneIcon } from './icons'
import { InviteButton } from './invite-button'
import { Key } from './key'
import { formatLeft, formatMoney } from '~/lib/format'

/** The same card for everything that lies over the game. */
export const card = 'rounded-2xl bg-card text-card-foreground shadow-lg'
const focusRing = 'focus-visible:outline-3 focus-visible:outline-accent'

export function Hud({
  house,
  partner,
  place,
  next,
  others,
  prize,
  mood,
  mapOpen,
  phoneOpen,
  onMap,
  onPhone,
  children,
}: {
  house: House
  partner: Partner | null
  /** Where you are yourself. */
  place: Place
  /** The one thing to do now, and what else waits. */
  next: FeatureIcon | null
  others: ReadonlyArray<FeatureIcon>
  /** What all of it is for. */
  prize: string
  mood: Additions['mood']
  mapOpen: boolean
  phoneOpen: boolean
  /** Null where there is no way out, and at work, where the map stays open. */
  onMap: (() => void) | null
  onPhone: () => void
  /** What lies above the two buttons, such as a call. */
  children?: ReactNode
}) {
  const now = useNow()
  return (
    <>
      <div className="absolute top-4 left-4 z-20 grid justify-items-start gap-2.5">
        <div
          data-over-map
          className={cn(card, 'flex h-12 items-center gap-4.5 px-4.5')}
        >
          <h1 className="max-w-40 truncate text-[1.0625rem] font-semibold">
            {house.petName}
          </h1>
          <Need label="Food" level={needLevel('food', house.needs.food, now)} />
          <Need label="Fun" level={needLevel('fun', house.needs.fun, now)} />
          <p
            aria-label="Money"
            className="border-l pl-4.5 text-xl font-semibold tabular-nums"
          >
            {formatMoney(house.wallet)}
          </p>
        </div>
        {!mapOpen && next && <ToDo next={next} others={others} prize={prize} />}
        {!mapOpen && house.deliveries.length > 0 && (
          <ul data-over-map aria-label="On the way" className="flex gap-2">
            {house.deliveries.map((parcel) => (
              <li
                key={parcel.id}
                className={cn(card, 'flex h-9 items-center gap-2 px-2.5')}
              >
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

      <div data-over-map className="absolute top-4 right-4 z-20">
        {partner ? (
          <PartnerCard
            partner={partner}
            second={house.players[0]?._id !== partner.id}
            says={whereIs(partner, place, now)}
            mood={mood}
          />
        ) : (
          <InviteButton joinCode={house.joinCode} />
        )}
      </div>

      <div
        data-over-map
        className="absolute right-4 bottom-4 z-20 grid justify-items-end gap-3"
      >
        {children}
        <nav aria-label="Map and phone" className="flex gap-2">
          {onMap && (
            <BigButton
              Icon={MapIcon}
              name={mapOpen ? 'Close map' : 'Map'}
              shortcut="M"
              on={mapOpen}
              onClick={onMap}
            />
          )}
          <BigButton
            Icon={PhoneIcon}
            name="Phone"
            shortcut="P"
            on={phoneOpen}
            onClick={onPhone}
          />
        </nav>
      </div>
    </>
  )
}

/** What to do next and what for. The rest is folded away behind it. */
function ToDo({
  next,
  others,
  prize,
}: {
  next: FeatureIcon
  others: ReadonlyArray<FeatureIcon>
  prize: string
}) {
  const [open, setOpen] = useState(false)
  const list = useId()
  return (
    <section
      data-over-map
      aria-label="To do"
      className={cn(card, 'grid w-75 p-1.5')}
    >
      <h2 className="px-2.5 pt-1.5 pb-0.5 text-sm font-medium text-muted-foreground">
        {prize}
      </h2>
      <Task task={next} isNext />
      {others.length > 0 && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={list}
          onClick={() => setOpen(!open)}
          className="h-9 rounded-xl px-2.5 text-left text-sm font-medium text-muted-foreground hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring"
        >
          {open
            ? 'Show less'
            : others.length === 1
              ? '1 other thing'
              : `${others.length} other things`}
        </button>
      )}
      <ul id={list} hidden={!open} className="max-h-[40vh] overflow-y-auto">
        {others.map((task) => (
          <li key={task.label}>
            <Task task={task} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function Task({
  task: { label, detail, Icon, run, urgent },
  isNext = false,
}: {
  task: FeatureIcon
  isNext?: boolean
}) {
  const row = 'flex w-full gap-3 rounded-xl px-2.5 py-2 text-left'
  const inside = (
    <>
      <span
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-lg',
          urgent
            ? 'bg-destructive text-white'
            : 'bg-accent text-accent-foreground',
        )}
      >
        <Icon className="size-5" />
      </span>
      <span className="mr-auto grid min-w-0">
        <span
          className={cn(
            'font-semibold',
            isNext ? 'text-base leading-snug' : 'truncate text-[0.9375rem]',
          )}
        >
          {label}
        </span>
        {detail && (
          <span
            className={cn(
              'text-sm text-muted-foreground',
              isNext ? 'leading-snug' : 'truncate',
            )}
          >
            {detail}
          </span>
        )}
      </span>
    </>
  )
  return run ? (
    <button
      type="button"
      onClick={run}
      className={cn(
        row,
        'hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring',
      )}
    >
      {inside}
    </button>
  ) : (
    <div className={row}>{inside}</div>
  )
}

const PLACES: Record<Place, string> = {
  flat: 'At home',
  stairs: 'On the stairs',
  town: 'In town',
  jail: 'Visiting the jail',
  store: `At ${SUPERMARKET}`,
  'permit-office': 'At the Ausländerbehörde',
  'work-office': 'At the Agentur für Arbeit',
  museum: 'In the Spielmuseum',
  'museum-up': 'Upstairs in the Spielmuseum',
  'museum-top': 'Under the museum roof',
}

/** What the other one is doing, in a few words. */
function whereIs(
  { doing: { state, until }, online, spot }: Partner,
  place: Place,
  now: number,
): string {
  if (state === 'dead') return 'Dead for now'
  if (state === 'jail')
    return until ? `In jail, ${formatLeft(until - now)}` : 'In jail'
  if (state === 'work') return 'At work'
  if (state === 'asleep') return 'Asleep'
  if (!online) return 'Away'
  if (!spot) return 'Online'
  return spot.place === place && place !== 'town'
    ? 'Here with you'
    : PLACES[spot.place]
}

function PartnerCard({
  partner,
  second,
  says,
  mood,
}: {
  partner: Partner
  /** Moved in after you, which decides the color. */
  second: boolean
  says: string
  mood: Additions['mood']
}) {
  const angry = mood && partner.online && partner.doing.state === 'free'
  const inside = (
    <>
      <span
        aria-hidden="true"
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-full text-[0.9375rem] font-semibold text-white',
          second ? 'bg-[#a34f28]' : 'bg-primary',
        )}
      >
        {partner.name.slice(0, 1).toUpperCase()}
      </span>
      <span className="grid min-w-0 text-left">
        <span className="truncate text-[0.9375rem] leading-tight font-semibold">
          {partner.name}
        </span>
        <span
          className={cn(
            'truncate text-[0.8125rem] leading-tight tabular-nums',
            angry ? 'font-semibold text-destructive' : 'text-muted-foreground',
          )}
        >
          {angry ? mood.text : says}
        </span>
      </span>
    </>
  )
  const look = cn(card, 'flex h-12 max-w-64 items-center gap-2.5 pr-4 pl-2')
  return angry ? (
    <button
      type="button"
      onClick={mood.run}
      className={cn(look, 'hover:bg-muted', focusRing)}
    >
      {inside}
    </button>
  ) : (
    <div className={look}>{inside}</div>
  )
}

/** Always in the same corner, each with its key. */
function BigButton({
  Icon,
  name,
  shortcut,
  on = false,
  onClick,
}: {
  Icon: Icon
  name: string
  shortcut: string
  on?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        card,
        'flex h-12 items-center gap-2.5 pr-2.5 pl-3.5 font-semibold',
        on
          ? 'bg-primary text-primary-foreground hover:brightness-110'
          : 'hover:bg-muted',
        focusRing,
      )}
    >
      <Icon className="size-5" />
      {name}
      <Key light={on}>{shortcut}</Key>
    </button>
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
        'grid size-11 place-items-center rounded-xl bg-card text-card-foreground shadow-md hover:bg-muted',
        focusRing,
        className,
      )}
      {...button}
    />
  )
}

function Need({ label, level }: { label: string; level: number }) {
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
      className={cn(
        'flex items-center gap-2 text-sm',
        low && 'font-semibold text-destructive',
      )}
    >
      {label}
      <Bar share={level / 100} className="w-18" low={low} />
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

/** One short line at the top, also read out by screen readers. */
export function Note({ text }: { text: string | null }) {
  return (
    <p
      role="status"
      data-over-map={text ? '' : undefined}
      className={cn(
        // Between the pet and the partner, also on a small laptop.
        'absolute top-4 left-1/2 z-30 flex min-h-12 w-max max-w-[max(20rem,calc(100vw-55rem))] -translate-x-1/2 items-center rounded-2xl bg-foreground px-4.5 py-2.5 leading-snug font-medium text-balance text-background shadow-lg',
        !text && 'sr-only',
      )}
    >
      {text}
    </p>
  )
}
