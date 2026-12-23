import type { Look, OutfitId } from '../../../../convex/lib/look'

/** The colors that each outfit was last worn in, for as long as the page is open. */
export type Dyes = Partial<Record<OutfitId, Pick<Look, 'top' | 'bottom'>>>
const AS_BOUGHT = { top: null, bottom: null }

export const dyeOf = (dyes: Dyes, outfit: OutfitId) => dyes[outfit] ?? AS_BOUGHT

/** Clothes keep their own colors when you change into others. */
export const changeInto = (
  look: Look,
  dyes: Dyes,
  outfit: OutfitId,
): { look: Look; dyes: Dyes } => {
  const { top, bottom } = look
  const kept = { ...dyes, [look.outfit]: { top, bottom } }
  return { look: { ...look, ...dyeOf(kept, outfit), outfit }, dyes: kept }
}

/** The one beside it, and round again at the end. */
export const besideOn = <Id>(all: ReadonlyArray<Id>, id: Id, step: 1 | -1) =>
  all[(all.indexOf(id) + step + all.length) % all.length]
