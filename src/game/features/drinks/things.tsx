import type { ReactNode } from 'react'
import type { DrinkId } from '../../../../convex/lib/drinks'
import { Ball, Rod } from '../../world/parts'

type Shape = {
  glass: string
  cap: string
  paper: string
  /** Metres. */
  wide: number
  body: number
  shoulder: number
  neck: number
}

function Bottle({ glass, cap, paper, wide, body, shoulder, neck }: Shape) {
  const thin = 0.013
  return (
    <group>
      <Rod
        at={[0, body / 2, 0]}
        radius={wide}
        height={body}
        color={glass}
        rough={0.12}
      />
      <Rod
        at={[0, body + shoulder / 2, 0]}
        radius={wide}
        top={thin}
        height={shoulder}
        color={glass}
        rough={0.12}
      />
      <Rod
        at={[0, body + shoulder + neck / 2, 0]}
        radius={thin}
        height={neck}
        color={glass}
        rough={0.12}
      />
      <Rod
        at={[0, body + shoulder + neck, 0]}
        radius={thin + 0.002}
        height={0.022}
        color={cap}
        metal={0.5}
        rough={0.35}
      />
      <Rod
        at={[0, body * 0.52, 0]}
        radius={wide + 0.0008}
        height={body * 0.5}
        color={paper}
        rough={0.7}
      />
    </group>
  )
}

export const BeerBottle = () => (
  <Bottle
    glass="#5a2e12"
    cap="#d2a53c"
    paper="#f0e2b8"
    wide={0.032}
    body={0.14}
    shoulder={0.045}
    neck={0.05}
  />
)
export const WineBottle = () => (
  <Bottle
    glass="#1f3d2a"
    cap="#8c1f2b"
    paper="#efe6d2"
    wide={0.036}
    body={0.165}
    shoulder={0.035}
    neck={0.055}
  />
)

const BeerGlass = () => (
  <group>
    <Rod
      at={[0, 0.065, 0]}
      radius={0.03}
      top={0.038}
      height={0.13}
      color="#e2a02c"
      rough={0.1}
    />
    <Rod
      at={[0, 0.142, 0]}
      radius={0.038}
      top={0.04}
      height={0.026}
      color="#fffaf0"
      rough={0.9}
    />
    <Ball
      at={[0, 0.152, 0]}
      size={[0.038, 0.014, 0.038]}
      color="#fffaf0"
      rough={0.9}
    />
  </group>
)

const WineGlass = () => (
  <group>
    <Rod at={[0, 0.004, 0]} radius={0.032} height={0.008} color="#d5e4e6" />
    <Rod
      at={[0, 0.045, 0]}
      radius={0.005}
      height={0.08}
      color="#d5e4e6"
      sides={10}
    />
    <Rod
      at={[0, 0.115, 0]}
      radius={0.02}
      top={0.038}
      height={0.06}
      color="#6d1226"
      rough={0.1}
    />
    <Rod
      at={[0, 0.156, 0]}
      radius={0.038}
      top={0.034}
      height={0.022}
      color="#d5e4e6"
      rough={0.08}
    />
  </group>
)

const ShotGlass = () => (
  <group>
    <Rod
      at={[0, 0.012, 0]}
      radius={0.02}
      height={0.024}
      color="#d5e4e6"
      rough={0.08}
    />
    <Rod
      at={[0, 0.05, 0]}
      radius={0.021}
      top={0.027}
      height={0.052}
      color="#f1eccb"
      rough={0.08}
    />
  </group>
)

const GLASSES: Record<DrinkId, () => ReactNode> = {
  beer: BeerGlass,
  wine: WineGlass,
  schnapps: ShotGlass,
}

/** What they pour you at the pub. */
export default function Served({ id }: { id: DrinkId }) {
  const Glass = GLASSES[id]
  return <Glass />
}
