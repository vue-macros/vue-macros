import {
  createFilter,
  createHookFilter,
  detectVueVersion,
  FilterFileType,
  getFilterPattern,
  hackViteHMR,
  type BaseOptions,
  type MarkRequired,
} from '@vue-macros/common'
import {
  createUnplugin,
  type UnpluginContextMeta,
  type UnpluginInstance,
} from 'unplugin'
import { generatePluginName } from '#macros' with { type: 'macro' }
import { transformDefinePropsRefs } from './core/index.ts'

export { transformDefinePropsRefs } from './core/index.ts'

export type Options = BaseOptions
export type OptionsResolved = MarkRequired<Options, 'include' | 'version'>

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
    ...options,
    version,
  }
}

const name = generatePluginName()

const plugin: UnpluginInstance<Options | undefined, false> = createUnplugin(
  (userOptions = {}, { framework }) => {
    const options = resolveOptions(userOptions, framework)
    const filter = createFilter(options)

    return {
      name,
      enforce: 'pre',
      transform: {
        filter: createHookFilter(options),
        handler: transformDefinePropsRefs,
      },
      vite: {
        handleHotUpdate(ctx) {
          hackViteHMR(ctx, filter, transformDefinePropsRefs)
        },
      },
    }
  },
)
export default plugin
