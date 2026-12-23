import process from 'node:process'
import Macros from 'unplugin-macros/vite'
import Quansync from 'unplugin-quansync/vite'
import { defineConfig } from 'vitest/config'
import { macroRunner } from './macros/runner.ts'

export default defineConfig({
  resolve: {
    conditions: ['dev'],
  },
  environments: {
    ssr: {
      resolve: { conditions: ['dev'] },
    },
  },
  test: {
    reporters: process.env.GITHUB_ACTIONS ? ['dot', 'github-actions'] : ['dot'],
  },
  plugins: [Macros({ runner: macroRunner() }), Quansync()],
})
