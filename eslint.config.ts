// @ts-check
import { sxzz } from '@sxzz/eslint-config'
import vueMacros from './packages/eslint-config/src/index.ts'

export default sxzz({
  oxfmt: true,
  pnpm: true,
  // the only Astro files are in the ignored playground
  astro: false,
  // this is a Node.js project, the scripts and configs are free to use new syntax
  baseline: false,
})
  .removeRules('vue/valid-define-options')
  .append([
    vueMacros,
    {
      name: 'stylistic-opt-out',
      rules: {
        'e18e/ban-dependencies': 'off',
        'e18e/prefer-static-regex': 'off',
        'no-useless-assignment': 'off',
        'unicorn/better-dom-traversing': 'off',
        'unicorn/no-declarations-before-early-exit': 'off',
        'unicorn/no-duplicate-if-branches': 'off',
        'unicorn/no-negated-array-predicate': 'off',
        'unicorn/no-negated-condition': 'off',
        'unicorn/no-unnecessary-nested-ternary': 'off',
        'unicorn/prefer-array-from-map': 'off',
        'unicorn/prefer-array-last-methods': 'off',
        'unicorn/prefer-boolean-return': 'off',
        'unicorn/prefer-logical-operator-over-ternary': 'off',
        'unicorn/prefer-minimal-ternary': 'off',
        'unicorn/prefer-number-coercion': 'off',
        'unicorn/prefer-object-iterable-methods': 'off',
        'unicorn/prefer-split-limit': 'off',
        'unicorn/prefer-string-raw': 'off',
      },
    },
    {
      name: 'global-ignores',
      ignores: ['playground/nuxt', 'playground/astro'],
    },
    {
      name: 'markdown',
      files: ['**/*.md/*.{js,ts,vue}'],
      rules: {
        'no-unassigned-vars': 'off',
        'no-var': 'off',
        'import/no-mutable-exports': 'off',
        'import/first': 'off',
      },
    },
    {
      name: 'playground/vue3',
      files: ['playground/vue3/**'],
      rules: {
        'no-debugger': 'off',
        'no-unassigned-vars': 'off',
        'no-console': 'off',
      },
    },
    {
      name: 'allow-default-export',
      files: [
        '**/helper/*',
        'playground/vue3/**',
        'packages/{volar,eslint-config}/**',
        '**/raw.ts',
      ],
      rules: {
        'import/no-default-export': 'off',
        'unicorn/no-anonymous-default-export': 'off',
      },
    },
    {
      name: 'sort-config',
      files: ['**/vue-macros.config.ts'],
      rules: {
        'perfectionist/sort-objects': 'error',
      },
    },
  ])
