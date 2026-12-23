# 从 v3 迁移到 v4

## Node.js 兼容性调整

在 v4 中，我们移除了对 Node.js 20 的支持。
支持的版本为 `^22.18.0 || ^24.11.0 || >=26.0.0`。

## 移除旧的入口字段

所有包都移除了 `main`、`module`、`types` 和 `typesVersions` 字段，现在仅通过 `exports` 解析入口。

如果 TypeScript 找不到类型，请将 `moduleResolution` 设置为 `bundler`、`node16` 或 `nodenext`：

```jsonc {3} [tsconfig.json]
{
  "compilerOptions": {
    "moduleResolution": "bundler",
  },
}
```

## Babel 8

所有包现已使用 Babel 8。如果您使用了 `@vue-macros/api` 或 `@vue-macros/common` 等包中与 AST 相关的 API，
请查看 [Babel 8 迁移指南](https://babeljs.io/docs/v8-migration-api)，了解 AST 节点的变化。

## 从 peerDependencies 中移除 Vue 2

v3 已移除对 Vue 2 的支持，但部分包的 `peerDependencies` 仍允许 Vue 2.7。现在仅允许 Vue 3。

## `@vue-macros/common` 移除的导出

仅当您直接从 `@vue-macros/common` 导入时才会受影响。

以下导出已移至其他包：

| 导出                                                                                   | 新的导入位置                     |
| -------------------------------------------------------------------------------------- | -------------------------------- |
| `TransformError`、`getFileCodeAndLang`、`isStaticObjectKey`、`resolveObjectExpression` | `@vue-macros/api`                |
| `RecordToUnion`、`UnionToIntersection`                                                 | `@vue-macros/short-emits/macros` |

以下导出已移除，没有替代：`REPO_ISSUE_URL`、`REGEX_VUE_SUB_SETUP` 和 `Overwrite`。

## Vue 版本改为字符串

`@vue-macros/common` 的 `detectVueVersion` 现在返回完整的版本字符串，例如 `'3.5.48'`，不再返回数字。
数字无法区分 Vue 3.10 和 Vue 3.1。第二个参数（默认版本）也改为字符串。

`version` 选项现在支持字符串，数字仍然可用，建议使用字符串：

```ts
export default defineConfig({
  version: '3.5',
})
```

如果您在自己的代码中比较版本，请使用 `@vue-macros/common` 的 `isVueVersionBelow(version, '3.4')`。
在 JavaScript 中，直接将该字符串与数字比较（例如 `detectVueVersion() >= 3.3`）不会报错，但对于 `'3.5.48'` 这样的完整版本，结果始终为 `false`。
