import { Component, Suspense, useLayoutEffect } from 'react'
import type { ReactNode } from 'react'
import { Steady } from '../steady'
import { isMissingFile, startOver } from '../missing-files'
import { findNewer } from '../new-version'
import type { Gathered } from './gather'

const JUST_OPENED_MS = 60_000

class Contained extends Component<
  { children: ReactNode },
  { broken: boolean }
> {
  state = { broken: false }
  static getDerivedStateFromError = () => ({ broken: true })
  async componentDidCatch(error: unknown) {
    if (!isMissingFile(error)) return
    if (performance.now() < JUST_OPENED_MS || (await findNewer()))
      startOver(error)
  }
  render() {
    return this.state.broken ? null : this.props.children
  }
}

type OnWait = (change: 1 | -1) => void

export function Waits({ onWait }: { onWait: OnWait }) {
  useLayoutEffect(() => {
    onWait(1)
    return () => onWait(-1)
  }, [onWait])
  return null
}

export const Scenes = ({
  list,
  onWait,
}: {
  list: Gathered['scenes']['flat']
  onWait?: OnWait
}) =>
  list.map(({ name, node }) => (
    <Contained key={name}>
      <Suspense fallback={onWait && <Waits onWait={onWait} />}>
        <Steady>{node}</Steady>
      </Suspense>
    </Contained>
  ))
