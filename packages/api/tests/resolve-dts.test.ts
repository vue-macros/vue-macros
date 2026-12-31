import path from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { resolveDts, setResolveAliases } from '../src/index.ts'

const root = path.resolve(__dirname, 'fixtures/resolve-dts/src')

afterEach(() => {
  setResolveAliases([])
})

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

  test('vite resolve.alias formats without tsconfig paths', async () => {
    setResolveAliases({ '@': root })
    expect(await resolveDts('@/foo', path.resolve(root, 'App.vue'))).toBe(
      path.resolve(root, 'foo.ts'),
    )
    expect(await resolveDts('@/typed.js', path.resolve(root, 'App.vue'))).toBe(
      path.resolve(root, 'typed.d.ts'),
    )
    expect(await resolveDts('@/sfc.vue', path.resolve(root, 'App.vue'))).toBe(
      path.resolve(root, 'sfc.vue'),
    )
    expect(
      await resolveDts('@/untyped.js', path.resolve(root, 'App.vue')),
    ).toBeUndefined()
    // `@` alias must not shadow scoped package names like `@vue/shared`
    expect(
      await resolveDts('@missing-scope/pkg', path.resolve(root, 'App.vue')),
    ).toBeUndefined()

    setResolveAliases([
      { find: '@trailing/', replacement: `${root}/` },
      { find: /^#regex\//, replacement: `${root}/` },
      {
        find: '@custom',
        replacement: root,
        customResolver(updatedId) {
          return updatedId.replace('/virtual-foo', '/foo.ts')
        },
      },
    ])
    expect(
      await resolveDts('@trailing/component', path.resolve(root, 'App.vue')),
    ).toBe(path.resolve(root, 'component.tsx'))
    expect(await resolveDts('#regex/foo', path.resolve(root, 'index.ts'))).toBe(
      path.resolve(root, 'foo.ts'),
    )
    expect(
      await resolveDts('@custom/virtual-foo', path.resolve(root, 'App.vue')),
    ).toBe(path.resolve(root, 'foo.ts'))
  })
})
