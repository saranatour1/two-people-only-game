import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { serverNow } from '../clock'
import { daylight } from '../world/daylight'
import { weatherAt } from '../../../convex/lib/weather'
import { freeArea, freeMiddle, placeMarks } from './marks'
import type { MapPoint } from './marks'
import { paintTown, paintWay, seasonOf } from './paint'
import { tileShelf } from './shelf'
import type { Point } from './streets'
import { inView, keepInside, lookAt, onPicture, zoomAt } from './view'
import type { Area, Spot, View } from './view'

type DrawingPen = CanvasRenderingContext2D & {
  drawElementImage?: (
    element: Element,
    x: number,
    y: number,
  ) => DOMMatrix | undefined
}
type DrawingCanvas = HTMLCanvasElement & { requestPaint?: () => void }

const canDrawElements = () =>
  'drawElementImage' in CanvasRenderingContext2D.prototype &&
  'requestPaint' in HTMLCanvasElement.prototype
export const DRAWABLE = { drawable: '' }

const OPENING_ZOOM = 0.42
const ZOOM_PER_PIXEL = 0.0012
const PINCH_IS_FINER = 8
const PIXELS_PER_LINE = 16
const ZOOM_CATCHES_UP = 14
const MOST_DOTS_PER_PIXEL = 2
const GIVES_UP_AFTER = 30

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function Picture({
  area,
  middle,
  you,
  way,
  hasList,
  isMoving,
  waiting,
  children,
}: {
  area: Area
  middle: MapPoint
  you: () => MapPoint
  way: ReadonlyArray<Point> | null
  hasList: boolean
  isMoving: boolean
  waiting: ReactNode
  children: ReactNode
}) {
  const [drawsElements, setDrawsElements] = useState(canDrawElements)
  const [isReady, setIsReady] = useState(false)
  const frame = useRef<HTMLDivElement>(null)
  const canvas = useRef<DrawingCanvas>(null)
  const repaint = useRef(() => {})
  const findYou = useRef(() => {})
  const latest = useRef({ middle, you, way, hasList, isMoving })
  latest.current = { middle, you, way, hasList, isMoving }

  useEffect(() => {
    const holder = frame.current!
    const picture = canvas.current!
    const pen = picture.getContext('2d') as DrawingPen
    const shelf = tileShelf(() => ask())
    const size = { width: 0, height: 0 }
    const fingers = new Map<number, Spot>()
    let view: View | null = null
    let wanted: { zoom: number; at: Spot } | null = null
    let dotsPerPixel = 1
    let paintedAt = 0
    let request = 0
    let failures = 0

    const ask = () => {
      if (drawsElements) picture.requestPaint!()
      else request ||= requestAnimationFrame(paint)
    }

    const look = (point: MapPoint, zoom = OPENING_ZOOM) => {
      const at = freeMiddle(size, latest.current.hasList)
      return keepInside(lookAt(onPicture(area, point), zoom, at), area, size)
    }
    const withYou = (now: View) => {
      const { you, hasList } = latest.current
      const { x, y } = inView(now, onPicture(area, you()))
      const { left, top, right, bottom } = freeArea(size, hasList)
      const isYouInSight = x > left && x < right && y > top && y < bottom
      return isYouInSight ? now : look(you(), now.zoom)
    }
    const open = () => withYou(look(latest.current.middle))

    const zoomOn = (now: View, seconds: number) => {
      if (!wanted) return now
      const share = calm() ? 1 : 1 - Math.exp(-seconds * ZOOM_CATCHES_UP)
      const isClose = Math.abs(Math.log(wanted.zoom / now.zoom)) < 0.002
      const zoom = isClose
        ? wanted.zoom
        : now.zoom * (wanted.zoom / now.zoom) ** share
      const next = keepInside(zoomAt(now, zoom, wanted.at), area, size)
      if (isClose || share === 1) wanted = null
      return next
    }

    const drawMarks = (now: View) => {
      const { placed, all } = placeMarks(
        area,
        now,
        size,
        latest.current.hasList,
      )
      let hasFailed = false
      for (const { element } of all) {
        const spot = placed.get(element)
        const { style } = element
        if (!drawsElements) {
          style.visibility = spot ? 'visible' : 'hidden'
          if (spot) style.transform = `translate(${spot.x}px, ${spot.y}px)`
          continue
        }
        style.pointerEvents = spot ? '' : 'none'
        if (!spot) {
          style.transform = ''
          continue
        }
        pen.setTransform(1, 0, 0, 1, 0, 0)
        try {
          const moved = pen.drawElementImage!(
            element,
            spot.x * dotsPerPixel,
            spot.y * dotsPerPixel,
          )
          style.transform = moved?.toString() ?? ''
        } catch {
          hasFailed = true
        }
      }
      failures = hasFailed ? failures + 1 : 0
      if (failures > GIVES_UP_AFTER) setDrawsElements(false)
      else if (hasFailed) ask()
    }

    const paint = () => {
      request = 0
      if (!size.width || !size.height) return
      const now = performance.now()
      const seconds = Math.min(0.1, (now - paintedAt) / 1_000)
      paintedAt = now
      view = zoomOn(view ?? open(), seconds)
      const { way, isMoving } = latest.current
      const isWhole = paintTown(
        pen,
        shelf,
        area,
        view,
        size,
        dotsPerPixel,
        seasonOf(weatherAt(serverNow())),
        daylight().dark,
      )
      if (isWhole) setIsReady(true)
      if (way)
        paintWay(
          pen,
          way.map(([x, z]) => onPicture(area, [x, 0, z])),
          view,
          dotsPerPixel,
        )
      drawMarks(view)
      if (wanted || isMoving) ask()
    }

    const move = (change: (now: View) => View) => {
      if (!view) return
      view = keepInside(change(view), area, size)
      ask()
    }

    const down = (event: PointerEvent) => {
      if ((event.target as Element).closest('button')) return
      wanted = null
      holder.setPointerCapture(event.pointerId)
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    }
    const grip = () => {
      const [one, two = one] = [...fingers.values()]
      return {
        x: (one.x + two.x) / 2,
        y: (one.y + two.y) / 2,
        apart: Math.hypot(one.x - two.x, one.y - two.y) || 1,
      }
    }
    const drag = (event: PointerEvent) => {
      if (!fingers.has(event.pointerId)) return
      const before = grip()
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      const after = grip()
      move((now) => {
        const { zoom } = keepInside(
          { ...now, zoom: (now.zoom * after.apart) / before.apart },
          area,
          size,
        )
        const { left, top } = zoomAt(now, zoom, after)
        return {
          zoom,
          left: left + (before.x - after.x) / zoom,
          top: top + (before.y - after.y) / zoom,
        }
      })
    }
    const up = (event: PointerEvent) => {
      fingers.delete(event.pointerId)
    }
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      if (!view) return
      const pixels =
        event.deltaY *
        (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? PIXELS_PER_LINE : 1) *
        (event.ctrlKey ? PINCH_IS_FINER : 1)
      const zoom =
        (wanted?.zoom ?? view.zoom) * Math.exp(-pixels * ZOOM_PER_PIXEL)
      wanted = {
        zoom: keepInside({ ...view, zoom }, area, size).zoom,
        at: { x: event.clientX, y: event.clientY },
      }
      ask()
    }

    const resized = new ResizeObserver(([{ contentRect }]) => {
      const { width, height } = contentRect
      Object.assign(size, { width, height })
      dotsPerPixel = Math.min(MOST_DOTS_PER_PIXEL, window.devicePixelRatio)
      picture.width = Math.round(width * dotsPerPixel)
      picture.height = Math.round(height * dotsPerPixel)
      if (view) view = keepInside(view, area, size)
      ask()
    })
    resized.observe(holder)
    repaint.current = ask
    findYou.current = () => {
      if (!view) return
      wanted = null
      view = withYou(view)
      ask()
    }
    picture.addEventListener('paint', paint)
    holder.addEventListener('pointerdown', down)
    holder.addEventListener('pointermove', drag)
    holder.addEventListener('pointerup', up)
    holder.addEventListener('pointercancel', up)
    holder.addEventListener('wheel', wheel, { passive: false })
    return () => {
      cancelAnimationFrame(request)
      resized.disconnect()
      repaint.current = () => {}
      findYou.current = () => {}
      picture.removeEventListener('paint', paint)
      holder.removeEventListener('pointerdown', down)
      holder.removeEventListener('pointermove', drag)
      holder.removeEventListener('pointerup', up)
      holder.removeEventListener('pointercancel', up)
      holder.removeEventListener('wheel', wheel)
      shelf.close()
    }
  }, [area, drawsElements])

  useEffect(() => repaint.current())
  useEffect(() => {
    if (!hasList) findYou.current()
  }, [hasList])

  return (
    <div
      ref={frame}
      className="pointer-events-auto absolute inset-0 cursor-grab touch-none overflow-hidden bg-[#a9b4c4] select-none active:cursor-grabbing"
    >
      <canvas
        key={String(drawsElements)}
        ref={canvas}
        content={drawsElements ? 'drawable' : undefined}
        className="absolute inset-0 size-full"
      >
        {drawsElements && children}
      </canvas>
      {!drawsElements && children}
      {!isReady && waiting}
    </div>
  )
}
