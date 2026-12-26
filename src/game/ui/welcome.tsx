import { asset } from '~/assets'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { defaultLook } from '../../../convex/lib/look'
import { WISHES_A_DAY } from '../../../convex/lib/favourite'
import { SofaIcon } from '../features/anger/icons'
import type { Icon } from '../features/feature'
import { PawIcon } from '../features/walkies/icons'
import type { Renamed } from '../../../convex/lib/names'
import { isExpired } from '../../../convex/lib/joinCode'
import { inviteLink, stopsWorking } from '../invite'
import type { House } from '../types'
import { Face } from './face'
import { HeartIcon } from './icons'
import { Sheet } from './sheet'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'

const WIDTH = 'w-[min(27rem,calc(100vw-2rem))]'

export function InviteSheet({
  house: { petName, joinCode, joinCodeExpiresAt },
  now,
  onRenew,
  onClose,
}: {
  house: House
  now: number
  onRenew: () => void
  onClose: () => void
}) {
  const [copiedLink, setCopiedLink] = useState<string | null>(null)
  const link = inviteLink(joinCode)
  const copied = copiedLink === link

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopiedLink(link)
    } catch {
      document.querySelector<HTMLInputElement>('#invite-link')?.select()
    }
  }

  if (!joinCodeExpiresAt || isExpired(joinCodeExpiresAt, now))
    return (
      <Sheet
        title={`${petName} needs two people`}
        className={WIDTH}
        onClose={onClose}
      >
        <p>Your invite link has expired.</p>
        <Button className="mt-4 mb-1.5 h-12 px-6 text-base" onClick={onRenew}>
          New invite link
        </Button>
      </Sheet>
    )

  return (
    <Sheet
      title={`${petName} needs two people`}
      className={WIDTH}
      onClose={onClose}
    >
      <p>
        Send this link to your partner or a friend. It opens on a laptop or a
        phone. {stopsWorking(joinCodeExpiresAt, now)}.
      </p>
      <Input
        id="invite-link"
        aria-label="Invite link"
        readOnly
        value={link}
        onFocus={(event) => event.currentTarget.select()}
        className="mt-4 h-12 text-base md:text-base"
      />
      <div className="mt-4 flex flex-wrap gap-4 px-0.5 pb-1.5">
        <Button className="h-12 px-6 text-base" onClick={() => void copy()}>
          {copied ? 'Copied' : 'Copy link'}
        </Button>
        <Button
          variant="outline"
          className="h-12 px-5 text-base"
          onClick={onClose}
        >
          {copied ? 'Done' : 'Later'}
        </Button>
      </div>
    </Sheet>
  )
}

export function RenamedSheet({
  renamed: { player, pet },
  onClose,
}: {
  renamed: Renamed
  onClose: () => void
}) {
  return (
    <Sheet
      title={player ? `You are ${player} now` : `Your pet is ${pet} now`}
      className={WIDTH}
      onClose={onClose}
    >
      <p>
        {player ? 'Your username' : 'That name'} looked like self-promotion, so
        we picked a new one.
        {player && ' You still sign in with your username.'}
        {player && pet && ` Your pet’s name did too, so it is ${pet} now.`}
      </p>
      <Button className="mt-4 mb-1.5 h-12 w-full text-base" onClick={onClose}>
        Close
      </Button>
    </Sheet>
  )
}

export function EveningSheet({
  house: { petName, look, players },
  partnerName,
  onClose,
}: {
  house: House
  partnerName: string
  onClose: () => void
}) {
  const [first, second] = players.map((player, index) => (
    <span
      key={player._id}
      className={`size-20 overflow-hidden rounded-full shadow-lg ${index ? 'bg-second' : 'bg-primary'}`}
    >
      <Face
        look={player.look ?? defaultLook(index ? 1 : 0)}
        className="size-full translate-y-1"
      />
    </span>
  ))
  return (
    <Sheet
      title={`Whose lap will ${petName} pick?`}
      className={WIDTH}
      onClose={onClose}
    >
      <div
        aria-hidden="true"
        className="flex items-center justify-center gap-4 pt-1 touch:landscape:hidden"
      >
        {first}
        <span className="size-26 overflow-hidden rounded-full bg-accent shadow-lg">
          <img
            src={asset(`/looks/${look}.webp`)}
            alt=""
            className="size-full scale-115 object-cover"
          />
        </span>
        {second}
      </div>
      <ol className="mt-5 grid gap-3.5">
        <Part Icon={PawIcon}>
          {petName} makes {WISHES_A_DAY} wishes. They show over its head.
        </Part>
        <Part Icon={HeartIcon}>
          Make them come true faster than {partnerName}.
        </Part>
        <Part Icon={SofaIcon}>
          Then sit on the sofa together, and it picks one lap.
        </Part>
      </ol>
      <Button className="mt-5 mb-1.5 h-12 w-full text-base" onClick={onClose}>
        Start the evening
      </Button>
    </Sheet>
  )
}

function Part({ Icon, children }: { Icon: Icon; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3.5">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary">
        <Icon className="size-7" />
      </span>
      <span className="leading-snug font-semibold">{children}</span>
    </li>
  )
}
