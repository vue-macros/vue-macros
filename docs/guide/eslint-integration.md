# <div class="i-logos:eslint inline-block" /> ESLint Integration <PackageVersion name="@vue-macros/eslint-config" />

## Installation

::: code-group

```bash [pnpm]
pnpm add -D @vue-macros/eslint-config
```

```bash [yarn]
yarn add -D @vue-macros/eslint-config
```

```bash [npm]
npm i -D @vue-macros/eslint-config
```

:::

## Configuration

### Flat Configuration

This config requires ESLint 9 or later.

```js [eslint.config.js]
import vueMacros from '@vue-macros/eslint-config'
export default [
  vueMacros,
  // ...your other configurations
]
```
