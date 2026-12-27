import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { packs } from './src/game/packs/plugin.ts'

export default defineConfig(({ command }) => ({
  server: { port: 3000 },
  define: {
    'import.meta.env.VITE_BUILD': JSON.stringify(
      command === 'serve' ? String(Date.now()) : '',
    ),
  },
  build: { assetsInlineLimit: 0 },
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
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
    packs(),
    tailwindcss(),
    tanstackStart({
      spa: { enabled: true, prerender: { outputPath: '/index.html' } },
    }),
    viteReact(),
  ],
}))
