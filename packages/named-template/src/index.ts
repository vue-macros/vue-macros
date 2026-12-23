import {
  createFilter,
  createHookFilter,
  detectVueVersion,
  REGEX_VUE_SFC,
  type BaseOptions,
  type MarkRequired,
} from '@vue-macros/common'
import { createUnplugin, type UnpluginInstance } from 'unplugin'
import { generatePluginName } from '#macros' with { type: 'macro' }
import {
  MAIN_TEMPLATE,
  QUERY_NAMED_TEMPLATE_REGEX,
  QUERY_TEMPLATE,
  QUERY_TEMPLATE_REGEX,
} from './core/constants.ts'
import { parseVueRequest, postTransform, preTransform } from './core/index.ts'

export type Options = BaseOptions
export type OptionsResolved = MarkRequired<Options, 'include' | 'version'>

function resolveOptions(options: Options): OptionsResolved {
  const version = options.version || detectVueVersion()
  return {
    include: [REGEX_VUE_SFC],
    ...options,
    version,
  }
}

export type TemplateContent = Record<
  string,
  Record<string, string> & { [MAIN_TEMPLATE]?: string }
>

const name = generatePluginName()

export const PrePlugin: UnpluginInstance<Options | undefined, false> =
  createUnplugin((userOptions = {}) => {
    const options = resolveOptions(userOptions)

    const templateContent: TemplateContent = Object.create(null)

    return {
      name: `${name}-pre`,
      enforce: 'pre',

      load: {
        filter: {
          id: {
            include: QUERY_TEMPLATE_REGEX,
          },
        },
        handler(id) {
          const { filename, query } = parseVueRequest(id) as any
          const content =
            templateContent[filename]?.[
              'mainTemplate' in query ? MAIN_TEMPLATE : query.name
            ]
          return content
        },
      },

      transform: {
        filter: createHookFilter({
          include: [
            QUERY_NAMED_TEMPLATE_REGEX,
            ...createHookFilter(options).id.include,
          ],
          exclude: options.exclude,
        }),
        handler(code, id) {
          if (QUERY_NAMED_TEMPLATE_REGEX.test(id)) {
            const { filename, query } = parseVueRequest(id)
            const { name } = query as any
            const request = `${filename}?vue&${QUERY_TEMPLATE}&name=${name}`
            return `import { createTextVNode } from 'vue'
        import { render } from ${JSON.stringify(request)}
export default {
render: (...args) => {
  const r = render(...args)
  return typeof r === 'string' ? createTextVNode(r) : r
}
}`
          } else {
            return preTransform(code, id, templateContent)
          }
        },
      },
    }
  })

export type CustomBlocks = Record<string, Record<string, string>>
export const PostPlugin: UnpluginInstance<Options | undefined, false> =
  createUnplugin((userOptions = {}) => {
    const options = resolveOptions(userOptions)
    const filter = createFilter(options)
    const customBlocks: CustomBlocks = Object.create(null)

    function transformInclude(id: string) {
      return filter(id) || id.includes(QUERY_TEMPLATE)
    }

    return {
      name: `${name}-post`,
      enforce: 'post',

      transformInclude,
      transform(code, id) {
        return postTransform(code, id, customBlocks)
      },

      rollup: {
        transform: {
          order: 'post',
          handler(code, id) {
            if (!transformInclude(id)) return
            return postTransform(code, id, customBlocks)
          },
        },
      },
    }
  })

const plugin: UnpluginInstance<Options | undefined, true> = createUnplugin(
  (userOptions = {}, meta) => {
    return [PrePlugin.raw(userOptions, meta), PostPlugin.raw(userOptions, meta)]
  },
)

export default plugin
