import { asset } from '~/assets'
import { useLoader } from '@react-three/fiber'
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { DoubleSide, SRGBColorSpace, Vector2 } from 'three'
import { PictureLoader } from '../../world/pictures'
import { Ball, Block, Rod } from '../../world/parts'
import { sign } from '../../world/textures'
import { cardPrint, label, screen } from './prints'

/** Everything there is to collect, life size, standing on its own origin. */
export default function PieceBody({ id }: { id: string }) {
  return PIECES[id] ?? null
}

type Vec = [number, number, number]

/** Something turned on a lathe, from its outline as [radius, height]. */
function Turned({
  outline,
  at,
  children,
}: {
  outline: ReadonlyArray<readonly [number, number]>
  at?: Vec
  children: ReactNode
}) {
  const points = useMemo(
    () => outline.map(([x, y]) => new Vector2(x, y)),
    [outline],
  )
  return (
    <mesh position={at} castShadow receiveShadow>
      <latheGeometry args={[points, 40]} />
      {children}
    </mesh>
  )
}

const Plastic = ({
  color,
  rough = 0.45,
  metal = 0,
}: {
  color: string
  rough?: number
  metal?: number
}) => (
  <meshStandardMaterial
    color={color}
    roughness={rough}
    metalness={metal}
    side={DoubleSide}
  />
)

// Traffic cones

/** The radius of a cone at a height, so its bands sit on the slope. */
const slope = (y: number) => 0.092 - (y - 0.025) * 0.255
const CONE = [
  [0.099, 0.022],
  [0.092, 0.03],
  [slope(0.32), 0.32],
  [slope(0.32) - 0.006, 0.325],
  [slope(0.32) - 0.008, 0.31],
] as const

function Cone({
  color,
  band = '#f2f2ec',
  base = '#26282a',
  rough = 0.5,
  metal = 0,
  children,
}: {
  color: string
  band?: string
  base?: string
  rough?: number
  metal?: number
  children?: ReactNode
}) {
  return (
    <group>
      <Block
        at={[0, 0.0125, 0]}
        size={[0.235, 0.025, 0.235]}
        color={base}
        rough={metal ? rough : 0.85}
        metal={metal}
        round={0.012}
      />
      <Turned outline={CONE}>
        <Plastic color={color} rough={rough} metal={metal} />
      </Turned>
      {[
        [0.12, 0.05],
        [0.215, 0.045],
      ].map(([y, height]) => (
        <Rod
          key={y}
          at={[0, y + height / 2, 0]}
          radius={slope(y) + 0.0014}
          top={slope(y + height) + 0.0014}
          height={height}
          color={band}
          rough={metal ? 0.3 : 0.35}
          metal={metal}
          sides={40}
        />
      ))}
      {children}
    </group>
  )
}

const ORANGE = '#e8501c'
const eyes = [-1, 1].map((side) => (
  <group key={side} position={[side * 0.034, 0.215, 0.052]}>
    <Ball at={[0, 0, 0]} size={0.029} color="#fbfbf7" rough={0.15} />
    <Ball
      at={[side * -0.006, side * 0.006 - 0.004, 0.0185]}
      size={0.0145}
      color="#111213"
      rough={0.1}
    />
  </group>
))

const cones = {
  'cone-plain': <Cone color={ORANGE} />,
  // Someone drove over it, and it has nearly forgiven them.
  'cone-flat': (
    <group>
      <group
        position={[0, 0.036, 0]}
        rotation={[0.1, 0.5, 0.16]}
        scale={[1.12, 0.62, 0.86]}
      >
        <Cone color="#c4481f" band="#bdb8ab" base="#35332f" rough={0.8} />
      </group>
    </group>
  ),
  'cone-yellow': <Cone color="#f0bd16" band="#24303f" />,
  'cone-lamp': (
    <Cone color={ORANGE}>
      <Block
        at={[0, 0.335, 0]}
        size={[0.05, 0.03, 0.035]}
        color="#e9b61c"
        round={0.006}
      />
      <Rod
        at={[0, 0.385, 0]}
        radius={0.036}
        height={0.026}
        rotation={[Math.PI / 2, 0, 0]}
        color="#ff9d1f"
        glow={1.5}
        rough={0.2}
      />
      <Rod
        at={[0, 0.385, 0]}
        radius={0.041}
        height={0.017}
        rotation={[Math.PI / 2, 0, 0]}
        color="#2a2b2c"
      />
    </Cone>
  ),
  'cone-eyes': <Cone color={ORANGE}>{eyes}</Cone>,
  'cone-gold': (
    <Cone color="#e3a92f" band="#f5dc93" base="#c58f22" rough={0.2} metal={1}>
      <Block
        at={[0, 0.014, 0.119]}
        size={[0.1, 0.018, 0.003]}
        color="#5b3d10"
        metal={0.6}
        rough={0.4}
        round={0.001}
      />
    </Cone>
  ),
}

// Trading cards, each in a clear case on a little stand

