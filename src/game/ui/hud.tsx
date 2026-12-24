import { asset } from '~/assets'
import { cn } from 'cn'
import { useId, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import {
  DELIVERY_MS,
  FULL_LEVEL,
  NEED_ALARM_LEVEL,
  boxesOf,
  needLevel,
} from '../../../convex/lib/catalog'
import { isSunday } from '../../../convex/lib/hours'
import { listOf } from '../../../convex/lib/store'
import { WISHES_A_DAY } from '../../../convex/lib/favourite'
import type {
  Additions,
  Beckoning,
  FeatureIcon,
  Icon,
  Partner,
} from '../features/feature'
import { PawIcon } from '../features/walkies/icons'
import type { House } from '../types'
import { useNow } from '../use-now'
import type { Place } from '../world/levels'
import { Face } from './face'
import {
  BoxIcon,
  BowlIcon,
  ChevronIcon,
  ClockIcon,
  CoinIcon,
  MapIcon,
  PhoneIcon,
  PlayIcon,
} from './icons'
import { Paws } from './paws'
import { InviteButton } from './invite-button'
import { Key } from './key'
import {
  formatCount,
  formatGameDay,
  formatGameTime,
  formatLeft,
} from '~/lib/format'

/** The same card for everything that lies over the game. */
export const card = 'rounded-2xl bg-card text-card-foreground shadow-lg'
const focusRing =
  'focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-accent'

export function Hud({
  house,
  partner,
  place,
  next,
  others,
  prize,
  wishesMet,
  mood,
  mapOpen,
  phoneOpen,
  onMap,
  onPhone,
  beckon,
  children,
}: {
  house: House
  partner: Partner | null
  /** Where you are yourself. */
  place: Place
  /** The one thing to do now, and what else waits. */
  next: FeatureIcon | null
  others: ReadonlyArray<FeatureIcon>
  /** What all of it is for, until you have seen it once. */
  prize: string | null
  /** How many of the pet's wishes came true this evening. */
  wishesMet: number
  mood: Additions['mood']
  mapOpen: boolean
  phoneOpen: boolean
  /** Null where there is no way out, and at work, where the map stays open. */
  onMap: (() => void) | null
  onPhone: () => void
  /** Null while the pet cannot hear you. */
  beckon: Beckoning | null
  /** What lies above the two buttons, such as a call. */
  children?: ReactNode
}) {
  const now = useNow()
  const food = needLevel('food', house.needs.food, now)
  const fun = needLevel('fun', house.needs.fun, now)
  return (
    <>
      <div className="absolute top-4 left-4 z-20 grid justify-items-start gap-4">
        <div data-over-map className="flex items-start">
          <Portrait
            className={cn(
              'z-10 size-21 max-sm:size-17',
              Math.min(food, fun) <= NEED_ALARM_LEVEL
                ? 'bg-destructive'
                : 'bg-accent',
            )}
          >
            <img
              src={asset(`/looks/${house.look}.webp`)}
              alt=""
              className="size-full scale-115 object-cover"
            />
          </Portrait>
          <div className="-ml-4 grid justify-items-start pt-1">
            <div
              className={cn(
                card,
                'grid gap-1 rounded-l-none py-1.5 pr-4 pl-7 max-sm:pr-3',
              )}
            >
              <h1 className="max-w-52 truncate text-lg leading-tight font-black max-sm:max-w-32">
                {house.petName}
              </h1>
              <div className="flex gap-3.5 max-sm:gap-2.5">
                <Need label="Food" Icon={BowlIcon} level={food} />
                <Need label="Fun" Icon={PlayIcon} level={fun} />
              </div>
            </div>
            <div className="mt-1.5 ml-6 flex gap-2 max-sm:mt-3 max-sm:-ml-13">
              <p
                // Pops whenever there is more or less of it.
                key={house.wallet}
                aria-label="Money"
                className="flex h-8 animate-in items-center gap-1.5 rounded-full bg-foreground pr-3.5 pl-1 text-lg font-black text-background tabular-nums duration-300 zoom-in-125 motion-reduce:animate-none"
              >
                <CoinIcon className="size-6.5" />
                {formatCount(house.wallet)}
              </p>
              <p
                title={
                  isSunday(now)
                    ? 'Time in the game. On Sundays everything is closed.'
                    : 'Time in the game'
                }
                className="flex h-8 items-center gap-1.5 rounded-full bg-foreground pr-3.5 pl-1.5 text-lg font-black text-background tabular-nums"
              >
                <ClockIcon className="size-5.5" />
                <span className="sr-only">Time in the game</span>
                {formatGameDay(now)} {formatGameTime(now)}
              </p>
            </div>
          </div>
        </div>
        {!mapOpen && next && (
          <ToDo
            next={next}
            others={others}
            prize={prize}
            wishesMet={wishesMet}
          />
        )}
        {!mapOpen && house.deliveries.length > 0 && (
          <ul data-over-map aria-label="On the way" className="flex gap-3">
            {boxesOf(house.deliveries).map((box) => (
              <li
                key={box[0].id}
                title={`On the way: ${
                  listOf(
                    box.map(({ itemId }) => itemId),
                    house.species,
                  ) || 'Parcel'
                }`}
                className={cn(card, 'flex h-9 items-center gap-2 px-2.5')}
              >
                <BoxIcon className="size-5" />
                <Bar
                  share={1 - (box[0].arrivesAt - now) / DELIVERY_MS}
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
        className="absolute right-4 bottom-5 z-20 grid justify-items-end gap-5"
      >
        {children}
        <nav aria-label="Map and phone" className="flex gap-4">
          {beckon && (
            <BigButton
              Icon={PawIcon}
              name={beckon.name}
              label={beckon.label}
              shortcut="H"
              color="bg-primary"
              onClick={beckon.run}
            />
          )}
          {onMap && (
            <BigButton
              Icon={MapIcon}
              name="Map"
              label={mapOpen ? 'Close map' : 'Map'}
              shortcut="M"
              color="bg-leaf"
              on={mapOpen}
              onClick={onMap}
            />
          )}
          <BigButton
            Icon={PhoneIcon}
            name="Phone"
            shortcut="P"
            color="bg-sea"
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
  wishesMet,
}: {
  next: FeatureIcon
  others: ReadonlyArray<FeatureIcon>
  prize: string | null
  wishesMet: number
}) {
  const [open, setOpen] = useState(false)
  const list = useId()
  return (
    <section
      data-over-map
      aria-label="To do"
      className={cn(
        card,
        'grid w-84 max-w-[calc(100vw-2rem)] overflow-hidden max-sm:w-72',
      )}
    >
      {prize && (
        <div className="flex items-center gap-3 border-b-3 border-foreground bg-primary px-3.5 py-1.5 text-primary-foreground">
          <h2 className="mr-auto min-w-0 text-sm font-bold">{prize}</h2>
          <Wishes met={wishesMet} />
        </div>
      )}
      <div
        // Pops in when it is something new.
        key={next.label}
        className="animate-in p-1.5 duration-300 zoom-in-90 motion-reduce:animate-none"
      >
        <Task task={next} isNext />
      </div>
      {others.length > 0 && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={list}
          onClick={() => setOpen(!open)}
          className="flex h-9 items-center justify-between bg-muted px-4 text-sm font-semibold hover:bg-secondary focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring"
        >
          {open ? 'Show less' : `Show ${formatCount(others.length)} more`}
          <ChevronIcon className={cn('size-5', open && 'rotate-180')} />
        </button>
      )}
      <ul
        id={list}
        hidden={!open}
        className="max-h-[40vh] overflow-y-auto p-1.5"
      >
        {others.map((task) => (
          <li key={task.label}>
            <Task task={task} />
          </li>
        ))}
      </ul>
    </section>
  )
}

/** One paw for each wish. When all are full, it is time for the sofa. */
function Wishes({ met }: { met: number }) {
  const says = `${met} of ${WISHES_A_DAY} wishes came true`
  return (
    <span role="img" aria-label={says} title={says} className="flex gap-0.5">
      {Array.from({ length: WISHES_A_DAY }, (_, index) => (
        <PawIcon
          // Lands there once the wish came true.
          key={`${index} ${index < met}`}
          className={cn(
            'size-5',
            index < met ? 'drops-in text-accent' : 'opacity-35',
          )}
        />
      ))}
    </span>
  )
}

function Task({
  task: { label, detail, Icon, run, urgent },
  isNext = false,
}: {
  task: FeatureIcon
  isNext?: boolean
}) {
  const row = 'flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left'
  const inside = (
    <>
      <span
        className={cn(
          'grid shrink-0 place-items-center rounded-xl shadow-md',
          isNext ? 'size-11' : 'size-9',
          urgent
            ? 'bg-destructive text-white'
            : isNext
              ? 'bg-accent text-accent-foreground'
              : 'bg-white',
        )}
      >
        <Icon className={isNext ? 'size-7' : 'size-5.5'} />
      </span>
      <span className="mr-auto grid min-w-0">
        <span
          className={
            isNext
              ? 'text-[1.0625rem] leading-tight font-black'
              : 'truncate text-[0.9375rem] font-semibold'
          }
        >
          {label}
        </span>
        {isNext && detail && (
          <span className="text-sm leading-snug text-muted-foreground">
            {detail}
          </span>
        )}
      </span>
      {run && (
        <ChevronIcon className="size-5 shrink-0 -rotate-90 text-muted-foreground" />
      )}
    </>
  )
  const more = isNext ? undefined : detail
  return run ? (
    <button
      type="button"
      title={more}
      onClick={run}
      className={cn(
        row,
        'hover:bg-muted focus-visible:outline-3 focus-visible:outline-ring',
      )}
    >
      {inside}
    </button>
  ) : (
    <div title={more} className={row}>
      {inside}
    </div>
  )
}

const PLACES: Record<Place, string> = {
  flat: 'At home',
  visit: 'At the neighbours’',
  stairs: 'On the stairs',
  town: 'In town',
  jail: 'Visiting the jail',
  store: 'At the supermarket',
  'permit-office': 'At the Ausländerbehörde',
  'work-office': 'At the Agentur für Arbeit',
  museum: 'In the Spielmuseum',
  'museum-up': 'Upstairs in the Spielmuseum',
  'museum-top': 'Under the museum roof',
}

/** What the other one is doing, in a few words. Null when you can see it. */
function whereIs(
  { doing: { state, until }, online, spot }: Partner,
  place: Place,
  now: number,
): string | null {
  if (state === 'dead') return 'Dead for now'
  if (state === 'hospital') return 'In hospital'
  if (state === 'down') return 'On the floor'
  if (state === 'jail')
    return until ? `In jail, ${formatLeft(until - now)}` : 'In jail'
  if (state === 'work') return 'At work'
  if (state === 'asleep') return 'Asleep'
  if (!online) return 'Away'
  if (!spot || (spot.place === place && place !== 'town')) return null
  return PLACES[spot.place]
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
  says: string | null
  mood: Additions['mood']
}) {
  const angry = mood && partner.online && partner.doing.state === 'free'
  const line = angry ? mood.text : says
  const inside = (
    <>
      <span
        className={cn(
          card,
          'mt-1.5 -mr-4 grid min-h-13 min-w-0 content-center rounded-r-none py-1.5 pr-7 pl-4 text-right max-sm:mt-2.5 max-sm:mr-0 max-sm:min-h-0 max-sm:rounded-full max-sm:px-3 max-sm:py-0.5',
          !line && 'max-sm:sr-only',
        )}
      >
        <span className="truncate text-base leading-tight font-black max-sm:sr-only">
          {partner.name}
        </span>
        {line && (
          <span
            className={cn(
              'truncate text-sm leading-tight font-semibold tabular-nums',
              angry ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {line}
          </span>
        )}
      </span>
      <Portrait
        className={cn(
          'z-10 size-16 max-sm:size-14',
          angry ? 'bg-destructive' : second ? 'bg-second' : 'bg-primary',
        )}
      >
        <Face look={partner.look} className="size-full translate-y-1" />
      </Portrait>
    </>
  )
  const look =
    'flex max-w-72 items-start max-sm:max-w-32 max-sm:flex-col-reverse max-sm:items-end'
  return angry ? (
    <button
      type="button"
      onClick={mood.run}
      className={cn(look, 'rounded-full hover:brightness-105', focusRing)}
    >
      {inside}
    </button>
  ) : (
    <div className={look}>{inside}</div>
  )
}

/** Someone's picture in a ring of ink. */
function Portrait({
  className,
  children,
}: {
  className: string
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'block shrink-0 overflow-hidden rounded-full shadow-lg',
        className,
      )}
    >
      {children}
    </span>
  )
}

/** Always in the same corner, each with its key. */
function BigButton({
  Icon,
  name,
  label = name,
  shortcut,
  color,
  on = false,
  onClick,
}: {
  Icon: Icon
  name: string
  /** For screen readers, if it says more than the name. */
  label?: string
  shortcut: string
  color: string
  on?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'press relative grid size-19 content-center justify-items-center gap-0.5 rounded-3xl text-sm font-bold',
        on ? 'bg-accent text-accent-foreground' : cn(color, 'text-white'),
        focusRing,
      )}
    >
      <Icon className="size-9" />
      {name}
      <Key className="absolute -top-2 -left-2 max-sm:hidden">{shortcut}</Key>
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
        'press grid size-11 place-items-center rounded-xl bg-card text-card-foreground',
        focusRing,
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
  Icon: Icon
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
      className={cn(
        'flex items-center gap-1.5 text-primary',
        low && 'text-destructive',
      )}
    >
      <Icon className="size-5.5 max-sm:size-5" />
      <Bar share={level / 100} className="w-20 max-sm:w-11" low={low} />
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
        'block h-3.5 overflow-hidden rounded-full bg-white shadow-sm',
        className,
      )}
    >
      <span
        className={cn(
          'block h-full rounded-full transition-transform duration-500 motion-reduce:transition-none',
          low ? 'bg-destructive' : 'bg-primary',
        )}
        style={{
          // Moved and not squeezed, so that its end stays round.
          transform: `translateX(${(Math.min(1, Math.max(0, share)) - 1) * 100}%)`,
        }}
      />
    </span>
  )
}

