import type { Look, OutfitId } from '../../../../convex/lib/look'

export type Dyes = Partial<Record<OutfitId, Pick<Look, 'top' | 'bottom'>>>
const AS_BOUGHT = { top: null, bottom: null }

export const dyeOf = (dyes: Dyes, outfit: OutfitId) => dyes[outfit] ?? AS_BOUGHT

export const changeInto = (
  look: Look,
  dyes: Dyes,
  outfit: OutfitId,
): { look: Look; dyes: Dyes } => {
  const { top, bottom } = look
  const kept = { ...dyes, [look.outfit]: { top, bottom } }
  return { look: { ...look, ...dyeOf(kept, outfit), outfit }, dyes: kept }
}

export const besideOn = <Id>(all: ReadonlyArray<Id>, id: Id, step: 1 | -1) =>
  all[(all.indexOf(id) + step + all.length) % all.length]
