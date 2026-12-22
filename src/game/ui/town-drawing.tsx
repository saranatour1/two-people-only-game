import { memo } from 'react'

/**
 * Solterau, a made-up heath town that borrows its shape from Soltau in Lower
 * Saxony: two small rivers meeting by a mill, a pedestrian market street, one
 * tall church, a painted town hall, brick streets, and heather outside.
 */
const INK = '#33291f'
const BIRKE =
  'M520,-20 C500,90 560,170 540,260 C525,340 610,380 600,450 C590,530 470,560 400,650 C330,740 250,790 200,920'
const SOLTE =
  'M1620,330 C1450,300 1320,400 1180,370 C1020,335 900,300 800,350 C720,390 680,455 600,450'
const ROADS: Array<[string, number]> = [
  [
    'M830,-20 C820,120 860,240 850,345 C850,430 950,430 950,500 C950,560 905,590 905,640 L930,920',
    16,
  ],
  [
    'M-20,500 C180,470 360,520 540,505 L950,500 C1150,490 1400,530 1620,520',
    16,
  ],
  ['M790,535 L640,690', 10],
  ['M905,640 L1320,640', 12],
  ['M240,494 L240,600', 9],
  ['M850,250 C980,215 1100,230 1210,185', 6],
]
const MOTORWAY = 'M1500,-20 C1440,250 1480,640 1530,920'
const RAILS = [
  'M-20,690 C200,680 420,730 640,745 S1100,760 1620,650',
  'M250,-20 C300,200 260,640 480,731',
]

let seed = 11
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const scatter = (
  count: number,
  x: number,
  y: number,
  width: number,
  height: number,
) =>
  Array.from({ length: count }, (): [number, number] => [
    x + random() * width,
    y + random() * height,
  ]).sort((a, b) => a[1] - b[1])

const WOODS = [
  ...scatter(75, 40, 40, 195, 300),
  ...scatter(38, 330, 40, 130, 290),
  ...scatter(55, 1080, 785, 330, 100),
]
const HEATHER = scatter(170, 1000, 40, 420, 225)
const JUNIPERS = scatter(16, 1010, 50, 400, 200)
const SHEEP = scatter(9, 1230, 195, 150, 55)
const PARK = scatter(9, 590, 295, 45, 85)
const HOUSES: Array<[number, number, number]> = [
  [668, 545, 2],
  [704, 565, 0],
  [742, 575, 1],
  [782, 590, 2],
  [828, 592, 0],
  [868, 470, 1],
  [880, 432, 2],
  [838, 425, 0],
  [905, 470, 2],
  [700, 640, 1],
  [745, 655, 0],
  [800, 660, 2],
  [850, 650, 1],
  [985, 600, 0],
  [1180, 710, 2],
  [1240, 705, 0],
  [1300, 712, 1],
  [1000, 705, 1],
  [1060, 712, 0],
  [1330, 600, 2],
  [1385, 600, 0],
  [450, 470, 2],
  [400, 545, 0],
  [340, 465, 1],
  [1050, 465, 0],
  [1120, 470, 2],
  [1190, 475, 1],
  [1270, 480, 0],
]

