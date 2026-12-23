import { lazy } from 'react'
import type { Feature } from '../feature'
import { ENVELOPE } from './places'
import { useTax } from './use-tax'

/** The tax return: a shoebox, a form for two, and an inspector. */
export const tax: Feature = {
  use: useTax,
  items: {
    [ENVELOPE]: { width: 0.42, Body: lazy(() => import('./envelope')) },
  },
}
