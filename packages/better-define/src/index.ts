import process from 'node:process'
import { resolveDtsHMR, setResolveAliases } from '@vue-macros/api'
import {
  createHookFilter,
  detectVueVersion,
  FilterFileType,
  getFilterPattern,
  type BaseOptions,
  type MarkRequired,
} from '@vue-macros/common'
import {
  createUnplugin,
  type UnpluginContextMeta,
  type UnpluginInstance,
} from 'unplugin'
import { generatePluginName } from '#macros' with { type: 'macro' }
import { transformBetterDefine } from './core/index.ts'

export type Options = BaseOptions
export type OptionsResolved = MarkRequired<
  Options,
  'include' | 'version' | 'isProduction'
>

function resolveOptions(
  options: Options,
  framework: UnpluginContextMeta['framework'],
): OptionsResolved {
  const version = options.version || detectVueVersion()
  const include = getFilterPattern(
    [FilterFileType.VUE_SFC_WITH_SETUP, FilterFileType.SETUP_SFC],
    framework,
  )
  return {
    include,
    isProduction: process.env.NODE_ENV === 'production',
    ...options,
    version,
  }
}

const name = generatePluginName()

const plugin: UnpluginInstance<Options | undefined, false> = createUnplugin(
  (userOptions = {}, { framework }) => {
    const options = resolveOptions(userOptions, framework)

    return {
      name,
      enforce: 'pre',

      transform: {
        filter: createHookFilter(options),
        async handler(code, id) {
          const result = await transformBetterDefine(
            code,
            id,
            options.isProduction,
          )
          if (result.isOk()) return result.value

          this.warn(`${name} ${result.error}`)
          console.warn(result.error)
        },
      },
      vite: {
        configResolved(config) {
          options.isProduction ??= config.isProduction
          setResolveAliases(config.resolve.alias)
        },

        handleHotUpdate: resolveDtsHMR,
      },
    }
  },
)
export default plugin