export const TownDrawing = memo(function TownDrawing() {
  return (
    <svg
      viewBox="0 0 1600 900"
      className="absolute inset-0 size-full overflow-visible"
      role="img"
      aria-label="Map of Solterau"
    >
      <path
        d="M-20,790 L190,770 L170,920 L-20,920z M1540,700 L1620,700 L1620,920 L1550,920z M560,800 L860,790 L880,920 L540,920z"
        fill="#e9d9a0"
      />
      <path
        d="M985,60 C1100,0 1380,10 1425,90 C1450,190 1380,290 1230,285 C1100,290 960,250 985,60z"
        fill="#a678b4"
      />
      {HEATHER.map(([x, y], index) => (
        <circle
          key={index}
          cx={x}
          cy={y}
          r={3 + (index % 4)}
          fill={index % 3 ? '#7f5794' : '#c39acb'}
          opacity="0.7"
        />
      ))}
      <path
        d="M560,270 L760,280 L740,360 L625,425z"
        fill="#a9c48a"
        stroke="#7f9f68"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <ellipse cx="800" cy="520" rx="165" ry="112" fill="#efe3c6" />

      {[
        [BIRKE, 26],
        [SOLTE, 16],
      ].map(([d, width]) => (
        <g key={d} fill="none" strokeLinecap="round">
          <path
            d={String(d)}
            stroke="#5b8fa3"
            strokeWidth={Number(width) + 5}
          />
          <path d={String(d)} stroke="#7fb4c4" strokeWidth={width} />
        </g>
      ))}
      <ellipse
        cx="665"
        cy="335"
        rx="34"
        ry="17"
        fill="#7fb4c4"
        stroke="#5b8fa3"
        strokeWidth="2.5"
      />
      <ellipse
        cx="1360"
        cy="92"
        rx="30"
        ry="14"
        fill="#7fb4c4"
        stroke="#5b8fa3"
        strokeWidth="2.5"
      />

      <g fill="none" strokeLinecap="round">
        {ROADS.map(([d, width]) => (
          <path key={d} d={d} stroke="#b9a583" strokeWidth={width + 5} />
        ))}
        {ROADS.map(([d, width]) => (
          <path key={d} d={d} stroke="#fff6e0" strokeWidth={width} />
        ))}
        <path d={MOTORWAY} stroke="#b9a583" strokeWidth="30" />
        <path d={MOTORWAY} stroke="#fff6e0" strokeWidth="24" />
        <path d={MOTORWAY} stroke="#b9a583" strokeWidth="2.5" />
        {RAILS.map((d) => (
          <g key={d}>
            <path d={d} stroke={INK} strokeWidth="7" />
            <path
              d={d}
              stroke="#f4e9d2"
              strokeWidth="3.5"
              strokeDasharray="12 12"
              strokeLinecap="butt"
            />
          </g>
        ))}
      </g>

      {WOODS.map(([x, y], index) => (
        <Tree key={index} x={x} y={y} dark={index % 3 === 0} />
      ))}
      {JUNIPERS.map(([x, y], index) => (
        <ellipse
          key={index}
          cx={x}
          cy={y}
          rx="5"
          ry="13"
          fill="#3f6148"
          stroke={INK}
          strokeWidth="1.2"
        />
      ))}
      {PARK.map(([x, y], index) => (
        <Tree key={index} x={x} y={y} dark={false} />
      ))}

      {/* Thatched sheep barn on the heath. */}
      <g
        transform="translate(1210 180)"
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
      >
        <path d="M-30 0v-12h60V0z" fill="#b4553f" />
        <path d="M-40 -10l14-24h52l14 24z" fill="#b59a62" />
      </g>
      {SHEEP.map(([x, y], index) => (
        <g key={index}>
          <ellipse
            cx={x}
            cy={y}
            rx="7"
            ry="5"
            fill="#eee8dc"
            stroke={INK}
            strokeWidth="1.2"
          />
          <circle cx={x + 7} cy={y - 2} r="3" fill={INK} />
        </g>
      ))}

      <path
        d="M745,490 h112 v44 h-112z"
        fill="#f7efdb"
        stroke="#d8c8a0"
        strokeWidth="2"
      />
      <circle
        cx="768"
        cy="518"
        r="9"
        fill="#7fb4c4"
        stroke={INK}
        strokeWidth="2"
      />

      {[...HOUSES]
        .sort((a, b) => a[1] - b[1])
        .map(([x, y, kind], index) => (
          <House key={index} x={x} y={y} kind={kind} />
        ))}

      <TownHall />
      <Mill />
      <Station />
      <Cafe />
      <WoolMill />
      <Flats x={1080} door="#1b6268" />
      <Flats x={1200} door="#a34f28" />
      <Church />

      <g
        fontFamily='system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
        fill={INK}
        textAnchor="middle"
      >
        <text
          x="800"
          y="70"
          fontSize="44"
          fontWeight="700"
          letterSpacing="3"
          stroke="#dde3b8"
          strokeWidth="10"
          paintOrder="stroke"
        >
          Solterau
        </text>
        <text
          x="1210"
          y="250"
          fontSize="20"
          fontWeight="600"
          fill="#ffffff"
          stroke="#7f5794"
          strokeWidth="5"
          paintOrder="stroke"
        >
          Heide
        </text>
      </g>
    </svg>
  )
})

function Tree({ x, y, dark }: { x: number; y: number; dark: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 0v7" stroke="#4a3428" strokeWidth="3" />
      <path
        d="M0 -24L11 2H-11z"
        fill={dark ? '#3f6148' : '#5f7f56'}
        stroke={INK}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </g>
  )
}

function House({ x, y, kind }: { x: number; y: number; kind: number }) {
  const wall = ['#b4553f', '#f4e9d2', '#c7684e'][kind]
  return (
    <g
      transform={`translate(${x} ${y})`}
      stroke={INK}
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path d="M-15 0v-20h30V0z" fill={wall} />
      <path
        d="M-18 -19L0 -38l18 19z"
        fill={kind === 1 ? '#8e3b30' : '#a5482f'}
      />
      {kind === 1 && (
        <path
          d="M-15 -10h30M-5 -20V0M5 -20V0M-15 0l10 -10M15 0L5 -10"
          stroke="#4a3428"
          strokeWidth="1.8"
          fill="none"
        />
      )}
      {kind !== 1 && (
        <path d="M-9 -14h6v7h-6zM3 -14h6v7H3z" fill="#fff6e0" strokeWidth="1" />
      )}
    </g>
  )
}

