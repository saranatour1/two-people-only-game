import { cn } from 'cn'
import { useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { beginWait, onProgress, progress } from './progress'
import { Paw } from './ui/paws'

/**
 * The page shows this before any of the game is there, so nothing big may come
 * along with it, such as three.js. Drawings that need more are in `on-the-way.tsx`.
 */
export const INK_COLOR = 'var(--foreground)'

/** Two loading screens this close together are one wait, in milliseconds. */
const SAME_WAIT_WITHIN_MS = 300
let began: CSSNumberish | null = null
let endedAt = -Infinity
/** The last loading screen, while it fades away. */
let leaving: Element | null = null

/** Lines of small talk in every list, as many as `loading.css` has turns. */
const LINES_PER_LIST = 6
const FIRST_LINE = '--first-line'
/** Begins with another line on every visit. Runs in the page, ahead of the game. */
export const PICK_LINE = `document.body.style.setProperty('${FIRST_LINE}',Math.floor(Math.random()*${LINES_PER_LIST}))`

const moveFrom = (root: Element, start: CSSNumberish | null) => {
  for (const one of root.getAnimations({ subtree: true })) one.startTime = start
}

/**
 * Leaves a picture of the loading screen behind that fades, so that the game
 * opens softly. Whatever comes next can be used at once: it is only a picture.
 */
function fadeAway(root: HTMLElement) {
  // Nobody has seen a wait that was this short.
  if (Number(getComputedStyle(root).opacity) < 0.5) return
  const picture = root.cloneNode(true) as HTMLElement
  picture.removeAttribute('role')
  picture.setAttribute('aria-hidden', 'true')
  picture.style.pointerEvents = 'none'
  root.after(picture)
  moveFrom(picture, began)
  leaving = picture
  picture
    .animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 350,
      // The first frames of the game take the longest.
      delay: 100,
      fill: 'both',
    })
    .finished.finally(() => picture.remove())
}

/**
 * While the game starts, one loading screen takes over from another a few times.
 * Each goes on where the last one was, instead of starting again.
 */
function useOneWait() {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const here = root.current!
    leaving?.remove()
    leaving = null
    if (performance.now() - endedAt > SAME_WAIT_WITHIN_MS) {
      began = null
      beginWait()
      // The page itself has picked the very first one.
      if (endedAt > 0)
        document.body.style.setProperty(
          FIRST_LINE,
          String(Math.floor(Math.random() * LINES_PER_LIST)),
        )
    }
    began ??=
      here.getAnimations({ subtree: true })[0]?.startTime ??
      document.timeline.currentTime
    moveFrom(here, began)
    return () => {
      endedAt = performance.now()
      fadeAway(here)
    }
  }, [])
  return root
}

/**
 * One part of a drawing. Every part that moves is an element of its own, so the
 * browser keeps moving it while the game keeps the page busy.
 */
export function Part({
  move,
  at,
  children,
}: {
  /** The name of its animation in `loading.css`. */
  move?: string
  /** What it turns around, in the drawing. */
  at?: [x: number, y: number]
  children: ReactNode
}) {
  return (
    <svg
      viewBox="0 0 300 200"
      className={cn('absolute inset-0 size-full overflow-visible', move)}
      style={around(at)}
      stroke={INK_COLOR}
      strokeWidth="3.5"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill="none"
    >
      {children}
    </svg>
  )
}

/** Several parts that move as one. */
export const Together = ({
  move,
  at,
  children,
}: {
  move?: string
  at?: [x: number, y: number]
  children: ReactNode
}) => (
  <div className={cn('absolute inset-0', move)} style={around(at)}>
    {children}
  </div>
)

const around = (at?: [number, number]): CSSProperties | undefined =>
  at && { transformOrigin: `${at[0] / 3}% ${at[1] / 2}%` }

export const FUR = 'var(--fur, #eb9a55)'
export const LIGHT_FUR = 'var(--fur-light, #fbe3c4)'
export const DARK_FUR = 'var(--fur-dark, #c06a2c)'

const Mirrored = ({ children }: { children: ReactNode }) => (
  <>
    {children}
    <g transform="scale(-1 1)">{children}</g>
  </>
)

/** An arm, a leg or a tail: a thick line with an outline. */
export const Limb = ({
  d,
  color,
  width = 9,
}: {
  d: string
  color: string
  width?: number
}) => (
  <>
    <path d={d} strokeWidth={width + 7} />
    <path d={d} strokeWidth={width} stroke={color} />
  </>
)

