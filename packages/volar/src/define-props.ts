import { removeMacroAlias, type VueMacrosPlugin } from './common.ts'

const plugin: VueMacrosPlugin<'defineProp'> = (ctx, options = {}) => {
  if (!options) return []

  ctx.vueCompilerOptions.macros.defineProps.push('$defineProps')

  return {
    name: 'vue-macros-define-props',
    version: 2.1,
    resolveEmbeddedCode(_, sfc, embeddedFile) {
      if (!sfc.scriptSetup?.ast) return
      removeMacroAlias(embeddedFile.content, 'defineProps', '$defineProps')
    },
  }
}

export default plugin
export { plugin as 'module.exports' }
