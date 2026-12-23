import path from 'node:path'
import { describe, expect, test } from 'vitest'
import { resolveDts } from '../src/index.ts'

const root = path.resolve(__dirname, 'fixtures/resolve-dts/src')

describe('resolveDts', () => {
  test.each([
    ['./foo', 'foo.ts'],
    ['./foo.ts', 'foo.ts'],
    ['./foo.js', 'foo.ts'],
    ['./component', 'component.tsx'],
    ['./typed.js', 'typed.d.ts'],
    ['./sfc.vue', 'sfc.vue'],
    // tsconfig paths
    ['~/foo', 'foo.ts'],
    ['~/sfc.vue', 'sfc.vue'],
  ])('%s -> %s', async (id, expected) => {
    for (const importer of ['index.ts', 'App.vue']) {
      expect(await resolveDts(id, path.resolve(root, importer))).toBe(
        path.resolve(root, expected),
      )
    }
  })

  test('package', async () => {
    expect(await resolveDts('vue', path.resolve(root, 'index.ts'))).toMatch(
      /\.d\.m?ts$/,
    )
  })

  test.each(['./untyped', './untyped.js', './missing', 'missing-package'])(
    'unresolved: %s',
    async (id) => {
      expect(
        await resolveDts(id, path.resolve(root, 'index.ts')),
      ).toBeUndefined()
    },
  )
})
