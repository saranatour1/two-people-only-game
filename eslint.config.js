import convexPlugin from '@convex-dev/eslint-plugin'
import * as parser from '@typescript-eslint/parser'
import { defineConfig } from 'eslint/config'

export default defineConfig([
  { ignores: ['convex/_generated/**'] },
  {
    files: ['convex/**/*.ts'],
    languageOptions: {
      parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['convex/tests/**/*.ts'],
    languageOptions: { parserOptions: { projectService: false } },
  },
  ...convexPlugin.configs.recommended,
])
