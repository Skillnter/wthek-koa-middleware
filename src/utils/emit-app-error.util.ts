import type { Context } from "koa";

/**
 * Emits the application's `error` event, as Koa does for errors it handles.
 *
 * @param {unknown} error - The error the middleware answered.
 * @param {Context} ctx - The Koa context.
 * @returns {void} Does not return a value.
 */
export const emitAppError = (error: unknown, ctx: Context): void => {
  ctx.app.emit("error", error, ctx);
};
