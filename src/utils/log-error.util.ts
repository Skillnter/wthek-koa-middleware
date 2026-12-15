import type { Context } from "koa";
import type { IKitKoaMiddlewareOptions } from "../interfaces";

/**
 * Logs an error as the `log` option asks: with `console.error` for `true`, with
 * the given function for a function, and not at all otherwise.
 *
 * @param {unknown} error - The error the middleware caught.
 * @param {Context} ctx - The Koa context.
 * @param {IKitKoaMiddlewareOptions["log"]} log - The `log` option.
 * @returns {void} Does not return a value.
 */
export const logError = (
  error: unknown,
  ctx: Context,
  log: IKitKoaMiddlewareOptions["log"],
): void => {
  if (typeof log === "function") {
    log(error, ctx);
  } else if (log) {
    console.error(error);
  }
};
