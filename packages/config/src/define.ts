import type { Options } from './options.ts'

export function defineConfig(
  config: Omit<Options, 'plugins'>,
): Omit<Options, 'plugins'> {
  return config
}
