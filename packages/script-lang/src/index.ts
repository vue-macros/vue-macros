import {
  createFilter,
  createHookFilter,
  detectVueVersion,
  hackViteHMR,
  REGEX_VUE_SFC,
  type BaseOptions,
  type MarkRequired,
} from '@vue-macros/common'
import { createUnplugin, type UnpluginInstance } from 'unplugin'
import { generatePluginName } from '#macros' with { type: 'macro' }
import { transformScriptLang } from './core/index.ts'

export interface Options extends BaseOptions {
  /**
   * @default 'ts'
   */
  defaultLang?: 'ts' | 'tsx' | 'jsx' | (string & {})
}
export type OptionsResolved = MarkRequired<Options, 'include' | 'version'>

function resolveOptions(options: Options): OptionsResolved {
  const version = options.version || detectVueVersion()
  return {
    include: [REGEX_VUE_SFC],
    version,
    ...options,
  }
}
const name = generatePluginName()

const plugin: UnpluginInstance<Options | undefined, false> = createUnplugin(
  (userOptions = {}) => {
    const options = resolveOptions(userOptions)
    const filter = createFilter(options)

    return {
      name,
      enforce: 'pre',

      transform: {
        filter: createHookFilter(options),
        handler(code, id) {
          return transformScriptLang(code, id, options)
        },
      },

      vite: {
        handleHotUpdate(ctx) {
          hackViteHMR(ctx, filter, (code, id) =>
            transformScriptLang(code, id, options),
          )
        },
      },
    }
  },
)
export default plugin
