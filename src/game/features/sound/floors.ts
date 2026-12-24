import { asset } from '~/assets'
import { FLOORS } from '../../../../convex/lib/museum.ts'
import { serverNow } from '../../clock.ts'
import { DETAILED_PART } from '../../outdoors/town.ts'
import type { Place } from '../../world/levels.ts'
import { weatherAt } from '../../world/weather.ts'
import { inPark, offPath as offParkPath } from '../heidepark/layout.ts'
import { AREA, offPath } from '../tiergarten/places.ts'
import type { Floor } from './sounds.ts'

type At = { x: number; z: number }

/** The rugs in the flat: where the middle is, and how big they are. */
const RUGS = [
  { x: -2, z: 1.2, w: 3.4, d: 2.6 },
  { x: 3.2, z: 2.5, w: 3.4, d: 3.2 },
  { x: -5.65, z: 1.15, w: 2.2, d: 1.8 },
  { x: -5.1, z: -2.9, w: 2, d: 1.3 },
  { x: -6.35, z: 3.9, w: 0.55, d: 0.85 },
] as const
const WOODEN: ReadonlyArray<Place> = FLOORS

/** The picture that says where grass grows, one dot for each metre. */
let sheet: Uint8ClampedArray | null | undefined
const { span } = DETAILED_PART
async function load() {
  sheet = null
  const answer = await fetch(asset('/soltau/surfaces.webp'))
  const small = await createImageBitmap(await answer.blob(), {
    resizeWidth: span,
    resizeHeight: span,
  })
  const canvas = new OffscreenCanvas(span, span)
  const pen = canvas.getContext('2d')
  if (!pen) return
  pen.drawImage(small, 0, 0)
  small.close()
  sheet = pen.getImageData(0, 0, span, span).data
}

const GREEN = 2
export function floorAt(place: Place, { x, z }: At): Floor {
  if (place === 'flat' || place === 'visit')
    return RUGS.some(
      (rug) =>
        Math.abs(x - rug.x) < rug.w / 2 && Math.abs(z - rug.z) < rug.d / 2,
    )
      ? 'rug'
      : 'wood'
  if (WOODEN.includes(place)) return 'wood'
  if (place !== 'town') return 'tiles'
  const inGarden =
    x > AREA.minX && x < AREA.maxX && z > AREA.minZ && z < AREA.maxZ
  const green = weatherAt(serverNow()).lying > 0.5 ? 'snow' : 'grass'
  if (inGarden) return offPath(x, z) > 0 ? green : 'stone'
  if (inPark({ x, z })) return offParkPath({ x, z }) > 0 ? green : 'stone'
  // Until it is here, everything is a street.
  if (sheet === undefined) void load().catch(() => undefined)
  const across = Math.floor(x - DETAILED_PART.x + span / 2)
  const down = Math.floor(z - DETAILED_PART.z + span / 2)
  if (!sheet || across < 0 || down < 0 || across >= span || down >= span)
    return 'stone'
  return sheet[(down * span + across) * 4 + GREEN] > 128 ? green : 'stone'
}
