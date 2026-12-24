import { useMemo } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  LatheGeometry,
  PlaneGeometry,
  SRGBColorSpace,
  Vector2,
} from 'three'
import type { Texture } from 'three'
import type { CatchId } from '../../../../convex/lib/fishing'
import { LOOKS } from './looks'
import type { FishId, JunkId } from './looks'
import {
  BODY_END,
  MARGIN_SHARE,
  PICTURE_HEIGHT_SHARE,
  edgesAt,
  isFish,
  pictureOf,
} from './paint'

/** What came out of the water, in your hands. Its picture is painted around it. */

const made = new Map<
  FishId,
  { skin: Texture; body: BufferGeometry; fins: BufferGeometry }
>()
const ALONG = 26
const ROUND = 14

/** One long, nose to the right, with its middle in the middle. */
function bodyOf(id: FishId) {
  const look = LOOKS[id]
  const places: Array<number> = []
  const inPicture: Array<number> = []
  const corners: Array<number> = []
  for (let step = 0; step <= ALONG; step++) {
    // Closer together at the nose, which is round.
    const t = (step / ALONG) ** 1.5
    const { top, bottom } = edgesAt(look, t)
    const [middle, half] = [(top + bottom) / 2, (top - bottom) / 2]
    const thin = 1 - 0.75 * t ** 3
    for (let index = 0; index <= ROUND; index++) {
      const angle = (index / ROUND) * Math.PI * 2
      const x = 0.5 - t * BODY_END
      const y = middle + Math.cos(angle) * half
      places.push(x, y, Math.sin(angle) * half * look.thick * thin)
      // A little inside, where the outline is.
      inPicture.push(
        MARGIN_SHARE + (x + 0.5) * (1 - 2 * MARGIN_SHARE),
        0.5 +
          ((middle + Math.cos(angle) * half * 0.97) * (1 - 2 * MARGIN_SHARE)) /
            PICTURE_HEIGHT_SHARE,
      )
      if (step === ALONG || index === ROUND) continue
      const here = step * (ROUND + 1) + index
      const next = here + ROUND + 1
      corners.push(here, next, here + 1, here + 1, next, next + 1)
    }
  }
  const body = new BufferGeometry()
  body.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(places), 3),
  )
  body.setAttribute('uv', new BufferAttribute(new Float32Array(inPicture), 2))
  body.setIndex(corners)
  body.computeVertexNormals()
  return body
}

/**
 * The fins and the tail, as thin as the picture. Only as high as what is painted
 * on it, because the hands go by how large a thing is.
 */
function finsOf(picture: HTMLCanvasElement) {
  const { width, height } = picture
  const { data } = picture.getContext('2d')!.getImageData(0, 0, width, height)
  const isEmpty = (row: number) => {
    for (let x = 0; x < width; x++)
      if (data[(row * width + x) * 4 + 3] > 127) return false
    return true
  }
  let [first, last] = [0, height - 1]
  while (first < last && isEmpty(first)) first++
  while (last > first && isEmpty(last)) last--
  const [top, bottom] = [first / height, (last + 1) / height]
  const wide = 1 / (1 - 2 * MARGIN_SHARE)
  const high = wide * PICTURE_HEIGHT_SHARE
  const fins = new PlaneGeometry(wide, (bottom - top) * high)
  fins.translate(0, (0.5 - (top + bottom) / 2) * high, 0)
  const uv = fins.getAttribute('uv')
  for (let index = 0; index < uv.count; index++)
    uv.setY(index, uv.getY(index) > 0.5 ? 1 - top : 1 - bottom)
  return fins
}

function partsOf(id: FishId) {
  const known = made.get(id)
  if (known) return known
  const picture = pictureOf(id, 512)
  const skin = new CanvasTexture(picture)
  skin.colorSpace = SRGBColorSpace
  skin.anisotropy = 4
  const parts = { skin, body: bodyOf(id), fins: finsOf(picture) }
  made.set(id, parts)
  return parts
}

/** A fish that is `long` metres, upright and seen from its side. */
function Fish({ id, long }: { id: FishId; long: number }) {
  const { skin, body, fins } = partsOf(id)
  return (
    <group scale={long}>
      <mesh geometry={body} castShadow>
        <meshStandardMaterial
          map={skin}
          roughness={0.32}
          metalness={0.1}
          side={DoubleSide}
        />
      </mesh>
      <mesh geometry={fins} castShadow>
        <meshStandardMaterial
          map={skin}
          alphaTest={0.5}
          roughness={0.5}
          side={DoubleSide}
        />
      </mesh>
    </group>
  )
}

