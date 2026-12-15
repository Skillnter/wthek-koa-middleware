/**
 * Makes a caught value safe to rethrow to Koa. Koa ignores `null` and
 * `undefined` errors, which leaves the request without a response, so they
 * become an `Error`. Anything else is returned as it is: Koa wraps other
 * non-errors itself and answers 500 without their text.
 *
 * @param {unknown} error - The caught value.
 * @returns {unknown} A value Koa answers.
 */
export const toThrowable = (error: unknown): unknown =>
  error === null || error === undefined
    ? new Error(`non-error thrown: ${String(error)}`)
    : error;
