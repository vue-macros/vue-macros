import { createUnplugin, type UnpluginInstance } from 'unplugin'
import { plugin, type Options, type OptionsResolved } from './core/plugin.ts'

export type { Options, OptionsResolved }

const unplugin: UnpluginInstance<Options | undefined, false> =
  createUnplugin(plugin)
export default unplugin
