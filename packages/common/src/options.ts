import type { FilterOptions } from './unplugin.ts'

export interface BaseOptions extends FilterOptions {
  /**
   * Vue version, e.g. `'3.5'`.
   *
   * Prefer a string, the number `3.10` is the same as `3.1`.
   */
  version?: string | number
  isProduction?: boolean
}
