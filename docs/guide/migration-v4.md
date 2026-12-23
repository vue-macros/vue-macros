# Migration from v3 to v4

## Node.js Compatibility Changes

In v4, we have dropped support for Node.js 20.
The supported versions are `^22.18.0 || ^24.11.0 || >=26.0.0`.

## Entry Fields Removed

The `main`, `module`, `types` and `typesVersions` fields have been removed from all packages.
Entries are now resolved through `exports` only.

If TypeScript cannot find the types, set `moduleResolution` to `bundler`, `node16` or `nodenext`:

```jsonc {3} [tsconfig.json]
{
  "compilerOptions": {
    "moduleResolution": "bundler",
  },
}
```

## Babel 8

The packages now use Babel 8. If you use the AST-related APIs,
such as those from `@vue-macros/api` or `@vue-macros/common`,
please check the [Babel 8 migration guide](https://babeljs.io/docs/v8-migration-api) for changes to the AST nodes.

## Vue 2 Removed from Peer Dependencies

Support for Vue 2 was dropped in v3, but some packages still accepted Vue 2.7 in `peerDependencies`.
They now only accept Vue 3.

## Exports Removed from `@vue-macros/common`

This only affects you if you import from `@vue-macros/common` directly.

These exports have moved:

| Export                                                                                 | Import from                      |
| -------------------------------------------------------------------------------------- | -------------------------------- |
| `TransformError`, `getFileCodeAndLang`, `isStaticObjectKey`, `resolveObjectExpression` | `@vue-macros/api`                |
| `RecordToUnion`, `UnionToIntersection`                                                 | `@vue-macros/short-emits/macros` |

These exports have been removed without a replacement: `REPO_ISSUE_URL`, `REGEX_VUE_SUB_SETUP` and `Overwrite`.

## Vue Version Is Now a String

`detectVueVersion` from `@vue-macros/common` now returns the full version as a string, such as `'3.5.48'`, instead of a number.
A number cannot tell Vue 3.10 from Vue 3.1.
Its second parameter, the default version, is now a string as well.

The `version` option now accepts a string, and numbers still work. A string is recommended:

```ts
export default defineConfig({
  version: '3.5',
})
```

If you compare versions in your own code, use `isVueVersionBelow(version, '3.4')` from `@vue-macros/common`.
Comparing the string with a number, such as `detectVueVersion() >= 3.3`, does not throw in JavaScript, but is `false` for any full version like `'3.5.48'`.
