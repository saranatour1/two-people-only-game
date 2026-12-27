import { cn } from 'cn'
import { useEffect, useRef, useState } from 'react'
import { findItem, itemName } from '../../../convex/lib/catalog'
import { featureItem } from '../features'
import type { Additions, Beckoning, Icon } from '../features/feature'
import { PawIcon } from '../features/walkies/icons'
import type { House } from '../types'
import { push, stopWalking, takeStick } from '../world/walker'
import { OwnCard, card } from './hud'
import type { You } from './hud'
import { BoxIcon, CrossIcon, HandsIcon, MapIcon, PhoneIcon } from './icons'
import { ItemPicture } from './item-picture'
import type { Offered } from './offer'
import { pushed } from './stick'

const focusRing =
  'focus-visible:outline-3 focus-visible:outline-offset-5 focus-visible:outline-accent'

export function TouchControls({
  house,
  you,
  offer,
  walked,
  carrying,
  inHand,
  tricks,
  beckon,
  chatOpen,
  onMap,
  onPhone,
  onPutBack,
}: {
  house: House | null
  you: You | null
  offer: Offered | null
  walked: boolean
  carrying: string | null
  inHand: Additions['inHand']
  tricks: Additions['tricks']
  beckon: Beckoning | null
  chatOpen: boolean
  onMap: (() => void) | null
  onPhone: (() => void) | null
  onPutBack: () => void
}) {
  return (
    <div onContextMenu={(event) => event.preventDefault()}>
      <Stick walked={walked} />
      <div className="pointer-events-none absolute right-4 bottom-6 z-20 flex flex-col items-end gap-4 select-none *:pointer-events-auto">
        {you && !offer?.open && (
          <div className={cn(chatOpen && 'max-md:portrait:hidden')}>
            <OwnCard you={you} small />
          </div>
        )}
        {offer?.open ? (
          <Choices {...offer} />
        ) : (
          (onMap || onPhone) && (
            <nav
              aria-label="Map and phone"
              className={cn(
                'flex flex-col gap-4 landscape:flex-row',
                chatOpen && 'max-md:portrait:hidden',
              )}
            >
              {onMap && (
                <RoundButton
                  Icon={MapIcon}
                  label="Map"
                  className="bg-leaf text-white"
                  onClick={onMap}
                />
              )}
              {onPhone && (
                <RoundButton
                  Icon={PhoneIcon}
                  label="Phone"
                  className="bg-sea text-white"
                  onClick={onPhone}
                />
              )}
            </nav>
          )
        )}
        <div className="flex items-end gap-4">
          {house && carrying && (
            <Held key={carrying} {...{ house, carrying, inHand, onPutBack }} />
          )}
          {!offer?.open && !carrying && beckon && (
            <RoundButton
              Icon={PawIcon}
              label={beckon.label}
              className="bg-primary text-white"
              onClick={beckon.run}
            />
          )}
          {tricks && !offer ? (
            <Tricks tricks={tricks} />
          ) : (
            <Use offer={offer} />
          )}
        </div>
      </div>
    </div>
  )
}

export function RoundButton({
  Icon,
  label,
  className,
  onClick,
}: {
  Icon: Icon
  label: string
  className: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      data-over-map
      aria-label={label}
      onClick={onClick}
      className={cn(
        'press grid size-14 shrink-0 place-items-center rounded-full',
        focusRing,
        className,
      )}
    >
      <Icon className="size-7" />
    </button>
  )
}

function Use({ offer }: { offer: Offered | null }) {
  if (!offer)
    return (
      <span
        aria-hidden="true"
        className="block size-23 rounded-full border-4 border-card/60"
      />
    )
  const { at, actions, open, onOpen } = offer
  const [only] = actions
  const several = actions.length > 1
  const says = several ? (at.name ?? 'Choose') : only.label
  return (
    <button
      type="button"
      data-over-map
      aria-haspopup={several ? 'menu' : undefined}
      aria-expanded={several ? open : undefined}
      aria-label={open ? 'Close' : undefined}
      onClick={() => (several ? onOpen(!open) : only.run())}
      className={cn(
        'press grid min-h-23 max-w-40 min-w-23 place-items-center rounded-[2.875rem] bg-accent px-4 py-2 leading-tight font-black text-balance text-accent-foreground',
        says.length > 16 ? 'text-base' : 'text-lg',
        focusRing,
      )}
    >
      {open ? <CrossIcon className="size-8" /> : says}
    </button>
  )
}

