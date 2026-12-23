import { resolveLiteral } from '@vue-macros/common'
import { Result } from 'better-result'
import {
  TransformError,
  type ErrorUnknownNode,
  type ResultAsync,
} from '../error.ts'
import { isTSLiteral } from './literal.ts'
import { isTSNamespace, type TSNamespace } from './namespace.ts'
import {
  resolveTSReferencedType,
  type TSResolvedType,
} from './resolve-reference.ts'
import {
  resolveMaybeTSUnion,
  resolveTSLiteralType,
  resolveTypeElements,
} from './resolve.ts'
import type {
  Node,
  TSCallSignatureDeclaration,
  TSConstructSignatureDeclaration,
  TSFunctionType,
  TSInterfaceBody,
  TSInterfaceDeclaration,
  TSIntersectionType,
  TSMappedType,
  TSMethodSignature,
  TSPropertySignature,
  TSType,
  TSTypeLiteral,
} from '@babel/types'

export interface TSProperties {
  callSignatures: Array<
    TSResolvedType<TSCallSignatureDeclaration | TSFunctionType>
  >
  constructSignatures: Array<TSResolvedType<TSConstructSignatureDeclaration>>
  methods: Record<string | number, Array<TSResolvedType<TSMethodSignature>>>
  properties: Record<
    string | number,
    {
      value: TSResolvedType<TSType> | null
      optional: boolean
      signature: TSResolvedType<TSPropertySignature | TSMappedType>
    }
  >
}

export function mergeTSProperties(
  a: TSProperties,
  b: TSProperties,
): TSProperties {
  return {
    callSignatures: [...a.callSignatures, ...b.callSignatures],
    constructSignatures: [...a.constructSignatures, ...b.constructSignatures],
    methods: { ...a.methods, ...b.methods },
    properties: { ...a.properties, ...b.properties },
  }
}

export function checkForTSProperties(
  node?: Node,
): node is
  | TSInterfaceDeclaration
  | TSInterfaceBody
  | TSTypeLiteral
  | TSIntersectionType
  | TSMappedType
  | TSFunctionType {
  return (
    !!node &&
    [
      'TSInterfaceDeclaration',
      'TSInterfaceBody',
      'TSTypeLiteral',
      'TSIntersectionType',
      'TSMappedType',
      'TSFunctionType',
    ].includes(node.type)
  )
}

/**
 * get properties of `interface` or `type` declaration
 *
 * @limitation don't support index signature
 */
export function resolveTSProperties({
  type,
  scope,
}: TSResolvedType<
  | TSInterfaceDeclaration
  | TSInterfaceBody
  | TSTypeLiteral
  | TSIntersectionType
  | TSMappedType
  | TSFunctionType
>): ResultAsync<TSProperties, TransformError<ErrorUnknownNode>> {
  return Result.gen(async function* () {
    switch (type.type) {
      case 'TSInterfaceBody':
        return Result.ok(resolveTypeElements(scope, type.body))
      case 'TSTypeLiteral':
        return Result.ok(resolveTypeElements(scope, type.members))
      case 'TSInterfaceDeclaration': {
        let properties = resolveTypeElements(scope, type.body.body)
        if (type.extends) {
          const resolvedExtends = (yield* Result.await(
            Result.allAsync(
              type.extends.map((node) =>
                node.expression.type === 'Identifier'
                  ? resolveTSReferencedType({ scope, type: node.expression })
                  : Promise.resolve(Result.ok(undefined)),
              ),
            ),
          )).filter(filterValidExtends)

          if (resolvedExtends.length > 0) {
            const ext = (yield* Result.await(
              Result.allAsync(
                resolvedExtends.map((resolved) =>
                  resolveTSProperties(resolved),
                ),
              ),
            )).reduceRight((acc, curr) => mergeTSProperties(acc, curr))
            properties = mergeTSProperties(ext, properties)
          }
        }
        return Result.ok(properties)
      }
      case 'TSIntersectionType': {
        let properties: TSProperties = {
          callSignatures: [],
          constructSignatures: [],
          methods: Object.create(null),
          properties: Object.create(null),
        }
        for (const subType of type.types) {
          const resolved = yield* Result.await(
            resolveTSReferencedType({
              scope,
              type: subType,
            }),
          )
          if (!filterValidExtends(resolved)) continue
          properties = mergeTSProperties(
            properties,
            yield* Result.await(resolveTSProperties(resolved)),
          )
        }
        return Result.ok(properties)
      }
      case 'TSMappedType': {
        const properties: TSProperties = {
          callSignatures: [],
          constructSignatures: [],
          methods: Object.create(null),
          properties: Object.create(null),
        }
        if (!type.constraint) return Result.ok(properties)

        const constraint = yield* Result.await(
          resolveTSReferencedType({
            type: type.constraint,
            scope,
          }),
        )
        if (!constraint || isTSNamespace(constraint))
          return Result.ok(properties)

        const types = resolveMaybeTSUnion(constraint.type)
        for (const subType of types) {
          if (!isTSLiteral(subType)) continue

          const literal = yield* Result.await(
            resolveTSLiteralType({
              type: subType,
              scope: constraint.scope,
            }),
          )
          if (!literal) continue

          const keys = resolveMaybeTSUnion(literal).map((literal) =>
            String(resolveLiteral(literal)),
          )
          for (const key of keys) {
            properties.properties[String(key)] = {
              value: type.typeAnnotation
                ? { scope, type: type.typeAnnotation }
                : null,
              optional: type.optional === '+' || type.optional === true,
              signature: { type, scope },
            }
          }
        }

        return Result.ok(properties)
      }
      case 'TSFunctionType': {
        const properties: TSProperties = {
          callSignatures: [{ type, scope }],
          constructSignatures: [],
          methods: Object.create(null),
          properties: Object.create(null),
        }
        return Result.ok(properties)
      }
      default:
        return Result.err(
          // @ts-expect-error type is never
          new TransformError(`Unknown node: ${type?.type as string}`),
        )
    }
  })

  function filterValidExtends(
    node: TSResolvedType | TSNamespace | void,
  ): node is TSResolvedType<
    TSInterfaceDeclaration | TSTypeLiteral | TSIntersectionType
  > {
    return !isTSNamespace(node) && checkForTSProperties(node?.type)
  }
}

export function getTSPropertiesKeys(properties: TSProperties): string[] {
  return [
    ...new Set([
      ...Object.keys(properties.properties),
      ...Object.keys(properties.methods),
    ]),
  ]
}
