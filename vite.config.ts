import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The page is written by the server build and the files by the client build, so
// both have to give a file the same name.
const assetFileNames = 'assets/[name]-0[hash][extname]'

export default defineConfig({
  server: { port: 3000 },
  // What the browser wrote down for another version is not read. See memory.ts.
  define: { 'import.meta.env.VITE_BUILD': JSON.stringify(String(Date.now())) },
  // As files of their own, small pictures are only downloaded when they are shown.
  build: { assetsInlineLimit: 0 },
  environments: {
    client: {
      build: {
        rolldownOptions: {
          // Convex's static hosting lets browsers keep a file for good if it can
          // tell that there is a hash in the name. One without a digit looks like
          // a word to it, and one in six had none, so this puts a digit in front.
          output: {
            entryFileNames: 'assets/[name]-0[hash].js',
            chunkFileNames: 'assets/[name]-0[hash].js',
            assetFileNames,
          },
        },
      },
    },
    ssr: { build: { rolldownOptions: { output: { assetFileNames } } } },
  },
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
