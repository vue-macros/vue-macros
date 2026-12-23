import path from 'node:path'
import { nativeRunner, type MacroRunner } from 'unplugin-macros'

/**
 * Resolves `#macros` to our macros. It can't be declared in `package.json#imports`,
 * whose targets aren't allowed to be outside of the package.
 */
export function macroRunner(): MacroRunner {
  const runner = nativeRunner()
  return {
    ...runner,
    resolve: (source, importer) =>
      source === '#macros'
        ? path.resolve(import.meta.dirname, 'index.ts')
        : runner.resolve(source, importer),
  }
}
