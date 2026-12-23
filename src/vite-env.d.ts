/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CONVEX_URL: string
  /** Another one for every build. */
  readonly VITE_BUILD: string
}
