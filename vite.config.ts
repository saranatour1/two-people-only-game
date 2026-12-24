import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
  server: { port: 3000 },
  // What the browser wrote down for another version is not read. See memory.ts.
  // A build must not have the time in it, or every file gets a new name.
  define: {
    'import.meta.env.VITE_BUILD': JSON.stringify(
      command === 'serve' ? String(Date.now()) : '',
    ),
  },
  // As files of their own, small pictures are only downloaded when they are shown.
  build: { assetsInlineLimit: 0 },
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            // Packages in files of their own, so that browsers keep them when
            // only the game changes.
            codeSplitting: {
              groups: [
                {
                  name: 'react',
                  test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                  priority: 3,
                },
                {
                  name: 'three',
                  test: /node_modules[\\/](three|three-stdlib|@react-three)[\\/]/,
                  priority: 2,
                },
                {
                  name: 'game',
                  test: /[\\/](src|convex)[\\/]/,
                  minShareCount: 30,
                },
              ],
            },
          },
        },
      },
    },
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
}))
