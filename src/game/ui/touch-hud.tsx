import { asset } from '~/assets'
import { cn } from 'cn'
import { useId, useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import {
  DELIVERY_MS,
  NEED_ALARM_LEVEL,
  boxesOf,
  needLevel,
} from '../../../convex/lib/catalog'
import type { FeatureIcon, Icon } from '../features/feature'
import { useNow } from '../use-now'
import { Bar } from './bar'
import { Face } from './face'
import { FullScreenButton } from './full-screen'
import { Portrait, Task, Wishes, whereIs } from './hud'
import type { Hud } from './hud'
import {
  BoxIcon,
  BowlIcon,
  ChevronIcon,
  CoinIcon,
  CrossIcon,
  PhoneIcon,
  PlayIcon,
} from './icons'
import { InviteCorner } from './invite-button'
import { RoundButton } from './touch-controls'
import { formatCount, formatGameDay, formatGameTime } from '~/lib/format'

const slim = 'bg-card text-card-foreground shadow-md'

export function TouchHud({
  house,
  partner,
  place,
  next,
  others,
  prize,
  wishesMet,
  mood,
  meter,
  unread,
  mapOpen,
  onMap,
  onPhone,
  onChat,
  onRenewCode,
  children,
}: Omit<ComponentProps<typeof Hud>, 'beckon' | 'phoneOpen'> & {
  unread: number
  onChat: () => void
}) {
  const now = useNow()
  const food = needLevel('food', house.needs.food, now)
  const fun = needLevel('fun', house.needs.fun, now)
  return (
    <div className="pointer-events-none absolute inset-x-3 top-3 z-20 grid gap-2.5 select-none">
      <div className="flex items-start gap-2">
        <div
          data-over-map
          className="pointer-events-auto flex shrink-0 items-center"
        >
          <Portrait
            className={cn(
              'z-10 size-11 shadow-md',
              Math.min(food, fun) <= NEED_ALARM_LEVEL
                ? 'bg-destructive'
                : 'bg-accent',
            )}
          >
            <img
              src={asset(`/looks/${house.look}.webp`)}
              alt={house.petName}
              className="size-full scale-115 object-cover"
            />
          </Portrait>
          <div
            className={cn(
              slim,
              '-ml-5 flex h-10 items-center gap-2.5 rounded-r-full pr-3.5 pl-6.5 text-[0.90625rem] font-extrabold whitespace-nowrap tabular-nums',
            )}
          >
            <div className="grid gap-0.5">
              <SmallNeed label="Food" Icon={BowlIcon} level={food} />
              <SmallNeed label="Fun" Icon={PlayIcon} level={fun} />
            </div>
            <Fact Icon={CoinIcon} label="Money">
              {formatCount(house.wallet)}
            </Fact>
            <p>
              <span className="sr-only">Time in the game</span>
              <span className="max-[22rem]:sr-only">{formatGameDay(now)} </span>
              {formatGameTime(now)}
            </p>
          </div>
        </div>
        <div
          className={cn(
            'relative flex h-11 min-w-11 flex-1 flex-row-reverse flex-wrap content-start gap-x-3 *:pointer-events-auto',
            partner ? 'gap-y-7' : 'gap-y-3',
          )}
        >
          {mapOpen && onMap ? (
            <RoundButton
              Icon={CrossIcon}
              label="Close map"
              className="bg-card text-card-foreground"
              onClick={onMap}
            />
          ) : partner ? (
            <PartnerButton
              {...{ partner, mood, unread, onChat }}
              second={house.players[0]?._id !== partner.id}
              says={whereIs(partner, place, now)}
            />
          ) : (
            <InviteCorner house={house} now={now} onRenew={onRenewCode} />
          )}
          {mapOpen ? (
            <RoundButton
              Icon={PhoneIcon}
              label="Phone"
              className="bg-sea text-white"
              onClick={onPhone}
            />
          ) : (
            <FullScreenButton />
          )}
        </div>
      </div>
      {meter && (
        <div
          data-over-map
          className={cn(
            slim,
            'pointer-events-auto justify-self-start rounded-full px-3 py-1 text-sm font-extrabold tabular-nums',
          )}
        >
          <Fact Icon={meter.Icon} label={meter.label}>
            {meter.time}
            <span className="ml-1 empty:hidden">{meter.price}</span>
          </Fact>
        </div>
      )}
      {!mapOpen && next && (
        <Goal {...{ next, others, prize, wishesMet }} key={next.label} />
      )}
      {!mapOpen && house.deliveries.length > 0 && (
        <ul
          data-over-map
          aria-label="On the way"
          className="pointer-events-auto flex gap-3 justify-self-start"
        >
          {boxesOf(house.deliveries).map((box) => (
            <li
              key={box[0].id}
              aria-label="Parcel"
              className={cn(
                slim,
                'flex h-7.5 items-center gap-2 rounded-full px-2.5',
              )}
            >
              <BoxIcon className="size-4.5" />
              <Bar
                share={1 - (box[0].arrivesAt - now) / DELIVERY_MS}
                className="h-2.5 w-10"
              />
            </li>
          ))}
        </ul>
      )}
      <div className="justify-self-start *:pointer-events-auto empty:hidden sideways:absolute sideways:top-0 sideways:right-27 sideways:left-76">
        {children}
      </div>
    </div>
  )
}

function PartnerButton({
  partner,
  second,
  says,
  mood,
  unread,
  onChat,
}: {
  partner: NonNullable<ComponentProps<typeof Hud>['partner']>
  second: boolean
  says: string | null
  mood: ComponentProps<typeof Hud>['mood']
  unread: number
  onChat: () => void
}) {
  const angry = mood && partner.online && partner.doing.state === 'free'
  const line = angry ? mood.text : says
  return (
    <button
      type="button"
      data-over-map
      aria-label={
        angry
          ? `${partner.name}: ${mood.text}`
          : unread > 0
            ? `Write to ${partner.name}, ${formatCount(unread)} new`
            : `Write to ${partner.name}`
      }
      onClick={angry ? mood.run : onChat}
      className="relative size-11 shrink-0 rounded-full focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-accent"
    >
      <span className="relative block">
        <Portrait
          className={cn(
            'size-11 shadow-md',
            angry ? 'bg-destructive' : second ? 'bg-second' : 'bg-primary',
          )}
        >
          <Face look={partner.look} className="size-full translate-y-1" />
        </Portrait>
        {unread > 0 && (
          <span className="absolute -top-1 -left-1.5 grid h-6 min-w-6 place-items-center rounded-full bg-destructive px-1 text-xs font-bold text-white tabular-nums shadow-sm">
            {formatCount(unread)}
          </span>
        )}
      </span>
      {line && (
        <span
          className={cn(
            slim,
            'absolute top-12.5 right-0 max-w-32 truncate rounded-full px-2 py-0.5 text-xs font-bold tabular-nums',
            angry && 'text-destructive',
          )}
        >
          {line}
        </span>
      )}
    </button>
  )
}

function Goal({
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
  const more = useId()
  const { Icon, label, urgent } = next
  return (
    <section
      data-over-map
      aria-label="To do"
      className={cn(
        slim,
        'pointer-events-auto max-w-full justify-self-start rounded-[1.125rem] upright:max-w-[calc(100%-3.5rem)]',
        open ? 'w-80 sideways:w-73' : 'w-65.5',
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={more}
        onClick={() => setOpen(!open)}
        className={cn(
          'relative flex h-9 w-full items-center gap-2 rounded-[1.125rem] pr-2.5 text-left text-sm font-extrabold after:absolute after:-inset-y-1 after:inset-x-0 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring',
          open
            ? 'rounded-b-none bg-primary pl-3.5 text-primary-foreground'
            : 'pl-1',
        )}
      >
        {!open && (
          <span
            className={cn(
              'grid size-7 shrink-0 place-items-center rounded-full',
              urgent
                ? 'bg-destructive text-white'
                : 'bg-accent text-accent-foreground',
            )}
          >
            <Icon className="size-4.5" />
          </span>
        )}
        <span className="mr-auto min-w-0 truncate">
          {open ? (prize ?? 'To do') : label}
        </span>
        {prize && (
          <Wishes
            met={wishesMet}
            className={cn(
              '[&>svg]:size-3.5',
              open ? 'text-accent' : 'text-primary',
            )}
          />
        )}
        <ChevronIcon
          className={cn('size-4.5 shrink-0', open && 'rotate-180')}
        />
      </button>
      <div
        id={more}
        hidden={!open}
        className="max-h-[45dvh] overflow-y-auto overscroll-contain p-1 sideways:max-h-[calc(100dvh-8rem)]"
        onClick={() => setOpen(false)}
      >
        <Task task={next} isNext />
        {others.map((task) => (
          <Task key={task.label} task={task} />
        ))}
      </div>
    </section>
  )
}

function SmallNeed({
  label,
  Icon,
  level,
}: {
  label: string
  Icon: Icon
  level: number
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
        className="h-2.5 w-11.5 max-[22rem]:w-7"
        color={low ? 'bg-destructive' : undefined}
      />
    </div>
  )
}

function Fact({
  Icon,
  label,
  children,
}: {
  Icon: Icon
  label: string
  children: ReactNode
}) {
  return (
    <p className="flex items-center gap-1">
      <Icon className="size-4.5" />
      <span className="sr-only">{label}</span>
      {children}
    </p>
  )
}
