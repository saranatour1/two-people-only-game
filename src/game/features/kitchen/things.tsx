import type { ReactNode } from 'react'
import { DoubleSide } from 'three'
import type { ThingId } from '../../../../convex/lib/kitchen'
import { Ball, Block, Rod, Sheet, Surface } from '../../world/parts'
import { sign } from '../../world/textures'
import { BeerBottle, WineBottle } from '../drinks/things'

type At = [number, number, number]

const CHINA = { color: '#f4f1ea', rough: 0.25 }
const STEEL = { color: '#c9cdcf', metal: 0.9, rough: 0.25 }

/** A printed strip on a pack, on the side that faces the room. */
function Label({
  text,
  at,
  size,
  ink = '#ffffff',
  paper,
  lies = false,
}: {
  text: string
  at: At
  size: [number, number]
  ink?: string
  paper: string
  lies?: boolean
}) {
  return (
    <mesh position={at} rotation={[lies ? -Math.PI / 2 : 0, 0, 0]}>
      <planeGeometry args={size} />
      <meshStandardMaterial map={sign(text, ink, paper)} roughness={0.6} />
    </mesh>
  )
}

const Egg = () => (
  <Ball
    at={[0, 0.038, 0]}
    size={[0.029, 0.038, 0.029]}
    color="#d9a87c"
    rough={0.6}
  />
)

