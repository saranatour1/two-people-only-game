import { useMutation } from 'convex/react'
import { useEffect } from 'react'
import { api } from '../../../../convex/_generated/api'
import { onStub } from '../../world/walker'
import type { Feature } from '../feature'
import { ow } from './sound'

export const toes: Feature = {
  use: (game) => {
    const stub = useMutation(api.toes.stub)
    const isHome = game !== null
    useEffect(
      () =>
        onStub((on) => {
          ow()
          if (isHome) void stub({ on }).catch(() => undefined)
        }),
      [isHome, stub],
    )

    const there = game?.partner?.spot
    const hops =
      there?.place === game?.place && there?.gesture?.id === 'toe'
        ? there.gesture.count
        : null
    useEffect(() => {
      if (hops !== null) ow()
    }, [hops])
    return null
  },
}
