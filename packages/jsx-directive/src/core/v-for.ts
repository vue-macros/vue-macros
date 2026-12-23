import {
  HELPER_PREFIX,
  importHelperFn,
  type MagicStringAST,
} from '@vue-macros/common'
import type { OptionsResolved } from '../index.ts'
import type { JsxDirective } from './index.ts'
import type { Node } from '@babel/types'

export function resolveVFor(
  attribute: JsxDirective['attribute'],
  s: MagicStringAST,
  { lib }: OptionsResolved,
  vMemoAttribute?: JsxDirective['attribute'],
): (string | Node)[] {
  if (attribute.value) {
    let item, index, objectIndex, list
    if (
      attribute.value.type === 'JSXExpressionContainer' &&
      attribute.value.expression.type === 'BinaryExpression'
    ) {
      if (attribute.value.expression.left.type === 'SequenceExpression') {
        const expressions = attribute.value.expression.left.expressions
        item = expressions[0] || ''
        index = expressions[1] || ''
        objectIndex = expressions[2] || ''
      } else {
        item = attribute.value.expression.left
      }

      list = attribute.value.expression.right
    }

    if (item && list) {
      if (vMemoAttribute) {
        index ??= `${HELPER_PREFIX}index`
      }

      const renderList = importHelperFn(
        s,
        0,
        'renderList',
        undefined,
        lib.startsWith('vue') ? 'vue' : '@vue-macros/jsx-directive/helpers',
      )
      const params = [item, index, objectIndex].flatMap((param, index) =>
        param ? (index ? [', ', param] : param) : [],
      )
      return [renderList, '(', list, ', (', ...params, ') => ']
    }
  }

  return []
}

export function transformVFor(
  nodes: JsxDirective[],
  s: MagicStringAST,
  options: OptionsResolved,
): void {
  if (nodes.length === 0) return

  nodes.forEach(({ node, attribute, parent, vIfAttribute, vMemoAttribute }) => {
    const hasScope = ['JSXElement', 'JSXFragment'].includes(
      String(parent?.type),
    )
    s.replaceRange(
      node.start!,
      node.start!,
      hasScope ? (vIfAttribute ? '' : '{') : '<>{',
      ...resolveVFor(attribute, s, options, vMemoAttribute),
    )
    s.prependLeft(
      node.end!,
      `)${hasScope ? (vIfAttribute ? '' : '}') : '}</>'}`,
    )

    s.replaceRange(attribute.start! - 1, attribute.end!)

    const isTemplate =
      node.type === 'JSXElement' &&
      node.openingElement.name.type === 'JSXIdentifier' &&
      node.openingElement.name.name === 'template'
    if (isTemplate && node.closingElement) {
      /**
       * https://github.com/vuejs/babel-plugin-jsx/blob/a72bc11ed8f2047a3a0edccdbf374c8e0eeaa69f/packages/babel-plugin-jsx/src/utils.ts#L37
       *
       * Because the __MACROS_Fragment tag is a component in vue-jsx, the children will be treated as a slot,
       * so we need to replace it with _Fragment9.
       */
      const fragment =
        node.openingElement.attributes.length > 1
          ? importHelperFn(s, 0, 'Fragment', '_Fragment9', options.lib, '')
          : ''
      s.overwriteNode(node.openingElement.name, fragment)
      s.overwriteNode(node.closingElement.name, fragment)
    }
  })
}
