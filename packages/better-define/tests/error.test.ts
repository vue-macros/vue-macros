import { expect, test } from 'vitest'
import { transformBetterDefine } from '../src/core/index.ts'

test('syntax errors are thrown with their location', async () => {
  await expect(
    transformBetterDefine(
      '<script setup lang="ts">\nconst a = = 1\n</script>',
      'foo.vue',
    ),
  ).rejects.toMatchObject({
    name: 'SyntaxError',
    loc: { line: 2, column: 10 },
  })
})

test('unresolvable types are returned as errors', async () => {
  const result = await transformBetterDefine(
    '<script setup lang="ts">\ndefineProps<Foo>()\n</script>',
    'foo.vue',
  )
  expect(result.isErr() && result.error.message).toBe(
    'Cannot resolve TS type: Foo',
  )
})
