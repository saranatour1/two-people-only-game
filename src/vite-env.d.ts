/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CONVEX_URL: string
  /** Another one every time the development server starts. Empty in a build. */
  readonly VITE_BUILD: string
}
