import { removeSpaces } from '@vue-macros/test-utils'
import { describe, expect, it } from 'vitest'
import { PROPS_VARIABLE_NAME, transformDefineProp } from '../src/core/index.ts'

describe("defineProp (Kevin's proposal)", () => {
  it('should transform simple prop', async () => {
    const result = await transformDefineProp(
      `
      <script setup lang="ts">
        const foo = defineProp('foo')
      </script>`,
      'test.vue',
    )
    const code = removeSpaces(result!.code)

    expect(code).includes(`const ${PROPS_VARIABLE_NAME} = defineProps(["foo"])`)
    expect(code).includes(`const foo = __MACROS_toRef(__props, "foo")`)
  })

  it('should transform prop with options', async () => {
    const propOptions = `{
      type: [String, Number],
      required: true,
      default: () => Math.random() > 0.5 ? 'foo' : 1
    }
    `
    const setupScript = `
    <script setup lang="ts" >
      const foo = defineProp('foo', ${propOptions})
    </script>`

    const result = await transformDefineProp(setupScript, 'test.vue')

    const code = removeSpaces(result!.code)

    expect(code).includes(`const foo = __MACROS_toRef(__props, "foo")`)

    expect(code).includes(
      `const ${PROPS_VARIABLE_NAME} = defineProps({ foo: ${removeSpaces(
        propOptions,
      )},})`,
    )
  })

  it('should be able to use defineProp multiple times', async () => {
    const result = await transformDefineProp(
      `
      <script setup lang="ts" >
        const foo = defineProp('foo')
        const bar = defineProp('bar')
      </script>`,
      'test.vue',
    )
    const code = removeSpaces(result!.code)

    expect(code).includes(`const foo = __MACROS_toRef(__props, "foo")`)
    expect(code).includes(`const bar = __MACROS_toRef(__props, "bar")`)
    expect(code).includes(
      `const ${PROPS_VARIABLE_NAME} = defineProps(["foo", "bar"])`,
    )
  })

  it('should throw an error when defineProps', async () => {
    await expect(
      transformDefineProp(
        `
      <script setup lang="ts">
      defineProps<T>()
      const foo = defineProp('foo')
      </script>`,
        'test.vue',
      ),
    ).rejects.toThrowError(
      'defineProp cannot be used with defineProps<T>() in the same component.',
    )
  })
})
