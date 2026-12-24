import { cn } from 'cn'
import type { Look } from '../../convex/lib/look'
import {
  DARK_FUR,
  FUR,
  Head,
  INK_COLOR,
  LIGHT_FUR,
  Limb,
  Loading,
  Part,
  Together,
} from './loading'
import { Face } from './ui/face'
import { paletteOf } from './world/blob/draw'

/** The map: whoever wants to read it has to wait for the pet to get off. */
const OnTheMap = () => (
  <>
    <Part>
      <path d="M22 184l44-50h168l44 50z" fill="#cfe0b0" />
      <g strokeWidth="6" stroke="#fff8e8">
        <path d="M50 152l70 6 40 26M206 134l10 22 48 12" />
      </g>
      <path d="M36 178c40-10 40 4 70 6" stroke="#6fa8d6" strokeWidth="6" />
      <path d="M22 184l44-50h168l44 50zM108 134l-22 50M192 134l22 50" />
    </Part>
    <Part move="swish" at={[196, 156]}>
      <Limb d="M190 160c24 4 40-4 38-24" color={FUR} width={11} />
    </Part>
    <Together move="breathe" at={[150, 170]}>
      <Part>
        <path
          d="M98 160c-4-32 20-52 54-52 36 0 56 24 52 52-2 14-104 14-106 0z"
          fill={FUR}
        />
        <g className="if-cat" stroke={DARK_FUR} strokeWidth="5">
          <path d="M184 118l-7 13M196 134l-11 9" />
        </g>
        <path
          d="M112 164c0-9 22-9 22 0s-22 9-22 0zM142 164c0-9 22-9 22 0s-22 9-22 0z"
          fill={LIGHT_FUR}
        />
      </Part>
      <Head x={136} y={114} eyes="awake" />
    </Together>
  </>
)

/** You on your way, `x` to the side of the middle of the drawing. */
function Walker({
  look,
  x,
  arm,
  lean,
}: {
  look: Look
  x: number
  /** Where the hand is, from the shoulder. */
  arm: string
  lean?: string
}) {
  const { bottom, shoes, skin, top } = paletteOf(look)
  const leg = (side: number) => (
    <>
      <Limb d={`M${side} 158v16`} color={bottom} width={8} />
      <path
        d={`M${side - 8} 181c0-10 20-10 21 0z`}
        fill={shoes}
        strokeWidth="3"
      />
    </>
  )
  return (
    <div className="absolute inset-0" style={{ translate: `${x / 3}%` }}>
      <Part move="stride" at={[141, 158]}>
        {leg(141)}
      </Part>
      <Part move="stride other" at={[159, 158]}>
        {leg(159)}
      </Part>
      <Together move={cn('bob', lean)} at={[150, 180]}>
        <div className="absolute top-[27%] left-[36%] w-[28%]">
          <Face look={look} />
        </div>
        <Part>
          <path
            d="M123.2 130c0 28 10 36 26.8 36s26.8-8 26.8-36c-16 8-37.6 8-53.6 0z"
            fill={top}
          />
          <Limb d={arm} color={skin} width={7} />
        </Part>
      </Together>
    </div>
  )
}

const LEAD_COLOR = '#cf3527'

/** You want to go. The cat does not. */
const CatRefuses = ({ look }: { look: Look }) => (
  <>
    <Together move="tug">
      <Part move="swish" at={[56, 172]}>
        <Limb d="M58 172c-22 2-34-10-28-28" color={FUR} width={9} />
      </Part>
      <Part>
        <path d="M54 180c-10-34 4-62 30-62 24 0 34 26 36 62z" fill={FUR} />
        <path
          d="M84 134c14 4 18 24 18 40-12 2-22-22-18-40z"
          fill={LIGHT_FUR}
          stroke="none"
        />
        <Limb d="M98 148l24 30" color={FUR} width={9} />
        <Limb d="M86 152l20 27" color={FUR} width={9} />
        <path d="M66 128c10 9 28 9 38 0" stroke={INK_COLOR} strokeWidth="10" />
        <path d="M66 128c10 9 28 9 38 0" stroke={LEAD_COLOR} strokeWidth="5" />
      </Part>
      <Head x={80} y={98} eyes="stubborn" />
    </Together>
    <Part>
      <path d="M103 132L184 148" stroke={LEAD_COLOR} strokeWidth="4" />
    </Part>
    <Walker look={look} x={70} arm="M126 142l-10 7" lean="rotate-[7deg]" />
    <Part move="puff" at={[122, 180]}>
      <circle cx="134" cy="177" r="5" fill="#fff8e8" />
      <circle cx="144" cy="172" r="3.5" fill="#fff8e8" />
    </Part>
  </>
)

