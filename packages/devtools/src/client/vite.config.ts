import Vue from '@vitejs/plugin-vue'
import UnoCSS from 'unocss/vite'
import Macros from 'unplugin-macros/vite'
import { defineConfig } from 'vite'
import Inspect from 'vite-plugin-inspect'
import { macroRunner } from '../../../../macros/runner.ts'

const DEV_SERVER_PATH = '/__vue-macros'

export default defineConfig({
  base: DEV_SERVER_PATH,
  build: {
    outDir: '../../dist/client',
    emptyOutDir: true,
  },
  plugins: [
    Vue(),
    UnoCSS(),
    Macros({
      runner: macroRunner(),
    }),
    Inspect(),
  ],
})
