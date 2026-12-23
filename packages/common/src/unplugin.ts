import {
  createFilter as createRollupFilter,
  toArray,
  type FilterPattern,
} from 'unplugin-utils'
import {
  REGEX_SETUP_SFC,
  REGEX_SRC_FILE,
  REGEX_VUE_SFC,
  REGEX_VUE_SUB,
} from './constants.ts'
import type { ResolvedOptions } from '@vitejs/plugin-vue'
import type { CodeTransform } from 'magic-string-ast'
import type { HmrContext } from 'vite'

/** webpack only */
const REGEX_VUE_SUB_SETUP = /\.vue(\.[tj]sx?)?\?vue&type=script\b.+\bsetup=true/

const REGEX_VIRTUAL_MODULE = /\0/

export interface FilterOptions {
  include?: FilterPattern
  exclude?: FilterPattern
}

export function createFilter(
  options: FilterOptions,
): (id: string | unknown) => boolean {
  return createRollupFilter(options.include, options.exclude)
}

/**
 * The hook filter equivalent of {@link createFilter}.
 *
 * Native hook filters don't skip virtual modules (`\0`) on their own.
 */
export function createHookFilter(options: FilterOptions): {
  id: { include: (string | RegExp)[]; exclude: (string | RegExp)[] }
} {
  return {
    id: {
      include: [...toArray(options.include)],
      exclude: [REGEX_VIRTUAL_MODULE, ...toArray(options.exclude)],
    },
  }
}

export interface VuePluginApi {
  options: ResolvedOptions
  version: string
}

const VUE_PLUGINS = new Set(['vite:vue', 'unplugin-vue'])

export function getVuePluginApi(
  plugins: readonly { name: string; api?: any }[] | undefined,
): VuePluginApi | null {
  const vuePlugin = (plugins || []).find((p) => VUE_PLUGINS.has(p.name))
  if (!vuePlugin)
    throw new Error(
      'Cannot find Vue plugin (@vitejs/plugin-vue or unplugin-vue). Please make sure to add it before using Vue Macros.',
    )

  const api = vuePlugin.api as VuePluginApi
  if (!api?.version) {
    throw new Error(
      'The Vue plugin is not supported (@vitejs/plugin-vue or unplugin-vue). Please make sure version > 4.3.4.',
    )
  }

  return api
}

export enum FilterFileType {
  /** Vue SFC */
  VUE_SFC,
  /** Vue SFC with `<script setup>` */
  VUE_SFC_WITH_SETUP,
  /** foo.setup.tsx */
  SETUP_SFC,
  /** Source files */
  SRC_FILE,
}

export function getFilterPattern(
  types: FilterFileType[],
  framework?: string,
): RegExp[] {
  const filter: RegExp[] = []
  const isWebpackLike = framework === 'webpack' || framework === 'rspack'
  if (types.includes(FilterFileType.VUE_SFC)) {
    filter.push(isWebpackLike ? REGEX_VUE_SUB : REGEX_VUE_SFC)
  }
  if (types.includes(FilterFileType.VUE_SFC_WITH_SETUP)) {
    filter.push(isWebpackLike ? REGEX_VUE_SUB_SETUP : REGEX_VUE_SFC)
  }
  if (types.includes(FilterFileType.SETUP_SFC)) {
    filter.push(REGEX_SETUP_SFC)
  }
  if (types.includes(FilterFileType.SRC_FILE)) {
    filter.push(REGEX_SRC_FILE)
  }
  return filter
}

export function hackViteHMR(
  ctx: HmrContext,
  filter: (id: string | unknown) => boolean,
  callback: (
    code: string,
    id: string,
  ) => CodeTransform | undefined | Promise<CodeTransform | undefined>,
): void {
  if (!filter(ctx.file)) return

  const { read } = ctx
  ctx.read = async () => {
    const code = await read()
    const result = await callback(code, ctx.file)
    return result?.code || code
  }
}
