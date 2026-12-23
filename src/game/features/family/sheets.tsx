import { cn } from 'cn'
import { useMutation } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import type { ReactNode } from 'react'
import { api } from '../../../../convex/_generated/api'
import { RING, TAKE_HOME, taxClassOf } from '../../../../convex/lib/family'
import type { Ask, TaxClass } from '../../../../convex/lib/family'
import { Sheet } from '../../ui/sheet'
import { useAction } from '../../use-action'
import type { FeatureGame } from '../feature'
import { Button } from '~/components/ui/button'
import { formatMoney } from '~/lib/format'

type News = NonNullable<FunctionReturnType<typeof api.family.current>>

const CLASS_IS: Record<TaxClass, string> = {
  I: 'single',
  III: 'married',
  IV: 'married',
  V: 'married',
}
const percent = new Intl.NumberFormat('en-US', {
  style: 'percent',
  signDisplay: 'exceptZero',
})

/** Rings and tax classes, in one drawer. */
export function FamilySheet({
  game,
  family,
  onGo,
}: {
  game: FeatureGame
  family: News
  /** To the registry office. */
  onGo: () => void
}) {
  const { house, me } = game
  const { problem, run } = useAction()
  const takeBack = useMutation(api.family.takeBack)
  const answer = useMutation(api.family.answer)
  const askToPart = useMutation(api.family.askToPart)
  const partner = house.players.find(({ _id }) => _id !== me._id) ?? null
  const { ask, married, engaged } = family
  const classOf = (id: string) =>
    taxClassOf({ married: married ?? undefined }, id, house.players.length)
  return (
    <Sheet
      title="Family"
      className="w-[min(30rem,calc(100vw-2rem))]"
      onClose={game.close}
    >
      <div className="grid gap-3">
        {married && partner && (
          <ul className="grid auto-cols-fr grid-flow-col gap-2">
            {[{ _id: me._id, name: 'You' }, partner].map(({ _id, name }) => (
              <TaxCard key={_id} name={name} taxClass={classOf(_id)} />
            ))}
          </ul>
        )}

        {ask && partner && (
          <Card strong>
            {ask.by === me._id ? (
              <>
                <p className="mr-auto">Waiting for {partner.name}.</p>
                <Button
                  variant="outline"
                  className="h-10 text-card-foreground"
                  onClick={() => void run(() => takeBack())}
                >
                  Take it back
                </Button>
              </>
            ) : (
              <>
                <p className="w-full font-semibold">
                  {questionOf(ask, partner.name, me._id)}
                </p>
                <Button
                  className="h-11 flex-1"
                  onClick={() =>
                    void run(() => answer({ id: ask.id, yes: true }))
                  }
                >
                  Yes
                </Button>
                <Button
                  variant="outline"
                  className="h-11 flex-1 text-card-foreground"
                  onClick={() =>
                    void run(() => answer({ id: ask.id, yes: false }))
                  }
                >
                  Not now
                </Button>
              </>
            )}
          </Card>
        )}

        {!partner && <p>Invite your partner first. Then you can marry.</p>}
        {partner && !ask && !married && !engaged && (
          <Propose name={partner.name} run={run} />
        )}
        {engaged && partner && (
          <Card>
            <p className="mr-auto">
              You are engaged. Meet at the registry office to marry.
            </p>
            <Button className="h-11" onClick={onGo}>
              Go to the registry office
            </Button>
          </Card>
        )}
        {married && partner && !ask && (
          <Classes mine={classOf(me._id)} name={partner.name} run={run} />
        )}

        {(married || engaged) && partner && !ask && (
          <Button
            variant="ghost"
            className="h-10 justify-self-start"
            onClick={() => void run(() => askToPart())}
          >
            Suggest separating
          </Button>
        )}
        <p role="status" className="text-sm font-medium empty:hidden">
          {problem}
        </p>
      </div>
    </Sheet>
  )
}

function questionOf(ask: Ask, name: string, me: string) {
  switch (ask.kind) {
    case 'marry':
      return ask.why === 'love'
        ? `${name} wants to marry you. For love.`
        : `${name} wants to marry you. For the tax class.`
    case 'classes':
      return !ask.top
        ? `${name} wants tax class IV for both of you.`
        : ask.top === me
          ? `${name} wants tax class III for you and V for themselves.`
          : `${name} wants tax class III, and V for you.`
    case 'part':
      return `${name} thinks you should separate.`
  }
}

const Card = ({
  strong,
  children,
}: {
  strong?: boolean
  children: ReactNode
}) => (
  <div
    className={cn(
      'flex flex-wrap items-center gap-3 rounded-xl px-4 py-3',
      strong ? 'bg-accent text-accent-foreground' : 'bg-muted',
    )}
  >
    {children}
  </div>
)

function TaxCard({ name, taxClass }: { name: string; taxClass: TaxClass }) {
  const change = TAKE_HOME[taxClass] - 1
  return (
    <li className="flex items-center gap-3 rounded-xl bg-muted px-4 py-3">
      <span
        aria-label={`Tax class ${taxClass}`}
        className="grid h-14 min-w-14 place-items-center rounded-lg bg-primary px-2 text-3xl font-bold text-primary-foreground"
      >
        {taxClass}
      </span>
      <div className="min-w-0">
        <p className="truncate font-semibold">{name}</p>
        <p className="text-sm">{CLASS_IS[taxClass]}</p>
        {change !== 0 && (
          <p className="text-sm font-semibold tabular-nums">
            {percent.format(change)} pay
          </p>
        )}
      </div>
    </li>
  )
}

type Run = ReturnType<typeof useAction>['run']

function Propose({ name, run }: { name: string; run: Run }) {
  const propose = useMutation(api.family.propose)
  return (
    <Card>
      <p className="w-full font-semibold">
        Marry {name}? The ring costs {formatMoney(RING)}.
      </p>
      <Button
        className="h-11 flex-1"
        onClick={() => void run(() => propose({ why: 'love' }))}
      >
        For love
      </Button>
      <Button
        variant="outline"
        className="h-11 flex-1"
        onClick={() => void run(() => propose({ why: 'tax' }))}
      >
        For the tax class
      </Button>
    </Card>
  )
}

function Classes({
  mine,
  name,
  run,
}: {
  mine: TaxClass
  name: string
  run: Run
}) {
  const askForClasses = useMutation(api.family.askForClasses)
  const choices = [
    { id: 'III', label: `III for you, V for ${name}` },
    { id: 'IV', label: 'IV for both' },
    { id: 'V', label: `V for you, III for ${name}` },
  ] as const
  return (
    <Card>
      <p className="w-full font-semibold">Change tax classes</p>
      <div className="grid w-full gap-2">
        {choices
          .filter(({ id }) => id !== mine)
          .map(({ id, label }) => (
            <Button
              key={id}
              variant="outline"
              className="h-11"
              onClick={() => void run(() => askForClasses({ mine: id }))}
            >
              {label}
            </Button>
          ))}
      </div>
    </Card>
  )
}