const Eyes = {
  asleep: (
    <Mirrored>
      <path d="M10 1c3 4 9 4 12 0" />
    </Mirrored>
  ),
  awake: (
    <Mirrored>
      <ellipse cx="16" cy="0" rx="6.5" ry="7.5" fill="#fff3c4" />
      <ellipse
        cx="16"
        cy="0"
        rx="3.5"
        ry="5.5"
        fill={INK_COLOR}
        stroke="none"
      />
    </Mirrored>
  ),
  /** One eye, to see whether it is worth getting up. */
  peeking: (
    <>
      <path d="M10 1c3 4 9 4 12 0" />
      <ellipse cx="-16" cy="0" rx="6.5" ry="5" fill="#fff3c4" />
      <ellipse
        cx="-14"
        cy="0"
        rx="2.5"
        ry="3.5"
        fill={INK_COLOR}
        stroke="none"
      />
    </>
  ),
  stubborn: (
    <Mirrored>
      <path d="M9.5-1a6.5 7.5 0 0 0 13 0z" fill="#fff3c4" />
      <ellipse
        cx="16"
        cy="1.5"
        rx="2.5"
        ry="3"
        fill={INK_COLOR}
        stroke="none"
      />
      <path d="M7-1l17-2" />
    </Mirrored>
  ),
}

/** Your pet's head, with its middle at `x` and `y`. */
export function Head({
  x,
  y,
  eyes,
}: {
  x: number
  y: number
  eyes: 'sleepy' | 'awake' | 'stubborn'
}) {
  const here = `translate(${x} ${y})`
  return (
    <>
      <Part move="twitch" at={[x - 22, y - 20]}>
        <path
          transform={here}
          className="if-up"
          d="M-35-4l1-38c0-5 4-6 8-3l20 18z"
          fill={FUR}
        />
      </Part>
      <Part>
        <g transform={here}>
          <path
            className="if-up"
            d="M35-4l-1-38c0-5-4-6-8-3L6-27z"
            fill={FUR}
          />
          <path
            d="M0-32c26 0 39 16 39 35 0 20-19 29-39 29S-39 23-39 3C-39-16-26-32 0-32z"
            fill={FUR}
          />
          <g className="if-cat" stroke={DARK_FUR} strokeWidth="4.5">
            <path d="M0-27v10M-11-25l2 8M11-25l-2 8" />
          </g>
          <g stroke="none">
            <ellipse
              className="if-cat"
              cy="17"
              rx="18"
              ry="11"
              fill={LIGHT_FUR}
            />
            <path
              className="if-dog"
              d="M0-26c6 0 5 18 9 24 6 6 11 10 11 18 0 9-10 13-20 13s-20-4-20-13c0-8 5-12 11-18 4-6 3-24 9-24z"
              fill={LIGHT_FUR}
            />
            <g fill="#f0617a" opacity="0.45">
              <ellipse cx="-27" cy="13" rx="6" ry="4" />
              <ellipse cx="27" cy="13" rx="6" ry="4" />
            </g>
            <path
              className="if-cat"
              d="M-5 9.500h10L0 15z"
              fill="#d9607a"
              strokeWidth="2"
              stroke={INK_COLOR}
            />
            <ellipse
              className="if-dog"
              cy="10"
              rx="7.5"
              ry="5.5"
              fill={INK_COLOR}
            />
          </g>
          {eyes === 'stubborn' ? (
            <path d="M-7 23c4-4 10-4 14 0" />
          ) : (
            <path d="M0 15v3c-1 5-8 5-9 1M0 18c1 5 8 5 9 1" />
          )}
          <g className="if-cat" strokeWidth="2">
            <path d="M-30 17l-17-3M-30 22l-16 3M30 17l17-3M30 22l16 3" />
          </g>
          {eyes === 'stubborn' && Eyes.stubborn}
          <g className="if-down">
            <Mirrored>
              <path
                d="M22-27c18-6 27 8 26 24-1 13-6 20-12 18-8-3-8-24-20-37z"
                fill={DARK_FUR}
              />
            </Mirrored>
          </g>
        </g>
      </Part>
      {eyes === 'sleepy' && (
        <>
          <Part move="asleep">
            <g transform={here}>{Eyes.asleep}</g>
          </Part>
          <Part move="peeking">
            <g transform={here}>{Eyes.peeking}</g>
          </Part>
        </>
      )}
      {eyes === 'awake' && (
        <Part move="blink" at={[x, y]}>
          <g transform={here}>{Eyes.awake}</g>
        </Part>
      )}
    </>
  )
}