function Church() {
  return (
    <g
      transform="translate(905 572)"
      stroke={INK}
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M-10 0v-36h58V0z" fill="#b4553f" />
      <path d="M-14 -35l12-20h44l12 20z" fill="#8e3b30" />
      <path
        d="M4 -8v-14a4 4 0 0 1 8 0v14zM20 -8v-14a4 4 0 0 1 8 0v14zM36 -8v-14a4 4 0 0 1 8 0v14z"
        fill="#fff6e0"
        strokeWidth="1.2"
      />
      <path d="M-32 0v-62h24V0z" fill="#a34b37" />
      <path d="M-35 -61l15 -52 15 52z" fill="#6fa08b" />
      <circle cx="-20" cy="-48" r="6" fill="#fff6e0" />
      <path d="M-20 -113v-12M-24 -120h8M-25 0v-14h10V0" fill="none" />
    </g>
  )
}

function TownHall() {
  return (
    <g
      transform="translate(705 520)"
      stroke={INK}
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M-32 0v-34h64V0z" fill="#f2c879" />
      <path d="M-36 -33l10-18h52l10 18z" fill="#8e3b30" />
      <path d="M-7 -50v-14h14v14z" fill="#f4e9d2" />
      <path d="M-10 -64l10-12 10 12z" fill="#6fa08b" />
      {[-24, -9, 6, 20].map((x, index) => (
        <path
          key={x}
          d={`M${x} -26h7v9h-7z`}
          fill={['#4f8fa0', '#c96a43', '#5f8f56', '#4f8fa0'][index]}
          strokeWidth="1.2"
        />
      ))}
      <path d="M-5 0v-12h10V0z" fill="#4a3428" />
    </g>
  )
}

function Mill() {
  return (
    <g
      transform="translate(638 470)"
      stroke={INK}
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M-14 0v-24h30V0z" fill="#f4e9d2" />
      <path d="M-18 -23L1 -44l19 21z" fill="#8e3b30" />
      <circle
        cx="-20"
        cy="-6"
        r="13"
        fill="none"
        strokeWidth="3.5"
        stroke="#4a3428"
      />
      <path
        d="M-33 -6h26M-20 -19V7M-29 -15l18 18M-11 -15l-18 18"
        stroke="#4a3428"
      />
    </g>
  )
}

function Station() {
  return (
    <g
      transform="translate(640 727)"
      stroke={INK}
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M-46 0v-22h92V0z" fill="#b4553f" />
      <path d="M-50 -21l8-13h84l8 13z" fill="#8e3b30" />
      <path d="M-15 0v-36h30V0z" fill="#c7684e" />
      <path d="M-18 -35L0 -52l18 17z" fill="#8e3b30" />
      <circle cx="0" cy="-27" r="5.5" fill="#fff6e0" />
      <path d="M-5 0v-12H5V0z" fill="#4a3428" />
    </g>
  )
}

function Cafe() {
  return (
    <g
      transform="translate(745 482)"
      stroke={INK}
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M-20 0v-28h40V0z" fill="#f4e9d2" />
      <path
        d="M-20 -14h40M-8 -28V0M8 -28V0M-20 -28l12 14M20 -28L8 -14"
        stroke="#4a3428"
        fill="none"
      />
      <path d="M-24 -27L0 -48l24 21z" fill="#a5482f" />
      <path d="M-22 -8h44l4 8h-52z" fill="#ffffff" />
      <path
        d="M-14 -8h8l-1 8h-9zM2 -8h8l3 8H3z"
        fill="#c96a43"
        strokeWidth="1"
      />
    </g>
  )
}

function WoolMill() {
  return (
    <g
      transform="translate(240 590)"
      stroke={INK}
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M-52 0v-34h104V0z" fill="#b4553f" />
      <path
        d="M-52 -34l13-13v13l13-13v13l13-13v13l13-13v13l13-13v13l13-13v13l13-13v13l13-13v13z"
        fill="#8e3b30"
      />
      {[-42, -24, -6, 12, 30].map((x) => (
        <path
          key={x}
          d={`M${x} -24h11v12h-11z`}
          fill="#f2b33d"
          strokeWidth="1.2"
        />
      ))}
      <path d="M36 0v-62h20V0z" fill="#a34b37" />
      <path d="M33 -61L46 -76l13 15z" fill="#8e3b30" />
    </g>
  )
}

function Flats({ x, door }: { x: number; door: string }) {
  return (
    <g
      transform={`translate(${x} 628)`}
      stroke={INK}
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M-40 0v-46h80V0z" fill="#b4553f" />
      <path d="M-45 -45l14-22h62l14 22z" fill="#8e3b30" />
      {[-30, -13, 5, 21].map((left, index) => (
        <g key={left} strokeWidth="1.2">
          <path
            d={`M${left} -38h10v11h-10z`}
            fill={index === 1 ? '#f2b33d' : '#fff6e0'}
          />
          {Math.abs(left + 4) > 12 && (
            <path d={`M${left} -18h10v11h-10z`} fill="#fff6e0" />
          )}
        </g>
      ))}
      <path d="M-6 0v-18H6V0z" fill={door} />
    </g>
  )
}
