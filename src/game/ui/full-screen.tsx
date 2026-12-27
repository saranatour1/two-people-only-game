import { useSyncExternalStore } from 'react'
import { FullScreenIcon } from './icons'
import { RoundButton } from './touch-controls'

const watch = (tell: () => void) => {
  document.addEventListener('fullscreenchange', tell)
  return () => document.removeEventListener('fullscreenchange', tell)
}
const isFull = () => document.fullscreenElement !== null

/** Not on an iPhone, which has no such thing, nor an iPad, where pulling the stick down ends it. */
const canFill = () => document.fullscreenEnabled && !('standalone' in navigator)

export function FullScreenButton() {
  const isFilled = useSyncExternalStore(watch, isFull)
  if (isFilled || !canFill()) return null
  return (
    <RoundButton
      Icon={FullScreenIcon}
      label="Full screen"
      className="bg-card text-card-foreground"
      onClick={() =>
        void document.documentElement
          .requestFullscreen({ navigationUI: 'hide' })
          .catch(() => undefined)
      }
    />
  )
}
