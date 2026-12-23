import { isPanic, type Result } from 'better-result'

export class TransformError<T extends string> extends SyntaxError {
  constructor(public message: T) {
    super(message)
    this.name = 'TransformError'
  }
}

export type ErrorVueSFC = '<script> is not supported, only <script setup>.'
export type ErrorResolveTS =
  | 'Cannot resolve TS definition.'
  | 'Cannot resolve TS definition. Union type contains different types of results.'
  | `Cannot resolve TS definition: ${string}`
  | `Cannot resolve TS type: ${string}`
export type ErrorWithDefaults =
  'withDefaults: first argument must be a defineProps call.'
export type ErrorUnknownNode =
  | `Unknown node: ${string}`
  | `Unknown ${'import' | 'export'} type: ${string}`
export type Error = TransformError<
  ErrorVueSFC | ErrorResolveTS | ErrorWithDefaults | ErrorUnknownNode
>

export type ResultAsync<T, E = Error> = Promise<Result<T, E>>

/**
 * `Result.gen` wraps unexpected exceptions (e.g. syntax errors of the parser) in
 * `Panic`. Rethrow the original one, so bundlers can report its location.
 */
export function throwPanicCause(error: unknown): never {
  while (isPanic(error) && error.cause) error = error.cause
  throw error
}
