import path from 'node:path'
import { REGEX_VUE_SFC } from '@vue-macros/common'
import { tsFileCache } from './scope.ts'
import type { ResolverFactory } from 'oxc-resolver'
import type { Alias, AliasOptions, ModuleNode, Plugin } from 'vite'

const REGEX_TS_FILE = /\.[cm]?tsx?$/

let typesResolver: ResolverFactory
let resolveAliases: Alias[] = []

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

export function setResolveAliases(aliases?: AliasOptions): void {
  resolveCache.clear()
  if (!aliases) {
    resolveAliases = []
    return
  }
  if (Array.isArray(aliases)) {
    resolveAliases = [...aliases]
    return
  }
  resolveAliases = Object.entries(aliases as Record<string, string>).map(
    ([find, replacement]) => ({ find, replacement }),
  )
}

function matchesAlias(pattern: string | RegExp, source: string): boolean {
  if (pattern instanceof RegExp) {
    return pattern.test(source)
  }
  if (source.length < pattern.length) {
    return false
  }
  if (source === pattern) {
    return true
  }
  return (
    source.startsWith(pattern) &&
    (pattern.endsWith('/') || source[pattern.length] === '/')
  )
}

async function applyResolveAliases(
  id: string,
  importer: string,
): Promise<string> {
  const matched = resolveAliases.find((entry) => matchesAlias(entry.find, id))
  if (!matched) return id

  let updatedId: string
  if (matched.find instanceof RegExp) {
    updatedId = id.replace(matched.find, matched.replacement)
  } else {
    const suffix = id.slice(matched.find.length)
    const base =
      suffix.startsWith('/') && /[\\/]$/.test(matched.replacement)
        ? matched.replacement.slice(0, -1)
        : matched.replacement
    updatedId = base + suffix
  }
  updatedId = updatedId.replaceAll('\\', '/')

  const customResolver =
    typeof matched.customResolver === 'function'
      ? matched.customResolver
      : matched.customResolver?.resolveId
  if (customResolver) {
    const customResolved = await Reflect.apply(customResolver, undefined, [
      updatedId,
      importer,
      { isEntry: false, custom: {} },
    ])
    if (typeof customResolved === 'string') {
      return customResolved.replaceAll('\\', '/')
    }
    if (customResolved && typeof customResolved === 'object') {
      return customResolved.id.replaceAll('\\', '/')
    }
  }

  return updatedId
}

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

async function resolveWithTypesResolver(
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

function toResolverSpecifier(target: string, importer: string): string {
  if (!path.isAbsolute(target)) return target
  const rel = path
    .relative(path.dirname(importer), target)
    .replaceAll('\\', '/')
  if (!rel) return './'
  if (path.isAbsolute(rel)) return target
  return rel.startsWith('.') ? rel : `./${rel}`
}

async function resolveDtsPath(
  id: string,
  importer: string,
): Promise<string | undefined> {
  const aliasedId = await applyResolveAliases(id, importer)
  if (aliasedId !== id) {
    const specifier = toResolverSpecifier(aliasedId, importer)
    const aliasedResolved = await resolveWithTypesResolver(specifier, importer)
    if (aliasedResolved) return aliasedResolved
  }

  return resolveWithTypesResolver(id, importer)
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
