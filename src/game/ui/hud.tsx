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
import { timeAtHome } from '../clock'
import { isSunday } from '../../../convex/lib/hours'
import { receiptText } from '../../../convex/lib/store'
import { WISHES_A_DAY } from '../../../convex/lib/favourite'
import type {
  Additions,
  Beckoning,
  FeatureIcon,
  Icon,
  Partner,
} from '../features/feature'
import type { Look } from '../../../convex/lib/look'
import { PawIcon } from '../features/walkies/icons'
import type { House } from '../types'
import { useNow } from '../use-now'
import type { Place } from '../world/levels'
import { Bar } from './bar'
import { Face } from './face'
import {
  BoxIcon,
  BowlIcon,
  ChevronIcon,
  ClockIcon,
  CoinIcon,
  FoodIcon,
  HeartIcon,
  MapIcon,
  PhoneIcon,
  PlayIcon,
} from './icons'
import { Paws } from './paws'
import { InviteButton } from './invite-button'
import { Key } from './key'
import { VolumeButtons } from './volume-buttons'
import {
  formatCount,
  formatGameDay,
  formatGameTime,
  formatLeft,
} from '~/lib/format'

export const card = 'rounded-2xl bg-card text-card-foreground shadow-lg'
export const slim = 'bg-card text-card-foreground shadow-md'
const focusRing =
  'focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-accent'

