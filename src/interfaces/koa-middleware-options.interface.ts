import type { Context } from "koa";

/**
 * Configuration options for `KitKoaMiddleware`.
 *
 * @example
 * ```typescript
 * import type { IKitKoaMiddlewareOptions } from "@wthek/koa-middleware";
 *
 * const options: IKitKoaMiddlewareOptions = {
 *   log: true,
 *   handleUnknownErrors: true,
 *   emitAppError: true,
 * };
 * ```
 */
export interface IKitKoaMiddlewareOptions {
  /**
   * Logs every error the middleware sees. `true` logs with `console.error`; a
   * function receives the error and the context (for Pino, Winston).
   *
   * @default false
   */
  // eslint-disable-next-line no-unused-vars
  log?: boolean | ((error: unknown, ctx: Context) => void);

  /**
   * Answers errors that aren't `http-error-kit` errors too. Errors with a 4xx
   * `status` (`ctx.throw(400)`, body parsers) keep it, and their message when
   * marked `expose`; anything else becomes a 500 that reveals nothing. When
   * `false`, those errors are rethrown to Koa's own error handling.
   *
   * @default false
   */
  handleUnknownErrors?: boolean;

  /**
   * Emits `ctx.app.emit("error", error, ctx)` for the errors this middleware
   * answers, for monitoring tools that listen on `app.on("error")` (Sentry,
   * Datadog). Errors it rethrows are emitted by Koa itself.
   *
   * @default false
   */
  emitAppError?: boolean;
}
