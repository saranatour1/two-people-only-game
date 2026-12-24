import type { ReactNode } from 'react'
import { isCooked } from '../../../../convex/lib/cooking'
import type { CookedId, How } from '../../../../convex/lib/cooking'
import { isFood } from '../../../../convex/lib/kitchen'
import type { FoodId, ThingId } from '../../../../convex/lib/kitchen'
import { Ball, Block, Rod } from '../../world/parts'
import { Model } from '../../world/real'
import { TRAY, onTray } from './armful'
import Thing, { Dirt, FILLETS, Fillet, Plate } from './things'
import { useCurrent } from '../../use-current'
import { useHome } from '../../use-home'

type Paint = (color: string) => string
const COAL = '#2b2320'

/** The same mess on both screens. */
const scatter = (count: number, wide: number) =>
  Array.from({ length: count }, (_, index) => {
    const turn = index * 2.4
    const away = wide * Math.sqrt((index + 0.4) / count)
    return { x: Math.cos(turn) * away, z: Math.sin(turn) * away, turn }
  })

const FriedEgg = ({
  paint,
  x = 0,
  z = 0,
}: {
  paint: Paint
  x?: number
  z?: number
}) => (
  <group position={[x, 0, z]}>
    <Ball
      at={[0, 0.003, 0]}
      size={[0.047, 0.005, 0.041]}
      color={paint('#fbf8ee')}
      rough={0.4}
    />
    <Ball
      at={[0.004, 0.008, 0.002]}
      size={[0.017, 0.009, 0.017]}
      color={paint('#f2a71c')}
      rough={0.25}
    />
  </group>
)

/** A heap of noodles: loops on top of each other. */
const Strands = ({ color, wide = 0.055 }: { color: string; wide?: number }) =>
  scatter(11, wide * 0.6).map(({ x, z, turn }, index) => (
    <mesh
      key={index}
      position={[x, 0.007 + (index % 4) * 0.005, z]}
      rotation={[
        Math.PI / 2 + Math.sin(turn) * 0.3,
        Math.cos(turn) * 0.3,
        turn,
      ]}
      castShadow
    >
      <torusGeometry
        args={[wide * (0.42 + (index % 3) * 0.12), 0.0038, 6, 22]}
      />
      <meshStandardMaterial color={color} roughness={0.5} />
    </mesh>
  ))

const Bits = ({
  color,
  count,
  wide = 0.06,
  size = 0.009,
  y = 0.018,
}: {
  color: string
  count: number
  wide?: number
  size?: number
  y?: number
}) =>
  scatter(count, wide).map(({ x, z, turn }, index) => (
    <Block
      key={index}
      at={[x, y + (index % 2) * 0.004, z]}
      size={[size, size * 0.6, size]}
      color={color}
      rough={0.6}
      round={0.002}
      turn={turn}
    />
  ))

const Slice = ({
  paint,
  x = 0,
  turn = 0,
}: {
  paint: Paint
  x?: number
  turn?: number
}) => (
  <group position={[x, 0, 0]} rotation={[0, turn, 0]}>
    <Block
      at={[0, 0.009, 0]}
      size={[0.075, 0.018, 0.085]}
      color={paint('#a9672f')}
      rough={0.9}
      round={0.008}
    />
    <Block
      at={[0, 0.0125, 0]}
      size={[0.064, 0.014, 0.074]}
      color={paint('#dfb06a')}
      rough={0.85}
      round={0.006}
    />
  </group>
)

/** Set egg, in lumps. */
const Egg = ({ paint, count, y }: { paint: Paint; count: number; y: number }) =>
  scatter(count, 0.05).map(({ x, z, turn }, index) => (
    <Ball
      key={index}
      at={[z, y + (index % 2) * 0.004, x]}
      size={[0.016, 0.008, 0.012 + Math.abs(Math.sin(turn)) * 0.005]}
      color={paint(index % 3 ? '#f3cf5b' : '#fbf3dc')}
      rough={0.55}
    />
  ))

/** Off the heat, with a crust along the lines. */
const Fried = ({
  paint,
  x = 0,
  z = 0,
  y = 0,
  turn = 0,
}: {
  paint: Paint
  x?: number
  z?: number
  y?: number
  turn?: number
}) => (
  <group position={[x, y, z]} rotation={[0, turn, 0]} scale={0.66}>
    <Fillet
      meat={paint('#f0a07c')}
      lines={paint('#b8672f')}
      skin={paint(FILLETS.salmon.skin)}
    />
  </group>
)
/** Green on top, which makes anything look cooked. */
const Herbs = ({ paint, y }: { paint: Paint; y: number }) => (
  <Bits color={paint('#4f7d35')} count={8} wide={0.05} size={0.005} y={y} />
)