function Tricks({ tricks }: { tricks: NonNullable<Additions['tricks']> }) {
  return (
    <div role="group" aria-label="Tricks" className="grid grid-cols-2 gap-3">
      {tricks.map(({ id, label, run }) => (
        <button
          key={id}
          type="button"
          data-over-map
          onPointerDown={run}
          onClick={({ detail }) => detail === 0 && run()}
          className={cn(
            'press grid size-18 touch-none place-items-center rounded-full bg-accent text-sm leading-tight font-black text-accent-foreground',
            focusRing,
          )}
        >
          <span className="w-min">{label}</span>
        </button>
      ))}
    </div>
  )
}

function Choices({ at, actions, onOpen }: Offered) {
  useEffect(stopWalking, [])
  return (
    <div
      role="menu"
      aria-label={at.name}
      className="flex max-h-[50dvh] flex-col gap-3 overflow-y-auto overscroll-contain p-1 pb-1.5"
    >
      {at.note && (
        <p
          role="presentation"
          className="justify-self-end rounded-full bg-foreground px-3 py-1 text-sm font-bold text-background"
        >
          {at.note}
        </p>
      )}
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          role="menuitem"
          onClick={() => {
            onOpen(false)
            action.run()
          }}
          className={cn(
            'press min-h-12 max-w-64 shrink-0 rounded-2xl bg-card px-5 py-1.5 text-lg leading-tight font-bold text-card-foreground',
            focusRing,
          )}
        >
          {action.label}
        </button>
      ))}
    </div>
  )
}

function Held({
  house,
  carrying,
  inHand,
  onPutBack,
}: {
  house: House
  carrying: string
  inHand: Additions['inHand']
  onPutBack: () => void
}) {
  const [open, setOpen] = useState(false)
  const item = findItem(carrying)
  const own = featureItem(carrying)
  const isBox = carrying === 'box'
  const more = inHand?.inBag ? null : inHand
  const name = item
    ? itemName(item, house.species)
    : isBox
      ? 'Cardboard box'
      : (more?.name ?? own?.name ?? 'Your hands are full')
  const Icon = isBox ? BoxIcon : (more?.Icon ?? own?.Icon ?? HandsIcon)
  const putBack =
    item || isBox
      ? 'Put it back'
      : own?.putBack === undefined
        ? 'Put it down'
        : own.putBack
  return (
    <section
      data-over-map
      aria-label="In your hands"
      className={cn(card, 'grid justify-items-center')}
    >
      {open && putBack && (
        <button
          type="button"
          onClick={onPutBack}
          className={cn(
            'press m-2.5 mb-1 h-11 rounded-xl bg-white px-3 text-sm font-bold whitespace-nowrap',
            focusRing,
          )}
        >
          {putBack}
        </button>
      )}
      <button
        type="button"
        aria-label={name}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={cn('grid size-14 place-items-center p-1', focusRing)}
      >
        {item ? <ItemPicture itemId={item.id} /> : <Icon className="size-8" />}
      </button>
    </section>
  )
}

function Stick({ walked }: { walked: boolean }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null)
  const knob = useRef<HTMLSpanElement>(null)
  const from = useRef<{ x: number; y: number; id: number } | null>(null)
  useEffect(() => stopWalking, [])
  const letGo = () => {
    if (!from.current) return
    from.current = null
    knob.current!.style.translate = ''
    setAt(null)
    stopWalking()
  }
  return (
    <div
      role="group"
      aria-label="Walk"
      className="absolute bottom-0 left-0 z-10 h-[44%] w-[56%] touch-none select-none landscape:h-[68%] landscape:w-[42%]"
      onPointerDown={(event) => {
        if (from.current) return
        const { currentTarget, clientX, clientY, pointerId } = event
        currentTarget.setPointerCapture(pointerId)
        const { left, top } = currentTarget.getBoundingClientRect()
        from.current = { x: clientX, y: clientY, id: pointerId }
        takeStick()
        setAt({ x: clientX - left, y: clientY - top })
      }}
      onPointerMove={({ clientX, clientY, pointerId }) => {
        if (from.current?.id !== pointerId) return
        const { knob: to, ...way } = pushed(
          clientX - from.current.x,
          clientY - from.current.y,
        )
        knob.current!.style.translate = `${to.x}px ${to.y}px`
        push(way)
      }}
      onPointerUp={({ pointerId }) => {
        if (from.current?.id === pointerId) letGo()
      }}
      onLostPointerCapture={letGo}
    >
      <span
        className={cn(
          'pointer-events-none absolute grid size-32 place-items-center rounded-full border-4 border-card/70 bg-foreground/30',
          at ? '-translate-1/2' : 'bottom-6 left-5',
        )}
        style={at ? { left: at.x, top: at.y } : undefined}
      >
        <span
          ref={knob}
          className="grid size-16 place-items-center rounded-full bg-card text-sm font-black text-card-foreground shadow-lg"
        >
          {!walked && 'Walk'}
        </span>
      </span>
    </div>
  )
}
