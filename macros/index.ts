import path from 'node:path'
import { defineMacro } from 'unplugin-macros'

export * from './repo.ts'

const root = path.resolve(import.meta.dirname, '..')

function getPkgName(filePath: string) {
  const relative = path.relative(root, filePath)
  const [, pkgName] = relative.split(path.sep)
  return pkgName
}

export const generatePluginName: () => string = defineMacro(function () {
  const pkgName = getPkgName(this.id)
  return `unplugin-vue-${pkgName}`
})
