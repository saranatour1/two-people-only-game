import { lazy } from 'react'
import type { Feature } from '../feature'
import { EnvelopeIcon } from './icons'
import { ENVELOPE } from './places'
import { useTax } from './use-tax'

/** The tax return: a shoebox, a form for two, and an inspector. */
export const tax: Feature = {
  use: useTax,
  items: {
    [ENVELOPE]: {
      name: 'Tax return',
      hint: 'Post it at the Finanzamt.',
      Icon: EnvelopeIcon,
      putBack: 'Put it back',
      width: 0.42,
      Body: lazy(() => import('./envelope')),
    },
  },
}