/** At home: it sleeps in the box, whatever you paid for its bed. */
const Asleep = () => (
  <>
    <Part>
      <ellipse cx="150" cy="176" rx="142" ry="21" fill="#c4683f" />
      <ellipse
        cx="150"
        cy="176"
        rx="127"
        ry="15.5"
        stroke="#ecdcb4"
        strokeWidth="2.5"
      />
      <path d="M70 108l14-20h132l14 20z" fill="#7d5130" />
    </Part>
    <Part move="swish" at={[204, 104]}>
      <Limb d="M204 104c4-20 22-22 20-44" color={FUR} width={10} />
    </Part>
    <Together move="breathe" at={[142, 110]}>
      <Head x={142} y={84} eyes="sleepy" />
    </Together>
    <Part>
      <path d="M70 108l-32 17 14-23 32-14z" fill="#e6b878" />
      <path d="M230 108l32 17-14-23-32-14z" fill="#e6b878" />
      <path d="M70 108h160v66c0 3-2 5-5 5H75c-3 0-5-2-5-5z" fill="#d9a462" />
      <path d="M70 108h160l-9 19H79z" fill="#e6b878" />
      <path
        d="M112 101c0-5 16-5 16 0v13c0 6-16 6-16 0zM156 101c0-5 16-5 16 0v13c0 6-16 6-16 0z"
        fill={LIGHT_FUR}
      />
    </Part>
  </>
)

/** What there is to know while you wait. Each list has `LINES` of them. */
const LINES_AT_HOME = [
  'The box was free. The toy was not.',
  'You pay the rent. It owns the flat.',
  'It loves you both. One of you more.',
  'Yesterday’s favourite food is today’s insult.',
  'Tonight it picks a lap. Be nice.',
  'It is not asleep. It is ignoring you.',
]
const LINES_ON_THE_ROAD = [
  'On Sundays everything is shut. Everything.',
  'Other people’s bottles are money. That is Pfand.',
  'The supermarket shuts at ten. The hunger does not.',
  'Whoever stays home gets the cuddles.',
  'The office closes at six. So does its heart.',
  'Buy the food it likes. It has changed its mind.',
]

const Lines = ({ lines }: { lines: ReadonlyArray<string> }) => (
  <div
    // Between the buttons at the bottom of a small window.
    className="mx-auto mt-1 grid max-w-[max(14rem,calc(100vw-37rem))]"
    aria-hidden="true"
  >
    {lines.map((line, turn) => (
      <p
        key={line}
        className="line col-start-1 row-start-1 text-base font-medium text-balance"
        style={{ '--turn': turn } as CSSProperties}
      >
        {line}
      </p>
    ))}
  </div>
)

const STEPS = 8
const stepsDone = () => Math.floor(progress() * STEPS)

/** Paw prints that go as far as the loading has. */
function Trail() {
  const done = useSyncExternalStore(onProgress, stepsDone, () => 0)
  return (
    <svg
      viewBox="0 0 176 26"
      className="trail mx-auto mt-2 h-6"
      fill={INK_COLOR}
      aria-hidden="true"
    >
      {Array.from({ length: STEPS }, (_, step) => (
        <g
          key={step}
          className={step < done ? 'done' : step === done ? 'next' : undefined}
        >
          <Paw x={11 + step * 22} y={step % 2 ? 9 : 17} />
        </g>
      ))}
    </svg>
  )
}

/** For the waits that take the whole screen. Nothing in it has to load. */
export function Loading({
  text = 'Waking the pet…',
  soon = false,
  outside = false,
  children = <Asleep />,
}: {
  /** What is on its way. */
  text?: string
  /** Leaves out a wait that is too short to notice. */
  soon?: boolean
  /** Draws a street instead of the flat. */
  outside?: boolean
  children?: ReactNode
}) {
  return (
    <div
      ref={useOneWait()}
      role="status"
      className={cn(
        'loading absolute inset-0 grid place-items-center overflow-hidden',
        outside ? 'bg-[#bcd3dc]' : 'bg-[#ecdcb8]',
        soon && 'soon',
      )}
    >
      <div className="relative aspect-3/2 w-[min(27rem,86vw)] -translate-y-6">
        <div
          className={cn(
            'absolute inset-x-[-100vw] top-[65.5%] h-dvh border-t-4 border-foreground',
            outside ? 'bg-[#b9b4aa]' : 'bg-[#d0985f]',
          )}
        />
        {/* The skirting board. */}
        {!outside && (
          <div className="absolute inset-x-[-100vw] top-[60%] h-[5.5%] border-t-4 border-foreground bg-[#fbf4e6]" />
        )}
        {children}
        <div className="absolute inset-x-0 top-[104%] text-center text-foreground">
          <p className="text-xl font-black">{text}</p>
          <Trail />
          <Lines lines={outside ? LINES_ON_THE_ROAD : LINES_AT_HOME} />
        </div>
      </div>
    </div>
  )
}
