import type { FilterOptions } from './unplugin.ts'

export interface BaseOptions extends FilterOptions {
  version?: number
  isProduction?: boolean
}
