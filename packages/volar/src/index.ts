import booleanProp from './boolean-prop.ts'
import { getVolarOptions } from './common.ts'
import defineEmit from './define-emit.ts'
import defineGeneric from './define-generic.ts'
import defineModels from './define-models.ts'
import defineOptions from './define-options.ts'
import defineProp from './define-prop.ts'
import definePropsRefs from './define-props-refs.ts'
import defineProps from './define-props.ts'
import defineSlots from './define-slots.ts'
import exportExpose from './export-expose.ts'
import exportProps from './export-props.ts'
import exportRender from './export-render.ts'
import jsxDirective from './jsx-directive.ts'
import jsxRef from './jsx-ref.ts'
import scriptLang from './script-lang.ts'
import scriptSFC from './script-sfc.ts'
import setupJsdoc from './setup-jsdoc.ts'
import setupSFC from './setup-sfc.ts'
import shortBind from './short-bind.ts'
import shortVmodel from './short-vmodel.ts'
import type { VueLanguagePlugin } from '@vue/language-core'

const plugins = {
  defineOptions,
  defineModels,
  defineProps,
  definePropsRefs,
  shortBind,
  shortVmodel,
  defineSlots,
  jsxDirective,
  booleanProp,
  exportRender,
  exportProps,
  exportExpose,
  defineProp,
  defineEmit,
  defineGeneric,
  setupJsdoc,
  setupSFC,
  scriptSFC,
  scriptLang,
  jsxRef,
}

const plugin: VueLanguagePlugin = (ctx) =>
  Object.entries(plugins).flatMap(([name, plugin]) => {
    const options = getVolarOptions(ctx, name as keyof typeof plugins)
    if (!options) return []
    ;(ctx.vueCompilerOptions.vueMacros ??= {})[name as keyof typeof plugins] ??=
      options as any
    return plugin(ctx, options as any) as ReturnType<VueLanguagePlugin>
  })

export default plugin
export { plugin as 'module.exports' }
