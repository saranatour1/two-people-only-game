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
import { Health, Need, Portrait, Task, Wishes, card, whereIs } from './hud'
import type { Hud } from './hud'
import {
  BoxIcon,
  BowlIcon,
  ChevronIcon,
  ClockIcon,
  CoinIcon,
  CrossIcon,
  PhoneIcon,
  PlayIcon,
} from './icons'
import { InviteButton } from './invite-button'
import { RoundButton } from './touch-controls'
import { formatCount, formatGameDay, formatGameTime } from '~/lib/format'

export function TouchHud({
  house,
  partner,
  partnerHealth,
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
}: Omit<ComponentProps<typeof Hud>, 'you' | 'beckon' | 'phoneOpen'> & {
  unread: number
  onChat: () => void
}) {
  const now = useNow()
  const food = needLevel('food', house.needs.food, now)
  const fun = needLevel('fun', house.needs.fun, now)
  return (
    <div className="pointer-events-none absolute inset-x-3 top-3 z-20 grid justify-items-start gap-3 select-none *:pointer-events-auto landscape:max-w-md">
      <div
        data-over-map
        className={cn('flex items-start gap-2', partner && 'portrait:min-h-20')}
      >
        <div className="flex items-center">
          <Portrait
            className={cn(
              'z-10 size-14',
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
              card,
              '-ml-3 grid gap-1 rounded-l-none py-1.5 pr-3 pl-5',
            )}
          >
            <Need label="Food" Icon={BowlIcon} level={food} />
            <Need label="Fun" Icon={PlayIcon} level={fun} />
          </div>
        </div>
        <div className="grid justify-items-start gap-1">
          <Pill Icon={CoinIcon} label="Money">
            {formatCount(house.wallet)}
          </Pill>
          <Pill Icon={ClockIcon} label="Time in the game">
            {formatGameDay(now)} {formatGameTime(now)}
          </Pill>
          {meter && (
            <Pill Icon={meter.Icon} label={meter.label}>
              {meter.time}
              <span className="ml-1 empty:hidden">{meter.price}</span>
            </Pill>
          )}
        </div>
      </div>
      {!mapOpen && next && (
        <Goal {...{ next, others, prize, wishesMet }} key={next.label} />
      )}
      {!mapOpen && house.deliveries.length > 0 && (
        <ul data-over-map aria-label="On the way" className="flex gap-3">
          {boxesOf(house.deliveries).map((box) => (
            <li
              key={box[0].id}
              aria-label="Parcel"
              className={cn(card, 'flex h-8 items-center gap-2 px-2.5')}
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
      {children}
      <div className="pointer-events-none! fixed top-3 right-3 flex items-start gap-3 *:pointer-events-auto">
        {mapOpen && (
          <RoundButton
            Icon={PhoneIcon}
            label="Phone"
            className="bg-sea text-white"
            onClick={onPhone}
          />
        )}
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
            health={partnerHealth}
            second={house.players[0]?._id !== partner.id}
            says={whereIs(partner, place, now)}
          />
        ) : (
          <InviteButton house={house} now={now} onRenew={onRenewCode} />
        )}
      </div>
    </div>
  )
}

function PartnerButton({
  partner,
  health,
  second,
  says,
  mood,
  unread,
  onChat,
}: {
  partner: NonNullable<ComponentProps<typeof Hud>['partner']>
  health: number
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
      className="grid max-w-28 justify-items-end rounded-2xl focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-accent"
    >
      <span className="relative block">
        <Portrait
          className={cn(
            'size-14',
            angry || health <= NEED_ALARM_LEVEL
              ? 'bg-destructive'
              : second
                ? 'bg-second'
                : 'bg-primary',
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
      <span
        className={cn(
          card,
          'relative grid max-w-full justify-items-end rounded-xl px-2 py-0.5',
          line ? '-mt-4' : '-mt-2',
        )}
      >
        {line && (
          <span
            className={cn(
              'max-w-full truncate text-xs font-bold tabular-nums',
              angry && 'text-destructive',
            )}
          >
            {line}
          </span>
        )}
        <Health level={health} bar="w-9" />
      </span>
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
      className={cn(card, 'w-full max-w-md overflow-hidden')}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={more}
        onClick={() => setOpen(!open)}
        className="flex h-12 w-full items-center gap-2.5 pr-3 pl-1.5 text-left focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring"
      >
        <span
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-xl',
            urgent
              ? 'bg-destructive text-white'
              : 'bg-accent text-accent-foreground',
          )}
        >
          <Icon className="size-6" />
        </span>
        <span className="mr-auto min-w-0 truncate font-black">{label}</span>
        {prize && !open && <Wishes met={wishesMet} className="text-primary" />}
        <ChevronIcon className={cn('size-5 shrink-0', open && 'rotate-180')} />
      </button>
      <div
        id={more}
        hidden={!open}
        className="max-h-[45dvh] overflow-y-auto overscroll-contain"
      >
        {prize && (
          <div className="flex items-center gap-3 bg-primary px-3.5 py-1.5 text-primary-foreground">
            <h2 className="mr-auto min-w-0 text-sm font-bold">{prize}</h2>
            <Wishes met={wishesMet} />
          </div>
        )}
        <div className="p-1.5" onClick={() => setOpen(false)}>
          {(next.detail || next.run) && <Task task={next} isNext />}
          {others.map((task) => (
            <Task key={task.label} task={task} />
          ))}
        </div>
      </div>
    </section>
  )
}

function Pill({
  Icon,
  label,
  children,
}: {
  Icon: Icon
  label: string
  children: ReactNode
}) {
  return (
    <p className="flex h-6.5 items-center gap-1 rounded-full bg-foreground pr-2.5 pl-1 text-sm font-black whitespace-nowrap text-background tabular-nums">
      <Icon className="size-5" />
      <span className="sr-only">{label}</span>
      {children}
    </p>
  )
}
