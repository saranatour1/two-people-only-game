import { useAuthActions } from '@convex-dev/auth/react'
import { useMutation, useQuery } from 'convex/react'
import { Suspense, lazy, useEffect, useState } from 'react'
import { api } from '../../convex/_generated/api'
import type { NeedName } from '../../convex/lib/catalog'
import {
  FOODS,
  MAX_PLAYERS,
  NEED_ALARM_LEVEL,
  SHIFTS,
  TOYS,
  findItem,
  needLevel,
} from '../../convex/lib/catalog'
import type { House, Me } from './types'
import { useAction } from './use-action'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Progress } from '~/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import {
  formatClock,
  formatCount,
  formatMoney,
  formatSignedMoney,
  formatStamp,
} from '~/lib/format'

const Room = lazy(() => import('./room'))

type Run = ReturnType<typeof useAction>['run']

export function GameScreen({ me, house }: { me: Me; house: House }) {
  const [tab, setTab] = useState('home')
  const { problem, run, clear } = useAction()
  const takeBox = useMutation(api.house.takeBoxFromTrash)
  const playWithBox = useMutation(api.house.playWithBox)
  const now = useNow()
  const levels = {
    food: needLevel('food', house.needs.food, now),
    fun: needLevel('fun', house.needs.fun, now),
  }

  return (
    <main className="grid h-dvh grid-rows-[42dvh_minmax(0,1fr)] bg-room lg:grid-cols-[minmax(0,1fr)_25rem] lg:grid-rows-1">
      <div className="relative min-h-0 min-w-0">
        <Suspense
          fallback={
            <p className="grid h-full place-items-center text-room-foreground">
              Opening the door…
            </p>
          }
        >
          <Room
            house={house}
            hungry={levels.food <= NEED_ALARM_LEVEL}
            bored={levels.fun <= NEED_ALARM_LEVEL}
            onTrash={() => void run(() => takeBox())}
            onBox={() => void run(() => playWithBox())}
            onBowl={() => setTab('home')}
          />
        </Suspense>
        <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 bg-linear-to-b from-room via-room/70 to-transparent p-4 pb-10 text-room-foreground">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {house.petName}
            </h1>
            <p className="text-sm">
              {house.players.map((player) => player.name).join(' and ')}
            </p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-semibold tabular-nums">
              {formatMoney(house.wallet)}
            </p>
            <p className="text-sm tabular-nums">
              {formatMoney(house.wasted)} wasted
            </p>
          </div>
        </header>
      </div>

      <section className="flex min-h-0 flex-col gap-4 rounded-t-2xl bg-card p-4 text-card-foreground lg:rounded-none lg:p-5">
        <div className="grid grid-cols-2 gap-4">
          <NeedBar name="food" label="Food" level={levels.food} />
          <NeedBar name="fun" label="Fun" level={levels.fun} />
        </div>
        <p
          role="status"
          className="empty:sr-only text-sm font-medium text-destructive"
        >
          {problem}
        </p>
        <Tabs
          value={tab}
          onValueChange={(value) => {
            setTab(String(value))
            clear()
          }}
          className="min-h-0 flex-1"
        >
          <TabsList className="h-10! w-full">
            <TabsTrigger value="home">Home</TabsTrigger>
            <TabsTrigger value="shop">Shop</TabsTrigger>
            <TabsTrigger value="work">Work</TabsTrigger>
            <TabsTrigger value="diary">Diary</TabsTrigger>
          </TabsList>
          <TabsContent value="home" className="min-h-0 overflow-y-auto">
            <HomeTab house={house} run={run} goToShop={() => setTab('shop')} />
          </TabsContent>
          <TabsContent value="shop" className="min-h-0 overflow-y-auto">
            <ShopTab house={house} run={run} />
          </TabsContent>
          <TabsContent value="work" className="min-h-0 overflow-y-auto">
            <WorkTab me={me} house={house} run={run} />
          </TabsContent>
          <TabsContent value="diary" className="min-h-0 overflow-y-auto">
            <DiaryTab />
          </TabsContent>
        </Tabs>
      </section>
    </main>
  )
}

