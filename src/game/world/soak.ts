import {
  DataTexture,
  LinearFilter,
  MathUtils,
  RepeatWrapping,
  SkinnedMesh,
  Vector3,
  Vector4,
} from 'three'
import type { Object3D } from 'three'

/** Cells from nose to tail, and round the body. */
const CELLS_ALONG = 48
const ROUND = 24
/** How far a hand works on the coat, in metres along it and round it. */
const HAND_REACH_M = 0.075
/** How fast that goes, and how much slower for water that runs down there. */
const SOAKING_SPEED = 5
const RUNS = 0.45
/** How high up the back the lather and the water start to spread by themselves. */
const SPREADS_ABOVE_HEIGHT = 0.7

/** A coat that is unrolled: along the body, and round it from the belly up. */
type Box = { from: number; length: number; middle: number }
export type Work = 'wets' | 'foams' | 'rinses' | 'dries'

const WET = 0
const FOAM = 1
const GOALS: Record<Work, ReadonlyArray<[channel: number, goal: number]>> = {
  wets: [[WET, 1]],
  foams: [[FOAM, 1]],
  rinses: [
    [WET, 1],
    [FOAM, 0],
  ],
  dries: [[WET, 0]],
}

/**
 * Where on a pet the water, the lather and the towel have been. The server only
 * knows how much there is of each in all. This says where that is: a place that
 * a hand has worked on goes first, and at 0 and 1 all of it is the same, so two
 * browsers never disagree for long.
 */
export function makeSoak() {
  const cells = new Uint8Array(CELLS_ALONG * ROUND * 4)
  const shares = new Float32Array(CELLS_ALONG * ROUND * 2)
  const texture = new DataTexture(cells, CELLS_ALONG, ROUND)
  texture.magFilter = texture.minFilter = LinearFilter
  texture.wrapT = RepeatWrapping
  texture.needsUpdate = true
  return {
    shares,
    soak: { value: texture },
    /** Where the body begins, one over its length, its middle and its neck. */
    soakBox: { value: new Vector4(0, 1, 0, 0) },
    /** How high the water stands on it, in metres from its soles. */
    waterline: { value: -1 },
  }
}
export type Soak = ReturnType<typeof makeSoak>

/** Every tenth point of the skin, as the body stands. Needs `rest`. */
export function pointsOf(body: Object3D) {
  const points: Array<Vector3> = []
  body.traverse((part) => {
    if (!(part instanceof SkinnedMesh) || part.userData.isFur) return
    const { rest } = part.geometry.attributes
    if (!rest) return
    for (let index = 0; index < rest.count; index += 10)
      points.push(new Vector3().fromBufferAttribute(rest, index))
  })
  return points
}

/** Where it begins at the tail, how long it is, and how high its spine is. */
export function trunkOf(points: ReadonlyArray<Vector3>) {
  let [back, front, low, high] = [Infinity, -Infinity, Infinity, -Infinity]
  for (const { z } of points) {
    back = Math.min(back, z)
    front = Math.max(front, z)
  }
  // The trunk alone says how high the middle is, not the head or the tail.
  for (const { y, z } of points) {
    if (Math.abs(z - (back + front) / 2) > (front - back) * 0.12) continue
    low = Math.min(low, y)
    high = Math.max(high, y)
  }
  return {
    from: back,
    length: front - back,
    middle: low + (high - low) * 0.55,
  }
}

/** Fits it round a body, whose head begins at `neck`, in metres along it. */
export function fitSoak(soak: Soak, body: Object3D, neck: number) {
  const { from, length, middle } = trunkOf(pointsOf(body))
  soak.soakBox.value.set(from, 1 / length, middle, neck)
}

const boxOf = ({ soakBox: { value } }: Soak): Box => ({
  from: value.x,
  length: 1 / value.y,
  middle: value.z,
})

/** Shares of a turn from the back, to the left of it and to the right. */
const roundOf = (x: number, y: number) => Math.atan2(x, y) / (Math.PI * 2)

/** One hand at work, given in the space of the body as it stands. */
export function workOn(soak: Soak, at: Vector3, work: Work, seconds: number) {
  const { from, length, middle } = boxOf(soak)
  const { shares } = soak
  const turn = roundOf(at.x, at.y - middle)
  const runs = work === 'wets' || work === 'rinses'
  for (let along = 0; along < CELLS_ALONG; along++) {
    const z = from + ((along + 0.5) / CELLS_ALONG) * length
    const near = Math.exp(-(((z - at.z) / HAND_REACH_M) ** 2))
    if (near < 0.02) continue
    for (let round = 0; round < ROUND; round++) {
      const here = (round + 0.5) / ROUND - 0.5
      let off = Math.abs(here - turn)
      off = Math.min(off, 1 - off)
      const below = Math.abs(here) > Math.abs(turn) && here * turn >= 0
      const reach = runs && (below || Math.abs(turn) < 0.08) ? 0.34 : 0.13
      const share =
        near *
        Math.exp(-((off / reach) ** 2)) *
        // It takes a moment to get down there.
        (runs && off > 0.1 ? RUNS : 1)
      const pace = 1 - Math.exp(-SOAKING_SPEED * share * seconds)
      const cell = round * CELLS_ALONG + along
      for (const [channel, goal] of GOALS[work]) {
        const index = cell * 2 + channel
        shares[index] += (goal - shares[index]) * pace
      }
    }
  }
  show(soak)
}

/** Forgets the last bath. */
export function forget(soak: Soak) {
  soak.waterline.value = -1
  if (!soak.shares.some((share) => share > 0)) return
  soak.shares.fill(0)
  show(soak)
}

function show({ shares, soak: { value: texture } }: Soak) {
  const cells = texture.image.data as Uint8Array
  for (let cell = 0; cell < CELLS_ALONG * ROUND; cell++)
    for (const channel of [WET, FOAM])
      cells[cell * 4 + channel] = Math.round(
        MathUtils.clamp(shares[cell * 2 + channel], 0, 1) * 255,
      )
  texture.needsUpdate = true
}

/**
 * For the head of a shader. `soakedAt` and `foamAt` say how much there is on a
 * place of the body as it stands. They need `wet` and `soap`, how much there is
 * in all.
 */
export const SOAK_HEAD = /* glsl */ `
  uniform sampler2D soak;
  uniform vec4 soakBox;
  uniform float waterline;
  vec2 soakShares(vec3 place) {
    return texture2D(soak, vec2(
      (place.z - soakBox.x) * soakBox.y,
      atan(place.x, place.y - soakBox.z) / 6.2832 + 0.5
    )).rg;
  }
  float soakedAt(vec3 place, float all) {
    float here = all * ${(1 + SPREADS_ABOVE_HEIGHT).toFixed(2)} - ${SPREADS_ABOVE_HEIGHT.toFixed(2)} * (1.0 - soakShares(place).r);
    float legs = smoothstep(0.035, -0.015, place.y - waterline);
    return max(smoothstep(0.0, 0.85, here), legs);
  }
  float foamAt(vec3 place, float all) {
    return clamp(all * ${(1 + SPREADS_ABOVE_HEIGHT).toFixed(2)} - ${SPREADS_ABOVE_HEIGHT.toFixed(2)} * (1.0 - soakShares(place).g), 0.0, 1.0);
  }
  /** Lather that has been rubbed into the hair. The face and the legs stay free. */
  float rubbedInAt(vec3 place, float all) {
    return foamAt(place, all) *
      smoothstep(soakBox.w + 0.02, soakBox.w - 0.05, place.z) *
      smoothstep(-0.12, -0.03, place.y - soakBox.z);
  }`
