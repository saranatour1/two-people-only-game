import { Suspense } from 'react'
import type { Gathered } from './gather'

/** The features' 3D objects. One that is still loading holds up nothing else. */
export const Scenes = ({ list }: { list: Gathered['scenes']['flat'] }) =>
  list.map(({ name, node }) => <Suspense key={name}>{node}</Suspense>)