/** Something to eat with a spoon. */
const Broth = ({ color }: { color: string }) => (
  <Rod
    at={[0, 0.005, 0]}
    radius={0.064}
    top={0.068}
    height={0.01}
    color={color}
    rough={0.15}
    sides={32}
  />
)

/** Straight out of the pan, with the marks to show for it. */
const Wurst = ({
  paint,
  at,
  turn,
}: {
  paint: Paint
  at: [number, number, number]
  turn: number
}) => (
  <group position={at} rotation={[0, turn, 0]}>
    <Rod
      at={[0, 0, 0]}
      radius={0.012}
      height={0.09}
      rotation={[0, 0, Math.PI / 2]}
      color={paint('#b3683c')}
      rough={0.4}
    />
    {[-0.045, 0.045].map((x) => (
      <Ball
        key={x}
        at={[x, 0, 0]}
        size={0.012}
        color={paint('#b3683c')}
        rough={0.4}
      />
    ))}
    {[-0.027, 0, 0.027].map((x) => (
      <Block
        key={x}
        at={[x, 0.0115, 0]}
        size={[0.005, 0.002, 0.014]}
        color={paint('#5e2f16')}
        round={0.001}
        turn={0.5}
      />
    ))}
  </group>
)

/** Mushrooms, cut in half. */
const Caps = ({
  paint,
  count,
  y,
}: {
  paint: Paint
  count: number
  y: number
}) =>
  scatter(count, 0.052).map(({ x, z, turn }, index) => (
    <group
      key={index}
      position={[x, y + (index % 3) * 0.004, z]}
      rotation={[0, turn, 0]}
    >
      <Ball
        at={[0, 0, 0]}
        size={[0.016, 0.006, 0.01]}
        color={paint(index % 3 ? '#c79a68' : '#a87848')}
        rough={0.5}
      />
      <Block
        at={[0, 0, 0.011]}
        size={[0.008, 0.007, 0.014]}
        color={paint('#e6cfa6')}
        rough={0.6}
        round={0.002}
      />
    </group>
  ))

const Grains = ({ paint, color }: { paint: Paint; color: string }) => (
  <>
    <Ball
      at={[0, 0.006, 0]}
      size={[0.066, 0.016, 0.064]}
      color={paint(color)}
      rough={0.6}
    />
    {scatter(46, 0.06).map(({ x, z, turn }, index) => (
      <group
        key={index}
        position={[x, 0.022 - Math.hypot(x, z) * 0.14, z]}
        rotation={[0, turn * 1.7, 0]}
      >
        <Ball
          at={[0, 0, 0]}
          size={[0.0065, 0.0026, 0.0028]}
          color={paint(index % 4 ? '#fffaf0' : color)}
          rough={0.5}
        />
      </group>
    ))}
  </>
)

const Lenses = ({ paint }: { paint: Paint }) =>
  scatter(48, 0.06).map(({ x, z }, index) => (
    <Ball
      key={index}
      at={[x, 0.011 + (index % 3) * 0.0015, z]}
      size={[0.0062, 0.0028, 0.0062]}
      color={paint(['#6b4a26', '#7f5c30', '#5a4a2a'][index % 3])}
      rough={0.55}
    />
  ))

