declare const defineModels: typeof import('./macros.d.ts').defineModels
declare const $defineModels: typeof import('./macros.d.ts').$defineModels
declare type ModelOptions<
  T,
  O extends import('./macros.d.ts').UseModelOptions<T> = {},
> = import('./macros.d.ts').ModelOptions<T, O>
