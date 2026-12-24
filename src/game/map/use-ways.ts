import { useEffect, useMemo, useState } from 'react'
import { asset } from '~/assets'
import { GRID, waysFrom } from './streets.ts'
import type { Costs, Point } from './streets.ts'

const COST_OF_SHADE = [1, 2, 9, 60]
const SHADES_APART = 85

let loading: Promise<Costs> | undefined
const loadStreets = () =>
  (loading ??= readStreets().catch((error: unknown) => {
    loading = undefined
    throw error
  }))

async function readStreets(): Promise<Costs> {
  const response = await fetch(asset('/map/streets.webp'))
  if (!response.ok) throw new Error('The streets did not load.')
  const picture = await createImageBitmap(await response.blob())
  const pen = new OffscreenCanvas(GRID.cells, GRID.cells).getContext('2d')!
  pen.drawImage(picture, 0, 0)
  const { data } = pen.getImageData(0, 0, GRID.cells, GRID.cells)
  return Uint8Array.from(
    { length: GRID.cells ** 2 },
    (_, cell) => COST_OF_SHADE[Math.round(data[cell * 4] / SHADES_APART)],
  )
}

export function useWays(x: number, z: number) {
  const [costs, setCosts] = useState<Costs | null>(null)
  useEffect(() => {
    let isGone = false
    loadStreets().then(
      (streets) => {
        if (!isGone) setCosts(streets)
      },
      () => {},
    )
    return () => {
      isGone = true
    }
  }, [])
  return useMemo(() => {
    let find: ((end: Point) => Array<Point> | null) | undefined
    return (end: Point) => {
      if (!costs) return null
      find ??= waysFrom(costs, [x, z])
      return find(end)
    }
  }, [costs, x, z])
}
