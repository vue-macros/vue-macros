// @ts-check

import Macros from 'unplugin-macros/vite'
import Raw from 'unplugin-raw/vite'
import { startVite } from 'vite-hyper-config'
import { macroRunner } from '../../macros/runner.ts'

startVite(undefined, {
  resolve: {
    mainFields: ['main'],
    conditions: ['dev'],
  },
  define: {
    'import.meta.DEV': 'true',
  },
  plugins: [Macros({ runner: macroRunner() }), Raw()],
})
