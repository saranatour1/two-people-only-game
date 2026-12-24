import {
  createRovingFocus,
  definePrimitive,
  selects,
  spatialMove,
} from '@ui-sdk/core'
import { createParts } from '@ui-sdk/react/primitive'

type State = { focused: string | null }

const nearest = spatialMove()

const WAYS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/**
 * Whether it lies more that way than to the side. Without this, a neighbor that
 * is a pixel higher counts as above.
 */
function isAhead(from: HTMLElement, el: HTMLElement, key: string) {
  const [x, y] = WAYS[key]
  const a = from.getBoundingClientRect()
  const b = el.getBoundingClientRect()
  const dx = b.x + b.width / 2 - a.x - a.width / 2
  const dy = b.y + b.height / 2 - a.y - a.height / 2
  return dx * x + dy * y > Math.abs(dx * y) + Math.abs(dy * x)
}

/** Pictures in rows. The arrow keys go to the one that lies that way. */
const tiles = definePrimitive({
  name: 'tiles',
  state: (): State => ({ focused: null }),
  api: (context) => ({
    roving: createRovingFocus<State, { value: string }>(context, {
      slot: 'tile',
      key: 'focused',
      move: (event, group) => {
        if (!(event.key in WAYS)) return nearest(event, group)
        if (event.ctrlKey || event.metaKey) return undefined
        const { from } = group
        const items = group.items.filter(({ el }) =>
          isAhead(from.el, el, event.key),
        )
        // At the edge it stays, or the arrow would scroll everything away.
        return nearest(event, { ...group, items }) ?? from.key
      },
    }),
  }),
  slots: (slot) => ({
    root: slot({}),
    tile: slot<{ value: string }>({
      props: { value: 'string' },
      selects: selects({ focused: ({ key }) => [key, null] }),
      attrs: (state, part) => ({
        type: 'button',
        tabindex: part.api.roving.tabIndex(state, part),
      }),
      on: { keydown: (event, { el, api }) => api.roving.keydown(event, el!) },
      bind: (el, part) => part.api.roving.bind(el, part),
    }),
  }),
})

export const { Root: Tiles, Tile } = createParts(tiles, {
  root: 'ul',
  tile: 'button',
})
