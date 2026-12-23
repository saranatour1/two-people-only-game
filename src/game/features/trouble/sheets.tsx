import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  APOLOGY_PRICE,
  BIKE_PRICE,
  COMPLAINTS,
  DETAILS,
  PLUMBER_PRICE,
  LOCK_LASTS,
  LOCK_PRICE,
  finderReward,
} from '../../../../convex/lib/trouble'
import type { Answer, Trouble } from '../../../../convex/lib/trouble'
import { findTownsperson } from '../../../../convex/lib/townspeople'
import { Sheet } from '../../ui/sheet'
import { FINDS, SALE_HINT } from './places'
import { Button } from '~/components/ui/button'
import { formatMoney } from '~/lib/format'

const clock = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' })

/** A stolen bike, as far as the players know. */
export type BikeNews = {
  id: string
  places: Array<string>
  found: boolean
  back: boolean
  at: { x: number; z: number; turn: number } | null
}

/** What the buttons do. Each closes the sheet first, so its answer shows. */
export type Choices = {
  bringWallet: () => void
  settleWallet: (keep: boolean) => void
  callPlumber: () => void
  openParcel: () => void
  answerDoor: (answer: Answer) => void
  answerScam: (answer: 'pay' | 'block' | 'play') => void
  getBike: (pay: boolean) => void
  buyLock: () => void
}

export const ownerName = (id: string) => findTownsperson(id)?.name ?? 'Someone'

function Page({
  title,
  onClose,
  onBike,
  children,
}: {
  title: string
  onClose: () => void
  /** The other thing that is wrong, when there are two. */
  onBike?: () => void
  children: ReactNode
}) {
  return (
    <Sheet
      title={title}
      className="w-[min(380px,calc(100vw-2rem))]"
      onClose={onClose}
    >
      <div className="grid gap-3 text-sm">{children}</div>
      {onBike && (
        <Button variant="link" className="mt-3 h-9 px-0" onClick={onBike}>
          About your bike
        </Button>
      )}
    </Sheet>
  )
}

const Choice = ({
  children,
  onClick,
  main = false,
}: {
  children: ReactNode
  onClick: () => void
  main?: boolean
}) => (
  <Button
    variant={main ? 'default' : 'outline'}
    className="h-11"
    onClick={onClick}
  >
    {children}
  </Button>
)
const Choosing = ({ children }: { children: ReactNode }) => (
  <div className="mt-1 grid gap-2">{children}</div>
)

type SheetProps = {
  now: Trouble
  /** What the owner is called here, if there is one. */
  owner: string
  /** In the flat, where the caller and the parcel are. */
  atHome: boolean
  /** Holds the parcel already. */
  carrying: boolean
  /** The partner, if they hold it. */
  carrier: string | null
  alone: boolean
  petName: string
  species: string
  choices: Choices
  onClose: () => void
  onBike?: () => void
}

export function TroubleSheet({
  now,
  owner,
  atHome,
  carrying,
  carrier,
  alone,
  petName,
  species,
  choices,
  onClose,
  onBike,
}: SheetProps) {
  switch (now.kind) {
    case 'wallet':
      if (!now.found)
        return (
          <Page title="A lost wallet" onClose={onClose} onBike={onBike}>
            <p>
              Somebody dropped it in town. Go out, open the map and look around
              “Something on the ground”.
            </p>
          </Page>
        )
      return (
        <Page
          title={`The wallet of ${owner}`}
          onClose={onClose}
          onBike={onBike}
        >
          <p className="text-3xl font-semibold tabular-nums">
            {formatMoney(now.cash)}
          </p>
          <p>{DETAILS[now.detail]}</p>
          <p>
            Bring it back for about {formatMoney(finderReward(now.cash))}. Your
            map knows where {owner} is.
          </p>
          <Choosing>
            <Choice main onClick={choices.bringWallet}>
              Bring it back
            </Choice>
            <Choice onClick={() => choices.settleWallet(true)}>
              Keep the cash
            </Choice>
          </Choosing>
        </Page>
      )
    case 'leak':
      return (
        <Page title="The sink leaks" onClose={onClose} onBike={onBike}>
          <ul className="grid gap-1.5">
            <li>
              {now.open
                ? 'Turn the water off at the sink.'
                : 'The water is off.'}
            </li>
            <li>
              {now.puddles.length === 0
                ? 'The floor is dry.'
                : `Mop the floor. ${now.puddles.length} ${now.puddles.length === 1 ? 'puddle' : 'puddles'} left.`}
            </li>
          </ul>
          <p>
            At {clock.format(now.endsAt)} it reaches the neighbours, and they
            send bills.
          </p>
          <Choosing>
            <Choice main onClick={onClose}>
              Get to it
            </Choice>
            <Choice onClick={choices.callPlumber}>
              Call a plumber, {formatMoney(PLUMBER_PRICE)}
            </Choice>
          </Choosing>
        </Page>
      )
    case 'parcel':
      return (
        <Page title="Not your parcel" onClose={onClose} onBike={onBike}>
          <p>
            It is for {owner}.{' '}
            {carrying
              ? 'Your map knows where that is.'
              : carrier
                ? `${carrier} is carrying it.`
                : 'It waits by your front door. Deliver it for a tip, or find out what is in it.'}
          </p>
          {atHome && !carrier && (
            <Choosing>
              <Choice main onClick={onClose}>
                Leave it closed
              </Choice>
              <Choice onClick={choices.openParcel}>Open it</Choice>
            </Choosing>
          )}
        </Page>
      )
    case 'complaint':
      return (
        <Page title="Herr Brammer" onClose={onClose} onBike={onBike}>
          <p>“{COMPLAINTS[now.about]}”</p>
          {atHome ? (
            <Choosing>
              <Choice main onClick={() => choices.answerDoor('sorry')}>
                Say sorry, {formatMoney(APOLOGY_PRICE)} for the stairwell fund
              </Choice>
              {!alone && (
                <Choice onClick={() => choices.answerDoor('partner')}>
                  Blame your partner
                </Choice>
              )}
              <Choice onClick={() => choices.answerDoor('pet')}>
                Blame {petName}
              </Choice>
              <Choice onClick={() => choices.answerDoor('argue')}>Argue</Choice>
            </Choosing>
          ) : (
            <p>
              He is at your door until {clock.format(now.endsAt)}. Go home and
              talk to him.
            </p>
          )}
        </Page>
      )
    case 'scam':
      return (
        <Scam
          key={now.id}
          asks={now.asks}
          species={species}
          choices={choices}
          onClose={onClose}
          onBike={onBike}
        />
      )
  }
}