function Card({
  name,
  text,
  strength,
  art,
  paper,
  shiny = false,
  flipped = false,
}: {
  name: string
  text: string
  strength: number
  /** A picture the game already has. */
  art: string
  paper: string
  shiny?: boolean
  flipped?: boolean
}) {
  const picture = useLoader(PictureLoader, art)
  const print = useMemo(() => {
    picture.colorSpace = SRGBColorSpace
    return cardPrint({ name, text, strength, paper, shiny })
  }, [picture, name, text, strength, paper, shiny])
  return (
    <group>
      <Block
        at={[0, 0.014, 0]}
        size={[0.15, 0.028, 0.08]}
        color="#23211f"
        rough={0.35}
        round={0.006}
      />
      <group position={[0, 0.022, 0.006]} rotation={[-0.14, 0, 0]}>
        {/* The case is thicker at its edges, like the ones for grading. */}
        {[-1, 1].map((side) => (
          <Block
            key={side}
            at={[side * 0.101, 0.15, 0]}
            size={[0.012, 0.3, 0.016]}
            color="#dfe9ec"
            rough={0.1}
            round={0.004}
          />
        ))}
        {[0.006, 0.294].map((y) => (
          <Block
            key={y}
            at={[0, y, 0]}
            size={[0.21, 0.012, 0.016]}
            color="#dfe9ec"
            rough={0.1}
            round={0.004}
          />
        ))}
        <group position={[0, 0.15, 0]} rotation={[0, 0, flipped ? Math.PI : 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.192, 0.278, 0.003]} />
            <meshStandardMaterial color="#2f4a78" roughness={0.6} />
          </mesh>
          <mesh position={[0, 0, 0.0017]}>
            <planeGeometry args={[0.192, 0.278]} />
            <meshPhysicalMaterial
              map={print}
              color="#d9d4cb"
              roughness={shiny ? 0.22 : 0.45}
              metalness={shiny ? 0.35 : 0}
              iridescence={shiny ? 1 : 0}
              iridescenceIOR={1.9}
              iridescenceThicknessRange={[180, 620]}
            />
          </mesh>
          <mesh
            position={[0, 0.036, 0.0022]}
            rotation={[0, 0, flipped ? Math.PI : 0]}
          >
            <planeGeometry args={[0.13, 0.13]} />
            <meshStandardMaterial map={picture} transparent roughness={0.4} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

const cards = {
  'card-tabby': (
    <Card
      name="Damp Tabby"
      text="Shakes itself. Everyone is wet."
      strength={40}
      art={asset('/looks/brown-tabby.webp')}
      paper="#7fa8bd"
    />
  ),
  'card-dachshund': (
    <Card
      name="Long Dachshund"
      text="Blocks two doors at once."
      strength={60}
      art={asset('/looks/red-dachshund.webp')}
      paper="#c59a63"
    />
  ),
  'card-husky': (
    <Card
      name="Loud Husky"
      text="Skips the night for both players."
      strength={70}
      art={asset('/looks/husky.webp')}
      paper="#8c97a8"
    />
  ),
  'card-sphynx': (
    <Card
      name="Naked Sphynx"
      text="Cannot be stroked. Tries anyway."
      strength={120}
      art={asset('/looks/sphynx.webp')}
      paper="#b58fc4"
      shiny
    />
  ),
  'card-tax': (
    <Card
      name="Tax Adviser"
      text="Your opponent looks for a receipt."
      strength={190}
      art={asset('/blobs/face-imp.webp')}
      paper="#78a68b"
      shiny
    />
  ),
  'card-misprint': (
    <Card
      name="Tac Oxedut"
      text=".tnirpsiM"
      strength={999}
      art={asset('/looks/tuxedo-cat.webp')}
      paper="#dcb04a"
      shiny
      flipped
    />
  ),
}

// Old devices

const BEIGE = '#d8cdb2'
const DARK = '#232527'

const devices = {
  'device-modem': (
    <group>
      <Block
        at={[0, 0.034, 0]}
        size={[0.3, 0.056, 0.2]}
        color={BEIGE}
        rough={0.6}
        round={0.008}
      />
      <Block
        at={[0, 0.034, 0.099]}
        size={[0.284, 0.04, 0.006]}
        color={DARK}
        rough={0.3}
        round={0.002}
      />
      {[0, 1, 2, 3, 4, 5, 6].map((lamp) => (
        <Ball
          key={lamp}
          at={[-0.12 + lamp * 0.021, 0.036, 0.103]}
          size={0.0045}
          color={lamp === 2 || lamp === 5 ? '#4a1512' : '#ff3a24'}
          glow={lamp === 2 || lamp === 5 ? 0 : 1.6}
        />
      ))}
      <mesh position={[0.08, 0.036, 0.1035]}>
        <planeGeometry args={[0.1, 0.025]} />
        <meshStandardMaterial map={sign('56K', '#d8cdb2', DARK)} />
      </mesh>
      {[-0.1, -0.05, 0, 0.05, 0.1].map((x) => (
        <Block
          key={x}
          at={[x, 0.0625, -0.01]}
          size={[0.02, 0.003, 0.13]}
          color="#a99f86"
          round={0.001}
        />
      ))}
      <Rod
        at={[0.13, 0.04, -0.13]}
        radius={0.004}
        height={0.08}
        rotation={[1.2, 0, 0.4]}
        color="#e9e3d2"
        sides={8}
      />
    </group>
  ),
  'device-cassette': (
    <group position={[0, 0.002, 0]} rotation={[-0.12, 0, 0]}>
      <Block
        at={[0, 0.095, 0]}
        size={[0.135, 0.19, 0.045]}
        color="#2c5ea8"
        rough={0.35}
        metal={0.4}
        round={0.01}
      />
      <Block
        at={[0, 0.135, 0.022]}
        size={[0.115, 0.085, 0.006]}
        color="#b9c0c6"
        rough={0.3}
        metal={0.8}
        round={0.004}
      />
      <Block
        at={[0, 0.135, 0.0245]}
        size={[0.08, 0.042, 0.005]}
        color="#16181a"
        rough={0.15}
        round={0.003}
      />
      {[-0.019, 0.019].map((x) => (
        <Rod
          key={x}
          at={[x, 0.135, 0.0275]}
          radius={0.011}
          height={0.003}
          rotation={[Math.PI / 2, 0, 0]}
          color="#e8e4d8"
          sides={6}
        />
      ))}
      <mesh position={[0, 0.07, 0.0232]}>
        <planeGeometry args={[0.1, 0.025]} />
        <meshStandardMaterial
          map={sign('STEREO', '#f2efe6', '#2c5ea8')}
          roughness={0.4}
        />
      </mesh>
      {[-0.045, -0.02, 0.005, 0.03].map((x, index) => (
        <Block
          key={x}
          at={[x, 0.194, 0]}
          size={[0.02, 0.012, 0.024]}
          color={index === 3 ? '#d9582b' : '#c4cacf'}
          metal={index === 3 ? 0 : 0.7}
          rough={0.35}
          round={0.003}
        />
      ))}
      {/* Orange foam headphones, folded in front. */}
      <mesh position={[0, 0.06, 0.055]} castShadow>
        <torusGeometry args={[0.075, 0.0035, 8, 32, Math.PI]} />
        <Plastic color="#c4cacf" rough={0.3} metal={0.9} />
      </mesh>
      {[-0.075, 0.075].map((x) => (
        <Rod
          key={x}
          at={[x, 0.045, 0.055]}
          radius={0.031}
          height={0.022}
          rotation={[Math.PI / 2, 0, 0]}
          color="#e26a2a"
          rough={1}
        />
      ))}
    </group>
  ),
  'device-pager': (
    <group>
      <Block
        at={[0, 0.045, 0]}
        size={[0.17, 0.09, 0.05]}
        color="#1c1e20"
        rough={0.4}
        round={0.014}
        tilt={-0.2}
      />
      <mesh position={[0, 0.058, 0.0235]} rotation={[-0.2, 0, 0]}>
        <planeGeometry args={[0.136, 0.034]} />
        <meshStandardMaterial
          map={sign('CALL MUM', '#1f2a16', '#a3b579')}
          emissive="#7c9150"
          emissiveIntensity={0.25}
          roughness={0.3}
        />
      </mesh>
      {[-0.05, 0, 0.05].map((x, index) => (
        <Block
          key={x}
          at={[x, 0.024, 0.0325]}
          size={[index === 1 ? 0.04 : 0.028, 0.014, 0.008]}
          color={index === 1 ? '#b23a2e' : '#4a4e52'}
          rough={0.5}
          round={0.003}
          tilt={-0.2}
        />
      ))}
    </group>
  ),
  'device-phone': (
    <group>
      <Block
        at={[0, 0.115, 0]}
        size={[0.088, 0.23, 0.052]}
        color="#33373b"
        rough={0.5}
        round={0.016}
      />
      <Rod
        at={[0.028, 0.28, -0.008]}
        radius={0.0085}
        top={0.007}
        height={0.11}
        color="#1c1e20"
      />
      <Ball at={[0.028, 0.337, -0.008]} size={0.009} color="#1c1e20" />
      <mesh position={[0, 0.176, 0.0265]}>
        <planeGeometry args={[0.062, 0.036]} />
        <meshStandardMaterial
          map={screen('phone')}
          emissive="#8fae4c"
          emissiveIntensity={0.35}
          roughness={0.2}
        />
      </mesh>
      {Array.from({ length: 12 }, (_, key) => (
        <Block
          key={key}
          at={[
            -0.022 + (key % 3) * 0.022,
            0.122 - Math.floor(key / 3) * 0.024,
            0.027,
          ]}
          size={[0.017, 0.014, 0.006]}
          color="#c9ccc8"
          rough={0.6}
          round={0.003}
        />
      ))}
      {[-0.012, 0, 0.012].map((x) => (
        <Block
          key={x}
          at={[x, 0.212, 0.0262]}
          size={[0.006, 0.004, 0.002]}
          color="#0e0f10"
          round={0.0005}
        />
      ))}
    </group>
  ),
  'device-radio': (
    <group>
      <Block
        at={[0, 0.125, 0]}
        size={[0.33, 0.23, 0.15]}
        color="#8a4f2a"
        scan="oak"
        round={0.03}
      />
      <Block
        at={[0, 0.157, 0.073]}
        size={[0.285, 0.12, 0.008]}
        color="#c9ae7a"
        scan="linen"
        round={0.004}
      />
      <mesh position={[0, 0.079, 0.0765]}>
        <planeGeometry args={[0.27, 0.034]} />
        <meshStandardMaterial
          map={screen('radio')}
          emissive="#ffb648"
          emissiveIntensity={0.4}
          roughness={0.2}
        />
      </mesh>
      {[-0.115, -0.055, 0.055, 0.115].map((x) => (
        <Rod
          key={x}
          at={[x, 0.04, 0.082]}
          radius={Math.abs(x) > 0.1 ? 0.018 : 0.012}
          height={0.02}
          rotation={[Math.PI / 2, 0, 0]}
          color="#efe3c4"
          rough={0.3}
        />
      ))}
      {[-0.125, 0.125].map((x) => (
        <Rod
          key={x}
          at={[x, 0.006, 0]}
          radius={0.012}
          height={0.014}
          color={DARK}
        />
      ))}
      <Block
        at={[0, 0.222, 0.0735]}
        size={[0.29, 0.005, 0.006]}
        color="#d6ad55"
        metal={0.9}
        rough={0.3}
        round={0.001}
      />
    </group>
  ),
  'device-tv': (
    <group>
      <Block
        at={[0, 0.125, -0.01]}
        size={[0.27, 0.22, 0.17]}
        color="#d9492b"
        rough={0.3}
        round={0.035}
      />
      <Block
        at={[-0.032, 0.13, 0.071]}
        size={[0.18, 0.165, 0.02]}
        color={DARK}
        rough={0.35}
        round={0.022}
      />
      <mesh position={[-0.032, 0.13, 0.0815]} scale={[1, 1, 0.12]}>
        <sphereGeometry args={[0.078, 32, 20, 0, Math.PI, 0.5, 2.14]} />
        <meshStandardMaterial
          map={screen('snow')}
          emissiveMap={screen('snow')}
          emissive="#c6dcf2"
          emissiveIntensity={0.9}
          roughness={0.15}
        />
      </mesh>
      {[0.175, 0.13].map((y) => (
        <Rod
          key={y}
          at={[0.097, y, 0.077]}
          radius={0.016}
          height={0.018}
          rotation={[Math.PI / 2, 0, 0]}
          color="#c4cacf"
          metal={0.9}
          rough={0.25}
        />
      ))}
      {[0.095, 0.083, 0.071].map((y) => (
        <Block
          key={y}
          at={[0.097, y, 0.0745]}
          size={[0.04, 0.005, 0.004]}
          color={DARK}
          round={0.001}
        />
      ))}
      {[-1, 1].map((side) => (
        <Rod
          key={side}
          at={[side * 0.05, 0.3, -0.03]}
          radius={0.0028}
          height={0.17}
          rotation={[0, 0, side * -0.62]}
          color="#d3d7da"
          metal={1}
          rough={0.2}
          sides={8}
        />
      ))}
      <Ball at={[0, 0.236, -0.03]} size={[0.026, 0.012, 0.022]} color={DARK} />
      {[-0.09, 0.09].map((x) => (
        <Block
          key={x}
          at={[x, 0.008, 0]}
          size={[0.03, 0.016, 0.1]}
          color={DARK}
          round={0.004}
        />
      ))}
    </group>
  ),
}

// AI

const CLOUD = '#eceff1'
const GLOW = '#58d5ff'

const ai = {
  'ai-speaker': (
    <group>
      <Rod
        at={[0, 0.1, 0]}
        radius={0.068}
        height={0.2}
        color="#6b7480"
        scan="linen"
        sides={40}
      />
      <Rod
        at={[0, 0.203, 0]}
        radius={0.068}
        top={0.063}
        height={0.008}
        color="#24272b"
        rough={0.25}
        sides={40}
      />
      <mesh position={[0, 0.207, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.054, 0.0035, 10, 48]} />
        <meshStandardMaterial
          color={GLOW}
          emissive={GLOW}
          emissiveIntensity={1.6}
        />
      </mesh>
      <mesh position={[0, 0.085, 0.0695]}>
        <planeGeometry args={[0.08, 0.02]} />
        <meshStandardMaterial map={sign('sorry', '#f4f4f0', '#5b636e')} />
      </mesh>
    </group>
  ),
  'ai-toothbrush': (
    <group>
      <Rod
        at={[0, 0.02, 0]}
        radius={0.045}
        top={0.038}
        height={0.04}
        color={CLOUD}
        rough={0.25}
      />
      <Rod
        at={[0, 0.125, 0]}
        radius={0.018}
        top={0.015}
        height={0.19}
        color={CLOUD}
        rough={0.2}
      />
      <Rod
        at={[0, 0.265, 0]}
        radius={0.0075}
        top={0.006}
        height={0.1}
        color={CLOUD}
        rough={0.2}
      />
      <Block
        at={[0, 0.325, 0.002]}
        size={[0.018, 0.04, 0.012]}
        color={CLOUD}
        rough={0.3}
        round={0.005}
      />
      <Block
        at={[0, 0.327, 0.0155]}
        size={[0.015, 0.032, 0.016]}
        color="#4fb0d8"
        rough={0.9}
        round={0.002}
      />
      {/* One eye, to see your molars with. */}
      <Rod
        at={[0, 0.17, 0.0155]}
        radius={0.0095}
        height={0.006}
        rotation={[Math.PI / 2, 0, 0]}
        color="#111314"
        rough={0.1}
      />
      <Ball at={[0, 0.17, 0.0185]} size={0.0042} color={GLOW} glow={2} />
      <Rod
        at={[0, 0.0405, 0]}
        radius={0.036}
        height={0.002}
        color={GLOW}
        glow={0.9}
      />
    </group>
  ),
  'ai-prompt': (
    <group position={[0, 0.004, 0]} rotation={[-0.16, 0, 0]}>
      <Block
        at={[0, 0.135, 0]}
        size={[0.3, 0.27, 0.018]}
        color="#caa04c"
        metal={0.85}
        rough={0.35}
        round={0.007}
      />
      <Block
        at={[0, 0.135, 0.0075]}
        size={[0.262, 0.232, 0.006]}
        color="#f4f1e8"
        rough={0.9}
        round={0.002}
      />
      <mesh position={[0, 0.135, 0.0112]}>
        <planeGeometry args={[0.2, 0.17]} />
        <meshStandardMaterial map={screen('prompt')} roughness={0.7} />
      </mesh>
      <Block
        at={[0, 0.09, -0.05]}
        size={[0.05, 0.18, 0.006]}
        color="#5b3d10"
        tilt={0.4}
        round={0.002}
      />
    </group>
  ),
  'ai-toaster': (
    <group>
      <Block
        at={[0, 0.1, 0]}
        size={[0.29, 0.17, 0.15]}
        color="#c9ced1"
        metal={0.95}
        rough={0.22}
        round={0.035}
      />
      <Block
        at={[0, 0.013, 0]}
        size={[0.28, 0.026, 0.145]}
        color={DARK}
        round={0.008}
      />
      {[-0.03, 0.03].map((z) => (
        <group key={z}>
          <Block
            at={[0, 0.1845, z]}
            size={[0.19, 0.003, 0.028]}
            color="#0d0e0f"
            round={0.001}
          />
          <Block
            at={[z * 0.3, 0.205, z]}
            size={[0.125, 0.09, 0.016]}
            color="#c98d4b"
            rough={0.95}
            round={0.007}
          />
        </group>
      ))}
      <Block
        at={[0, 0.105, 0.0735]}
        size={[0.17, 0.07, 0.008]}
        color="#0f1518"
        rough={0.12}
        round={0.003}
      />
      <mesh position={[0, 0.105, 0.0782]}>
        <planeGeometry args={[0.155, 0.058]} />
        <meshStandardMaterial
          map={screen('toaster')}
          emissiveMap={screen('toaster')}
          emissive="#ffffff"
          emissiveIntensity={0.8}
        />
      </mesh>
      <Block
        at={[0.151, 0.13, 0]}
        size={[0.022, 0.016, 0.04]}
        color={DARK}
        round={0.005}
      />
    </group>
  ),
  'ai-robot': (
    <group>
      {[-0.035, 0.035].map((x) => (
        <group key={x}>
          <Block
            at={[x, 0.014, 0.012]}
            size={[0.05, 0.028, 0.08]}
            color="#4a5560"
            round={0.01}
          />
          <Rod
            at={[x, 0.045, 0]}
            radius={0.013}
            height={0.05}
            color="#9aa3aa"
            metal={0.7}
          />
        </group>
      ))}
      <Block
        at={[0, 0.115, 0]}
        size={[0.14, 0.105, 0.095]}
        color={CLOUD}
        rough={0.25}
        round={0.026}
      />
      <Ball
        at={[0, 0.125, 0.047]}
        size={[0.014, 0.014, 0.006]}
        color={GLOW}
        glow={1.4}
      />
      <Rod at={[0, 0.176, 0]} radius={0.02} height={0.02} color="#4a5560" />
      <Block
        at={[0, 0.236, 0]}
        size={[0.18, 0.115, 0.115]}
        color={CLOUD}
        rough={0.25}
        round={0.034}
      />
      <Block
        at={[0, 0.236, 0.054]}
        size={[0.148, 0.082, 0.012]}
        color="#101518"
        rough={0.1}
        round={0.02}
      />
      <mesh position={[0, 0.236, 0.0605]}>
        <planeGeometry args={[0.13, 0.065]} />
        <meshStandardMaterial
          map={screen('robot')}
          emissiveMap={screen('robot')}
          emissive="#ffffff"
          emissiveIntensity={1.2}
        />
      </mesh>
      {/* Both thumbs up, always. */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Rod
            at={[side * 0.092, 0.118, 0.022]}
            radius={0.012}
            height={0.075}
            rotation={[1.1, 0, side * 0.25]}
            color="#9aa3aa"
            metal={0.7}
          />
          <Ball at={[side * 0.1, 0.133, 0.062]} size={0.02} color={CLOUD} />
          <Rod
            at={[side * 0.1, 0.156, 0.062]}
            radius={0.0085}
            height={0.03}
            color={CLOUD}
          />
        </group>
      ))}
      <Rod
        at={[0.05, 0.312, 0]}
        radius={0.003}
        height={0.045}
        color="#9aa3aa"
        metal={0.8}
      />
      <Ball at={[0.05, 0.338, 0]} size={0.009} color="#ff7a45" glow={1} />
    </group>
  ),
  'ai-gpu': (
    <group>
      <Block
        at={[0, 0.016, 0]}
        size={[0.32, 0.032, 0.1]}
        color="#3a2a1a"
        scan="oak"
        round={0.006}
      />
      <group position={[0, 0.115, 0]}>
        <Block
          at={[0, 0, 0]}
          size={[0.32, 0.145, 0.05]}
          color="#26292d"
          metal={0.6}
          rough={0.35}
          round={0.01}
        />
        <Block
          at={[0, 0, -0.028]}
          size={[0.315, 0.14, 0.006]}
          color="#1d6b3c"
          rough={0.5}
          round={0.001}
        />
        {[-0.082, 0.082].map((x) => (
          <group key={x} position={[x, 0, 0.026]}>
            <mesh castShadow>
              <torusGeometry args={[0.059, 0.006, 12, 48]} />
              <Plastic color="#aeb6bd" metal={0.95} rough={0.2} />
            </mesh>
            <Rod
              at={[0, 0, -0.004]}
              radius={0.056}
              height={0.006}
              rotation={[Math.PI / 2, 0, 0]}
              color="#0c0d0f"
            />
            {Array.from({ length: 9 }, (_, blade) => {
              const angle = (blade / 9) * Math.PI * 2
              return (
                <mesh
                  key={blade}
                  position={[
                    Math.cos(angle) * 0.034,
                    Math.sin(angle) * 0.034,
                    0.002,
                  ]}
                  rotation={[0.45, 0, angle]}
                >
                  <boxGeometry args={[0.042, 0.017, 0.0018]} />
                  <Plastic color="#3c4248" rough={0.35} />
                </mesh>
              )
            })}
            <Rod
              at={[0, 0, 0.004]}
              radius={0.015}
              height={0.008}
              rotation={[Math.PI / 2, 0, 0]}
              color="#c4cacf"
              metal={0.9}
              rough={0.25}
            />
          </group>
        ))}
        <Block
          at={[0, 0.074, 0.012]}
          size={[0.24, 0.005, 0.012]}
          color="#8dff5a"
          glow={1.6}
          round={0.002}
        />
        <Block
          at={[-0.03, -0.079, -0.026]}
          size={[0.17, 0.016, 0.004]}
          color="#d9ae45"
          metal={0.95}
          rough={0.25}
          round={0.001}
        />
      </group>
    </group>
  ),
}

