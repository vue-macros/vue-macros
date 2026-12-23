import { build } from 'vite'
import { describe, expect, test } from 'vitest'
import { createHookFilter, type FilterOptions } from '../src/index.ts'

async function getTransformed(options: FilterOptions, ids: string[]) {
  const transformed: string[] = []
  await build({
    logLevel: 'silent',
    configFile: false,
    build: { write: false, rollupOptions: { input: 'entry' } },
    plugins: [
      {
        name: 'virtual',
        enforce: 'pre',
        resolveId: (id) => (id === 'entry' || ids.includes(id) ? id : null),
        load(id) {
          if (id === 'entry')
            return ids.map((id) => `import ${JSON.stringify(id)}`).join('\n')
          if (ids.includes(id)) return 'globalThis.foo'
        },
      },
      {
        name: 'test',
        transform: {
          filter: createHookFilter(options),
          handler(code, id) {
            transformed.push(id)
          },
        },
      },
    ],
  })
  return transformed.toSorted()
}

describe('createHookFilter', () => {
  test('include and exclude', async () => {
    expect(
      await getTransformed({ include: [/\.js$/], exclude: /b/ }, [
        '/a.js',
        '/b.js',
        '/c.txt.js?raw',
      ]),
    ).toEqual(['/a.js'])
  })

  test('skip virtual modules', async () => {
    expect(
      await getTransformed({ include: /\.js$/ }, ['/a.js', '\0virtual.js']),
    ).toEqual(['/a.js'])
  })
})
