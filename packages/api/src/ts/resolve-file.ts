import path from 'node:path'
import { REGEX_VUE_SFC } from '@vue-macros/common'
import { tsFileCache } from './scope.ts'
import type { ResolverFactory } from 'oxc-resolver'
import type { ModuleNode, Plugin } from 'vite'

const REGEX_TS_FILE = /\.[cm]?tsx?$/

let typesResolver: ResolverFactory

const referencedFiles = new Map<string /* file */, Set<string /* importer */>>()

function collectReferencedFile(importer: string, file: string) {
  if (!importer) return
  if (referencedFiles.has(file)) {
    referencedFiles.get(file)!.add(importer)
  } else {
    referencedFiles.set(file, new Set([importer]))
  }
}

const resolveCache = new Map<
  string /* importer */,
  Map<string /* id */, string /* result */>
>()

export async function resolveDts(
  id: string,
  importer: string,
): Promise<string | undefined> {
  const cached = resolveCache.get(importer)?.get(id)
  if (cached) return cached

  const resolved = await resolveDtsPath(id, importer)
  if (!resolved) return

  collectReferencedFile(importer, resolved)
  if (resolveCache.has(importer)) {
    resolveCache.get(importer)!.set(id, resolved)
  } else {
    resolveCache.set(importer, new Map([[id, resolved]]))
  }
  return resolved
}

async function resolveDtsPath(
  id: string,
  importer: string,
): Promise<string | undefined> {
  if (!typesResolver) {
    const { ResolverFactory } = await import('oxc-resolver')
    typesResolver = new ResolverFactory({
      // Without `require`, dual packages resolve to their ESM types.
      conditionNames: ['types', 'typings', 'import'],
      tsconfig: 'auto',
    })
  }

  const { path: dtsPath } = await typesResolver.resolveDtsAsync(importer, id)
  // Untyped packages resolve to their JS files, which have no types to offer.
  if (dtsPath && REGEX_TS_FILE.test(dtsPath)) return path.normalize(dtsPath)

  // TypeScript's algorithm doesn't know SFCs without a declaration file.
  if (REGEX_VUE_SFC.test(id)) {
    const { path: sfcPath } = await typesResolver.resolveFileAsync(importer, id)
    if (sfcPath) return path.normalize(sfcPath)
  }
}

export const resolveDtsHMR: NonNullable<Plugin['handleHotUpdate']> = ({
  file,
  server,
  modules,
}) => {
  const cache = new Map<string, Set<ModuleNode>>()
  if (tsFileCache[file]) delete tsFileCache[file]

  const affected = getAffectedModules(file)
  return [...modules, ...affected]

  function getAffectedModules(file: string): Set<ModuleNode> {
    if (cache.has(file)) return cache.get(file)!
    if (!referencedFiles.has(file)) return new Set()

    const modules = new Set<ModuleNode>()
    cache.set(file, modules)
    for (const importer of referencedFiles.get(file)!) {
      const mods = server.moduleGraph.getModulesByFile(importer)
      if (mods) mods.forEach((m) => modules.add(m))

      getAffectedModules(importer).forEach((m) => modules.add(m))
    }
    return modules
  }
}
