import type { TSFile, TSModule } from '../ts/index.ts'
import type { Node } from '@babel/types'

export enum DefinitionKind {
  /**
   * Definition is a referenced variable.
   *
   * @example defineSomething(foo)
   */
  Reference = 'Reference',
  /**
   * Definition is a `ObjectExpression`.
   *
   * @example defineSomething({ ... })
   */
  Object = 'Object',
  /**
   * Definition is TypeScript interface.
   *
   * @example defineSomething<{ ... }>()
   */
  TS = 'TS',
}

export interface ASTDefinition<T extends Node> {
  code: string
  scope: TSFile | TSModule | undefined
  ast: T
}
