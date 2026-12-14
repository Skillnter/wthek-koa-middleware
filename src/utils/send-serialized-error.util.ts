import type { Context } from "koa";
import type { ISerializedKitError } from "http-error-kit";

/**
 * Sets the response `serializeKitError` built: its status, headers, content
 * type (`application/problem+json` under Problem Details) and JSON body.
 *
 * @param {Context} ctx - The Koa context.
 * @param {ISerializedKitError} out - The serialized error.
 * @returns {void} Does not return a value.
 */
export const sendSerializedError = (
  ctx: Context,
  out: ISerializedKitError,
): void => {
  ctx.status = out.status;
  ctx.set(out.headers);
  ctx.body = JSON.stringify(out.body);
  // After the body: on Node 24, Koa 2.0 replaces the type with text/plain
  // when a string body is set (it reads `res._headers`, which Node removed).
  ctx.type = out.contentType;
};
