/* eslint-disable node/prefer-global/process */

function getCreateRequire() {
  try {
    // unenv has implemented `getBuiltinModule` but has yet to support `module.createRequire`
    return globalThis.process?.getBuiltinModule?.('node:module')?.createRequire
  } catch {}
}

export function detectVueVersion(root?: string, defaultVersion = 3.5): number {
  const createRequire = getCreateRequire()
  // cannot detect version
  if (!createRequire) {
    console.warn(`Cannot detect Vue version. Default to Vue ${defaultVersion}`)
    return defaultVersion
  }

  const { resolve } = process.getBuiltinModule('node:path')
  const { statSync } = process.getBuiltinModule('node:fs')

  root = resolve(root || process.cwd())

  let isFile = false
  try {
    isFile = statSync(root).isFile()
  } catch {}

  try {
    // `createRequire` resolves from the directory of the given file
    const require = createRequire(isFile ? root : resolve(root, '_index.js'))
    return Number.parseFloat(require('vue/package.json').version)
  } catch {
    return defaultVersion
  }
}
