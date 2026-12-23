import {
  createStringLiteral,
  createTSUnionType,
  resolveLiteral,
  resolveObjectKey,
} from '@vue-macros/common'
import { Result } from 'better-result'
import { isTSLiteral } from './literal.ts'
import { isTSNamespace } from './namespace.ts'
import {
  checkForTSProperties,
  getTSPropertiesKeys,
  resolveTSProperties,
  type TSProperties,
} from './property.ts'
import {
  isSupportedForTSReferencedType,
  resolveTSReferencedType,
  type TSResolvedType,
} from './resolve-reference.ts'
import type { ErrorUnknownNode, ResultAsync, TransformError } from '../error.ts'
import type { TSScope } from './scope.ts'
import type {
  BigIntLiteral,
  BooleanLiteral,
  Expression,
  Node,
  NumericLiteral,
  StringLiteral,
  TemplateElement,
  TemplateLiteral,
  TSFunctionType,
  TSIndexedAccessType,
  TSLiteralType,
  TSMethodSignature,
  TSPropertySignature,
  TSTemplateLiteralType,
  TSType,
  TSTypeElement,
  TSTypeOperator,
  TSUnionType,
} from '@babel/types'

export async function resolveTSTemplateLiteral({
  type,
  scope,
}: TSResolvedType<TemplateLiteral | TSTemplateLiteralType>): ResultAsync<
  StringLiteral[],
  TransformError<ErrorUnknownNode>
> {
  const expressions =
    type.type === 'TSTemplateLiteralType' ? type.types : type.expressions
  const result = await resolveKeys('', type.quasis, expressions)
  return result.map((keys) => keys.map((k) => createStringLiteral(k)))

  function resolveKeys(
    prefix: string,
    quasis: TemplateElement[],
    expressions: Array<Expression | TSType>,
  ): ResultAsync<string[], TransformError<ErrorUnknownNode>> {
    return Result.gen(async function* () {
      if (expressions.length === 0) {
        return Result.ok([prefix + (quasis[0]?.value.cooked ?? '')])
      }

      const [expr, ...restExpr] = expressions
      const [quasi, ...restQuasis] = quasis
      const subTypes = resolveMaybeTSUnion(expr)

      const keys: string[] = []
      for (const type of subTypes) {
        if (!isSupportedForTSReferencedType(type)) continue

        const resolved = yield* Result.await(
          resolveTSReferencedType({
            type,
            scope,
          }),
        )
        if (!resolved || isTSNamespace(resolved)) continue

        const types = resolveMaybeTSUnion(resolved.type)
        for (const type of types) {
          if (!isTSLiteral(type)) continue

          const literal = yield* Result.await(
            resolveTSLiteralType({ type, scope }),
          )
          if (!literal) continue

          const subKeys = resolveMaybeTSUnion(literal).map((literal) =>
            String(resolveLiteral(literal)),
          )
          for (const key of subKeys) {
            const newPrefix = prefix + quasi.value.cooked + String(key)
            keys.push(
              ...(yield* Result.await(
                resolveKeys(newPrefix, restQuasis, restExpr),
              )),
            )
          }
        }
      }
      return Result.ok(keys)
    })
  }
}

export async function resolveTSLiteralType({
  type,
  scope,
}: TSResolvedType<TSLiteralType | TSTemplateLiteralType>): ResultAsync<
  | StringLiteral[]
  | NumericLiteral
  | StringLiteral
  | BooleanLiteral
  | BigIntLiteral
  | undefined,
  TransformError<ErrorUnknownNode>
> {
  if (type.type === 'TSTemplateLiteralType') {
    return await resolveTSTemplateLiteral({ type, scope })
  }
  if (type.literal.type === 'UnaryExpression') return Result.ok(undefined)
  if (type.literal.type === 'TemplateLiteral') {
    return await resolveTSTemplateLiteral({ type: type.literal, scope })
  }
  return Result.ok(type.literal)
}

/**
 * @limitation don't support index signature
 */
export function resolveTypeElements(
  scope: TSScope,
  elements: Array<TSTypeElement>,
): TSProperties {
  const properties: TSProperties = {
    callSignatures: [],
    constructSignatures: [],
    methods: Object.create(null),
    properties: Object.create(null),
  }

  const tryGetKey = (element: TSMethodSignature | TSPropertySignature) => {
    try {
      return resolveObjectKey(element)
    } catch {}
  }

  for (const element of elements) {
    switch (element.type) {
      case 'TSCallSignatureDeclaration':
        properties.callSignatures.push({ scope, type: element })
        break
      case 'TSConstructSignatureDeclaration':
        properties.constructSignatures.push({ scope, type: element })
        break
      case 'TSMethodSignature': {
        const key = tryGetKey(element)
        if (!key) continue

        // cannot overwrite if already exists
        if (properties.properties[key]) continue

        if (!properties.methods[key]) properties.methods[key] = []
        if (element.returnType) {
          properties.methods[key].push({ scope, type: element })
        }
        break
      }
      case 'TSPropertySignature': {
        const key = tryGetKey(element)
        if (!key) continue

        if (!properties.properties[key] && !properties.methods[key]) {
          // cannot be override
          const type = element.typeAnnotation?.typeAnnotation
          properties.properties[key] = {
            value: type ? { type, scope } : null,
            optional: !!element.optional,
            signature: { type: element, scope },
          }
        }
        break
      }
      case 'TSIndexSignature':
        // TODO: unsupported
        break
    }
  }

  return properties
}

