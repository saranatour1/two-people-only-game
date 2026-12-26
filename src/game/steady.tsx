import type { ReactNode } from 'react'
import { useAlike } from './alike'

export const Steady = ({ children }: { children: ReactNode }) =>
  useAlike(children)