function useNow() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

function NeedBar({
  name,
  label,
  level,
}: {
  name: NeedName
  label: string
  level: number
}) {
  const low = level <= NEED_ALARM_LEVEL
  return (
    <div className="grid gap-1.5">
      <div className="flex justify-between text-sm">
        <span id={`need-${name}`} className="font-medium">
          {label}
        </span>
        <span className="tabular-nums">
          {low ? 'Low' : `${Math.round(level)}%`}
        </span>
      </div>
      <Progress
        value={level}
        aria-labelledby={`need-${name}`}
        className={
          low
            ? '**:data-[slot=progress-indicator]:bg-destructive **:data-[slot=progress-track]:h-2'
            : '**:data-[slot=progress-track]:h-2'
        }
      />
    </div>
  )
}

function Verdict({ house, itemId }: { house: House; itemId: string }) {
  const verdict = house.learned.find(
    (entry) => entry.itemId === itemId,
  )?.verdict
  if (!verdict) return null
  if (verdict === 'loves') return <Badge>Loves it</Badge>
  if (verdict === 'okay') return <Badge variant="secondary">Will eat it</Badge>
  return (
    <Badge variant="outline">
      {findItem(itemId)?.kind === 'toy' ? 'Prefers the box' : 'Refuses it'}
    </Badge>
  )
}

function Row({
  title,
  detail,
  badge,
  action,
}: {
  title: string
  detail: string
  badge?: React.ReactNode
  action: React.ReactNode
}) {
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
          {title}
          {badge}
        </p>
        <p className="text-muted-foreground">{detail}</p>
      </div>
      {action}
    </li>
  )
}

function HomeTab({
  house,
  run,
  goToShop,
}: {
  house: House
  run: Run
  goToShop: () => void
}) {
  const feed = useMutation(api.house.feed)
  const play = useMutation(api.house.play)
  const playWithBox = useMutation(api.house.playWithBox)
  const takeBox = useMutation(api.house.takeBoxFromTrash)
  const owned = Object.entries(house.inventory).flatMap(([itemId, amount]) => {
    const item = findItem(itemId)
    return item && amount > 0 ? [{ item, amount }] : []
  })

  return (
    <div className="grid gap-4 py-2">
      {house.players.length < MAX_PLAYERS && (
        <p className="rounded-lg bg-accent p-3 text-accent-foreground">
          You are alone with the cat. Give someone this house code:{' '}
          <strong className="text-base tracking-widest select-all">
            {house.joinCode}
          </strong>
        </p>
      )}
      {house.deliveries.length > 0 && (
        <ul className="grid gap-1">
          {house.deliveries.map((delivery) => (
            <li key={delivery.id}>
              {findItem(delivery.itemId)?.name} arrives at{' '}
              {formatClock(delivery.arrivesAt)}
            </li>
          ))}
        </ul>
      )}
      <ul className="divide-y">
        {owned.map(({ item, amount }) => (
          <Row
            key={item.id}
            title={amount > 1 ? `${item.name} × ${amount}` : item.name}
            detail={item.blurb}
            badge={<Verdict house={house} itemId={item.id} />}
            action={
              item.kind === 'food' ? (
                <Button
                  onClick={() => void run(() => feed({ itemId: item.id }))}
                >
                  Serve
                </Button>
              ) : (
                <Button
                  onClick={() => void run(() => play({ itemId: item.id }))}
                >
                  {house.learned.some((entry) => entry.itemId === item.id)
                    ? 'Play'
                    : 'Unbox'}
                </Button>
              )
            }
          />
        ))}
        {house.boxes > 0 && (
          <Row
            title={
              house.boxes > 1
                ? `Cardboard box × ${house.boxes}`
                : 'Cardboard box'
            }
            detail="From the trash. It cost nothing."
            action={
              <Button onClick={() => void run(() => playWithBox())}>
                Offer
              </Button>
            }
          />
        )}
        <Row
          title="Trash can"
          detail="There is usually a box in there."
          action={
            <Button variant="outline" onClick={() => void run(() => takeBox())}>
              Take a box
            </Button>
          }
        />
      </ul>
      {!owned.some(({ item }) => item.kind === 'food') && (
        <p>
          The pantry is empty.{' '}
          <Button variant="link" className="h-auto p-0" onClick={goToShop}>
            Go shopping
          </Button>
        </p>
      )}
    </div>
  )
}