export function resolveTSIndexedAccessType(
  { scope, type }: TSResolvedType<TSIndexedAccessType>,
  stacks: TSResolvedType<any>[] = [],
): ResultAsync<
  { type: TSUnionType; scope: TSScope } | void,
  TransformError<ErrorUnknownNode>
> {
  return Result.gen(async function* () {
    const object = yield* Result.await(
      resolveTSReferencedType({ type: type.objectType, scope }, stacks),
    )
    if (!object || isTSNamespace(object)) return Result.ok()

    const objectType = object.type
    if (type.indexType.type === 'TSNumberKeyword') {
      let types: TSType[]

      if (objectType.type === 'TSArrayType') {
        types = [objectType.elementType]
      } else if (objectType.type === 'TSTupleType') {
        types = objectType.elementTypes.map((t) =>
          t.type === 'TSNamedTupleMember' ? t.elementType : t,
        )
      } else if (
        objectType.type === 'TSTypeReference' &&
        objectType.typeName.type === 'Identifier' &&
        objectType.typeName.name === 'Array' &&
        objectType.typeArguments
      ) {
        types = objectType.typeArguments.params
      } else {
        return Result.ok()
      }

      return Result.ok({ type: createTSUnionType(types), scope })
    } else if (
      objectType.type !== 'TSInterfaceDeclaration' &&
      objectType.type !== 'TSTypeLiteral' &&
      objectType.type !== 'TSIntersectionType' &&
      objectType.type !== 'TSMappedType' &&
      objectType.type !== 'TSFunctionType'
    )
      return Result.ok()

    const properties = yield* Result.await(
      resolveTSProperties({
        type: objectType,
        scope: object.scope,
      }),
    )

    const indexTypes = resolveMaybeTSUnion(type.indexType)
    const indexes: TSType[] = []
    let optional = false

    for (const index of indexTypes) {
      let keys: string[]

      if (isTSLiteral(index)) {
        const literal = yield* Result.await(
          resolveTSLiteralType({
            type: index,
            scope: object.scope,
          }),
        )
        if (!literal) continue
        keys = resolveMaybeTSUnion(literal).map((literal) =>
          String(resolveLiteral(literal)),
        )
      } else if (index.type === 'TSTypeOperator') {
        const keysStrings = yield* Result.await(
          resolveTSTypeOperator({
            type: index,
            scope: object.scope,
          }),
        )
        if (!keysStrings) continue
        keys = resolveMaybeTSUnion(keysStrings).map((literal) =>
          String(resolveLiteral(literal)),
        )
      } else continue

      for (const key of keys) {
        const property = properties.properties[key]
        if (property) {
          optional ||= property.optional
          const propertyType = properties.properties[key].value
          if (propertyType) indexes.push(propertyType.type)
        }

        const methods = properties.methods[key]
        if (methods) {
          optional ||= methods.some((m) => !!m.type.optional)
          indexes.push(
            ...methods.map(({ type }): TSFunctionType => ({
              ...type,
              type: 'TSFunctionType',
            })),
          )
        }
      }
    }

    if (indexes.length === 0) return Result.ok()
    if (optional) indexes.push({ type: 'TSUndefinedKeyword' })

    return Result.ok({ type: createTSUnionType(indexes), scope })
  })
}

export function resolveTSTypeOperator(
  { scope, type }: TSResolvedType<TSTypeOperator>,
  stacks: TSResolvedType<any>[] = [],
): ResultAsync<StringLiteral[] | void, TransformError<ErrorUnknownNode>> {
  return Result.gen(async function* () {
    if (type.operator !== 'keyof') return Result.ok()

    const resolved = yield* Result.await(
      resolveTSReferencedType(
        {
          type: type.typeAnnotation,
          scope,
        },
        stacks,
      ),
    )
    if (!resolved || isTSNamespace(resolved)) return Result.ok()
    const { type: resolvedType, scope: resolvedScope } = resolved
    if (!checkForTSProperties(resolvedType)) return Result.ok()

    const properties = yield* Result.await(
      resolveTSProperties({
        type: resolvedType,
        scope: resolvedScope,
      }),
    )

    return Result.ok(
      getTSPropertiesKeys(properties).map((k) => createStringLiteral(k)),
    )
  })
}

export function resolveMaybeTSUnion<T extends Node>(node: T | T[]): T[]
export function resolveMaybeTSUnion<T extends Node>(node: T): (T | TSType)[]
export function resolveMaybeTSUnion<T extends Node>(
  node: T | T[],
): (T | TSType)[] {
  if (Array.isArray(node)) return node
  if (node.type === 'TSUnionType')
    return node.types.flatMap((t) => resolveMaybeTSUnion(t))
  return [node]
}
