/* eslint-disable node/prefer-global/process */

export function detectVueVersion(
  root?: string,
  defaultVersion = '3.5',
): string {
  let createRequire: typeof import('node:module').createRequire | undefined
  try {
    // unenv has implemented `getBuiltinModule` but has yet to support `module.createRequire`
    createRequire =
      globalThis.process?.getBuiltinModule?.('node:module')?.createRequire
  } catch {}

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
    return require('vue/package.json').version || defaultVersion
  } catch {
    return defaultVersion
  }
}

/**
 * Compares major and minor only. Versions must not be compared as numbers,
 * since `3.10` would be lower than `3.4`.
 */
export function isVueVersionBelow(
  version: string | number,
  target: string,
): boolean {
  const [major, minor] = parseVersion(version)
  const [targetMajor, targetMinor] = parseVersion(target)
  return major === targetMajor ? minor < targetMinor : major < targetMajor
}

function parseVersion(
  version: string | number,
): [major: number, minor: number] {
  const [major, minor = 0] = String(version).split('.', 2).map(Number)
  return [major, minor]
}