// Garden gnomes

const SKIN = '#e0a883'
const BODY = [
  [0.001, 0.035],
  [0.07, 0.037],
  [0.079, 0.075],
  [0.074, 0.12],
  [0.05, 0.165],
  [0.001, 0.175],
] as const
const HAT = [
  [0.001, 0.36],
  [0.006, 0.357],
  [0.022, 0.31],
  [0.043, 0.25],
  [0.056, 0.222],
  [0.054, 0.215],
  [0.04, 0.218],
] as const
const BEARD = [
  [0.001, -0.075],
  [0.016, -0.06],
  [0.036, -0.02],
  [0.041, 0.01],
  [0.032, 0.025],
  [0.001, 0.03],
] as const

function Gnome({
  hat = '#c22d23',
  coat = '#2f5f9e',
  skin = SKIN,
  beard = '#f1ede2',
  boots = '#3c2a1e',
  belt = '#2a1d14',
  gaze = '#1a1714',
  glow = 0,
  children,
}: {
  hat?: string
  coat?: string
  skin?: string
  beard?: string
  boots?: string
  belt?: string
  /** The colour of the eyes. */
  gaze?: string
  glow?: number
  children?: ReactNode
}) {
  // Painted plaster, which shines a little.
  const paint = { rough: 0.42 }
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <Ball
            at={[side * 0.036, 0.022, 0.022]}
            size={[0.031, 0.024, 0.05]}
            color={boots}
            {...paint}
          />
          {/* Sleeve, cuff and hand, resting on the belly. */}
          <Rod
            at={[side * 0.067, 0.127, 0.03]}
            radius={0.0215}
            top={0.026}
            height={0.075}
            rotation={[-0.72, 0, side * 0.12]}
            color={coat}
            {...paint}
          />
          <Ball
            at={[side * 0.064, 0.144, 0.004]}
            size={0.0265}
            color={coat}
            {...paint}
          />
          <Ball
            at={[side * 0.062, 0.097, 0.062]}
            size={0.0165}
            color={skin}
            {...paint}
          />
          <Ball
            at={[side * 0.0165, 0.21, 0.044]}
            size={glow ? [0.0085, 0.0085, 0.006] : [0.0058, 0.0072, 0.005]}
            color={gaze}
            glow={glow}
            rough={0.1}
          />
          <Ball
            at={[side * 0.026, 0.197, 0.037]}
            size={[0.012, 0.009, 0.01]}
            color={skin === SKIN ? '#d98a72' : skin}
            {...paint}
          />
        </group>
      ))}
      <Turned outline={BODY}>
        <Plastic color={coat} rough={0.42} />
      </Turned>
      <Rod at={[0, 0.085, 0]} radius={0.0805} height={0.018} color={belt} />
      <Block
        at={[0, 0.085, 0.08]}
        size={[0.026, 0.022, 0.006]}
        color="#d6ad55"
        metal={0.8}
        rough={0.3}
        round={0.002}
      />
      <Ball
        at={[0, 0.2, 0]}
        size={[0.046, 0.044, 0.044]}
        color={skin}
        {...paint}
      />
      <group position={[0, 0.184, 0.02]} rotation={[-0.12, 0, 0]}>
        <Turned outline={BEARD}>
          <Plastic color={beard} rough={0.6} />
        </Turned>
      </group>
      {[-1, 1].map((side) => (
        <Ball
          key={side}
          at={[side * 0.015, 0.187, 0.057]}
          size={[0.019, 0.0075, 0.009]}
          color={beard}
          {...paint}
        />
      ))}
      <Ball
        at={[0, 0.2, 0.054]}
        size={[0.0125, 0.0115, 0.013]}
        color={skin === SKIN ? '#d88f73' : skin}
        {...paint}
      />
      <group rotation={[-0.05, 0, 0.05]}>
        <Turned outline={HAT}>
          <Plastic color={hat} rough={0.42} />
        </Turned>
      </group>
      {children}
    </group>
  )
}

