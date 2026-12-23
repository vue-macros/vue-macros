import { resolveString } from '@vue-macros/common'
import { Result } from 'better-result'
import {
  TransformError,
  type ErrorUnknownNode,
  type ResultAsync,
} from '../error.ts'
import { isTSDeclaration } from './is.ts'
import { resolveDts } from './resolve-file.ts'
import {
  resolveTSReferencedType,
  type TSResolvedType,
} from './resolve-reference.ts'
import { getTSFile, resolveTSScope, type TSScope } from './scope.ts'

export const namespaceSymbol: unique symbol = Symbol('namespace')
export type TSNamespace = {
  [K in string]: TSResolvedType | TSNamespace | undefined
} & { [namespaceSymbol]: true }

export function isTSNamespace(val: unknown): val is TSNamespace {
  return !!val && typeof val === 'object' && namespaceSymbol in val
}

/**
 * Get exports of the TS file.
 *
 * @limitation don't support non-TS declaration (e.g. class, function...)
 */
export function resolveTSNamespace(
  scope: TSScope,
): ResultAsync<void, TransformError<ErrorUnknownNode>> {
  return Result.gen(async function* () {
    if (scope.exports) return Result.ok()

    const exports: TSNamespace = {
      [namespaceSymbol]: true,
    }
    scope.exports = exports

    const declarations: TSNamespace = {
      [namespaceSymbol]: true,
      ...scope.declarations,
    }
    scope.declarations = declarations

    const { body, file } = resolveTSScope(scope)
    for (const stmt of body || []) {
      if (
        stmt.type === 'ExportDefaultDeclaration' &&
        isTSDeclaration(stmt.declaration)
      ) {
        exports.default = yield* Result.await(
          resolveTSReferencedType({
            scope,
            type: stmt.declaration,
          }),
        )
      } else if (stmt.type === 'ExportAllDeclaration') {
        const resolved = await resolveDts(stmt.source.value, file.filePath)
        if (!resolved) continue

        const sourceScope = await getTSFile(resolved)
        yield* Result.await(resolveTSNamespace(sourceScope))

        Object.assign(exports, sourceScope.exports!)
      } else if (stmt.type === 'ExportNamedDeclaration') {
        let sourceExports: TSNamespace

        if (stmt.source) {
          const resolved = await resolveDts(stmt.source.value, file.filePath)
          if (!resolved) continue

          const scope = await getTSFile(resolved)
          yield* Result.await(resolveTSNamespace(scope))
          sourceExports = scope.exports!
        } else {
          sourceExports = declarations
        }

        for (const specifier of stmt.specifiers) {
          let exported: TSNamespace[string]
          switch (specifier.type) {
            case 'ExportDefaultSpecifier': {
              // export x from 'xxx'
              exported = sourceExports.default

              break
            }
            case 'ExportNamespaceSpecifier': {
              // export * as x from 'xxx'
              exported = sourceExports

              break
            }
            case 'ExportSpecifier': {
              // export { x } from 'xxx'
              exported = sourceExports![resolveString(specifier.local)]

              break
            }
            default: {
              return Result.err(
                new TransformError(
                  `Unknown export type: ${
                    // @ts-expect-error unknown type
                    specifier.type as string
                  }`,
                ),
              )
            }
          }

          const name =
            specifier.exported.type === 'Identifier'
              ? specifier.exported.name
              : specifier.exported.value
          exports[name] = exported
        }

        // export interface A {}
        if (isTSDeclaration(stmt.declaration)) {
          const decl = stmt.declaration

          if (decl.id?.type === 'Identifier') {
            const exportedName = decl.id.name
            declarations[exportedName] = exports[exportedName] =
              yield* Result.await(
                resolveTSReferencedType({
                  scope,
                  type: decl,
                }),
              )
          }
        }
      }

      // declarations
      else if (isTSDeclaration(stmt)) {
        if (stmt.id?.type !== 'Identifier') continue

        declarations[stmt.id.name] = yield* Result.await(
          resolveTSReferencedType({
            scope,
            type: stmt,
          }),
        )
      } else if (stmt.type === 'ImportDeclaration') {
        const resolved = await resolveDts(stmt.source.value, file.filePath)
        if (!resolved) continue

        const importScope = await getTSFile(resolved)
        yield* Result.await(resolveTSNamespace(importScope))
        const exports = importScope.exports!

        for (const specifier of stmt.specifiers) {
          const local = specifier.local.name

          let imported: TSNamespace[string]
          switch (specifier.type) {
            case 'ImportDefaultSpecifier': {
              imported = exports.default

              break
            }
            case 'ImportNamespaceSpecifier': {
              imported = exports

              break
            }
            case 'ImportSpecifier': {
              const name =
                specifier.imported.type === 'Identifier'
                  ? specifier.imported.name
                  : specifier.imported.value
              imported = exports[name]

              break
            }
            default: {
              return Result.err(
                new TransformError(
                  `Unknown import type: ${
                    // @ts-expect-error unknown type
                    specifier.type as string
                  }`,
                ),
              )
            }
          }
          declarations[local] = imported
        }
      }
    }
    return Result.ok()
  })
}