function ShopTab({ house, run }: { house: House; run: Run }) {
  const order = useMutation(api.house.order)
  return (
    <div className="grid gap-4 py-2">
      <p className="text-muted-foreground">
        Delivery takes 20 seconds. No refunds once {house.petName} has seen it.
      </p>
      {[
        { title: 'Food', items: FOODS },
        { title: 'Toys', items: TOYS },
      ].map(({ title, items }) => (
        <section key={title}>
          <h2 className="text-base font-semibold">{title}</h2>
          <ul className="divide-y">
            {items.map((item) => (
              <Row
                key={item.id}
                title={item.name}
                detail={item.blurb}
                badge={<Verdict house={house} itemId={item.id} />}
                action={
                  <Button
                    variant="outline"
                    className="tabular-nums"
                    aria-label={`Buy ${item.name} for ${formatMoney(item.price)}`}
                    onClick={() => void run(() => order({ itemId: item.id }))}
                  >
                    {formatMoney(item.price)}
                  </Button>
                }
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function WorkTab({ me, house, run }: { me: Me; house: House; run: Run }) {
  const startShift = useMutation(api.house.startShift)
  const working = house.players.filter((player) => player.shift)
  return (
    <div className="grid gap-4 py-2">
      {working.map(({ _id, name, shift }) => (
        <p
          key={_id}
          className="rounded-lg bg-accent p-3 text-accent-foreground"
        >
          {_id === me._id ? 'You are' : `${name} is`} at work: {shift?.name}.
          Back at {formatStamp(shift?.endsAt ?? 0)} with{' '}
          {formatMoney(shift?.pay ?? 0)}.
        </p>
      ))}
      <p className="text-muted-foreground">
        Shifts finish even if you close the game.
      </p>
      <ul className="divide-y">
        {SHIFTS.map((shift) => (
          <Row
            key={shift.id}
            title={shift.name}
            detail={`${shift.blurb}. Pays ${formatMoney(shift.pay)}.`}
            action={
              <Button
                onClick={() =>
                  void run(() => startShift({ shiftId: shift.id }))
                }
              >
                Start
              </Button>
            }
          />
        ))}
      </ul>
    </div>
  )
}

function DiaryTab() {
  const events = useQuery(api.households.diary)
  const world = useQuery(api.stats.world)
  const leave = useMutation(api.households.leave)
  const { signOut } = useAuthActions()
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="grid gap-4 py-2">
      {world && (
        <p className="rounded-lg bg-accent p-3 text-accent-foreground">
          Your house is number {formatCount(world.rank)} of{' '}
          {formatCount(world.houses)} for money wasted on a cat. Worldwide
          totals: {formatCount(world.mealsRefused)} refused at dinner,{' '}
          {formatCount(world.boxesChosen)} box over toy.
        </p>
      )}
      <ol className="divide-y">
        {events?.map((event) => (
          <li key={event._id} className="flex justify-between gap-3 py-3">
            <div>
              <p>{event.text}</p>
              <time
                dateTime={new Date(event._creationTime).toISOString()}
                className="text-muted-foreground"
              >
                {formatStamp(event._creationTime)}
              </time>
            </div>
            {event.money !== undefined && (
              <span className="font-medium tabular-nums">
                {formatSignedMoney(event.money)}
              </span>
            )}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2 border-t pt-4">
        <Button variant="outline" onClick={() => void signOut()}>
          Sign out
        </Button>
        {confirming ? (
          <>
            <Button variant="destructive" onClick={() => void leave()}>
              Yes, move out
            </Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Stay
            </Button>
          </>
        ) : (
          <Button variant="ghost" onClick={() => setConfirming(true)}>
            Move out
          </Button>
        )}
      </div>
    </div>
  )
}