const Milk = () => (
  <group>
    <Block
      at={[0, 0.085, 0]}
      size={[0.08, 0.17, 0.08]}
      color="#f7f7f4"
      rough={0.4}
      round={0.004}
    />
    {/* The top folds together to a ridge. */}
    <mesh position={[0, 0.187, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
      <cylinderGeometry args={[0.012, 0.056, 0.035, 4]} />
      <Surface color="#2c6fb0" rough={0.4} />
    </mesh>
    <Block
      at={[0, 0.21, 0]}
      size={[0.078, 0.018, 0.006]}
      color="#2c6fb0"
      rough={0.4}
      round={0.001}
    />
    <Block
      at={[0, 0.04, 0]}
      size={[0.082, 0.05, 0.082]}
      color="#2c6fb0"
      rough={0.4}
      round={0.003}
    />
    <Label
      text="MILCH"
      at={[0, 0.115, 0.0415]}
      size={[0.07, 0.026]}
      ink="#2c6fb0"
      paper="#f7f7f4"
    />
  </group>
)

const Butter = () => (
  <group>
    <Block
      at={[0, 0.025, 0]}
      size={[0.115, 0.05, 0.075]}
      color="#e2b95a"
      rough={0.35}
      metal={0.35}
      round={0.006}
    />
    <Label
      text="BUTTER"
      at={[0, 0.026, 0.0385]}
      size={[0.09, 0.024]}
      ink="#7b3f12"
      paper="#f0d795"
    />
  </group>
)

const WEDGE = [
  [0, 0],
  ...[0, 0.2, 0.4, 0.6, 0.8].map(
    (turn) => [Math.cos(turn) * 0.16, Math.sin(turn) * 0.16] as const,
  ),
] as const
/** A wedge out of a wheel. Its holes are on the cut. */
const Cheese = () => (
  <group position={[-0.055, 0, 0.045]} rotation={[0, -0.75, 0]}>
    <Sheet
      at={[0, 0, 0]}
      outline={WEDGE}
      thick={0.068}
      lies
      color="#efc14b"
      rough={0.55}
    />
    {[
      [0.045, 0.045, 0.008],
      [0.08, 0.022, 0.011],
      [0.12, 0.046, 0.009],
    ].map(([x, y, size]) => (
      <Ball
        key={x}
        at={[x, y, 0]}
        size={[size, size, 0.002]}
        color="#c9942c"
        rough={0.8}
      />
    ))}
  </group>
)

const Ham = () => (
  <group>
    <Block
      at={[0, 0.008, 0]}
      size={[0.16, 0.016, 0.12]}
      color="#f4efe6"
      rough={0.3}
      round={0.006}
    />
    {[0, 1, 2].map((slice) => (
      <Block
        key={slice}
        at={[-0.018 + slice * 0.02, 0.019 + slice * 0.004, 0.012]}
        size={[0.095, 0.006, 0.08]}
        color={slice % 2 ? '#e79a94' : '#eeaaa2'}
        rough={0.45}
        round={0.003}
        turn={slice * 0.12}
      />
    ))}
    <Label
      text="SCHINKEN"
      at={[0, 0.0165, -0.045]}
      size={[0.13, 0.024]}
      paper="#a8322d"
      lies
    />
  </group>
)

const Tomato = () => (
  <group>
    <Ball
      at={[0, 0.036, 0]}
      size={[0.042, 0.036, 0.042]}
      color="#cf2f23"
      rough={0.22}
    />
    {[0, 1, 2, 3, 4].map((leaf) => (
      <group key={leaf} rotation={[0, leaf * 1.257, 0]}>
        <Block
          at={[0.012, 0.0715, 0]}
          size={[0.024, 0.002, 0.007]}
          color="#4f7d35"
          round={0.001}
        />
      </group>
    ))}
    <Rod
      at={[0, 0.077, 0]}
      radius={0.002}
      height={0.014}
      color="#4f7d35"
      sides={6}
    />
  </group>
)

const Bread = () => (
  <group>
    <Ball
      at={[0, 0.045, 0]}
      size={[0.13, 0.052, 0.07]}
      color="#a9672f"
      rough={0.9}
    />
    {[-0.06, 0, 0.06].map((x) => (
      <Ball
        key={x}
        at={[x, 0.052, 0]}
        size={[0.008, 0.047, 0.055]}
        color="#e3b981"
        rough={0.95}
      />
    ))}
  </group>
)

const Noodles = () => (
  <group>
    <Block
      at={[0, 0.095, 0]}
      size={[0.085, 0.19, 0.05]}
      color="#e9bf5c"
      rough={0.35}
      round={0.012}
    />
    <Block
      at={[0, 0.1, 0]}
      size={[0.087, 0.07, 0.052]}
      color="#1d4e89"
      rough={0.35}
      round={0.01}
    />
    <Label
      text="NUDELN"
      at={[0, 0.1, 0.0265]}
      size={[0.076, 0.026]}
      paper="#1d4e89"
    />
  </group>
)

const Flour = () => (
  <group>
    <Block
      at={[0, 0.075, 0]}
      size={[0.11, 0.15, 0.075]}
      color="#f3ead8"
      rough={0.9}
      round={0.008}
    />
    <Block
      at={[0, 0.156, 0]}
      size={[0.108, 0.018, 0.03]}
      color="#e8dcc4"
      rough={0.9}
      round={0.005}
    />
    <Label
      text="MEHL"
      at={[0, 0.08, 0.038]}
      size={[0.09, 0.034]}
      paper="#b04a2f"
    />
  </group>
)

const Potatoes = () => (
  <group>
    {[
      [-0.045, 0.033, 0.01, 0.3],
      [0.045, 0.033, 0.02, 1.2],
      [0, 0.034, -0.04, 2],
      [0.005, 0.078, 0, 0.7],
    ].map(([x, y, z, turn]) => (
      <group key={turn} position={[x, y, z]} rotation={[0.2, turn, 0.2]}>
        <Ball
          at={[0, 0, 0]}
          size={[0.052, 0.034, 0.038]}
          color="#b98f55"
          rough={0.95}
        />
      </group>
    ))}
  </group>
)

const Onion = () => (
  <group>
    <Ball
      at={[0, 0.036, 0]}
      size={[0.042, 0.036, 0.042]}
      color="#bd7430"
      rough={0.35}
    />
    <Rod
      at={[0, 0.08, 0]}
      radius={0.012}
      top={0.003}
      height={0.028}
      color="#a9642a"
      sides={8}
    />
  </group>
)

const Sausages = () => (
  <group>
    <Block
      at={[0, 0.008, 0]}
      size={[0.18, 0.016, 0.08]}
      color="#f4efe6"
      rough={0.3}
      round={0.006}
    />
    {[-0.018, 0.018].map((z) => (
      <group key={z} position={[0, 0.03, z]}>
        <Rod
          at={[0, 0, 0]}
          radius={0.0155}
          height={0.115}
          rotation={[0, 0, Math.PI / 2]}
          color="#c98a6a"
          rough={0.35}
        />
        {[-0.0575, 0.0575].map((x) => (
          <Ball
            key={x}
            at={[x, 0, 0]}
            size={0.0155}
            color="#c98a6a"
            rough={0.35}
          />
        ))}
      </group>
    ))}
  </group>
)

const Quark = () => (
  <group>
    <Rod
      at={[0, 0.036, 0]}
      radius={0.038}
      top={0.047}
      height={0.072}
      color="#fbfbf8"
      rough={0.35}
    />
    <Rod
      at={[0, 0.074, 0]}
      radius={0.05}
      height={0.005}
      color="#3f8f5a"
      rough={0.3}
      metal={0.3}
    />
    <Label
      text="QUARK"
      at={[0, 0.038, 0.0445]}
      size={[0.062, 0.024]}
      paper="#3f8f5a"
    />
  </group>
)

const Mushrooms = () => (
  <group>
    {[
      [-0.032, 0.012, 0.3],
      [0.034, 0.016, -0.25],
      [0.002, -0.034, 0.1],
    ].map(([x, z, tilt]) => (
      <group key={x} position={[x, 0, z]} rotation={[0, 0, tilt]}>
        <Rod
          at={[0, 0.018, 0]}
          radius={0.012}
          top={0.01}
          height={0.036}
          color="#f3ece0"
          rough={0.8}
          sides={12}
        />
        <Ball
          at={[0, 0.042, 0]}
          size={[0.031, 0.02, 0.031]}
          color="#e2d0b4"
          rough={0.75}
        />
      </group>
    ))}
  </group>
)

const Carrots = () => (
  <group>
    {[
      [0.017, -0.024, 0.12],
      [0.017, 0.024, -0.1],
      [0.044, 0, 0.02],
    ].map(([y, z, turn]) => (
      <group key={turn} position={[0, y, z]} rotation={[0, turn, 0]}>
        <Rod
          at={[-0.015, 0, 0]}
          radius={0.018}
          top={0.004}
          height={0.14}
          rotation={[0, 0, Math.PI / 2]}
          color="#ee7f25"
          rough={0.55}
          sides={14}
        />
        {[-0.25, 0, 0.25].map((lean) => (
          <group key={lean} position={[0.055, 0, 0]} rotation={[0, lean, lean]}>
            <Rod
              at={[0.02, 0, 0]}
              radius={0.003}
              height={0.045}
              rotation={[0, 0, Math.PI / 2]}
              color="#4f7d35"
              sides={6}
            />
          </group>
        ))}
      </group>
    ))}
  </group>
)

const Apple = () => (
  <group>
    <Ball
      at={[0, 0.036, 0]}
      size={[0.039, 0.036, 0.039]}
      color="#b9382c"
      rough={0.25}
    />
    <Ball
      at={[0.012, 0.043, 0.01]}
      size={[0.029, 0.029, 0.03]}
      color="#d6a63c"
      rough={0.25}
    />
    <Rod
      at={[0, 0.077, 0]}
      radius={0.0022}
      height={0.018}
      rotation={[0, 0, 0.25]}
      color="#5b3a22"
      sides={6}
    />
  </group>
)
const Apples = () => (
  <group>
    {[
      [-0.04, 0, 0.01, 0],
      [0.04, 0, 0.014, 2.2],
      [0.002, 0, -0.056, 4],
      [0.001, 0.06, -0.008, 1],
    ].map(([x, y, z, turn]) => (
      <group key={turn} position={[x, y, z]} rotation={[0, turn, 0]}>
        <Apple />
      </group>
    ))}
  </group>
)

/** A cardboard box with a window that shows what is in it. */
const DryGoods = ({
  text,
  paper,
  inside,
}: {
  text: string
  paper: string
  inside: string
}) => (
  <group>
    <Block
      at={[0, 0.08, 0]}
      size={[0.09, 0.16, 0.052]}
      color={paper}
      rough={0.7}
      round={0.003}
    />
    <Block
      at={[0, 0.05, 0.0255]}
      size={[0.056, 0.05, 0.003]}
      color={inside}
      rough={0.4}
      round={0.001}
    />
    <Label
      text={text}
      at={[0, 0.115, 0.0265]}
      size={[0.08, 0.028]}
      paper={paper}
    />
  </group>
)

const Kraut = () => (
  <group>
    <Rod
      at={[0, 0.056, 0]}
      radius={0.042}
      height={0.112}
      color="#dccd8a"
      rough={0.12}
    />
    <Rod
      at={[0, 0.119, 0]}
      radius={0.039}
      height={0.016}
      color="#b8232a"
      rough={0.35}
      metal={0.4}
    />
    <Rod
      at={[0, 0.055, 0]}
      radius={0.0425}
      height={0.045}
      color="#f3ead0"
      rough={0.7}
    />
    <Label
      text="KRAUT"
      at={[0, 0.055, 0.0432]}
      size={[0.05, 0.022]}
      ink="#4f6b2c"
      paper="#f3ead0"
    />
  </group>
)

/** From the thick end behind the head to where the tail was. */
const FILLET = [
  [-0.085, 0.022],
  [-0.075, 0.036],
  [-0.04, 0.042],
  [0.01, 0.038],
  [0.055, 0.026],
  [0.088, 0.014],
  [0.088, -0.014],
  [0.055, -0.026],
  [0.01, -0.038],
  [-0.04, -0.042],
  [-0.075, -0.036],
  [-0.085, -0.022],
] as const
/** Half a fish without its bones, skin down. */
export const Fillet = ({
  meat,
  lines,
  skin,
}: {
  meat: string
  lines: string
  skin: string
}) => (
  <group>
    <Sheet
      at={[0, 0, 0]}
      outline={FILLET}
      thick={0.005}
      lies
      color={skin}
      rough={0.3}
      metal={0.3}
    />
    <group position={[0, 0.005, 0]} scale={[0.97, 1, 0.94]}>
      <Sheet
        at={[0, 0, 0]}
        outline={FILLET}
        thick={0.019}
        lies
        color={meat}
        rough={0.38}
      />
    </group>
    {[-0.058, -0.034, -0.01, 0.014, 0.038, 0.06].map((x, index) =>
      [-1, 1].map((side) => (
        <Block
          key={`${x} ${side}`}
          at={[x, 0.0243, side * (0.016 - index * 0.0017)]}
          size={[0.0035, 0.0012, 0.03 - index * 0.0035]}
          color={lines}
          rough={0.4}
          round={0.0005}
          turn={side * 0.5}
        />
      )),
    )}
  </group>
)
export const FILLETS = {
  salmon: { meat: '#ee8157', lines: '#fbd3b8', skin: '#7f8d95' },
  fish: { meat: '#f0e2d2', lines: '#d8bfae', skin: '#8b8a72' },
} as const

export const Plate = () => (
  <group>
    <Rod
      at={[0, 0.006, 0]}
      radius={0.07}
      top={0.085}
      height={0.012}
      {...CHINA}
    />
    <Rod
      at={[0, 0.013, 0]}
      radius={0.085}
      top={0.122}
      height={0.012}
      {...CHINA}
    />
    <Rod
      at={[0, 0.0195, 0]}
      radius={0.082}
      height={0.001}
      color="#e9e5dc"
      rough={0.25}
    />
  </group>
)

/** What is left on a plate afterwards. */
export const Dirt = () => (
  <group position={[0, 0.0205, 0]}>
    {[
      [0.02, 0.01, 0.03],
      [-0.035, 0.02, 0.018],
      [0.005, -0.04, 0.014],
    ].map(([x, z, size]) => (
      <Ball
        key={x}
        at={[x, 0, z]}
        size={[size, 0.0015, size * 0.7]}
        color="#a8622c"
        rough={0.5}
      />
    ))}
  </group>
)

export const Fork = () => (
  <group>
    <Block at={[0, 0.004, 0.035]} size={[0.012, 0.004, 0.11]} {...STEEL} />
    <Block at={[0, 0.004, -0.035]} size={[0.022, 0.004, 0.02]} {...STEEL} />
    {[-0.008, 0, 0.008].map((x) => (
      <Block
        key={x}
        at={[x, 0.004, -0.065]}
        size={[0.004, 0.003, 0.045]}
        {...STEEL}
      />
    ))}
  </group>
)

export const Knife = () => (
  <group>
    <Block at={[0, 0.004, 0.05]} size={[0.013, 0.006, 0.08]} {...STEEL} />
    <Block at={[0.002, 0.004, -0.038]} size={[0.017, 0.003, 0.1]} {...STEEL} />
  </group>
)

export const Glass = () => (
  <group>
    <mesh position={[0, 0.055, 0]} castShadow>
      <cylinderGeometry args={[0.036, 0.029, 0.11, 20, 1, true]} />
      <meshStandardMaterial
        color="#dcebec"
        roughness={0.05}
        metalness={0.1}
        transparent
        opacity={0.38}
        side={DoubleSide}
      />
    </mesh>
    <Rod at={[0, 0.005, 0]} radius={0.028} height={0.01} color="#cfe0e2" />
  </group>
)

export function Candle({ lit = false }: { lit?: boolean }) {
  return (
    <group>
      <Rod
        at={[0, 0.006, 0]}
        radius={0.045}
        height={0.012}
        color="#a07c3b"
        metal={0.8}
        rough={0.35}
      />
      <Rod
        at={[0, 0.022, 0]}
        radius={0.016}
        height={0.026}
        color="#a07c3b"
        metal={0.8}
        rough={0.35}
      />
      <Rod
        at={[0, 0.105, 0]}
        radius={0.0115}
        height={0.15}
        color="#a8322d"
        rough={0.5}
      />
      <Rod
        at={[0, 0.184, 0]}
        radius={0.0015}
        height={0.012}
        color="#2a2622"
        sides={6}
      />
      {lit && (
        <mesh position={[0, 0.206, 0]} scale={[0.007, 0.019, 0.007]}>
          <sphereGeometry args={[1, 12, 10]} />
          <meshBasicMaterial color="#ffce6b" toneMapped={false} />
        </mesh>
      )}
    </group>
  )
}

const CutleryBundle = () => (
  <group>
    {[-0.018, 0.012].map((x) => (
      <group key={x} position={[x, 0.01, 0]} rotation={[0, x * 6, 0]}>
        <Fork />
      </group>
    ))}
    {[-0.004, 0.026].map((x) => (
      <group key={x} position={[x, 0.016, 0]} rotation={[0, x * 5, 0]}>
        <Knife />
      </group>
    ))}
    {/* Wrapped in a napkin. */}
    <Block
      at={[0.004, 0.012, 0.045]}
      size={[0.08, 0.024, 0.07]}
      color="#7f9399"
      scan="linen"
      round={0.01}
    />
  </group>
)

const BODIES: Record<ThingId, () => ReactNode> = {
  egg: Egg,
  milk: Milk,
  butter: Butter,
  cheese: Cheese,
  ham: Ham,
  tomato: Tomato,
  bread: Bread,
  noodles: Noodles,
  flour: Flour,
  potato: Potatoes,
  onion: Onion,
  fish: () => <Fillet {...FILLETS.fish} />,
  salmon: () => <Fillet {...FILLETS.salmon} />,
  sausage: Sausages,
  quark: Quark,
  mushroom: Mushrooms,
  carrot: Carrots,
  apple: Apples,
  rice: () => <DryGoods text="REIS" paper="#2f7d6b" inside="#f6f1e2" />,
  lentils: () => <DryGoods text="LINSEN" paper="#c26a2c" inside="#7a5a34" />,
  kraut: Kraut,
  beer: BeerBottle,
  wine: WineBottle,
  plates: () => (
    <>
      <Plate />
      <group position={[0, 0.012, 0]}>
        <Plate />
      </group>
    </>
  ),
  cutlery: CutleryBundle,
  glasses: () => (
    <>
      {[-0.045, 0.045].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <Glass />
        </group>
      ))}
    </>
  ),
  candle: () => <Candle />,
}

/** Anything from the kitchen, standing on its own origin. */
export default function Thing({ id }: { id: ThingId }) {
  const Body = BODIES[id]
  return <Body />
}
