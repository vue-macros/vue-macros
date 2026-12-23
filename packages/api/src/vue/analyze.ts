import {
  babelParse,
  DEFINE_EMITS,
  DEFINE_PROPS,
  isCallOf,
  WITH_DEFAULTS,
  type MagicStringAST,
  type SFC,
} from '@vue-macros/common'
import { Result } from 'better-result'
import {
  TransformError,
  type Error,
  type ErrorResolveTS,
  type ErrorUnknownNode,
  type ErrorWithDefaults,
  type ResultAsync,
} from '../error.ts'
import { handleTSEmitsDefinition, type Emits } from './emits.ts'
import {
  handleTSPropsDefinition,
  type DefaultsASTRaw,
  type DefinePropsStatement,
  type Props,
} from './props.ts'
import type { TSFile } from '../ts/index.ts'
import type {
  CallExpression,
  LVal,
  Node,
  TSType,
  VoidPattern,
} from '@babel/types'

export { parseSFC } from '@vue-macros/common'
export type { SFC } from '@vue-macros/common'

export interface AnalyzeResult {
  props: Props
  emits: Emits
}

export function analyzeSFC(
  s: MagicStringAST,
  sfc: SFC,
): ResultAsync<AnalyzeResult, Error> {
  return Result.gen(async function* () {
    if (!sfc.scriptSetup)
      return Result.err(
        new TransformError('<script> is not supported, only <script setup>.'),
      )

    const { scriptSetup } = sfc

    const body = babelParse(
      scriptSetup.content,
      sfc.scriptSetup.lang || 'js',
    ).body

    const offset = scriptSetup.loc.start.offset
    const file: TSFile = {
      kind: 'file',
      filePath: sfc.filename,
      content: scriptSetup.content,
      ast: body,
    }

    let props: Props
    let emits: Emits

    for (const node of body) {
      if (node.type === 'ExpressionStatement') {
        yield* Result.await(
          processDefineProps({
            statement: node,
            defineProps: node.expression,
          }),
        )
        yield* Result.await(
          processWithDefaults({
            statement: node,
            withDefaults: node.expression,
          }),
        )
        yield* Result.await(
          processDefineEmits({
            statement: node,
            defineEmits: node.expression,
          }),
        )
      } else if (node.type === 'VariableDeclaration' && !node.declare) {
        for (const decl of node.declarations) {
          if (!decl.init) continue
          yield* Result.await(
            processDefineProps({
              statement: node,
              defineProps: decl.init,
              declId: decl.id,
            }),
          )
          yield* Result.await(
            processWithDefaults({
              statement: node,
              withDefaults: decl.init,
              declId: decl.id,
            }),
          )
          yield* Result.await(
            processDefineEmits({
              statement: node,
              defineEmits: decl.init,
              declId: decl.id,
            }),
          )
        }
      }
    }

    return Result.ok({
      props,
      emits,
    })

    function processDefineProps({
      defineProps,
      declId,
      statement,

      withDefaultsAst,
      defaultsDeclRaw,
    }: {
      defineProps: Node
      declId?: VoidPattern | LVal
      statement: DefinePropsStatement

      withDefaultsAst?: CallExpression
      defaultsDeclRaw?: DefaultsASTRaw
    }): ResultAsync<
      boolean,
      TransformError<ErrorResolveTS | ErrorUnknownNode>
    > {
      return Result.gen(async function* () {
        if (!isCallOf(defineProps, DEFINE_PROPS) || props)
          return Result.ok(false)

        const typeDeclRaw = defineProps.typeArguments?.params[0] as
          | TSType
          | undefined
        if (typeDeclRaw) {
          props = yield* Result.await(
            handleTSPropsDefinition({
              s,
              file,
              sfc,
              offset,

              definePropsAst: defineProps,
              typeDeclRaw,

              withDefaultsAst,
              defaultsDeclRaw,

              statement,
              declId,
            }),
          )
        } else {
          // TODO: runtime
          return Result.ok(false)
        }

        return Result.ok(true)
      })
    }

    async function processWithDefaults({
      withDefaults,
      declId,
      statement: stmt,
    }: {
      withDefaults: Node
      declId?: VoidPattern | LVal
      statement: DefinePropsStatement
    }): ResultAsync<
      boolean,
      TransformError<ErrorWithDefaults | ErrorResolveTS | ErrorUnknownNode>
    > {
      if (!isCallOf(withDefaults, WITH_DEFAULTS)) return Result.ok(false)

      if (!isCallOf(withDefaults.arguments[0], DEFINE_PROPS)) {
        return Result.err(
          new TransformError(
            `${WITH_DEFAULTS}: first argument must be a ${DEFINE_PROPS} call.`,
          ),
        )
      }

      return await processDefineProps({
        defineProps: withDefaults.arguments[0],
        declId,
        statement: stmt,
        withDefaultsAst: withDefaults,
        defaultsDeclRaw: withDefaults.arguments[1],
      })
    }

    function processDefineEmits({
      defineEmits,
      declId,
      statement,
    }: {
      defineEmits: Node
      declId?: VoidPattern | LVal
      statement: DefinePropsStatement
    }) {
      return Result.gen(async function* () {
        if (!isCallOf(defineEmits, DEFINE_EMITS) || emits)
          return Result.ok(false)

        const typeDeclRaw = defineEmits.typeArguments?.params[0] as
          | TSType
          | undefined
        if (typeDeclRaw) {
          emits = yield* Result.await(
            handleTSEmitsDefinition({
              s,
              file,
              sfc,
              offset,

              defineEmitsAst: defineEmits,
              typeDeclRaw,

              statement,
              declId,
            }),
          )
        } else {
          // TODO: runtime
          return Result.ok(false)
        }

        return Result.ok(true)
      })
    }
  })
}
