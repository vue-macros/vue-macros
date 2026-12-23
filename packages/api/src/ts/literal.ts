import type { Node, TSLiteralType, TSTemplateLiteralType } from '@babel/types'

export function isTSLiteral(
  node: Node,
): node is TSLiteralType | TSTemplateLiteralType {
  return node.type === 'TSLiteralType' || node.type === 'TSTemplateLiteralType'
}
