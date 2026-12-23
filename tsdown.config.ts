import { readdir } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { defineConfig } from 'tsdown/config'
import Macros from 'unplugin-macros/rolldown'
import Quansync from 'unplugin-quansync/rolldown'
import Raw from 'unplugin-raw/rolldown'
import { macroRunner } from './macros/runner.ts'

export default defineConfig({
  workspace: 'packages/*',
  entry: ['./src/*.ts', '!./**.d.ts'],
  format: 'esm',
  target: 'node22.18',
  watch: !!process.env.DEV,
  dts: { generator: 'oxc' },
  clean: true,
  deps: {
    dts: { neverBundle: true },
  },
  define: {
    'import.meta.DEV': JSON.stringify(!!process.env.DEV),
  },
  platform: 'neutral',
  fixedExtension: false,
  unused: {
    level: 'error',
    // required by the generated code, not imported by the plugins themselves
    ignore: { peerDependencies: ['vue'] },
  },
  report: false,
  publint: { strict: true },
  attw: { profile: 'esm-only', level: 'error' },
  exports: {
    devExports: 'dev',
    async customExports(exports, { chunks }) {
      const { outDir } = chunks.es![0]
      for (const file of await readdir(path.dirname(outDir))) {
        if (!file.endsWith('.d.ts')) continue
        exports[`./${file.slice(0, -'.d.ts'.length)}`] ??= {
          types: `./${file}`,
        }
      }
      exports['./*'] = './*'

      return exports
    },
  },
  plugins: [
    Quansync(),
    Raw({
      transform: {
        options: { minifyWhitespace: true },
      },
    }),
    Macros({
      exclude: [/node_modules/, /\.d\.ts$/],
      runner: macroRunner(),
    }),
  ],
})