/** How to walk, and where to. It goes once you have walked a metre. */
export function WalkKeys({ why }: { why: string | null }) {
  return (
    <div className="absolute bottom-6 left-1/2 z-20 grid w-max -translate-x-1/2 justify-items-center gap-3 rounded-2xl bg-card p-4 text-card-foreground shadow-lg max-sm:bottom-32">
      {why && <p className="leading-tight font-black">{why}</p>}
      <div
        role="img"
        aria-label="Walk with W, A, S and D or the arrow keys"
        className="grid grid-cols-3 gap-2.5"
      >
        <span />
        <Key>W</Key>
        <span />
        <Key>A</Key>
        <Key>S</Key>
        <Key>D</Key>
      </div>
    </div>
  )
}

/** One short line at the top, also read out by screen readers. */
export function Note({
  text,
  waits = false,
}: {
  text: string | null
  /** Shows that something is still going on. */
  waits?: boolean
}) {
  return (
    <p
      role="status"
      data-over-map={text ? '' : undefined}
      className={cn(
        // Between the pet and the partner, also on a small laptop.
        'absolute top-4 left-1/2 z-30 flex min-h-12 w-max max-w-[max(20rem,calc(100vw-55rem))] -translate-x-1/2 items-center gap-2.5 rounded-2xl bg-foreground px-4.5 py-2.5 leading-snug font-bold text-balance text-background shadow-lg max-sm:top-28 max-sm:max-w-[calc(100vw-2rem)]',
        !text && 'sr-only',
      )}
    >
      {text}
      {waits && <Paws />}
    </p>
  )
}
