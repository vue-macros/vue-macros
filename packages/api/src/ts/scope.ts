import { readFile } from 'node:fs/promises'
import {
  babelParse,
  getLang,
  parseSFC,
  REGEX_SUPPORTED_EXT,
  REGEX_VUE_SFC,
} from '@vue-macros/common'
import type { TSNamespace } from './namespace.ts'
import type { Statement, TSModuleBlock } from '@babel/types'

export interface TSScopeBase {
  exports?: TSNamespace
  declarations?: TSNamespace
}

export interface TSFile extends TSScopeBase {
  kind: 'file'
  filePath: string
  content: string
  /** could be undefined if it's a JSON file */
  ast: Statement[] | undefined
}

export interface TSModule extends TSScopeBase {
  kind: 'module'
  ast: TSModuleBlock
  scope: TSScope
}

export type TSScope = TSFile | TSModule

export function getFileCodeAndLang(
  code: string,
  id: string,
): { code: string; lang: string } {
  if (!REGEX_VUE_SFC.test(id)) {
    return {
      code,
      lang: getLang(id),
    }
  }

  const sfc = parseSFC(code, id)
  const scriptCode = sfc.script?.content ?? ''
  return {
    code: sfc.scriptSetup
      ? `${scriptCode}\n;\n${sfc.scriptSetup.content}`
      : scriptCode,
    lang: sfc.lang ?? 'js',
  }
}

export const tsFileCache: Record<string, TSFile> = Object.create(null)
export async function getTSFile(filePath: string): Promise<TSFile> {
  if (tsFileCache[filePath]) return tsFileCache[filePath]
  const content = await readFile(filePath, 'utf8')
  const { code, lang } = getFileCodeAndLang(content, filePath)

  return (tsFileCache[filePath] = {
    kind: 'file',
    filePath,
    content,
    ast: REGEX_SUPPORTED_EXT.test(filePath)
      ? babelParse(code, lang, { cache: true }).body
      : undefined,
  })
}

interface ResolvedTSScope {
  isFile: boolean
  file: TSFile
  body: Statement[] | undefined
  exports?: TSNamespace
  declarations?: TSNamespace
}
export function resolveTSScope(scope: TSScope): ResolvedTSScope {
  const isFile = scope.kind === 'file'

  let parentScope: ResolvedTSScope | undefined
  if (!isFile) parentScope = resolveTSScope(scope.scope)

  const file = isFile ? scope : parentScope!.file
  const body = isFile ? scope.ast : scope.ast.body
  const exports = scope.exports
  const declarations: TSNamespace | undefined = isFile
    ? scope.declarations
    : { ...resolveTSScope(scope.scope).declarations!, ...scope.declarations }

  return {
    isFile,
    file,
    body,
    declarations,
    exports,
  }
}