const STONE = '#9d9a92'
const gnomes = {
  'gnome-red': <Gnome />,
  'gnome-fishing': (
    <Gnome hat="#2f7a46" coat="#b9862e">
      <Rod
        at={[0.085, 0.19, 0.115]}
        radius={0.007}
        top={0.0035}
        height={0.27}
        rotation={[0.72, 0, -0.12]}
        color="#7b5530"
        sides={8}
      />
      <Rod
        at={[0.1, 0.2, 0.202]}
        radius={0.0016}
        height={0.18}
        color="#f4f4f0"
        sides={6}
      />
      <Ball at={[0.1, 0.1, 0.202]} size={0.011} color="#d9322a" rough={0.2} />
    </Gnome>
  ),
  'gnome-grey': (
    <Gnome
      hat={STONE}
      coat={STONE}
      skin={STONE}
      beard={STONE}
      boots={STONE}
      belt={STONE}
      gaze="#8a877f"
    />
  ),
  'gnome-lantern': (
    <Gnome hat="#2c3f6e" coat="#5c4a7a">
      <Rod
        at={[0.085, 0.105, 0.08]}
        radius={0.003}
        height={0.03}
        color={DARK}
        sides={8}
      />
      <Rod
        at={[0.085, 0.088, 0.08]}
        radius={0.02}
        top={0.008}
        height={0.014}
        color={DARK}
      />
      <Rod
        at={[0.085, 0.062, 0.08]}
        radius={0.0155}
        height={0.038}
        color="#ffc65a"
        glow={1.8}
      />
      <Rod at={[0.085, 0.04, 0.08]} radius={0.02} height={0.008} color={DARK} />
    </Gnome>
  ),
  'gnome-cool': (
    <Gnome hat="#e8b62c" coat="#e2604f" beard="#e8d9b0" boots={SKIN}>
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[side * 0.0185, 0.213, 0.05]}
          size={[0.031, 0.019, 0.006]}
          color="#0c0d0f"
          rough={0.08}
          round={0.003}
        />
      ))}
      <Block
        at={[0, 0.218, 0.051]}
        size={[0.02, 0.004, 0.005]}
        color="#0c0d0f"
        round={0.001}
      />
      {/* Something cold, with an umbrella in it. */}
      <Rod
        at={[-0.064, 0.125, 0.075]}
        radius={0.013}
        top={0.017}
        height={0.042}
        color="#f39a3b"
        rough={0.12}
      />
      <Rod
        at={[-0.058, 0.162, 0.075]}
        radius={0.024}
        top={0.001}
        height={0.014}
        color="#3f9fc4"
        rotation={[0, 0, -0.25]}
        sides={8}
      />
    </Gnome>
  ),
  'gnome-haunted': (
    <group rotation={[0, 0.5, 0]}>
      <Gnome
        hat="#1c1a21"
        coat="#33313a"
        skin="#b8b5a6"
        beard="#d8d6cb"
        boots="#151417"
        gaze="#ff1408"
        glow={0.9}
      />
    </group>
  ),
}

