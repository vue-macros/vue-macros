declare const defineSetupComponent: typeof import('./macros.d.ts').defineSetupComponent
declare type SetupFC<
  P = {},
  E extends import('vue').EmitsOptions = {},
  S extends Record<string, any> = any,
> = import('./macros.d.ts').SetupFC<P, E, S>
