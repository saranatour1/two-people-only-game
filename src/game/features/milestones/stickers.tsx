import { cn } from 'cn'
import type { ReactNode } from 'react'

const INK = '#2a1e20'
const PAPER = '#fffdf6'
const YELLOW = '#ffc93c'
const ORANGE = '#f0872f'
const RED = '#d9412f'
const PINK = '#f29bb2'
const GREEN = '#4a9d57'
const TEAL = '#1b9a94'
const BLUE = '#3f82cf'
const SKY = '#a9d8ee'
const PURPLE = '#8d63c7'
const BROWN = '#a8693a'
const CARDBOARD = '#d9a566'
const GREY = '#b9b6b4'

const HEART =
  'M50 82C26 64 16 51 16 37c0-22 26-27 34-8 8-19 34-14 34 8 0 14-10 27-34 45z'

const paw = (x: number, y: number, size: number, fill = INK) => (
  <g
    transform={`translate(${x} ${y}) scale(${size})`}
    fill={fill}
    stroke="none"
  >
    <path d="M0-2c7 0 14 8 14 14 0 7-7 7-14 5-7 2-14 2-14-5 0-6 7-14 14-14z" />
    <ellipse cx="-15" cy="-5" rx="4.5" ry="6.5" />
    <ellipse cx="-6" cy="-14" rx="4.5" ry="6.5" />
    <ellipse cx="6" cy="-14" rx="4.5" ry="6.5" />
    <ellipse cx="15" cy="-5" rx="4.5" ry="6.5" />
  </g>
)

const word = (text: string, x: number, y: number, size: number, fill = INK) => (
  <text
    x={x}
    y={y}
    fontSize={size}
    fontWeight="900"
    textAnchor="middle"
    fill={fill}
    stroke="none"
  >
    {text}
  </text>
)

