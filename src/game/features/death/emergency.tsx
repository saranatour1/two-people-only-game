import { cn } from 'cn'
import type { ReactNode } from 'react'
import type { Sinking } from '../../../../convex/lib/death'
import { card } from '../../ui/hud'
import { HeartIcon, PhoneIcon } from '../../ui/icons'
import { Button } from '~/components/ui/button'

const seconds = new Intl.NumberFormat('en-GB', {
  style: 'unit',
  unit: 'second',
  unitDisplay: 'long',
  maximumFractionDigits: 0,
})
const left = (until: number, now: number) =>
  seconds.format(Math.max(0, Math.ceil((until - now) / 1_000)))

const FEELS: Record<Sinking['cause'], string> = {
  salad: 'Your stomach has made a decision, and it is not good news.',
  train: 'You do not feel well.',
  sleepless: 'The floor looks soft. Go to bed right now, or get help.',
  scratch: 'That is a lot of scratches. The room is going round.',
  worn: 'Your knees are not sure about you any more.',
}
const LOOKS: Record<Sinking['cause'], string> = {
  salad: 'went pale and is holding their belly. It was the potato salad.',
  train: 'does not look well.',
  sleepless: 'is falling asleep standing up.',
  scratch: 'has lost to the pet, and is swaying.',
  worn: 'is very pale, and says everything is fine.',
}

/** Above the phone, for as long as the 112 can still do something. */
export function Emergency({
  sinking,
  name,
  isDown,
  isNear,
  now,
  onCall,
}: {
  sinking: Sinking
  /** The partner who is ill. Null when it is you. */
  name: string | null
  isDown: boolean
  /** Whether you are in the same place as they are. */
  isNear: boolean
  now: number
  /** Null for whoever cannot call. */
  onCall: (() => void) | null
}) {
  const { cause, help, until } = sinking
  const title = name
    ? isDown
      ? `${name} has collapsed`
      : `${name} looks terrible`
    : isDown
      ? 'You have collapsed'
      : 'You feel terrible'
  const story = help
    ? name
      ? isNear
        ? `Stay with ${name}. Hold their hand if they let you.`
        : 'They will find the door by themselves.'
      : 'Somebody is on their way. Try not to die.'
    : name
      ? isDown
        ? `They do not answer. There is time for ${left(until, now)}.`
        : `${name} ${LOOKS[cause]}`
      : isDown
        ? 'You can see under the furniture. Nobody has cleaned there.'
        : FEELS[cause]
  return (
    <>
      {!name && <Fading share={isDown ? 1 : 0.45} />}
      <section
        role="alert"
        aria-label={title}
        className={cn(card, 'relative grid w-80 gap-3.5 p-4')}
      >
        <div className="flex items-start gap-3">
          <Badge>
            <HeartIcon className="size-6 fill-current" />
          </Badge>
          <div className="min-w-0">
            <h2 className="text-lg leading-tight font-black">{title}</h2>
            <p className="mt-0.5 text-sm text-pretty">{story}</p>
          </div>
        </div>
        {help ? (
          <p className="text-sm font-semibold tabular-nums">
            {help.at > now
              ? `The ambulance is there in ${left(help.at, now)}.`
              : 'The ambulance is here.'}
          </p>
        ) : onCall ? (
          <Button
            variant="destructive"
            className="h-12 gap-2.5 text-base"
            onClick={onCall}
          >
            <PhoneIcon className="size-5" />
            Call 112
          </Button>
        ) : (
          <p className="text-sm font-semibold tabular-nums">
            {name
              ? 'You cannot call from here.'
              : `Somebody has to call 112 within ${left(until, now)}.`}
          </p>
        )}
      </section>
    </>
  )
}

const Badge = ({ children }: { children: ReactNode }) => (
  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-destructive text-white shadow-md">
    {children}
  </span>
)

/** It gets dark from the edges. */
const Fading = ({ share }: { share: number }) => (
  <div
    aria-hidden="true"
    className="pointer-events-none fixed inset-0 -z-10 transition-opacity duration-2000"
    style={{
      opacity: share,
      background:
        'radial-gradient(ellipse at center, transparent 25%, rgb(10 14 16 / 0.55) 70%, rgb(10 14 16 / 0.9))',
    }}
  />
)
