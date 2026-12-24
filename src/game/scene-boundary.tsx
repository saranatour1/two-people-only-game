import { Component } from 'react'
import type { ReactNode } from 'react'
import { Button } from '~/components/ui/button'
import { Loading } from './loading'
import { isMissingFile, startOver } from './missing-files'

/** Keeps the rest of the page alive when a browser cannot draw the flat. */
export class SceneBoundary extends Component<
  { children: ReactNode },
  { error: unknown; waits: boolean }
> {
  state = { error: null, waits: false }
  static getDerivedStateFromError(error: unknown) {
    return { error, waits: isMissingFile(error) }
  }
  componentDidCatch(error: unknown) {
    this.setState({ waits: startOver(error) })
  }
  render() {
    const { error, waits } = this.state
    if (!error) return this.props.children
    if (waits) return <Loading />
    return (
      <div className="grid h-full place-content-center justify-items-center gap-4 p-6 text-center">
        <p>
          {isMissingFile(error)
            ? 'Part of the game did not arrive.'
            : 'The flat needs 3D graphics. Turn on hardware acceleration.'}
        </p>
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </div>
    )
  }
}
