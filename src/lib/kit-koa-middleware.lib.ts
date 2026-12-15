import type { Context, default as Koa, Middleware, Next } from "koa";
import { serializeKitError } from "http-error-kit";
import type { IKitKoaMiddlewareOptions } from "../interfaces";
import {
  emitAppError,
  logError,
  sendSerializedError,
  toThrowable,
} from "../utils";

/**
 * Koa error-handling middleware for `http-error-kit`. Answers kit errors with
 * their status, headers, content type and body (Problem Details when
 * `KitHttpErrorConfig.useProblemDetails()` is on). Errors from either build of
 * the kit (ES module or CommonJS) are recognised.
 *
 * Register it first, so it wraps every other middleware. Two forms:
 * `KitKoaMiddleware(app, options)` registers it on the app;
 * `app.use(KitKoaMiddleware(options))` does the same by hand.
 *
 * Errors it doesn't answer, and errors after the response has started, are
 * rethrown to Koa's own error handling.
 *
 * @param {Koa | IKitKoaMiddlewareOptions} [appOrOptions] - The Koa app, or the options.
 * @param {IKitKoaMiddlewareOptions} [options] - The options, when the app is the first argument.
 * @returns {Middleware} The Koa middleware.
 *
 * @example
 * ```typescript
 * import Koa from "koa";
 * import { KitKoaMiddleware, KitKoaNotFoundHandler } from "@wthek/koa-middleware";
 *
 * const app = new Koa();
 * app.use(KitKoaMiddleware({ handleUnknownErrors: true }));
 * app.use(KitKoaNotFoundHandler());
 * // routes after
 * ```
 */
export const KitKoaMiddleware = (
  appOrOptions?: Koa | IKitKoaMiddlewareOptions,
  options?: IKitKoaMiddlewareOptions,
): Middleware => {
  if (appOrOptions && typeof (appOrOptions as Koa).use === "function") {
    const middleware = KitKoaMiddleware(options);
    (appOrOptions as Koa).use(middleware);
    return middleware;
  }

  const {
    log = false,
    handleUnknownErrors = false,
    emitAppError: emit = false,
  } = (appOrOptions as IKitKoaMiddlewareOptions | undefined) ?? {};

  return async (ctx: Context, next: Next): Promise<void> => {
    try {
      await next();
    } catch (error: unknown) {
      logError(error, ctx, log);

      // The response has started: only Koa can end it.
      if (ctx.headerSent) {
        throw toThrowable(error);
      }

      const out = serializeKitError(error, { handleUnknownErrors });
      if (!out) {
        throw toThrowable(error);
      }
      if (emit) {
        emitAppError(error, ctx);
      }
      sendSerializedError(ctx, out);
    }
  };
};
