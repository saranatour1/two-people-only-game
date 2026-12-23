import { Component } from 'react'
import type { ReactNode } from 'react'
import { Button } from '~/components/ui/button'

/** Keeps the rest of the page alive when a browser cannot draw the flat. */
export class SceneBoundary extends Component<
  { children: ReactNode },
  { broken: boolean }
> {
  state = { broken: false }
  static getDerivedStateFromError() {
    return { broken: true }
  }
  render() {
    if (!this.state.broken) return this.props.children
    return (
      <div className="grid h-full place-content-center justify-items-center gap-4 p-6 text-center">
        <p>The flat needs 3D graphics. Turn on hardware acceleration.</p>
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </div>
    )
  }
}