/** The dog was ready an hour ago. */
const DogPulls = ({ look }: { look: Look }) => {
  const leg = (x: number) => <Limb d={`M${x} 152v25`} color={FUR} width={8} />
  return (
    <>
      <Part move="wag" at={[166, 140]}>
        <Limb d="M168 140c-14-4-20-14-18-28" color={FUR} width={8} />
      </Part>
      {[174, 228].map((x, index) => (
        <Part key={x} move={index ? 'gallop' : 'gallop other'} at={[x, 152]}>
          {leg(x)}
        </Part>
      ))}
      <Together move="bounce">
        <Part>
          <path
            d="M160 146c0-14 10-20 26-20h34c18 0 26 8 26 20s-8 20-24 20h-38c-16 0-24-8-24-20z"
            fill={FUR}
          />
          <path
            d="M204 128c4 12 4 24-1 34"
            stroke={INK_COLOR}
            strokeWidth="10"
          />
          <path
            d="M204 128c4 12 4 24-1 34"
            stroke={LEAD_COLOR}
            strokeWidth="5"
          />
          <path d="M206 142L122 150" stroke={LEAD_COLOR} strokeWidth="4" />
        </Part>
        <Head x={236} y={112} eyes="awake" />
      </Together>
      {[186, 240].map((x, index) => (
        <Part key={x} move={index ? 'gallop other' : 'gallop'} at={[x, 152]}>
          {leg(x)}
        </Part>
      ))}
      <Walker look={look} x={-68} arm="M172 142l16 7" lean="-rotate-[9deg]" />
    </>
  )
}

/** One stretch of a street in Soltau, which goes past again and again. */
const Street = () => (
  <>
    <Part move="houses">
      <pattern
        id="street"
        width="300"
        height="200"
        patternUnits="userSpaceOnUse"
      >
        <path d="M0 132V74h84v58z" fill="#f0dfc0" />
        <path d="M-6 76l20-34h56l20 34z" fill="#b65a3c" />
        <path
          d="M0 96h84M28 76v56M56 76v56M0 96l28-20M84 96L56 76"
          stroke="#6b4a36"
        />
        <path d="M100 132V56h70v76z" fill="#b9694a" />
        <path d="M94 58l41-38 41 38z" fill="#6f5a58" />
        <path d="M186 132V84h100v48z" fill="#dfe5da" />
        <path d="M180 86l18-30h76l18 30z" fill="#a94f37" />
        <g fill="#ffe3a0">
          <path d="M112 72h16v20h-16zM142 72h16v20h-16zM204 96h18v18h-18zM250 96h18v18h-18z" />
        </g>
        <path d="M127 132v-24h16v24zM230 132V98h14v34z" fill="#0d7672" />
      </pattern>
      <rect
        x="-1500"
        width="3600"
        height="131"
        fill="url(#street)"
        stroke="none"
      />
    </Part>
  </>
)

const Pavement = () => (
  <Part move="ground">
    <pattern id="slabs" width="60" height="600" patternUnits="userSpaceOnUse">
      <path
        d="M44 131L4 400M0 158h60M0 204h60M0 280h60"
        stroke="#8f8b84"
        strokeWidth="2.5"
      />
    </pattern>
    <rect
      x="-1500"
      y="131"
      width="3600"
      height="469"
      fill="url(#slabs)"
      stroke="none"
    />
  </Part>
)

type Ahead = { text: string; look: Look; pet: 'cat' | 'dog' | null }

/** Until the next place is there: you on your way, with your pet if it comes along. */
const Walk = ({ text, look, pet }: Ahead) => (
  <Loading soon outside text={text}>
    <Street />
    <Pavement />
    {pet === 'cat' ? (
      <CatRefuses look={look} />
    ) : pet === 'dog' ? (
      <DogPulls look={look} />
    ) : (
      <Walker look={look} x={0} arm="M128 142l-4 16" />
    )}
  </Loading>
)

export const OnTheWay = ({
  to,
  room,
  ...ahead
}: Omit<Ahead, 'text'> & {
  to: 'map' | 'window' | 'town' | 'room'
  /** What the room is called, such as "The supermarket". */
  room: string
}) =>
  to === 'map' ? (
    <Loading soon text="Opening the map…">
      <OnTheMap />
    </Loading>
  ) : to === 'window' ? (
    <Loading soon text="Looking out…" />
  ) : (
    <Walk
      text={
        to === 'town'
          ? 'Going out…'
          : `To ${room[0].toLowerCase()}${room.slice(1)}…`
      }
      {...ahead}
    />
  )