const LOOKS: Record<CookedId, (paint: Paint) => ReactNode> = {
  fried: (paint) => (
    <>
      <FriedEgg paint={paint} x={-0.03} z={0.018} />
      <FriedEgg paint={paint} x={0.032} z={-0.02} />
      <Bits
        color={paint('#4f7d35')}
        count={5}
        wide={0.05}
        size={0.005}
        y={0.012}
      />
    </>
  ),
  scrambled: (paint) =>
    scatter(14, 0.055).map(({ x, z, turn }, index) => (
      <Ball
        key={index}
        at={[x, 0.01 + (index % 3) * 0.005, z]}
        size={[0.018, 0.011, 0.014 + Math.abs(Math.sin(turn)) * 0.006]}
        color={paint(index % 3 ? '#f3cf5b' : '#f8de86')}
        rough={0.55}
      />
    )),
  pancakes: (paint) => (
    <>
      {[0, 1, 2].map((layer) => (
        <Rod
          key={layer}
          at={[(layer % 2) * 0.006, 0.006 + layer * 0.01, layer * 0.003]}
          radius={0.07}
          top={0.067}
          height={0.009}
          color={paint(layer === 2 ? '#d9983f' : '#e8b968')}
          rough={0.8}
        />
      ))}
      <Block
        at={[0.008, 0.037, 0.004]}
        size={[0.022, 0.01, 0.022]}
        color={paint('#f7e39a')}
        rough={0.3}
        round={0.003}
      />
    </>
  ),
  frenchToast: (paint) => (
    <>
      <Slice paint={paint} x={-0.028} turn={0.2} />
      <group position={[0, 0.016, 0]}>
        <Slice paint={paint} x={0.026} turn={-0.4} />
      </group>
      <Bits
        color={paint('#fdfaf2')}
        count={14}
        wide={0.05}
        size={0.004}
        y={0.034}
      />
    </>
  ),
  toast: (paint) => (
    <>
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * 0.034, side > 0 ? 0.014 : 0, 0]}
          rotation={[0, side * 0.25, 0]}
        >
          <Slice paint={paint} />
          <Block
            at={[0, 0.0215, 0]}
            size={[0.07, 0.006, 0.08]}
            color={paint('#f2b93a')}
            rough={0.3}
            round={0.003}
          />
        </group>
      ))}
    </>
  ),
  spaetzle: (paint) => (
    <>
      <Strands color={paint('#eec25a')} />
      <Bits color={paint('#b8702c')} count={12} size={0.008} y={0.026} />
    </>
  ),
  pasta: (paint) => (
    <>
      <Strands color={paint('#e8bd62')} />
      <Ball
        at={[0, 0.02, 0]}
        size={[0.045, 0.014, 0.042]}
        color={paint('#c23a20')}
        rough={0.4}
      />
      <Bits
        color={paint('#3f7a38')}
        count={4}
        wide={0.03}
        size={0.009}
        y={0.034}
      />
    </>
  ),
  noodles: (paint) => (
    <>
      <Strands color={paint('#efcd7c')} />
      <Block
        at={[0.006, 0.03, 0]}
        size={[0.02, 0.01, 0.018]}
        color={paint('#f9e7a0')}
        rough={0.3}
        round={0.003}
      />
    </>
  ),
  boiled: (paint) => (
    <>
      {scatter(7, 0.05).map(({ x, z, turn }, index) => (
        <group key={index} position={[x, 0.016, z]} rotation={[0, turn, 0]}>
          <Ball
            at={[0, 0, 0]}
            size={[0.024, 0.016, 0.018]}
            color={paint(index % 3 ? '#ecc954' : '#f3da78')}
            rough={0.4}
          />
        </group>
      ))}
      <Bits
        color={paint('#4f7d35')}
        count={9}
        wide={0.036}
        size={0.005}
        y={0.032}
      />
    </>
  ),
  roast: (paint) => (
    <>
      {scatter(15, 0.055).map(({ x, z }, index) => (
        <Ball
          key={index}
          at={[x, 0.01 + (index % 3) * 0.006, z]}
          size={[0.013, 0.01, 0.017 + (index % 2) * 0.004]}
          color={paint(index % 3 ? '#db8f1c' : '#9a5612')}
          rough={0.45}
        />
      ))}
      <Bits
        color={paint('#4f7d35')}
        count={8}
        wide={0.045}
        size={0.005}
        y={0.03}
      />
    </>
  ),
  mash: (paint) => (
    <>
      <Ball
        at={[0, 0.006, 0]}
        size={[0.066, 0.022, 0.064]}
        color={paint('#f0d67a')}
        rough={0.8}
      />
      {/* What the spoon left behind. */}
      {[0.045, 0.028].map((radius, index) => (
        <mesh
          key={radius}
          position={[0, 0.021 + index * 0.005, 0]}
          rotation={[Math.PI / 2, 0, index * 2]}
          castShadow
        >
          <torusGeometry args={[radius, 0.0065, 8, 30, 5.2]} />
          <meshStandardMaterial color={paint('#f5e094')} roughness={0.8} />
        </mesh>
      ))}
      <Block
        at={[0.002, 0.031, 0.002]}
        size={[0.02, 0.009, 0.018]}
        color={paint('#f7cf4e')}
        rough={0.25}
        round={0.003}
        turn={0.4}
      />
    </>
  ),
  potatoes: (paint) => (
    <>
      {scatter(16, 0.058).map(({ x, z, turn }, index) => (
        <Rod
          key={index}
          at={[x, 0.007 + (index % 3) * 0.006, z]}
          radius={0.017}
          height={0.006}
          rotation={[Math.sin(turn) * 0.35, 0, Math.cos(turn) * 0.35]}
          color={paint(index % 4 ? '#dda544' : '#b97a2b')}
          rough={0.6}
          sides={12}
        />
      ))}
      <Bits color={paint('#e08f86')} count={7} size={0.009} y={0.024} />
    </>
  ),
  schmarrn: (paint) => (
    <>
      {scatter(15, 0.055).map(({ x, z, turn }, index) => (
        <Block
          key={index}
          at={[x, 0.008 + (index % 3) * 0.008, z]}
          size={[0.026, 0.009, 0.021 + (index % 2) * 0.007]}
          color={paint(index % 3 ? '#eec070' : '#c98435')}
          rough={0.8}
          round={0.004}
          turn={turn}
        />
      ))}
      <Bits
        color={paint('#fdfaf2')}
        count={18}
        wide={0.055}
        size={0.004}
        y={0.032}
      />
    </>
  ),
  farmers: (paint) => (
    <>
      {LOOKS.potatoes(paint)}
      <Egg paint={paint} count={7} y={0.022} />
      <Bits
        color={paint('#4f7d35')}
        count={6}
        wide={0.05}
        size={0.005}
        y={0.034}
      />
    </>
  ),
  hamNoodles: (paint) => (
    <>
      <Strands color={paint('#ecc979')} />
      <Egg paint={paint} count={6} y={0.02} />
      <Bits color={paint('#e08f86')} count={9} size={0.012} y={0.03} />
    </>
  ),
  flammkuchen: (paint) => (
    <>
      <Rod
        at={[0, 0.005, 0]}
        radius={0.074}
        height={0.01}
        color={paint('#c98d45')}
        rough={0.85}
      />
      <Rod
        at={[0, 0.008, 0]}
        radius={0.065}
        height={0.008}
        color={paint('#f8f1df')}
        rough={0.6}
      />
      <Bits
        color={paint('#d9685f')}
        count={16}
        wide={0.055}
        size={0.01}
        y={0.016}
      />
      <Bits
        color={paint('#e6bfd6')}
        count={10}
        wide={0.04}
        size={0.01}
        y={0.0165}
      />
    </>
  ),
  menemen: (paint) => (
    <>
      <Ball
        at={[0, 0.006, 0]}
        size={[0.068, 0.013, 0.066]}
        color={paint('#cb4527')}
        rough={0.45}
      />
      <Egg paint={paint} count={9} y={0.014} />
      <Bits
        color={paint('#3f7a38')}
        count={8}
        wide={0.05}
        size={0.007}
        y={0.026}
      />
    </>
  ),
  puffer: (paint) => (
    <>
      {[
        [-0.03, 0, 0.018],
        [0.034, 0.002, 0.012],
        [0.002, 0.011, -0.028],
      ].map(([x, y, z]) => (
        <group key={x} position={[x, y, z]}>
          <Rod
            at={[0, 0.006, 0]}
            radius={0.037}
            top={0.034}
            height={0.01}
            color={paint('#b87524')}
            rough={0.8}
            sides={11}
          />
          <Bits
            color={paint('#e3ae55')}
            count={9}
            wide={0.028}
            size={0.008}
            y={0.011}
          />
        </group>
      ))}
    </>
  ),
  salmon: (paint) => (
    <>
      <Fried paint={paint} z={0.028} turn={0.25} />
      <Fried paint={paint} z={-0.028} turn={0.1} />
      <Block
        at={[0.01, 0.019, 0.028]}
        size={[0.018, 0.008, 0.016]}
        color={paint('#f9e7a0')}
        rough={0.3}
        round={0.003}
      />
      <Herbs paint={paint} y={0.017} />
    </>
  ),
  salmonNoodles: (paint) => (
    <>
      <Strands color={paint('#f3dfae')} />
      <Bits
        color={paint('#ee9468')}
        count={9}
        wide={0.048}
        size={0.019}
        y={0.026}
      />
      <Herbs paint={paint} y={0.036} />
    </>
  ),
  backfisch: (paint) => (
    <>
      {[
        [-0.03, 0, 0.01, 0.5],
        [0.03, 0, 0.016, -0.4],
        [0.002, 0.018, -0.02, 1.3],
      ].map(([x, y, z, turn]) => (
        <group key={x} position={[x, y, z]} rotation={[0, turn, 0]}>
          <Ball
            at={[0, 0.013, 0]}
            size={[0.044, 0.014, 0.021]}
            color={paint('#d8983d')}
            rough={0.85}
          />
          <Bits
            color={paint('#eec07a')}
            count={8}
            wide={0.024}
            size={0.007}
            y={0.024}
          />
        </group>
      ))}
    </>
  ),
  fishSoup: (paint) => (
    <>
      <Rod
        at={[0, 0.0045, 0]}
        radius={0.077}
        height={0.009}
        color={paint('#e9cf96')}
        rough={0.18}
      />
      <Bits
        color={paint('#fbf3e8')}
        count={7}
        wide={0.055}
        size={0.02}
        y={0.008}
      />
      <Bits
        color={paint('#e0b04c')}
        count={9}
        wide={0.06}
        size={0.013}
        y={0.009}
      />
      <Herbs paint={paint} y={0.015} />
    </>
  ),
  sausages: (paint) => (
    <>
      <Strands color={paint('#e6d694')} wide={0.05} />
      <Wurst paint={paint} at={[-0.004, 0.034, 0.02]} turn={0.3} />
      <Wurst paint={paint} at={[0.004, 0.034, -0.018]} turn={0.1} />
    </>
  ),
  currywurst: (paint) => (
    <>
      <Broth color={paint('#b8331c')} />
      {scatter(9, 0.05).map(({ x, z, turn }, index) => (
        <Rod
          key={index}
          at={[x, 0.017, z]}
          radius={0.0145}
          height={0.014}
          rotation={[Math.sin(turn) * 0.5, 0, Math.cos(turn) * 0.5]}
          color={paint(index % 2 ? '#c17a4f' : '#a85c34')}
          rough={0.45}
          sides={14}
        />
      ))}
      <Bits
        color={paint('#e3a21f')}
        count={18}
        wide={0.055}
        size={0.004}
        y={0.025}
      />
    </>
  ),
  mushrooms: (paint) => (
    <>
      <Caps paint={paint} count={12} y={0.012} />
      <Bits color={paint('#d99a3c')} count={9} size={0.009} y={0.024} />
      <Herbs paint={paint} y={0.03} />
    </>
  ),
  risotto: (paint) => (
    <>
      <Grains paint={paint} color="#f0dfae" />
      <Caps paint={paint} count={6} y={0.026} />
      <Herbs paint={paint} y={0.036} />
    </>
  ),
  ricePudding: (paint) => (
    <>
      <Broth color={paint('#fbf6e6')} />
      <Grains paint={paint} color="#fffaf0" />
      <Bits
        color={paint('#a5602b')}
        count={18}
        wide={0.03}
        size={0.004}
        y={0.027}
      />
    </>
  ),
  lentilSoup: (paint) => (
    <>
      <Broth color={paint('#8a5f30')} />
      <Lenses paint={paint} />
      <Bits color={paint('#ee7f25')} count={8} size={0.012} y={0.014} />
      <Herbs paint={paint} y={0.018} />
    </>
  ),
  lentilNoodles: (paint) => (
    <>
      <Strands color={paint('#ecca78')} />
      <group position={[0, 0.018, 0]} scale={[0.75, 1, 0.75]}>
        <Lenses paint={paint} />
      </group>
      <Wurst paint={paint} at={[0, 0.04, 0]} turn={0.5} />
    </>
  ),
  carrotStew: (paint) => (
    <>
      <Broth color={paint('#dc9a3c')} />
      <Bits color={paint('#f0d987')} count={9} size={0.017} y={0.012} />
      {scatter(9, 0.055).map(({ x, z, turn }, index) => (
        <Rod
          key={index}
          at={[z, 0.015, x]}
          radius={0.011}
          height={0.006}
          rotation={[Math.sin(turn) * 0.4, 0, Math.cos(turn) * 0.4]}
          color={paint('#ee7f25')}
          rough={0.4}
          sides={14}
        />
      ))}
      <Wurst paint={paint} at={[0, 0.022, 0]} turn={0.6} />
    </>
  ),
  applePancakes: (paint) => (
    <>
      {LOOKS.pancakes(paint)}
      {[0, 1, 2, 3, 4, 5].map((slice) => (
        <group key={slice} rotation={[0, slice * 1.047, 0]}>
          <Ball
            at={[0.04, 0.034, 0]}
            size={[0.018, 0.004, 0.008]}
            color={paint(slice % 2 ? '#f6e6ae' : '#efd58d')}
            rough={0.4}
          />
          <Ball
            at={[0.04, 0.034, 0.006]}
            size={[0.018, 0.0035, 0.004]}
            color={paint('#b9382c')}
            rough={0.4}
          />
        </group>
      ))}
    </>
  ),
  quarkBalls: (paint) => (
    <>
      {scatter(10, 0.052).map(({ x, z }, index) => (
        <Ball
          key={index}
          at={[x, 0.018 + (index < 3 ? 0.024 : 0), z]}
          size={0.018}
          color={paint(index % 3 ? '#c9853a' : '#b5702a')}
          rough={0.8}
        />
      ))}
      <Bits
        color={paint('#fffdf6')}
        count={20}
        wide={0.055}
        size={0.004}
        y={0.039}
      />
    </>
  ),
  quarkPotatoes: (paint) => (
    <>
      {LOOKS.boiled(paint)}
      <Ball
        at={[0.004, 0.034, 0.002]}
        size={[0.036, 0.015, 0.034]}
        color={paint('#fdfcf6')}
        rough={0.45}
      />
      <group scale={[0.5, 1, 0.5]}>
        <Herbs paint={paint} y={0.048} />
      </group>
    </>
  ),
  petMash: (paint) => (
    <>
      <Ball
        at={[0, 0.006, 0]}
        size={[0.064, 0.024, 0.062]}
        color={paint('#ead9b4')}
        rough={0.9}
      />
      {scatter(9, 0.045).map(({ x, z }, index) => (
        <Ball
          key={index}
          at={[x, 0.024 - Math.hypot(x, z) * 0.22, z]}
          size={0.011}
          color={paint(index % 2 ? '#fbf6ea' : '#c9a866')}
          rough={0.9}
        />
      ))}
    </>
  ),
  petSalmon: (paint) => (
    <>
      <Egg paint={paint} count={12} y={0.01} />
      <Bits
        color={paint('#ee8a5e')}
        count={12}
        wide={0.052}
        size={0.016}
        y={0.018}
      />
    </>
  ),
  petTreats: (paint) => (
    <>
      {scatter(15, 0.058).map(({ x, z, turn }, index) => (
        <group
          key={index}
          position={[x, 0.006 + (index % 3) * 0.007, z]}
          rotation={[0, turn, 0]}
        >
          {/* A little fish, for those who can read it. */}
          <Ball
            at={[0, 0, 0]}
            size={[0.013, 0.005, 0.008]}
            color={paint(index % 3 ? '#e2a946' : '#cd8a30')}
            rough={0.75}
          />
          <Block
            at={[-0.014, 0, 0]}
            size={[0.007, 0.005, 0.012]}
            color={paint('#cd8a30')}
            rough={0.75}
            round={0.002}
          />
        </group>
      ))}
    </>
  ),
  gratin: (paint) => (
    <>
      <Broth color={paint('#f1dfae')} />
      {scatter(14, 0.055).map(({ x, z, turn }, index) => (
        <Rod
          key={index}
          at={[x, 0.013 + (index % 3) * 0.004, z]}
          radius={0.019}
          height={0.004}
          rotation={[Math.sin(turn) * 0.4, 0, Math.cos(turn) * 0.4]}
          color={paint(index % 3 ? '#efc65a' : '#c07a25')}
          rough={0.5}
          sides={16}
        />
      ))}
    </>
  ),
  potatoSoup: (paint) => (
    <>
      <Broth color={paint('#e2bd5c')} />
      <Bits color={paint('#f3dd8c')} count={9} size={0.017} y={0.013} />
      <Bits
        color={paint('#4f7d35')}
        count={11}
        wide={0.05}
        size={0.006}
        y={0.012}
      />
    </>
  ),
  omelette: (paint) => (
    <>
      <Ball
        at={[0, 0.01, 0]}
        size={[0.066, 0.015, 0.036]}
        color={paint('#f0c044')}
        rough={0.5}
      />
      <Ball
        at={[0, 0.012, 0.018]}
        size={[0.056, 0.007, 0.024]}
        color={paint('#f39a1f')}
        rough={0.3}
      />
      <Ball
        at={[0, 0.018, -0.002]}
        size={[0.064, 0.011, 0.033]}
        color={paint('#f6d263')}
        rough={0.5}
      />
      <Bits
        color={paint('#4f7d35')}
        count={8}
        wide={0.03}
        size={0.005}
        y={0.029}
      />
    </>
  ),
  milkNoodles: (paint) => (
    <>
      <Broth color={paint('#fbf8ee')} />
      <group position={[0, 0.005, 0]}>
        <Strands color={paint('#f1d791')} wide={0.045} />
      </group>
      <Bits
        color={paint('#9a5a2b')}
        count={14}
        wide={0.04}
        size={0.004}
        y={0.028}
      />
    </>
  ),
  onionTart: (paint) => (
    <>
      <Rod
        at={[0, 0.009, 0]}
        radius={0.066}
        top={0.073}
        height={0.018}
        color={paint('#c98d45')}
        rough={0.85}
      />
      <Rod
        at={[0, 0.0145, 0]}
        radius={0.064}
        height={0.009}
        color={paint('#f4dc93')}
        rough={0.5}
      />
      {scatter(9, 0.045).map(({ x, z, turn }, index) => (
        <mesh
          key={index}
          position={[x, 0.02, z]}
          rotation={[Math.PI / 2, 0, turn]}
        >
          <torusGeometry args={[0.012, 0.0022, 6, 18]} />
          <meshStandardMaterial
            color={paint(index % 2 ? '#d99a3c' : '#f0dcc0')}
            roughness={0.4}
          />
        </mesh>
      ))}
    </>
  ),
  bake: (paint) => (
    <>
      <Strands color={paint('#e8bd62')} wide={0.06} />
      <Bits color={paint('#e08f86')} count={10} size={0.013} y={0.024} />
      {scatter(6, 0.042).map(({ x, z }, index) => (
        <Ball
          key={index}
          at={[x, 0.027, z]}
          size={[0.024, 0.006, 0.02]}
          color={paint(index % 2 ? '#f0b03a' : '#c9792a')}
          rough={0.35}
        />
      ))}
    </>
  ),
  strammerMax: (paint) => (
    <>
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * 0.034, side > 0 ? 0.012 : 0, 0]}
          rotation={[0, side * 0.2, 0]}
        >
          <Slice paint={paint} />
          <Block
            at={[0, 0.021, 0]}
            size={[0.071, 0.005, 0.078]}
            color={paint('#e3938f')}
            rough={0.45}
            round={0.002}
            turn={0.12}
          />
          <group position={[0, 0.023, 0]} scale={0.72}>
            <FriedEgg paint={paint} />
          </group>
        </group>
      ))}
    </>
  ),
  potatoSalad: (paint) => (
    <>
      {scatter(15, 0.055).map(({ x, z, turn }, index) => (
        <Rod
          key={index}
          at={[x, 0.009 + (index % 3) * 0.007, z]}
          radius={0.016}
          height={0.008}
          rotation={[Math.sin(turn) * 0.4, 0, Math.cos(turn) * 0.4]}
          color={paint(index % 4 ? '#efd987' : '#fbf6e0')}
          rough={0.35}
          sides={12}
        />
      ))}
      <Egg paint={paint} count={4} y={0.028} />
      <Bits
        color={paint('#6f9a3e')}
        count={9}
        wide={0.044}
        size={0.007}
        y={0.029}
      />
    </>
  ),
  tomatoToast: (paint) => (
    <>
      {[-1, 1].map((side) => (
        <group
          key={side}
          position={[side * 0.034, side > 0 ? 0.012 : 0, 0]}
          rotation={[0, side * 0.2, 0]}
        >
          <Slice paint={paint} />
          {[
            [-0.014, -0.02],
            [0.015, -0.004],
            [-0.012, 0.021],
          ].map(([x, z]) => (
            <Rod
              key={z}
              at={[x, 0.021, z]}
              radius={0.017}
              height={0.004}
              color={paint('#cf3b25')}
              rough={0.3}
            />
          ))}
          <Bits
            color={paint('#f6c84a')}
            count={9}
            wide={0.03}
            size={0.01}
            y={0.024}
          />
        </group>
      ))}
    </>
  ),
  schmalzkuchen: (paint) => (
    <>
      {scatter(12, 0.052).map(({ x, z, turn }, index) => (
        <Block
          key={index}
          at={[x, 0.012 + (index % 3) * 0.011, z]}
          size={[0.027, 0.02, 0.027]}
          color={paint(index % 3 ? '#d1883a' : '#b56a24')}
          rough={0.7}
          round={0.009}
          turn={turn}
        />
      ))}
      <Bits
        color={paint('#fdfaf2')}
        count={22}
        wide={0.044}
        size={0.0045}
        y={0.043}
      />
    </>
  ),
  weddingSoup: (paint) => (
    <>
      <Broth color={paint('#dcae45')} />
      <Strands color={paint('#f2dc9a')} wide={0.034} />
      {scatter(5, 0.045).map(({ x, z }, index) => (
        <Ball
          key={index}
          at={[z, 0.015, x]}
          size={0.011}
          color={paint('#a9713f')}
          rough={0.7}
        />
      ))}
      <Bits color={paint('#f8d95e')} count={8} size={0.013} y={0.016} />
      <Bits
        color={paint('#4f7d35')}
        count={9}
        wide={0.045}
        size={0.006}
        y={0.013}
      />
    </>
  ),
  leftovers: (paint) => (
    <>
      <Ball
        at={[0, 0.006, 0]}
        size={[0.068, 0.014, 0.066]}
        color={paint('#a07845')}
        rough={0.75}
      />
      <Bits color={paint('#cf4a33')} count={5} size={0.012} />
      <Bits color={paint('#7f9b4a')} count={6} wide={0.045} size={0.01} />
      <Bits color={paint('#efd27a')} count={4} wide={0.03} size={0.013} />
    </>
  ),
}

