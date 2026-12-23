import {
  createHookFilter,
  detectVueVersion,
  FilterFileType,
  getFilterPattern,
  normalizePath,
  type BaseOptions,
  type MarkRequired,
} from '@vue-macros/common'
import {
  createUnplugin,
  type UnpluginContextMeta,
  type UnpluginInstance,
} from 'unplugin'
import { generatePluginName } from '#macros' with { type: 'macro' }
import {
  emitHelperCode,
  emitHelperId,
  HELPER_PREFIX_REGEX,
  useVmodelHelperCode,
  useVmodelHelperId,
} from './core/helper/index.ts'
import { transformDefineModels } from './core/index.ts'

export interface Options extends BaseOptions {}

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

    return {
      name,
      enforce: 'pre',
      resolveId: {
        filter: {
          id: HELPER_PREFIX_REGEX,
        },
        handler(id) {
          return id
        },
      },

      load: {
        filter: {
          id: {
            include: HELPER_PREFIX_REGEX,
          },
        },
        handler(_id) {
          const id = normalizePath(_id)
          if (id === emitHelperId) return emitHelperCode
          else if (id === useVmodelHelperId) return useVmodelHelperCode
        },
      },

      transform: {
        filter: createHookFilter(options),
        handler(code, id) {
          return transformDefineModels(code, id)
        },
      },
    }
  },
)
export default plugin
