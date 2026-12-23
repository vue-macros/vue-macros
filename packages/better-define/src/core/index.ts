import {
  analyzeSFC,
  genRuntimePropDefinition,
  throwPanicCause,
  type ResultAsync,
  type TSEmits,
  type TSProps,
} from '@vue-macros/api'
import {
  DEFINE_EMITS,
  escapeKey,
  generateTransform,
  importHelperFn,
  MagicStringAST,
  parseSFC,
  type CodeTransform,
} from '@vue-macros/common'
import { Result } from 'better-result'

export function transformBetterDefine(
  code: string,
  id: string,
  isProduction = false,
): ResultAsync<CodeTransform | void> {
  return Result.gen(async function* () {
    const s = new MagicStringAST(code)
    const sfc = parseSFC(code, id)
    if (!sfc.scriptSetup) return Result.ok()

    const offset = sfc.scriptSetup.loc.start.offset
    const result = yield* Result.await(analyzeSFC(s, sfc))
    if (result.props) {
      yield* Result.await(processProps(result.props))
    }
    if (result.emits) {
      processEmits(result.emits)
    }

    return Result.ok(generateTransform(s, id))

    function processProps(props: TSProps) {
      return Result.gen(async function* () {
        const runtimeDefs = yield* Result.await(props.getRuntimeDefinitions())

        const runtimeDecls = `{\n  ${Object.entries(runtimeDefs)
          .map(([key, { type, required, default: defaultDecl }]) => {
            let defaultString = ''
            if (defaultDecl) defaultString = defaultDecl('default')

            const properties: string[] = []
            if (!isProduction) properties.push(`required: ${required}`)
            if (defaultString) properties.push(defaultString)

            return `${escapeKey(key)}: ${genRuntimePropDefinition(
              type,
              isProduction,
              properties,
            )}`
          })
          .join(',\n  ')}\n}`

        let decl = runtimeDecls
        if (props.withDefaultsAst && !props.defaults) {
          // dynamic defaults
          decl = `${importHelperFn(
            s,
            offset,
            'mergeDefaults',
          )}(${decl}, ${s.sliceNode(props.withDefaultsAst.arguments[1], {
            offset,
          })})`
          // add helper
        }
        decl = `defineProps(${decl})`

        s.overwriteNode(props.withDefaultsAst || props.definePropsAst, decl, {
          offset,
        })

        return Result.ok()
      })
    }

    function processEmits(emits: TSEmits) {
      const runtimeDecls = `[${Object.keys(emits.definitions)
        .map((name) => JSON.stringify(name))
        .join(', ')}]`
      s.overwriteNode(
        emits.defineEmitsAst,
        `${DEFINE_EMITS}(${runtimeDecls})`,
        { offset },
      )
    }
  }).catch(throwPanicCause)
}