/** A dish, about as wide as the pan. */
export function Cooked({ dish, how }: { dish: string; how: How }) {
  const paint: Paint = (color) => (how === 'burnt' ? COAL : color)
  return LOOKS[isCooked(dish) ? dish : 'leftovers'](paint)
}

const WHOLE: ReadonlyArray<FoodId> = [
  'cheese',
  'ham',
  'tomato',
  'bread',
  'potato',
  'onion',
  'butter',
  'fish',
  'salmon',
  'sausage',
  'mushroom',
  'carrot',
  'apple',
]
const same: Paint = (color) => color

/** What just went in, before it has become anything. */
export function InPan({ foods }: { foods: ReadonlyArray<string> }) {
  return foods.map((food, index) => {
    if (!isFood(food)) return null
    const x = foods.length > 1 ? Math.cos(index * 1.57 + 0.4) * 0.038 : 0
    const z = foods.length > 1 ? Math.sin(index * 1.57 + 0.4) * 0.038 : 0
    return (
      <group key={index} position={[x, 0, z]}>
        {food === 'egg' ? (
          <FriedEgg paint={same} />
        ) : food === 'milk' ? (
          <Rod
            at={[0, 0.002, 0]}
            radius={0.05}
            height={0.004}
            color="#fbfaf4"
            rough={0.15}
          />
        ) : food === 'flour' ? (
          <Ball
            at={[0, 0.002, 0]}
            size={[0.035, 0.018, 0.035]}
            color="#f6efdf"
            rough={1}
          />
        ) : food === 'ham' ? (
          <Bits color="#e3938f" count={6} wide={0.03} size={0.022} y={0.008} />
        ) : food === 'quark' ? (
          <Ball
            at={[0, 0.004, 0]}
            size={[0.034, 0.016, 0.032]}
            color="#fdfcf6"
            rough={0.5}
          />
        ) : food === 'kraut' ? (
          <Strands color="#e6d694" wide={0.034} />
        ) : food === 'rice' ? (
          <Bits
            color="#fbf6e8"
            count={26}
            wide={0.036}
            size={0.007}
            y={0.004}
          />
        ) : food === 'lentils' ? (
          <Bits
            color="#6b4a26"
            count={26}
            wide={0.036}
            size={0.007}
            y={0.004}
          />
        ) : food === 'noodles' ? (
          <Strands color="#ecca78" wide={0.034} />
        ) : (
          WHOLE.includes(food) && (
            <group scale={0.42} rotation={[0, index * 1.7, 0]}>
              <Thing id={food} />
            </group>
          )
        )}
      </group>
    )
  })
}

