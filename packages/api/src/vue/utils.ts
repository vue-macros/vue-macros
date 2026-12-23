import { isLiteralType, resolveObjectKey } from '@vue-macros/common'
import { Result } from 'better-result'
import {
  isTSNamespace,
  resolveTSProperties,
  resolveTSReferencedType,
  type TSNamespace,
  type TSResolvedType,
} from '../ts/index.ts'
import type { ErrorUnknownNode, ResultAsync, TransformError } from '../error.ts'
import type {
  Node,
  ObjectExpression,
  ObjectMethod,
  ObjectProperty,
} from '@babel/types'

export const UNKNOWN_TYPE = 'Unknown'

export function inferRuntimeType(
  node: TSResolvedType | TSNamespace,
): ResultAsync<string[], TransformError<ErrorUnknownNode>> {
  return Result.gen(async function* () {
    if (isTSNamespace(node)) return Result.ok(['Object'])

    switch (node.type.type) {
      case 'TSStringKeyword':
        return Result.ok(['String'])
      case 'TSNumberKeyword':
        return Result.ok(['Number'])
      case 'TSBooleanKeyword':
        return Result.ok(['Boolean'])
      case 'TSObjectKeyword':
        return Result.ok(['Object'])
      case 'TSInterfaceDeclaration':
      case 'TSTypeLiteral': {
        // TODO (nice to have) generate runtime property validation

        const resolved = yield* Result.await(
          resolveTSProperties({
            type: node.type,
            scope: node.scope,
          }),
        )

        const types = new Set<string>()

        if (
          resolved.callSignatures.length ||
          resolved.constructSignatures.length
        ) {
          types.add('Function')
        }
        if (
          Object.keys(resolved.methods).length ||
          Object.keys(resolved.properties).length
        ) {
          types.add('Object')
        }

        return Result.ok(Array.from(types))
      }
      case 'TSFunctionType':
        return Result.ok(['Function'])
      case 'TSArrayType':
      case 'TSTupleType':
        // TODO (nice to have) generate runtime element type/length checks
        return Result.ok(['Array'])

      case 'TSLiteralType':
        switch (node.type.literal.type) {
          case 'StringLiteral':
            return Result.ok(['String'])
          case 'BooleanLiteral':
            return Result.ok(['Boolean'])
          case 'NumericLiteral':
          case 'BigIntLiteral':
            return Result.ok(['Number'])
        }
        break

      case 'TSTypeReference':
        if (node.type.typeName.type === 'Identifier') {
          switch (node.type.typeName.name) {
            case 'Array':
            case 'Function':
            case 'Object':
            case 'Set':
            case 'Map':
            case 'WeakSet':
            case 'WeakMap':
            case 'Date':
            case 'Promise':
              return Result.ok([node.type.typeName.name])
            case 'Record':
            case 'Partial':
            case 'Readonly':
            case 'Pick':
            case 'Omit':
            case 'Required':
            case 'InstanceType':
              return Result.ok(['Object'])

            case 'Extract':
              if (
                node.type.typeArguments &&
                node.type.typeArguments.params[1]
              ) {
                const t = yield* Result.await(
                  resolveTSReferencedType({
                    scope: node.scope,
                    type: node.type.typeArguments.params[1],
                  }),
                )
                if (t) return inferRuntimeType(t)
              }
              break
            case 'Exclude':
              if (
                node.type.typeArguments &&
                node.type.typeArguments.params[0]
              ) {
                const t = yield* Result.await(
                  resolveTSReferencedType({
                    scope: node.scope,
                    type: node.type.typeArguments.params[0],
                  }),
                )
                if (t) return inferRuntimeType(t)
              }
              break
          }
        }
        break

      case 'TSUnionType': {
        const types: string[] = []
        for (const subType of node.type.types) {
          const resolved = yield* Result.await(
            resolveTSReferencedType({
              scope: node.scope,
              type: subType,
            }),
          )
          types.push(
            ...(resolved && !isTSNamespace(resolved)
              ? yield* Result.await(inferRuntimeType(resolved))
              : ['null']),
          )
        }
        return Result.ok([...new Set(types)])
      }
      case 'TSIntersectionType':
        return Result.ok(['Object'])

      case 'TSSymbolKeyword':
        return Result.ok(['Symbol'])
    }

    // no runtime check
    return Result.ok([UNKNOWN_TYPE])
  })
}

export function attachNodeLoc(node: Node, newNode: Node): void {
  newNode.start = node.start
  newNode.end = node.end
}

export function genRuntimePropDefinition(
  types: string[] | undefined,
  isProduction: boolean,
  properties: string[],
): string {
  let type: string | undefined
  let skipCheck = false

  if (types) {
    const hasBoolean = types.includes('Boolean')
    const hasUnknown = types.includes(UNKNOWN_TYPE)

    if (isProduction || hasUnknown) {
      types = types.filter(
        (t) =>
          t === 'Boolean' || (hasBoolean && t === 'String') || t === 'Function',
      )

      skipCheck = !isProduction && hasUnknown && types.length > 0
    }

    if (types.length > 0) {
      type = types.length > 1 ? `[${types.join(', ')}]` : types[0]
    }
  }

  const pairs: string[] = []
  if (type) pairs.push(`type: ${type}`)
  if (skipCheck) pairs.push(`skipCheck: true`)
  pairs.push(...properties)

  return pairs.length > 0 ? `{ ${pairs.join(', ')} }` : 'null'
}

export function isStaticObjectKey(node: ObjectExpression): boolean {
  return node.properties.every((prop) => {
    if (prop.type === 'SpreadElement') {
      return (
        prop.argument.type === 'ObjectExpression' &&
        isStaticObjectKey(prop.argument)
      )
    }
    return !prop.computed || isLiteralType(prop.key)
  })
}

/**
 * @param node must be a static expression, SpreadElement is not supported
 */
export function resolveObjectExpression(
  node: ObjectExpression,
): Record<string | number, ObjectMethod | ObjectProperty> | undefined {
  const maps: Record<string | number, ObjectMethod | ObjectProperty> =
    Object.create(null)
  for (const property of node.properties) {
    if (property.type === 'SpreadElement') {
      if (property.argument.type !== 'ObjectExpression')
        // not supported
        return undefined
      Object.assign(maps, resolveObjectExpression(property.argument)!)
    } else {
      const key = resolveObjectKey(property)
      maps[key] = property
    }
  }

  return maps
}
