import { cn } from 'cn'
import { useEffect, useRef, useState } from 'react'
import { findItem, itemName } from '../../../convex/lib/catalog'
import { featureItem } from '../features'
import type { Additions, Beckoning, Icon, Work } from '../features/feature'
import { PawIcon } from '../features/walkies/icons'
import type { House } from '../types'
import { push, stopWalking, takeStick } from '../world/walker'
import { Bar } from './bar'
import { OwnCard } from './hud'
import type { You } from './hud'
import {
  BoxIcon,
  CrossIcon,
  DotsIcon,
  HandsIcon,
  MapIcon,
  PhoneIcon,
} from './icons'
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
  work,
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
  work: Work | null
  chatOpen: boolean
  onMap: (() => void) | null
  onPhone: (() => void) | null
  onPutBack: () => void
}) {
  return (
    <div onContextMenu={(event) => event.preventDefault()}>
      <Stick walked={walked} isLocked={work !== null} />
      <div
        className={cn(
          'pointer-events-none absolute right-4 bottom-4 z-20 flex flex-col items-end gap-3.5 select-none *:pointer-events-auto',
          offer?.open && 'sideways:flex-row',
          chatOpen && 'upright:hidden',
        )}
      >
        {work ? (
          <Working {...work} />
        ) : (
          <>
            {offer?.open ? (
              <Choices {...offer} />
            ) : (
              <div className="flex flex-col items-end gap-3.5 sideways:flex-row sideways:gap-3">
                {you && (
                  <div className={cn(chatOpen && 'max-[40rem]:hidden')}>
                    <OwnCard you={you} small />
                  </div>
                )}
                <nav
                  aria-label="Map and phone"
                  className="flex gap-3 empty:hidden"
                >
                  {!carrying && beckon && (
                    <RoundButton
                      Icon={PawIcon}
                      label={beckon.label}
                      className="bg-primary text-white"
                      onClick={beckon.run}
                    />
                  )}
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
              </div>
            )}
            <div className="flex items-end gap-3">
              {house && carrying && (
                <Held
                  key={carrying}
                  {...{ house, carrying, inHand, onPutBack }}
                />
              )}
              {tricks && (
                <Tricks
                  tricks={
                    offer
                      ? tricks.filter(({ isAlwaysShown }) => isAlwaysShown)
                      : tricks
                  }
                />
              )}
              {(offer || !tricks) && <Use offer={offer} />}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function Working({ label, now, of, stop }: Work) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        data-over-map
        onClick={stop}
        className={cn(
          'press flex h-11 items-center gap-1.5 rounded-full bg-card pr-4 pl-3 text-[0.9375rem] font-extrabold text-card-foreground',
          focusRing,
        )}
      >
        <CrossIcon className="size-4.5" />
        Stop
      </button>
      <section
        data-over-map
        role="status"
        className="grid h-14.5 w-43 content-center gap-1.5 rounded-[1.25rem] bg-card px-4 text-card-foreground shadow-md"
      >
        <p className="flex items-baseline justify-between text-[0.9375rem] font-black">
          {label}
          <span className="text-sm font-bold text-muted-foreground tabular-nums">
            {now} of {of}
          </span>
        </p>
        <Bar share={(now - 0.5) / of} className="h-2.5" />
      </section>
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
        'press grid size-11 shrink-0 place-items-center rounded-full',
        focusRing,
        className,
      )}
    >
      <Icon className="size-5.5" />
    </button>
  )
}

