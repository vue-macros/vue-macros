import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setResolveAliases } from '@vue-macros/api'
import { RollupVue } from '@vue-macros/test-utils'
import { build, type Rollup } from 'vite'
import { afterEach, describe, expect, test } from 'vitest'
import VueBetterDefine from '../src/vite.ts'

afterEach(() => {
  setResolveAliases([])
})

describe('betterDefine with Vite resolve.alias', () => {
  test('resolves imported and transitive TS types through Vite resolve.alias without tsconfig paths', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'vue-macros-alias-'))
    try {
      const configDir = path.join(dir, 'src', 'config')
      await mkdir(configDir, { recursive: true })
      await writeFile(
        path.join(configDir, 'base.ts'),
        'export interface BaseProps { title: string }\n',
      )
      await writeFile(
        path.join(configDir, 'props.ts'),
        "import type { BaseProps } from '@/config/base'\nexport interface TProps extends BaseProps { count?: number }\n",
      )
      const entryVue = path.join(dir, 'src', 'App.vue')
      await writeFile(
        entryVue,
        `<script setup lang="ts">
import type { TProps } from '@/config/props'
defineProps<TProps>()
</script>
<template><div>{{ title }} {{ count }}</div></template>
`,
      )

      const result = (await build({
        root: dir,
        logLevel: 'silent',
        resolve: {
          alias: {
            '@': path.join(dir, 'src'),
          },
        },
        plugins: [VueBetterDefine({ isProduction: false }), RollupVue()],
        build: {
          write: false,
          lib: {
            entry: entryVue,
            formats: ['es'],
            fileName: 'bundle',
          },
          rollupOptions: {
            external: ['vue'],
          },
        },
      })) as Rollup.RollupOutput[]

      const code = result[0].output[0].code
      expect(code).toContain('title:')
      expect(code).toContain('String')
      expect(code).toContain('count:')
      expect(code).toContain('Number')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
