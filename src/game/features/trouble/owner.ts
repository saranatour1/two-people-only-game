import { findTownsperson } from '../../../../convex/lib/townspeople'

export const ownerName = (id: string) => findTownsperson(id)?.name ?? 'Someone'
