import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  server: { port: 3000 },
  // What the browser wrote down for another version is not read. See memory.ts.
  define: { 'import.meta.env.VITE_BUILD': JSON.stringify(String(Date.now())) },
  // As files of their own, small pictures are only downloaded when they are shown.
  build: { assetsInlineLimit: 0 },
  resolve: { tsconfigPaths: true },
  plugins: [
    tailwindcss(),
    // The game only runs in the browser, so the build is a static page.
    tanstackStart({
      spa: { enabled: true, prerender: { outputPath: '/index.html' } },
    }),
    viteReact(),
  ],
})