/** You, and what your "child" says to that. */
const chat = (species: string) =>
  [
    ['Which one of my children is this?', 'the favourite one'],
    [
      `I only have a ${species}.`,
      `yes mum. it is me. the ${species}. i need a phone`,
    ],
  ] as const

function Scam({
  asks,
  species,
  choices,
  onClose,
  onBike,
}: {
  asks: number
  species: string
  choices: Choices
  onClose: () => void
  onBike?: () => void
}) {
  const [said, setSaid] = useState(0)
  const lines = chat(species)
  return (
    <Page title="Unknown number" onClose={onClose} onBike={onBike}>
      <ul className="grid gap-2" aria-live="polite">
        <Bubble>
          hi mum my phone fell in the toilet this is my new number. can you send{' '}
          {formatMoney(asks)} quick. do not call
        </Bubble>
        {lines.slice(0, said).map(([you, they]) => (
          <li key={you} className="grid gap-2">
            <Bubble mine>{you}</Bubble>
            <Bubble>{they}</Bubble>
          </li>
        ))}
      </ul>
      <Choosing>
        <Choice
          main
          onClick={() =>
            said < lines.length ? setSaid(said + 1) : choices.answerScam('play')
          }
        >
          {said === 0 ? 'Play along' : 'Keep going'}
        </Choice>
        <Choice onClick={() => choices.answerScam('block')}>Block</Choice>
        <Choice onClick={() => choices.answerScam('pay')}>
          Send {formatMoney(asks)}
        </Choice>
      </Choosing>
    </Page>
  )
}

const Bubble = ({
  mine = false,
  children,
}: {
  mine?: boolean
  children: ReactNode
}) => (
  <p
    className={
      mine
        ? 'ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2 text-primary-foreground'
        : 'w-fit max-w-[85%] rounded-2xl rounded-bl-sm bg-muted px-3.5 py-2'
    }
  >
    {children}
  </p>
)

/** The last thing they found. The very last place is where to go next. */
const lastFind = ({ places }: BikeNews) =>
  FINDS[(places.at(-2) ?? 'lock') as keyof typeof FINDS]

export const LockSheet = ({
  onBuy,
  onClose,
}: {
  onBuy: () => void
  onClose: () => void
}) => (
  <Page title="A better lock" onClose={onClose}>
    <p>
      Heavier than the bike. It stops {LOCK_LASTS} thieves, and then it is
      tired.
    </p>
    <Choosing>
      <Choice main onClick={onBuy}>
        Buy it, {formatMoney(LOCK_PRICE)}
      </Choice>
      <Choice onClick={onClose}>Not now</Choice>
    </Choosing>
  </Page>
)

export function BikeSheet({
  bike,
  atBike,
  riding,
  rider,
  choices,
  onClose,
}: {
  bike: BikeNews
  /** In front of the bike, and not only reading about it. */
  atBike: boolean
  riding: boolean
  /** The partner, if they are pushing it. */
  rider: string | null
  choices: Choices
  onClose: () => void
}) {
  if (bike.back)
    return (
      <Page title="Your bike is back" onClose={onClose}>
        <p>
          {riding
            ? 'Push it home and lock it in front of your house.'
            : rider
              ? `${rider} is pushing it home.`
              : 'It stands where you left it, and it is on your map. Push it home and lock it up.'}
        </p>
      </Page>
    )
  if (bike.found && atBike)
    return (
      <Page title="Your own bike, for sale" onClose={onClose}>
        <p>
          Same scratch, same bell mark, same chewing gum. A sign says{' '}
          {formatMoney(BIKE_PRICE)}. Nobody is around.
        </p>
        <Choosing>
          <Choice main onClick={() => choices.getBike(true)}>
            Buy it back, {formatMoney(BIKE_PRICE)}
          </Choice>
          <Choice onClick={() => choices.getBike(false)}>Just take it</Choice>
        </Choosing>
      </Page>
    )
  return (
    <Page title="Your bike is gone" onClose={onClose}>
      <p>
        {bike.places.length
          ? lastFind(bike)
          : 'Only the lock is left, in front of your house. Take a look at it.'}
      </p>
      {bike.places.length > 0 && (
        <p>
          {bike.found
            ? `${SALE_HINT} “Your bike?” is on your map.`
            : 'The next clue is on your map.'}
        </p>
      )}
    </Page>
  )
}
