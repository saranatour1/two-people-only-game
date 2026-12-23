import { Component, Suspense } from 'react'
import type { ReactNode } from 'react'
import type { Gathered } from './gather'

/** Leaves out a feature that breaks, instead of the whole flat or town. */
class Contained extends Component<
  { children: ReactNode },
  { broken: boolean }
> {
  state = { broken: false }
  static getDerivedStateFromError = () => ({ broken: true })
  render() {
    return this.state.broken ? null : this.props.children
  }
}

/** The features' 3D objects. One that is still loading holds up nothing else. */
export const Scenes = ({ list }: { list: Gathered['scenes']['flat'] }) =>
  list.map(({ name, node }) => (
    <Contained key={name}>
      <Suspense>{node}</Suspense>
    </Contained>
  ))
