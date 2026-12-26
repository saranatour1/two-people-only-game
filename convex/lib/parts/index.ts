import { bath } from './bath.ts'
import type { Part } from './part.ts'

export const PARTS = { bath } as const satisfies Record<string, Part>
export type PartName = keyof typeof PARTS
