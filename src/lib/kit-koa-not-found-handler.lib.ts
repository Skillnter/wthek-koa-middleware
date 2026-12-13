import type { Context, Middleware, Next } from "koa";
import { NotFoundError } from "http-error-kit";

/**
 * Answers requests that nothing downstream answered with a kit
 * `NotFoundError`, so they get the same format as every other error (Problem
 * Details when it's on, with the path as `instance`) instead of Koa's plain
 * "Not Found" text.
 *
 * Register it right after `KitKoaMiddleware` and before your routes. A request
 * counts as unanswered when, after the routes ran, its status is still 404 and
 * it has no body.
 *
 * @returns {Middleware} The Koa middleware.
 *
 * @example
 * ```typescript
 * app.use(KitKoaMiddleware());
 * app.use(KitKoaNotFoundHandler());
 * app.use(router.routes());
 * ```
 */
export const KitKoaNotFoundHandler =
  (): Middleware =>
  async (ctx: Context, next: Next): Promise<void> => {
    await next();
    if (ctx.status === 404 && ctx.body == null) {
      throw new NotFoundError(undefined, undefined, ctx.path);
    }
  };