// Sourdough starters

const JAR = [
  [0.001, 0.004],
  [0.066, 0.004],
  [0.075, 0.014],
  [0.075, 0.15],
  [0.062, 0.175],
  [0.062, 0.2],
  [0.0605, 0.2],
  [0.0605, 0.174],
  [0.0725, 0.149],
  [0.0725, 0.016],
  [0.001, 0.009],
] as const

/** Bubbles against the glass, the same ones for both players. */
const BUBBLES = Array.from({ length: 34 }, (_, index) => ({
  angle: index * 2.4,
  up: ((index * 37) % 100) / 100,
  size: 0.0032 + ((index * 13) % 7) * 0.0009,
}))

function Jar({
  name,
  dough,
  level,
  lid = 'cloth',
  cloth = '#c94f3d',
  children,
}: {
  name: string
  dough: string
  /** How far it has risen, in metres. */
  level: number
  lid?: 'cloth' | 'none'
  cloth?: string
  children?: ReactNode
}) {
  return (
    <group>
      <Rod
        at={[0, 0.011 + level / 2, 0]}
        radius={0.0715}
        height={level}
        color={dough}
        rough={0.75}
        sides={40}
      />
      <Ball
        at={[0, 0.011 + level, 0]}
        size={[0.069, 0.01, 0.069]}
        color={dough}
        rough={0.7}
      />
      {BUBBLES.map(({ angle, up, size }) => (
        <Ball
          key={angle}
          at={[
            Math.cos(angle) * 0.0705,
            0.02 + up * (level - 0.015),
            Math.sin(angle) * 0.0705,
          ]}
          size={size}
          color="#fff8e6"
          rough={0.4}
        />
      ))}
      <mesh>
        <latheGeometry args={[JAR.map(([x, y]) => new Vector2(x, y)), 48]} />
        <meshStandardMaterial
          color="#e6f2f0"
          transparent
          opacity={0.24}
          roughness={0.04}
          depthWrite={false}
        />
      </mesh>
      {lid === 'cloth' && (
        <group>
          <Rod
            at={[0, 0.187, 0]}
            radius={0.078}
            top={0.066}
            height={0.035}
            color={cloth}
            scan="linen"
            sides={14}
          />
          <Ball
            at={[0, 0.203, 0]}
            size={[0.066, 0.01, 0.066]}
            color={cloth}
            scan="linen"
          />
          <mesh position={[0, 0.187, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.073, 0.0028, 8, 40]} />
            <Plastic color="#c9a46a" rough={0.9} />
          </mesh>
        </group>
      )}
      {/* A handwritten label, bent around the glass. */}
      <mesh position={[0, 0.082, 0]} rotation={[0, -0.72, 0]}>
        <cylinderGeometry args={[0.0762, 0.0762, 0.05, 24, 1, true, 0, 1.44]} />
        <meshStandardMaterial map={label(name)} roughness={0.85} />
      </mesh>
      {children}
    </group>
  )
}