export const STICKERS: Record<string, ReactNode> = {
  two: (
    <>
      <path d="M36 56L24 16" stroke={INK} strokeWidth="11" />
      <path d="M36 56L24 16" stroke={BLUE} strokeWidth="5" />
      <path d="M62 56l14-40" stroke={INK} strokeWidth="11" />
      <path d="M62 56l14-40" stroke={RED} strokeWidth="5" />
      <path d="M14 13l15-5 4 13-15 5z" fill={PAPER} />
      <path d="M71 8l15 5-4 13-15-5z" fill={PAPER} />
      <path d="M26 48h48l-5 42H31z" fill={TEAL} />
      <path d="M28 62h44" stroke={PAPER} strokeWidth="5" />
    </>
  ),
  wages: (
    <>
      <path d="M26 12h48v44H26z" fill={GREEN} />
      <circle cx="50" cy="30" r="10" fill={PAPER} />
      {word('€', 50, 36, 17)}
      <path d="M12 42l38 24 38-24v46H12z" fill={YELLOW} />
      <path d="M12 88l30-27M88 88L58 61" />
    </>
  ),
  dinner: (
    <>
      <ellipse cx="50" cy="80" rx="40" ry="11" fill={PAPER} />
      <path d="M38 38h24v40H38z" fill={RED} />
      <path
        d="M38 46c5 0 4 12 8 12s2-12 7-12 4 7 9 5"
        fill="none"
        stroke={PAPER}
      />
      <path d="M50 38v-8" />
      <path
        d="M50 6c10 10 11 15 11 18a11 11 0 0 1-22 0c0-3 1-8 11-18z"
        fill={YELLOW}
      />
      <path
        d="M50 18c4 5 4 6 4 8a4 4 0 0 1-8 0c0-2 0-3 4-8z"
        fill={ORANGE}
        stroke="none"
      />
    </>
  ),
  guests: (
    <>
      <path
        d="M12 40c0-18 28-18 28 0 0 12-3 14-3 26 0 24-22 24-22 0 0-12-3-14-3-26z"
        fill={PURPLE}
      />
      <path
        d="M60 40c0-18 28-18 28 0 0 12-3 14-3 26 0 24-22 24-22 0 0-12-3-14-3-26z"
        fill={PURPLE}
      />
      <path
        d="M17 60c6-6 12-6 18 0 3 28-21 28-18 0zM65 60c6-6 12-6 18 0 3 28-21 28-18 0z"
        fill={CARDBOARD}
      />
      <circle cx="26" cy="40" r="6" fill={PAPER} />
      <circle cx="74" cy="40" r="6" fill={PAPER} />
    </>
  ),
  thousand: (
    <>
      <path d="M28 72v16h12V76M62 76v12h12V70" fill={PINK} />
      <path d="M24 32l-2-14 16 8" fill={PINK} />
      <path
        d="M50 24c24 0 36 12 36 28S74 80 50 80c-16 0-26-6-31-15H9V45h9c4-13 15-21 32-21z"
        fill={PINK}
      />
      <path d="M86 48c8 0 8-10 2-10" fill="none" />
      <path d="M42 32h20" strokeWidth="5" />
      <circle cx="31" cy="45" r="3.5" fill={INK} stroke="none" />
      <circle cx="52" cy="13" r="10" fill={YELLOW} />
      {word('€', 52, 18, 14)}
    </>
  ),
  loved: (
    <>
      <path d={HEART} transform="translate(22 2) scale(.56)" fill={RED} />
      <path d="M18 56c4-14 60-14 64 0z" fill={BROWN} />
      <path d="M12 56h76l8 32H4z" fill={TEAL} />
      {paw(50, 75, 0.62, PAPER)}
    </>
  ),
  picked: (
    <>
      <path d="M24 36L18 8l17 12L50 5l15 15L82 8l-6 28z" fill={YELLOW} />
      <circle cx="50" cy="62" r="31" fill={ORANGE} />
      {paw(50, 65, 1.05, PAPER)}
      <path d="M26 36h48" />
    </>
  ),
  fair: (
    <>
      <path d="M46 22h8v60h-8z" fill={YELLOW} />
      <path d="M28 82h44v9H28z" fill={YELLOW} />
      <path d="M16 26h68" strokeWidth="7" />
      <circle cx="50" cy="16" r="8" fill={YELLOW} />
      <path d="M20 28L8 56h24zM80 28L68 56h24z" fill="none" />
      <path d="M5 56h30c0 18-30 18-30 0z" fill={BLUE} />
      <path d="M65 56h30c0 18-30 18-30 0z" fill={RED} />
    </>
  ),
  streak: (
    <>
      <path
        d="M26 18H9c0 22 8 32 22 32M74 18h17c0 22-8 32-22 32"
        fill="none"
        strokeWidth="6"
      />
      <path d="M24 10h52c0 34-8 52-26 52S24 44 24 10z" fill={YELLOW} />
      <path d="M45 61h10v15H45z" fill={YELLOW} />
      <path d="M30 76h40v14H30z" fill={BROWN} />
      {word('3', 50, 44, 32)}
    </>
  ),
  thread: (
    <>
      <path d="M70 78c10 14 20 8 24 0" fill="none" strokeWidth="9" />
      <path
        d="M70 78c10 14 20 8 24 0"
        fill="none"
        stroke={RED}
        strokeWidth="4"
      />
      <circle cx="47" cy="50" r="36" fill={RED} />
      <path
        d="M17 38c20-16 42-14 62-4M12 52c22-18 48-16 71-2M16 68c18-16 40-18 62-2M34 17c-10 20-10 44 2 66M56 16c12 20 12 46 0 68"
        fill="none"
        stroke="#8f2018"
      />
    </>
  ),
  found: (
    <>
      <path d="M16 12l66-4 4 80-66 4z" fill={PAPER} />
      <path d="M27 40l46-3 2 34-46 3z" fill={SKY} />
      {paw(51, 57, 0.78, BROWN)}
      {word('LOST', 50, 32, 19, RED)}
      <path d="M36 83l30-2" />
      <circle cx="49" cy="10" r="5" fill={RED} />
    </>
  ),
  box: (
    <>
      <path d="M30 46l2-28 13 12h12l13-12 2 28z" fill={ORANGE} />
      <circle cx="43" cy="40" r="3.5" fill={INK} stroke="none" />
      <circle cx="59" cy="40" r="3.5" fill={INK} stroke="none" />
      <path d="M16 48L4 62l16 6M84 48l12 14-16 6" fill="#c58f50" />
      <path d="M16 48h68v42H16z" fill={CARDBOARD} />
      <path d="M44 48h12v16H44z" fill="#f1d7a8" />
    </>
  ),
  wasted: (
    <>
      <path d="M46 8l42 2 2 42-42 40L8 50z" fill={RED} />
      <circle cx="74" cy="25" r="6" fill={PAPER} />
      <g transform="rotate(-8 46 54)">{word('%', 46, 67, 38, PAPER)}</g>
    </>
  ),
  ruined: (
    <>
      <path d="M36 22L50 8l14 14" fill="none" />
      <path d="M10 22h80v66H10z" fill={YELLOW} />
      <path d="M21 33h58v44H21z" fill={SKY} />
      <path d="M21 77V62l16-13 14 14 10-8 18 14v8z" fill={GREEN} />
      {paw(62, 48, 0.55, ORANGE)}
    </>
  ),
  friend: (
    <>
      <path
        d="M34 88c-10-10-16-24-22-34-4-8 6-12 11-5l7 10-7-34c-2-9 9-11 11-3l6 25-1-31c0-9 11-9 12 0l2 31 6-26c2-8 12-6 11 2l-6 40c-2 14-8 21-14 25z"
        fill={YELLOW}
      />
      <path d="M80 18c6 4 9 9 10 16M74 28c3 2 5 5 6 9" fill="none" />
    </>
  ),
  best: (
    <>
      <path
        d="M50 12c26 0 42 13 42 31S76 74 50 74l-6-1-20 17 3-22C15 63 8 54 8 43c0-18 16-31 42-31z"
        fill={TEAL}
      />
      {word('Du!', 50, 55, 33, PAPER)}
    </>
  ),
  eggs: (
    <>
      <path d="M64 64l24 24" strokeWidth="15" />
      <path d="M66 66l21 21" stroke={BROWN} strokeWidth="7" />
      <circle cx="42" cy="42" r="32" fill={SKY} />
      <path d="M20 43c12-18 32-18 44 0-12 16-32 16-44 0z" fill={PAPER} />
      <circle cx="42" cy="42" r="8" fill={PURPLE} />
      <circle cx="42" cy="42" r="2.5" fill={INK} stroke="none" />
    </>
  ),
  pfand: (
    <>
      <path
        d="M42 8h16v18c0 8 12 10 12 24v36c0 4-2 6-6 6H36c-4 0-6-2-6-6V50c0-14 12-16 12-24z"
        fill={GREEN}
      />
      <path d="M40 6h20v9H40z" fill={YELLOW} />
      <path d="M30 52h40v26H30z" fill={PAPER} />
      {word('8 ct', 50, 71, 16)}
    </>
  ),
  empties: (
    <>
      <path d="M22 46V26l4-6V10h10v10l4 6v20z" fill={GREEN} />
      <path d="M41 46V26l4-6V10h10v10l4 6v20z" fill={BROWN} />
      <path d="M60 46V26l4-6V10h10v10l4 6v20z" fill={GREEN} />
      <path d="M10 42h80v48H10z" fill={RED} />
      <path d="M36 52h28v11H36z" fill={INK} />
      <path d="M10 74h80" />
    </>
  ),
  fish: (
    <>
      <path d="M68 50l24-20c-4 14-4 26 0 40z" fill={ORANGE} />
      <path d="M38 28c8-14 20-14 26-10l-6 14z" fill={ORANGE} />
      <path
        d="M6 50c10-20 24-26 38-26 16 0 26 14 32 26-6 12-16 26-32 26-14 0-28-6-38-26z"
        fill={YELLOW}
      />
      <path
        d="M34 30c8 12 8 28 0 40M52 40c4 4 4 6 0 10M60 50c4 4 4 6 0 10M50 58c4 4 4 6 0 8"
        fill="none"
      />
      <circle cx="22" cy="44" r="3.5" fill={INK} stroke="none" />
    </>
  ),
  heinz: (
    <>
      <path d="M70 52l24-24c-3 16-3 32 0 48z" fill="#2f6e4d" />
      <path
        d="M4 54c8-24 26-32 42-32 18 0 28 16 34 30-6 14-16 30-34 30-16 0-34-6-42-28z"
        fill={GREEN}
      />
      <path d="M46 32c8 12 8 30 0 40" fill="none" />
      <circle cx="28" cy="42" r="8" fill={PAPER} />
      <circle cx="26" cy="43" r="3" fill={INK} stroke="none" />
      <path d="M17 33l18-4" strokeWidth="5" />
      <path
        d="M22 60c-6-6-12-2-18 6 8 4 14 2 18-2 4 4 12 6 18 0-6-8-12-10-18-4z"
        fill={PAPER}
      />
      <path d="M36 24L32 6l10 7 8-9 6 10 10-5-4 18" fill={YELLOW} />
    </>
  ),
  coaster: (
    <>
      <path d="M16 92V76M38 92V64M60 92V53M82 92V41" strokeWidth="5" />
      <path d="M4 82L94 36" strokeWidth="8" />
      <g transform="rotate(-27 48 46)">
        <circle cx="38" cy="27" r="10" fill={YELLOW} />
        <circle cx="62" cy="27" r="10" fill={PINK} />
        <path d="M18 34h56c10 0 12 9 8 18H22z" fill={RED} />
        <path d="M34 27h.1M42 27h.1M58 27h.1M66 27h.1" />
        <circle cx="33" cy="53" r="5.5" fill={GREY} />
        <circle cx="66" cy="53" r="5.5" fill={GREY} />
      </g>
    </>
  ),
  set: (
    <>
      <path d="M24 90c-4-26 10-34 26-34s30 8 26 34z" fill={BLUE} />
      <path d="M30 44c0 22 8 36 20 38 12-2 20-16 20-38z" fill={PAPER} />
      <path d="M32 44c0-12 36-12 36 0 0 8-36 8-36 0z" fill="#f3c6a0" />
      <path
        d="M26 42c4-18 16-30 32-38 0 14 10 24 16 38-12-6-36-6-48 0z"
        fill={RED}
      />
      <circle cx="50" cy="50" r="6" fill={PINK} />
    </>
  ),
  sick: (
    <g transform="rotate(35 50 50)">
      <path d="M41 14a9 9 0 0 1 18 0v48a17 17 0 1 1-18 0z" fill={PAPER} />
      <circle cx="50" cy="76" r="10" fill={RED} stroke="none" />
      <path d="M50 74V28" stroke={RED} strokeWidth="7" />
      <path d="M59 22h-6M59 34h-6M59 46h-6" />
    </g>
  ),
  hug: (
    <>
      <path d={HEART} transform="translate(-9 -6) scale(1.18)" fill={RED} />
      <g transform="rotate(-24 50 48)">
        <rect x="22" y="38" width="56" height="20" rx="10" fill="#f3c6a0" />
        <path d="M41 38v20M59 38v20" />
        <path d="M47 45h.1M53 45h.1M47 51h.1M53 51h.1" />
      </g>
    </>
  ),
  jail: (
    <>
      <path d="M10 10h80v80H10z" fill={GREY} />
      <path d="M22 22h56v56H22z" fill="#38507a" />
      <path
        d="M62 30a11 11 0 1 0 9 17c-8 2-14-8-9-17z"
        fill={YELLOW}
        stroke="none"
      />
      <path d="M36 20v60M50 20v60M64 20v60" strokeWidth="6" />
    </>
  ),
  dead: (
    <>
      <path d="M22 84V40c0-38 56-38 56 0v44z" fill={GREY} />
      <path d={HEART} transform="translate(17 14) scale(.44)" fill={RED} />
      <path d={HEART} transform="translate(39 14) scale(.44)" fill={RED} />
      <path d="M36 66h28" />
      <path
        d="M8 90c2-12 14-12 18-5 5-9 16-9 20 0 5-9 16-9 20 0 5-8 24-6 26 5z"
        fill={GREEN}
      />
    </>
  ),
  engaged: (
    <>
      <circle cx="50" cy="64" r="26" fill="none" strokeWidth="15" />
      <circle
        cx="50"
        cy="64"
        r="26"
        fill="none"
        stroke={YELLOW}
        strokeWidth="8"
      />
      <path d="M36 8h28l12 13-26 24-26-24z" fill={SKY} />
      <path d="M24 21h52M42 21l8 24 8-24-8-13z" fill="none" />
    </>
  ),
  married: (
    <>
      <path d={HEART} transform="translate(33 0) scale(.34)" fill={RED} />
      <path d="M30 32h40v26H30z" fill={PAPER} />
      <path d="M16 58h68v28H16z" fill={PAPER} />
      <path
        d="M30 32h40v7c-5 8-8 8-13 0-5 8-9 8-14 0-5 8-8 8-13 0z"
        fill={PINK}
      />
      <path
        d="M16 58h68v7c-6 9-11 9-17 0-6 9-11 9-17 0-6 9-11 9-17 0-6 9-11 9-17 0z"
        fill={PINK}
      />
      <path d="M8 87h84" strokeWidth="7" />
    </>
  ),
  three: (
    <>
      <g transform="rotate(-10 34 50)">
        <rect x="12" y="16" width="42" height="62" rx="5" fill={BLUE} />
        {word('III', 33, 58, 32, PAPER)}
      </g>
      <g transform="rotate(9 66 54)">
        <rect x="46" y="24" width="42" height="62" rx="5" fill={YELLOW} />
        {word('V', 67, 66, 32)}
      </g>
    </>
  ),
  refused: (
    <>
      <path d="M18 8h46l18 18v66H18z" fill={PAPER} />
      <path d="M64 8v18h18z" fill={GREY} />
      <path d="M29 24h22M29 36h40M29 80h40" stroke={BLUE} strokeWidth="4" />
      <path d="M32 46l36 26M68 46L32 72" stroke={RED} strokeWidth="9" />
    </>
  ),
  granted: (
    <>
      <circle cx="50" cy="18" r="12" fill={BROWN} />
      <path d="M43 28h14l4 26H39z" fill={BROWN} />
      <path d="M20 54h60v18H20z" fill={RED} />
      <path d="M12 86h76" stroke={RED} strokeWidth="7" />
    </>
  ),
  filed: (
    <>
      <path d="M8 26h84v56H8z" fill={PAPER} />
      <path d="M66 33h18v21H66z" fill={RED} />
      <path d="M18 62h30M18 72h22" />
      <path
        d="M46 38c5-5 8 5 13 0M46 46c5-5 8 5 13 0"
        fill="none"
        stroke={BLUE}
      />
      <path d="M18 38h16" />
    </>
  ),
}

export const DieCut = () => (
  <svg className="absolute size-0" aria-hidden="true">
    <filter id="die-cut" x="-15%" y="-15%" width="130%" height="130%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="2.6" />
      <feComponentTransfer>
        <feFuncA type="linear" slope="24" intercept="-0.9" />
      </feComponentTransfer>
      <feComposite in2="SourceAlpha" operator="over" result="shape" />
      <feFlood floodColor="#ffffff" />
      <feComposite in2="shape" operator="in" />
      <feMerge>
        <feMergeNode />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </svg>
)

const TILTS = [-5, 3, -2, 6, -4, 2, 5, -3]
export const tiltOf = (index: number) => `${TILTS[index % TILTS.length]}deg`

export function Cutout({
  className = 'size-full',
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <svg
      viewBox="-6 -6 112 112"
      className={cn('sticker', className)}
      stroke={INK}
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export const Sticker = ({
  id,
  className,
}: {
  id: string
  className?: string
}) => <Cutout className={className}>{STICKERS[id]}</Cutout>