export function Hud({
  house,
  you,
  partner,
  partnerHealth,
  place,
  next,
  others,
  prize,
  wishesMet,
  mood,
  meter,
  mapOpen,
  phoneOpen,
  onMap,
  onPhone,
  onRenewCode,
  beckon,
  children,
}: {
  house: House
  you: You
  partner: Partner | null
  partnerHealth: number
  place: Place
  next: FeatureIcon | null
  others: ReadonlyArray<FeatureIcon>
  prize: string | null
  wishesMet: number
  mood: Additions['mood']
  meter: Additions['meter']
  mapOpen: boolean
  phoneOpen: boolean
  onMap: (() => void) | null
  onPhone: () => void
  onRenewCode: () => void
  beckon: Beckoning | null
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
                key={house.wallet}
                aria-label="Money"
                className="flex h-8 animate-in items-center gap-1.5 rounded-full bg-foreground pr-3.5 pl-1 text-lg font-black text-background tabular-nums duration-300 zoom-in-125 motion-reduce:animate-none"
              >
                <CoinIcon className="size-6.5" />
                {formatCount(house.wallet)}
              </p>
              <p
                title={
                  isSunday(timeAtHome(now))
                    ? 'Time in the game. On Sundays everything is closed.'
                    : 'Time in the game'
                }
                className="flex h-8 items-center gap-1.5 rounded-full bg-foreground pr-3.5 pl-1.5 text-lg font-black text-background tabular-nums"
              >
                <ClockIcon className="size-5.5" />
                <span className="sr-only">Time in the game</span>
                {formatGameDay(timeAtHome(now))}{' '}
                {formatGameTime(timeAtHome(now))}
              </p>
              {meter && (
                <p
                  title={meter.label}
                  className="flex h-8 items-center gap-1.5 rounded-full bg-foreground pr-3.5 pl-1.5 text-lg font-black text-background tabular-nums"
                >
                  <meter.Icon className="size-5.5" />
                  <span className="sr-only">{meter.label}</span>
                  {meter.time}
                  <span className="ml-1.5 empty:hidden">{meter.price}</span>
                </p>
              )}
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
                  receiptText(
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

      <div className="pointer-events-none absolute top-4 right-4 z-20 grid justify-items-end gap-5 *:pointer-events-auto">
        <div data-over-map>
          {partner ? (
            <PartnerCard
              partner={partner}
              health={partnerHealth}
              second={house.players[0]?._id !== partner.id}
              says={whereIs(partner, place, now)}
              mood={mood}
            />
          ) : (
            <InviteButton house={house} now={now} onRenew={onRenewCode} />
          )}
        </div>
        <div data-over-map className="max-sm:hidden">
          <VolumeButtons />
        </div>
      </div>

      <div
        data-over-map
        className="absolute right-4 bottom-5 z-20 grid justify-items-end gap-5"
      >
        {children}
        <OwnCard you={you} />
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
          {open ? 'Show less' : 'Show more'}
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

export function Wishes({
  met,
  className,
}: {
  met: number
  className?: string
}) {
  const says = `${met} of ${WISHES_A_DAY} wishes came true`
  return (
    <span
      role="img"
      aria-label={says}
      title={says}
      className={cn('flex gap-0.5', className)}
    >
      {Array.from({ length: WISHES_A_DAY }, (_, index) => (
        <PawIcon
          key={`${index} ${index < met}`}
          className={cn(
            'size-5',
            index < met
              ? cn('drops-in', !className && 'text-accent')
              : 'opacity-35',
          )}
        />
      ))}
    </span>
  )
}

export function Task({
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
          'grid shrink-0 place-items-center rounded-xl',
          isNext ? 'size-11' : 'size-9',
          urgent
            ? 'bg-destructive text-white'
            : isNext
              ? 'bg-accent text-accent-foreground'
              : 'bg-secondary',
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
  bowling: 'At the bowling alley',
  museum: 'In the Spielmuseum',
  'museum-up': 'Upstairs in the Spielmuseum',
  'museum-top': 'Under the museum roof',
}

export function whereIs(
  {
    doing: { state, until },
    online,
    place,
    spot,
  }: Pick<Partner, 'doing' | 'online' | 'place'> & {
    spot: { place: Place } | null
  },
  yours: Place | null,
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
  if (!place || (spot?.place === yours && yours !== 'town')) return null
  return PLACES[place]
}

function PartnerCard({
  partner,
  health,
  second,
  says,
  mood,
}: {
  partner: Partner
  health: number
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
          'mt-1.5 -mr-4 grid min-w-0 content-center justify-items-end gap-1 rounded-r-none py-1.5 pr-7 pl-4 max-sm:mt-2.5 max-sm:mr-0 max-sm:rounded-xl max-sm:px-2.5 max-sm:py-1',
        )}
      >
        <span className="max-w-full truncate text-base leading-tight font-black max-sm:sr-only">
          {partner.name}
        </span>
        {line && (
          <span
            className={cn(
              'max-w-full truncate text-sm leading-tight font-semibold tabular-nums',
              angry ? 'text-destructive' : 'text-muted-foreground',
            )}
          >
            {line}
          </span>
        )}
        <Health level={health} bar="w-22 max-sm:w-11" />
      </span>
      <Portrait
        className={cn(
          'z-10 size-18 max-sm:size-14',
          angry || health <= NEED_ALARM_LEVEL
            ? 'bg-destructive'
            : second
              ? 'bg-second'
              : 'bg-primary',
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

export function Portrait({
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

export function Need({
  label,
  Icon,
  level,
  bar = 'w-20 max-sm:w-11',
}: {
  label: string
  Icon: Icon
  level: number
  bar?: string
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
      <Bar
        share={level / 100}
        className={bar}
        color={low ? 'bg-destructive' : undefined}
      />
    </div>
  )
}

export function SmallNeed({
  label,
  Icon,
  level,
  bar = 'w-11.5 max-[22rem]:w-7',
}: {
  label: string
  Icon: Icon
  level: number
  bar?: string
}) {
  const low = level <= NEED_ALARM_LEVEL
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuenow={Math.round(level)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn(
        'flex items-center gap-1 text-primary',
        low && 'text-destructive',
      )}
    >
      <Icon className="size-4" />
      <Bar
        share={level / 100}
        className={cn('h-2.5', bar)}
        color={low ? 'bg-destructive' : undefined}
      />
    </div>
  )
}

export type You = { look: Look; second: boolean; health: number; food: number }

export const PlainHeart: Icon = ({ className }) => (
  <HeartIcon className={cn(className, 'fill-current')} />
)

export const Health = ({ level, bar }: { level: number; bar?: string }) => (
  <Need label="Health" Icon={PlainHeart} level={level} bar={bar} />
)

export function OwnCard({
  you: { look, second, health, food },
  small = false,
}: {
  you: You
  small?: boolean
}) {
  return (
    <section
      data-over-map
      aria-label="You"
      className="flex items-center select-none"
    >
      <div
        className={cn(
          'grid',
          small
            ? cn(
                slim,
                '-mr-5 h-10 content-center gap-0.5 rounded-l-full pr-6.5 pl-3.5',
              )
            : cn(card, '-mr-4 gap-2 rounded-r-none py-2.5 pr-7 pl-3.5'),
        )}
      >
        {small ? (
          <>
            <SmallNeed label="Health" Icon={PlainHeart} level={health} />
            <SmallNeed label="Food" Icon={FoodIcon} level={food} />
          </>
        ) : (
          <>
            <Health level={health} bar="w-28" />
            <Need label="Food" Icon={FoodIcon} level={food} bar="w-28" />
          </>
        )}
      </div>
      <Portrait
        className={cn(
          'z-10',
          small ? 'size-11 shadow-md' : 'size-21',
          Math.min(health, food) <= NEED_ALARM_LEVEL
            ? 'bg-destructive'
            : second
              ? 'bg-second'
              : 'bg-primary',
        )}
      >
        <Face look={look} className="size-full translate-y-1" />
      </Portrait>
    </section>
  )
}

export function WalkKeys({ why }: { why: string | null }) {
  return (
    <div
      className={cn(
        'absolute bottom-6 left-1/2 z-20 grid w-max -translate-x-1/2 justify-items-center gap-3 rounded-2xl bg-card p-4 text-card-foreground shadow-lg max-sm:bottom-32 touch:top-20 touch:bottom-auto upright:top-42',
        !why && 'touch:hidden',
      )}
    >
      {why && <p className="leading-tight font-black">{why}</p>}
      <div
        role="img"
        aria-label="Walk with W, A, S and D or the arrow keys"
        className="grid grid-cols-3 gap-2.5 touch:hidden"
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

export function Note({
  text,
  waits = false,
}: {
  text: string | null
  waits?: boolean
}) {
  return (
    <p
      role="status"
      data-over-map={text ? '' : undefined}
      className={cn(
        'absolute top-4 left-1/2 z-30 flex min-h-12 w-max max-w-[max(20rem,calc(100vw-55rem))] -translate-x-1/2 items-center gap-2.5 rounded-2xl bg-foreground px-4.5 py-2.5 leading-snug font-bold text-balance text-background shadow-lg max-xl:top-32 max-sm:top-28 max-sm:max-w-[calc(100vw-2rem)] upright:top-38 sideways:top-3 sideways:left-76 sideways:max-w-[max(14rem,calc(100%-27rem))] sideways:translate-x-0',
        !text && 'sr-only',
      )}
    >
      {text}
      {waits && <Paws />}
    </p>
  )
}