const WHEAT = '#eadfc4'
const sourdough = {
  'dough-gerd': <Jar name="Gerd" dough={WHEAT} level={0.1} />,
  'dough-roggen': (
    <Jar name="Rolf" dough="#a98760" level={0.085} cloth="#3f6b52" />
  ),
  'dough-krustine': (
    <Jar name="Krustine" dough="#cdb98d" level={0.05} cloth="#d8cfbd">
      <Ball
        at={[0, 0.063, 0]}
        size={[0.066, 0.008, 0.066]}
        color="#8f7448"
        rough={1}
      />
    </Jar>
  ),
  'dough-escape': (
    <Jar name="Houdini" dough={WHEAT} level={0.165} lid="none">
      <Ball
        at={[0, 0.2, 0]}
        size={[0.082, 0.036, 0.08]}
        color={WHEAT}
        rough={0.6}
      />
      {(
        [
          [0.056, 0.165, 0.055, 0.012, 0.05],
          [-0.069, 0.15, 0.036, 0.013, 0.068],
          [-0.022, 0.172, 0.075, 0.011, 0.036],
        ] as const
      ).map(([x, y, z, size, drop]) => (
        <Ball
          key={x}
          at={[x, y, z]}
          size={[size, drop, size]}
          color={WHEAT}
          rough={0.6}
        />
      ))}
      <Rod
        at={[0.012, 0.238, 0]}
        radius={0.066}
        height={0.012}
        rotation={[0.1, 0, -0.32]}
        color="#c9ced1"
        metal={0.9}
        rough={0.3}
      />
    </Jar>
  ),
  'dough-purple': (
    <Jar name="Petra" dough="#8d5fb0" level={0.12} cloth="#e3c34b" />
  ),
  // A stoneware crock with a wooden lid.
  'dough-1893': (
    <group>
      <Rod
        at={[0, 0.095, 0]}
        radius={0.09}
        top={0.098}
        height={0.19}
        color="#a79c88"
        rough={0.28}
        sides={48}
      />
      {[0.035, 0.155].map((y) => (
        <Rod
          key={y}
          at={[0, y, 0]}
          radius={0.092 + y * 0.042}
          top={0.0925 + y * 0.042}
          height={0.009}
          color="#2f4f86"
          rough={0.25}
          sides={48}
        />
      ))}
      <Ball
        at={[0.03, 0.193, 0.03]}
        size={[0.075, 0.02, 0.07]}
        color="#d9c79f"
        rough={0.7}
      />
      <Rod
        at={[0, 0.207, 0]}
        radius={0.094}
        height={0.018}
        rotation={[-0.09, 0, 0.06]}
        color="#b98a55"
        scan="oak"
        sides={40}
      />
      <Ball at={[0, 0.227, 0]} size={[0.018, 0.015, 0.018]} color="#8a5f34" />
      <mesh position={[0, 0.093, 0]} rotation={[0, -0.55, 0]}>
        <cylinderGeometry args={[0.0965, 0.095, 0.055, 24, 1, true, 0, 1.1]} />
        <meshStandardMaterial
          map={sign('1893', '#2f4f86', '#a79c88')}
          roughness={0.3}
        />
      </mesh>
    </group>
  ),
}

const PIECES: Record<string, ReactNode> = {
  ...cones,
  ...cards,
  ...devices,
  ...ai,
  ...gnomes,
  ...sourdough,
}
