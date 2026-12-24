import { useCallback } from 'react'
import { boxesOver } from '../ui/boxes'
import type { Box } from '../ui/boxes'
import { placeTag, waitAtEdge } from './tags'
import type { Way } from './tags'
import { inView, onPicture } from './view'
import type { Area, Size, Spot, View } from './view'

export type MapPoint = readonly [x: number, y: number, z: number]
export type Mark = {
  element: HTMLElement
  at: () => MapPoint
  kind: 'tag' | 'token'
  stays: boolean
}

const marks = new Map<string, Mark>()

export function useMark(
  id: string,
  at: Mark['at'],
  kind: Mark['kind'],
  stays = false,
) {
  return useCallback(
    (element: HTMLElement | null) => {
      if (element) marks.set(id, { element, at, kind, stays })
      return () => {
        marks.delete(id)
      }
    },
    [id, at, kind, stays],
  )
}

const LIST_WIDTH_PX = 346
const NARROW_BELOW_PX = 640
const KEPT_FREE_FOR_BARS = { top: 72, bottom: 40, side: 16 }
const LIST_SHARE_WHEN_NARROW = 0.38
const HUD_WHEN_NARROW_PX = 124
export const ROOM_FOR_SHADOW_PX = 8

const isNarrow = ({ width }: Size) => width < NARROW_BELOW_PX

export function freeMiddle(size: Size, hasList: boolean): Spot {
  const hasListBeside = hasList && !isNarrow(size)
  return {
    x: size.width / 2 + (hasListBeside ? LIST_WIDTH_PX / 2 : 0),
    y: size.height * (hasListBeside ? 0.5 : 0.3),
  }
}

export const freeArea = (size: Size, hasList: boolean) => ({
  left:
    hasList && !isNarrow(size) ? LIST_WIDTH_PX + 8 : KEPT_FREE_FOR_BARS.side,
  top: KEPT_FREE_FOR_BARS.top,
  right: size.width - KEPT_FREE_FOR_BARS.side,
  bottom: isNarrow(size)
    ? size.height * (1 - LIST_SHARE_WHEN_NARROW) - HUD_WHEN_NARROW_PX
    : size.height - KEPT_FREE_FOR_BARS.bottom,
})

const sides = new WeakMap<HTMLElement, Way>()

const inOrder = (kind: Mark['kind']) =>
  [...marks.values()]
    .filter((mark) => mark.kind === kind)
    .sort((one, two) =>
      one.element.compareDocumentPosition(two.element) &
      Node.DOCUMENT_POSITION_FOLLOWING
        ? -1
        : 1,
    )

const sizeOf = ({ element }: Mark): Size => ({
  width: element.offsetWidth - ROOM_FOR_SHADOW_PX * 2,
  height: element.offsetHeight - ROOM_FOR_SHADOW_PX * 2,
})

function point(mark: Mark, isAway: boolean, isLeft: boolean, toward = 0) {
  const { element } = mark
  if (element.hasAttribute('data-away') !== isAway)
    element.toggleAttribute('data-away', isAway)
  if (element.hasAttribute('data-left') !== isLeft)
    element.toggleAttribute('data-left', isLeft)
  const turn = `${Math.round(toward)}deg`
  if (isAway && element.style.getPropertyValue('--toward') !== turn)
    element.style.setProperty('--toward', turn)
}

export function placeMarks(
  area: Area,
  view: View,
  size: Size,
  hasList: boolean,
) {
  const placed = new Map<HTMLElement, Spot>()
  const beside = { top: -Infinity, bottom: Infinity }
  const taken = [
    ...boxesOver(),
    { ...beside, left: -Infinity, right: 0 },
    { ...beside, left: size.width, right: Infinity },
  ]
  const spotOf = (mark: Mark) => inView(view, onPicture(area, mark.at()))
  const isInside = ({ x, y }: Spot) =>
    x > 0 && x < size.width && y > 0 && y < size.height
  const put = (mark: Mark, box: Box) => {
    placed.set(mark.element, {
      x: box.left - ROOM_FOR_SHADOW_PX,
      y: box.top - ROOM_FOR_SHADOW_PX,
    })
    taken.push(box)
  }
  const free = freeArea(size, hasList)

  const tokens = inOrder('token')
  for (const token of tokens) {
    const spot = spotOf(token)
    const { width, height } = sizeOf(token)
    if (isInside(spot))
      put(token, {
        left: spot.x - width / 2,
        top: spot.y - height / 2,
        right: spot.x + width / 2,
        bottom: spot.y + height / 2,
      })
    else if (token.stays) {
      const waits = waitAtEdge(spot, { width, height }, free, taken)
      if (waits) put(token, waits.box)
    }
  }

  const tags = inOrder('tag')
  const waiting: Array<Mark> = []
  for (const tag of tags) {
    const spot = spotOf(tag)
    const way =
      isInside(spot) &&
      placeTag(spot, sizeOf(tag), taken, sides.get(tag.element))
    if (way) {
      sides.set(tag.element, way.way)
      point(tag, false, way.way.isLeft)
      put(tag, way.box)
    } else if (tag.stays) waiting.push(tag)
  }
  for (const tag of waiting) {
    point(tag, true, tag.element.hasAttribute('data-left'))
    const waits = waitAtEdge(spotOf(tag), sizeOf(tag), free, taken)
    if (!waits) continue
    point(tag, true, Math.abs(waits.toward) < 90, waits.toward)
    put(tag, waits.box)
  }
  return { placed, all: [...tags, ...tokens] }
}
