import { Component, Suspense, useLayoutEffect } from 'react'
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

type OnWait = (change: 1 | -1) => void

/** In place of a 3D object that is still loading, to count it on the page. */
export function Waits({ onWait }: { onWait: OnWait }) {
  useLayoutEffect(() => {
    onWait(1)
    return () => onWait(-1)
  }, [onWait])
  return null
}

/** The features' 3D objects. One that is still loading holds up nothing else. */
export const Scenes = ({
  list,
  onWait,
}: {
  list: Gathered['scenes']['flat']
  /** Hears about every one that begins or stops to load. */
  onWait?: OnWait
}) =>
  list.map(({ name, node }) => (
    <Contained key={name}>
      <Suspense fallback={onWait && <Waits onWait={onWait} />}>{node}</Suspense>
    </Contained>
  ))