const round = (points: ReadonlyArray<readonly [number, number]>) =>
  new LatheGeometry(
    points.map(([x, y]) => new Vector2(x, y)),
    20,
  )

function Junk({ id }: { id: JunkId }) {
  const shapes = useMemo(
    () => ({
      hat: round([
        [0, 0.32],
        [0.03, 0.27],
        [0.075, 0.17],
        [0.08, 0.165],
      ]),
      coat: round([
        [0.055, 0.17],
        [0.09, 0.08],
        [0.1, 0],
        [0, 0],
      ]),
      bottle: round([
        [0.014, 0.255],
        [0.014, 0.225],
        [0.036, 0.18],
        [0.04, 0.15],
        [0.04, 0.005],
        [0, 0],
      ]),
    }),
    [],
  )
  const paint = (color: string, roughness = 0.6) => (
    <meshStandardMaterial
      color={color}
      roughness={roughness}
      side={DoubleSide}
    />
  )
  switch (id) {
    case 'boot':
      return (
        <group>
          <mesh position={[-0.05, 0.05, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.055, 0.24, 18, 1, true]} />
            {paint('#3f7d3c', 0.35)}
          </mesh>
          <mesh
            position={[0.015, -0.075, 0]}
            rotation={[0, 0, Math.PI / 2]}
            scale={[0.9, 1, 1]}
            castShadow
          >
            <capsuleGeometry args={[0.052, 0.12, 8, 16]} />
            {paint('#3f7d3c', 0.35)}
          </mesh>
          <mesh position={[0.01, -0.125, 0]}>
            <boxGeometry args={[0.22, 0.02, 0.095]} />
            {paint('#2b2f2a')}
          </mesh>
          <mesh position={[-0.05, 0.16, 0]}>
            <cylinderGeometry args={[0.062, 0.062, 0.025, 18, 1, true]} />
            {paint('#d9c04a', 0.4)}
          </mesh>
        </group>
      )
    case 'box':
      return (
        <group>
          <mesh castShadow>
            <boxGeometry args={[0.32, 0.2, 0.24]} />
            {paint('#a37a50', 0.95)}
          </mesh>
          <mesh position={[0, -0.06, 0]}>
            <boxGeometry args={[0.324, 0.09, 0.244]} />
            {paint('#6f5135', 0.7)}
          </mesh>
          {[-1, 1].map((side) => (
            <mesh
              key={side}
              position={[side * 0.2, 0.08, 0]}
              rotation={[0, 0, side * -0.7]}
            >
              <boxGeometry args={[0.12, 0.008, 0.24]} />
              {paint('#b98d62', 0.95)}
            </mesh>
          ))}
        </group>
      )
    case 'duck':
      return (
        <group>
          <mesh scale={[1.25, 0.8, 0.95]} castShadow>
            <sphereGeometry args={[0.08, 24, 18]} />
            {paint('#ffcb2e', 0.3)}
          </mesh>
          <mesh position={[0.05, 0.09, 0]} castShadow>
            <sphereGeometry args={[0.052, 24, 18]} />
            {paint('#ffcb2e', 0.3)}
          </mesh>
          <mesh position={[0.107, 0.083, 0]} scale={[1.5, 0.5, 1]}>
            <sphereGeometry args={[0.019, 14, 10]} />
            {paint('#f08a1d', 0.35)}
          </mesh>
          <mesh position={[-0.095, 0.035, 0]} rotation={[0, 0, 0.9]}>
            <coneGeometry args={[0.03, 0.06, 14]} />
            {paint('#ffcb2e', 0.3)}
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[0.078, 0.105, side * 0.036]}>
              <sphereGeometry args={[0.0085, 10, 8]} />
              {paint('#1d1615', 0.2)}
            </mesh>
          ))}
        </group>
      )
    case 'gnome':
      return (
        <group position={[0, -0.15, 0]}>
          <mesh geometry={shapes.coat} castShadow>
            {paint('#2f62a8')}
          </mesh>
          <mesh position={[0, 0.165, 0]}>
            <sphereGeometry args={[0.06, 18, 14]} />
            {paint('#f0c19c')}
          </mesh>
          <mesh position={[0, 0.115, 0.045]} scale={[0.9, 1.25, 0.5]}>
            <sphereGeometry args={[0.06, 18, 14]} />
            {paint('#f6f3ea', 0.9)}
          </mesh>
          <mesh position={[0, 0.168, 0.062]}>
            <sphereGeometry args={[0.014, 10, 8]} />
            {paint('#e39b7b')}
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.024, 0.183, 0.052]}>
              <sphereGeometry args={[0.007, 8, 6]} />
              {paint('#1d1615')}
            </mesh>
          ))}
          <mesh geometry={shapes.hat} position={[0, 0.02, 0]} castShadow>
            {paint('#d3352a')}
          </mesh>
        </group>
      )
    case 'can':
      return (
        <group>
          <mesh castShadow>
            <cylinderGeometry args={[0.055, 0.055, 0.13, 24, 1, true]} />
            {paint('#b9bcbd', 0.3)}
          </mesh>
          <mesh>
            <cylinderGeometry args={[0.0562, 0.0562, 0.08, 24, 1, true]} />
            {paint('#c6452f', 0.6)}
          </mesh>
          <mesh position={[0, -0.063, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.055, 24]} />
            {paint('#8d9293', 0.4)}
          </mesh>
          <mesh position={[-0.03, 0.1, 0]} rotation={[Math.PI / 2, 1.05, 0]}>
            <circleGeometry args={[0.052, 24]} />
            {paint('#d5d8d8', 0.3)}
          </mesh>
        </group>
      )
    case 'bottle':
      return (
        <group position={[0, -0.13, 0]}>
          <mesh geometry={shapes.bottle} castShadow>
            <meshStandardMaterial
              color="#7fb98f"
              roughness={0.15}
              transparent
              opacity={0.75}
              side={DoubleSide}
            />
          </mesh>
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.0405, 0.0405, 0.07, 24, 1, true]} />
            {paint('#f4f1e6', 0.8)}
          </mesh>
          <mesh position={[0, 0.262, 0]}>
            <cylinderGeometry args={[0.017, 0.017, 0.022, 16]} />
            {paint('#2f6fae', 0.4)}
          </mesh>
        </group>
      )
    case 'tyre':
      return (
        <group>
          <mesh scale={[1, 1, 1.35]} castShadow>
            <torusGeometry args={[0.19, 0.065, 16, 40]} />
            {paint('#2d2f31', 0.9)}
          </mesh>
          <mesh position={[0.09, 0.2, 0.05]} rotation={[0, 0, -0.5]}>
            <capsuleGeometry args={[0.012, 0.16, 4, 8]} />
            {paint('#5f8f45', 0.8)}
          </mesh>
        </group>
      )
    case 'phone':
      return (
        <group>
          <mesh castShadow>
            <boxGeometry args={[0.07, 0.16, 0.03]} />
            {paint('#39465a', 0.4)}
          </mesh>
          <mesh position={[0, 0.038, 0.0155]}>
            <planeGeometry args={[0.052, 0.05]} />
            {paint('#a9c77a', 0.3)}
          </mesh>
          {Array.from({ length: 12 }, (_, key) => (
            <mesh
              key={key}
              position={[
                ((key % 3) - 1) * 0.019,
                -0.006 - Math.floor(key / 3) * 0.019,
                0.016,
              ]}
            >
              <boxGeometry args={[0.013, 0.01, 0.004]} />
              {paint('#e8e4d6')}
            </mesh>
          ))}
        </group>
      )
    case 'trolley':
      return (
        <group position={[0, -0.05, 0]}>
          {/* A cage of wire: thin bars along, across and upright. */}
          {[0, 0.09, 0.18, 0.27].flatMap((y, row) =>
            [-1, 1].map((side) => (
              <mesh
                key={`${row} ${side}`}
                position={[0, y, side * (0.12 + row * 0.012)]}
                castShadow
              >
                <boxGeometry args={[0.46 + row * 0.04, 0.008, 0.008]} />
                {paint('#c9cdd0', 0.3)}
              </mesh>
            )),
          )}
          {Array.from({ length: 10 }, (_, bar) =>
            [-1, 1].map((side) => (
              <mesh
                key={`${bar} ${side}`}
                position={[-0.23 + bar * 0.051, 0.135, side * 0.138]}
                rotation={[side * 0.13, 0, 0]}
              >
                <boxGeometry args={[0.006, 0.28, 0.006]} />
                {paint('#c9cdd0', 0.3)}
              </mesh>
            )),
          )}
          {[-1, 1].map((end) => (
            <mesh key={end} position={[end * 0.255, 0.135, 0]}>
              <boxGeometry args={[0.012, 0.27, 0.27]} />
              <meshStandardMaterial
                color="#c9cdd0"
                transparent
                opacity={0.45}
              />
            </mesh>
          ))}
          <mesh position={[0, -0.01, 0]}>
            <boxGeometry args={[0.46, 0.012, 0.24]} />
            {paint('#9ea4a7', 0.4)}
          </mesh>
          <mesh position={[-0.32, 0.33, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.014, 0.014, 0.3, 12]} />
            {paint('#d3352a', 0.4)}
          </mesh>
          {[-1, 1].flatMap((end) =>
            [-1, 1].map((side) => (
              <mesh
                key={`${end} ${side}`}
                position={[end * 0.19, -0.13, side * 0.1]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <cylinderGeometry args={[0.035, 0.035, 0.02, 16]} />
                {paint('#2b2f2a')}
              </mesh>
            )),
          )}
          {[-1, 1].map((side) => (
            <mesh key={side} position={[0, -0.09, side * 0.1]}>
              <boxGeometry args={[0.42, 0.012, 0.012]} />
              {paint('#9ea4a7', 0.4)}
            </mesh>
          ))}
        </group>
      )
    case 'umbrella':
      return (
        <group position={[0, -0.1, 0]}>
          <mesh position={[0, 0.2, 0]} castShadow>
            <coneGeometry args={[0.36, 0.18, 8, 1, true]} />
            {paint('#2f62a8', 0.4)}
          </mesh>
          <mesh position={[0, 0.03, 0]}>
            <cylinderGeometry args={[0.007, 0.007, 0.58, 10]} />
            {paint('#c9cdd0', 0.3)}
          </mesh>
          <mesh position={[0.035, -0.26, 0]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.035, 0.011, 10, 18, Math.PI]} />
            {paint('#8a5a33', 0.5)}
          </mesh>
        </group>
      )
    case 'teeth':
      return (
        <group>
          {[1, -1].map((jaw) => (
            <group
              key={jaw}
              position={[0, jaw * 0.028, 0]}
              rotation={[jaw * -0.18, 0, 0]}
            >
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <torusGeometry args={[0.05, 0.016, 12, 24, Math.PI]} />
                {paint('#e27f86', 0.3)}
              </mesh>
              {Array.from({ length: 9 }, (_, tooth) => {
                const angle = ((tooth + 0.5) / 9) * Math.PI
                return (
                  <mesh
                    key={tooth}
                    position={[
                      Math.cos(angle) * 0.054,
                      jaw * -0.014,
                      Math.sin(angle) * 0.054,
                    ]}
                    rotation={[0, Math.PI / 2 - angle, 0]}
                  >
                    <boxGeometry args={[0.016, 0.022, 0.01]} />
                    {paint('#fbf7e6', 0.2)}
                  </mesh>
                )
              })}
            </group>
          ))}
        </group>
      )
    case 'chest':
      return (
        <group position={[0, -0.02, 0]}>
          <mesh position={[0, -0.04, 0]} castShadow>
            <boxGeometry args={[0.32, 0.14, 0.2]} />
            {paint('#8a5a33', 0.85)}
          </mesh>
          <mesh
            position={[0, 0.03, 0]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow
          >
            <cylinderGeometry args={[0.1, 0.1, 0.32, 24]} />
            {paint('#a06b3f', 0.85)}
          </mesh>
          {[-0.11, 0.11].map((side) => (
            <group key={side} position={[side, 0, 0]}>
              <mesh position={[0, -0.04, 0]}>
                <boxGeometry args={[0.03, 0.142, 0.206]} />
                {paint('#e0b23c', 0.3)}
              </mesh>
              <mesh position={[0, 0.03, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.103, 0.103, 0.03, 24]} />
                {paint('#e0b23c', 0.3)}
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.02, 0.1]}>
            <boxGeometry args={[0.05, 0.06, 0.02]} />
            {paint('#f4d263', 0.3)}
          </mesh>
        </group>
      )
  }
}

export default function Body({ id, long }: { id: CatchId; long: number }) {
  return isFish(id) ? <Fish id={id} long={long} /> : <Junk id={id} />
}