/** What sticks to the pan afterwards. */
export const Grease = () => (
  <>
    <Rod
      at={[0.004, 0.0015, -0.003]}
      radius={0.056}
      height={0.003}
      color="#4a2c17"
      rough={0.35}
      sides={17}
    />
    <Bits color="#8a5526" count={9} wide={0.06} size={0.009} y={0.003} />
  </>
)

/** How thick the bottom of the pan is. */
export const PAN_BOTTOM_THICKNESS = 0.008
export const Pan = ({ children }: { children?: ReactNode }) => (
  <group>
    <Model name="pan" />
    <group position={[0, PAN_BOTTOM_THICKNESS, 0]}>{children}</group>
  </group>
)

const useOwnKitchen = () => {
  const house = useCurrent().current?.house
  return useHome('kitchen', house ? { householdId: house._id } : 'skip')
}

/** The pan in somebody's hands, with whatever is in it. */
export function HeldMeal() {
  const meal = useOwnKitchen()?.meal
  return (
    // Up between your hands, with the handle to the side.
    <group position={[0, 0.08, 0]} rotation={[0, Math.PI / 2, 0]}>
      <Pan>{meal && <Cooked {...meal} />}</Pan>
    </group>
  )
}

export function HeldPlates() {
  const dirty = useOwnKitchen()?.dirty
  return (
    <>
      <Plate />
      <group position={[0, 0.012, 0]}>
        <Plate />
        {dirty && <Dirt />}
      </group>
    </>
  )
}

/** Several things at once, on a tray. */
export function HeldArmful({ things }: { things: ReadonlyArray<ThingId> }) {
  const { full, scale, placed } = onTray(things)
  const { deep, thick } = TRAY
  return (
    <group scale={scale}>
      <Block
        at={[0, thick / 2, 0]}
        size={[full, thick, deep]}
        color="#a9713f"
        rough={0.7}
        round={0.005}
      />
      {[-1, 1].map((side) => (
        <group key={side}>
          <Block
            at={[(side * (full - 0.012)) / 2, 0.02, 0]}
            size={[0.012, 0.04, deep]}
            color="#8f5c30"
            rough={0.7}
            round={0.004}
          />
          <Block
            at={[0, 0.016, (side * (deep - 0.012)) / 2]}
            size={[full, 0.032, 0.012]}
            color="#8f5c30"
            rough={0.7}
            round={0.004}
          />
        </group>
      ))}
      {placed.map(({ id, x, z }, index) => (
        <group key={index} position={[x, thick, z]}>
          {id === 'plates' ? <HeldPlates /> : <Thing id={id} />}
        </group>
      ))}
    </group>
  )
}