function Use({ offer }: { offer: Offered | null }) {
  if (!offer)
    return (
      <span
        aria-hidden="true"
        className="block h-14.5 w-24 rounded-full border-3 border-card/50"
      />
    )
  const { at, actions, open, onOpen } = offer
  const several = actions.length > 1
  const lead = several
    ? actions.find(({ leads, off }) => leads && !off)
    : actions[0]
  const says = lead ? lead.label : (at.name ?? 'Choose')
  const runs = !open && lead !== undefined
  return (
    <>
      {several && runs && (
        <button
          type="button"
          data-over-map
          aria-haspopup="menu"
          aria-label="More to do here"
          onClick={() => onOpen(true)}
          className={cn(
            'press mb-1.75 grid size-11 shrink-0 place-items-center rounded-full bg-card text-card-foreground',
            focusRing,
          )}
        >
          <DotsIcon className="size-5.5" />
        </button>
      )}
      <button
        type="button"
        data-over-map
        aria-haspopup={runs ? undefined : 'menu'}
        aria-expanded={runs ? undefined : open}
        aria-label={open ? 'Close' : undefined}
        onClick={() => (runs ? lead.run() : onOpen(!open))}
        className={cn(
          'press grid min-h-14.5 max-w-40 min-w-24 place-items-center rounded-[1.8125rem] bg-accent px-4.5 py-2 leading-tight font-black text-balance text-accent-foreground',
          says.length > 16 ? 'text-[0.9375rem]' : 'text-[1.0625rem]',
          focusRing,
        )}
      >
        {open ? <CrossIcon className="size-7" /> : says}
      </button>
    </>
  )
}

/** Listens on the window, because the button may be gone before the finger lifts. */
function holdWith(finger: number, hold: (isDown: boolean) => void) {
  const letGo = ({ pointerId }: PointerEvent) => {
    if (pointerId !== finger) return
    window.removeEventListener('pointerup', letGo)
    window.removeEventListener('pointercancel', letGo)
    hold(false)
  }
  window.addEventListener('pointerup', letGo)
  window.addEventListener('pointercancel', letGo)
  hold(true)
}

function Tricks({ tricks }: { tricks: NonNullable<Additions['tricks']> }) {
  return (
    <div
      role="group"
      aria-label="While you ride"
      className="grid grid-cols-2 gap-3 empty:hidden has-only:grid-cols-1"
    >
      {tricks.map(({ id, label, ...does }) => (
        <button
          key={id}
          type="button"
          data-over-map
          onPointerDown={({ pointerId }) =>
            'run' in does ? does.run() : holdWith(pointerId, does.hold)
          }
          onClick={({ detail }) => detail === 0 && 'run' in does && does.run()}
          className={cn(
            'press grid size-16 touch-none place-items-center rounded-full bg-accent text-sm leading-tight font-black text-accent-foreground',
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
      className="flex max-h-[50dvh] flex-col gap-3 overflow-y-auto overscroll-contain p-1 pb-1.5 sideways:max-h-[calc(100dvh-2rem)]"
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
      className="mb-1 grid justify-items-center rounded-2xl bg-card text-card-foreground shadow-md"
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
        className={cn('grid size-12 place-items-center p-1', focusRing)}
      >
        {item ? <ItemPicture itemId={item.id} /> : <Icon className="size-7" />}
      </button>
    </section>
  )
}

function Stick({ walked, isLocked }: { walked: boolean; isLocked: boolean }) {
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
  useEffect(() => {
    if (isLocked) letGo()
  }, [isLocked])
  return (
    <div
      role="group"
      aria-label="Walk"
      className="absolute bottom-0 left-0 z-10 h-[44%] w-[56%] touch-none select-none sideways:h-[68%] sideways:w-[42%]"
      onPointerDown={(event) => {
        if (from.current || isLocked) return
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
          'pointer-events-none absolute grid size-28 place-items-center rounded-full border-3 border-card/75 bg-foreground/20 transition-opacity sideways:size-25',
          at ? '-translate-1/2' : 'bottom-4 left-4',
          isLocked && 'opacity-35',
        )}
        style={at ? { left: at.x, top: at.y } : undefined}
      >
        <span
          ref={knob}
          className="grid size-11 place-items-center rounded-full bg-card text-xs font-black text-card-foreground shadow-md"
        >
          {!walked && 'Walk'}
        </span>
      </span>
    </div>
  )
}
