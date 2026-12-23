import { replaceAll } from 'muggle-string'
import { removeMacroAlias, type VueMacrosPlugin } from './common.ts'

const plugin: VueMacrosPlugin<'definePropsRefs'> = (ctx, options = {}) => {
  if (!options) return []

  ctx.vueCompilerOptions.macros.defineProps.push('definePropsRefs')

  return {
    name: 'vue-macros-define-props-refs',
    version: 2.1,
    resolveEmbeddedCode(_, sfc, embeddedFile) {
      if (!sfc.scriptSetup?.content.includes('definePropsRefs')) return
      const { content: codes } = embeddedFile
      removeMacroAlias(codes, 'defineProps', 'definePropsRefs')

      // `definePropsRefs` returns refs, but props are unwrapped in the template.
      replaceAll(
        codes,
        /(?<=\n\.{3}\{\} as (?:\{ \$props: )?)typeof (?:[\w$]+|\{[^}]*\})/g,
        // language-core emits the binding pattern as is for destructured `withDefaults`.
        (type) =>
          `import('vue').ShallowUnwrapRef<${type.startsWith('typeof {') ? 'typeof __VLS_props' : type}>`,
      )
    },
  }
}

export default plugin
export { plugin as 'module.exports' }
