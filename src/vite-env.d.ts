/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CONVEX_URL: string
  readonly VITE_BUILD: string
}

declare module 'virtual:packs' {
  const packs: ReadonlyArray<import('./game/packs/read').Pack>
  export default packs
}
