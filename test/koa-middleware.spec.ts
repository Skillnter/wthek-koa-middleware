/// <reference path="./koa3.d.ts" />
import Koa2 from "koa";
import Koa3 from "koa3";
import type { Context, Middleware } from "koa";
import {
  BadRequestError,
  KitHttpError,
  KitHttpErrorConfig,
  NotFoundError,
  UnauthorizedError,
} from "http-error-kit";
import { KitGeneralError } from "http-error-kit/generic";
import {
  KitKoaMiddleware,
  KitKoaNotFoundHandler,
  type IKitKoaMiddlewareOptions,
} from "../src";
import { sendSerializedError } from "../src/utils";
import { request } from "./helpers";

const versions: [string, () => Koa2][] = [
  ["Koa 2", () => new Koa2()],
  ["Koa 3", () => new Koa3()],
];

describe.each(versions)("%s", (_name, createApp) => {
  let errors: unknown[];

  const build = (
    route: Middleware,
    options?: IKitKoaMiddlewareOptions,
    { notFound = true, register = false } = {},
  ): Koa2 => {
    const app = createApp();
    app.silent = true;
    errors = [];
    app.on("error", (error) => errors.push(error));
    if (register) {
      KitKoaMiddleware(app, options);
    } else {
      app.use(KitKoaMiddleware(options));
    }
    if (notFound) app.use(KitKoaNotFoundHandler());
    app.use(async (ctx, next) => {
      if (ctx.path === "/r") {
        await route(ctx, next);
      } else {
        await next();
      }
    });
    return app;
  };

  afterEach(() => {
    KitHttpErrorConfig.resetFormatter();
    jest.restoreAllMocks();
  });

  describe("kit errors", () => {
    it("sends status and JSON body of a KitGeneralError", async () => {
      const res = await request(
        build(() => {
          throw new BadRequestError("Invalid email", { field: "email" });
        }),
        "/r",
      );
      expect(res.status).toBe(400);
      expect(res.type).toMatch(/^application\/json/);
      expect(JSON.parse(res.text)).toEqual({
        statusCode: 400,
        message: "Invalid email",
        details: { field: "email" },
      });
    });

    it("sends a KitHttpError with its formatter output", async () => {
      const res = await request(
        build(() => {
          throw new KitHttpError(409, "Taken").setFormatter((s, m) => ({
            code: s,
            error: m,
          }));
        }),
        "/r",
      );
      expect(res.status).toBe(409);
      expect(JSON.parse(res.text)).toEqual({ code: 409, error: "Taken" });
    });

    it("sends the error's headers", async () => {
      const res = await request(
        build(async () => {
          await Promise.resolve();
          throw new UnauthorizedError("Token expired").setHeader(
            "WWW-Authenticate",
            'Bearer realm="api"',
          );
        }),
        "/r",
      );
      expect(res.status).toBe(401);
      expect(res.headers.get("www-authenticate")).toBe('Bearer realm="api"');
    });

    it("sends Problem Details as application/problem+json", async () => {
      KitHttpErrorConfig.useProblemDetails();
      const res = await request(
        build(() => {
          throw new NotFoundError("User 42 not found", { userId: "42" });
        }),
        "/r",
      );
      expect(res.status).toBe(404);
      expect(res.type).toMatch(/^application\/problem\+json/);
      expect(JSON.parse(res.text)).toMatchObject({
        title: "Not Found",
        status: 404,
        detail: "User 42 not found",
        userId: "42",
      });
    });

    it("keeps a KitGeneralError created directly", async () => {
      const res = await request(
        build(() => {
          throw new KitGeneralError(422, "Unprocessable");
        }),
        "/r",
      );
      expect(res.status).toBe(422);
      expect(JSON.parse(res.text)).toMatchObject({ message: "Unprocessable" });
    });

    it("registers itself with KitKoaMiddleware(app, options)", async () => {
      const res = await request(
        build(
          () => {
            throw new BadRequestError();
          },
          undefined,
          { register: true },
        ),
        "/r",
      );
      expect(res.status).toBe(400);
    });
  });

  describe("unknown errors without handleUnknownErrors", () => {
    it.each([
      ["an Error", new Error("SECRET")],
      ["a string", "SECRET"],
      ["null", null],
      ["undefined", undefined],
      ["an object", { status: 418, message: "SECRET" }],
    ])("rethrow %s to Koa, which answers 500", async (_n, thrown) => {
      const app = build(() => {
        throw thrown;
      });
      const res = await request(app, "/r");
      expect(res.status).toBe(500);
      expect(res.text).toBe("Internal Server Error");
      expect(errors).toHaveLength(1);
    });

    it("rethrow ctx.throw(400) to Koa, which keeps it", async () => {
      const res = await request(
        build((ctx: Context) => ctx.throw(400, "Invalid JSON")),
        "/r",
      );
      expect(res.status).toBe(400);
      expect(res.text).toBe("Invalid JSON");
    });
  });

  describe("unknown errors with handleUnknownErrors", () => {
    const on = { handleUnknownErrors: true };

    it.each([
      ["an Error", new Error("SECRET")],
      ["a string", "SECRET"],
      ["null", null],
      ["an object", { status: 418, message: "SECRET" }],
    ])("mask %s as a 500", async (_n, thrown) => {
      const res = await request(
        build(() => {
          throw thrown;
        }, on),
        "/r",
      );
      expect(res.status).toBe(500);
      expect(res.type).toMatch(/^application\/json/);
      expect(JSON.parse(res.text)).toEqual({
        statusCode: 500,
        message: "Internal Server Error",
      });
    });

    it("are masked as Problem Details when that is on", async () => {
      KitHttpErrorConfig.useProblemDetails();
      const res = await request(
        build(() => {
          throw new Error("SECRET");
        }, on),
        "/r",
      );
      expect(res.status).toBe(500);
      expect(res.type).toMatch(/^application\/problem\+json/);
      expect(res.text).not.toContain("SECRET");
    });

    it("keep the status and exposed message of body-parser errors", async () => {
      const res = await request(
        build((ctx: Context) => ctx.throw(400, "Invalid JSON"), on),
        "/r",
      );
      expect(res.status).toBe(400);
      expect(JSON.parse(res.text)).toEqual({
        statusCode: 400,
        message: "Invalid JSON",
      });
    });

    it("keep 413 for a body that is too large", async () => {
      const res = await request(
        build((ctx: Context) => ctx.throw(413), on),
        "/r",
      );
      expect(res.status).toBe(413);
      expect(JSON.parse(res.text)).toMatchObject({ statusCode: 413 });
    });
  });

  describe("unknown routes", () => {
    it("answer 404 in the kit's format", async () => {
      const res = await request(
        build(() => undefined),
        "/missing?q=1",
      );
      expect(res.status).toBe(404);
      expect(res.type).toMatch(/^application\/json/);
      expect(JSON.parse(res.text)).toEqual({
        statusCode: 404,
        message: "Not Found",
      });
    });

    it("carry the path, without the query, as the Problem Details instance", async () => {
      KitHttpErrorConfig.useProblemDetails();
      const res = await request(
        build(() => undefined),
        "/missing?q=1",
      );
      expect(res.status).toBe(404);
      expect(res.type).toMatch(/^application\/problem\+json/);
      expect(JSON.parse(res.text)).toMatchObject({
        title: "Not Found",
        status: 404,
        instance: "/missing",
      });
    });

    it("leave answered requests alone", async () => {
      const res = await request(
        build((ctx: Context) => {
          ctx.body = { ok: true };
        }),
        "/r",
      );
      expect(res.status).toBe(200);
      expect(JSON.parse(res.text)).toEqual({ ok: true });
    });

    it("are Koa's plain text without the handler", async () => {
      const res = await request(
        build(() => undefined, undefined, { notFound: false }),
        "/missing",
      );
      expect(res.status).toBe(404);
      expect(res.text).toBe("Not Found");
    });
  });

  describe("logging and events", () => {
    it("logs with console.error when log is true", async () => {
      const spy = jest.spyOn(console, "error").mockImplementation(() => {
        /* silenced */
      });
      const error = new BadRequestError();
      await request(
        build(
          () => {
            throw error;
          },
          { log: true },
        ),
        "/r",
      );
      expect(spy).toHaveBeenCalledWith(error);
    });

    it("calls a custom logger with the error and the context", async () => {
      const log = jest.fn();
      const error = new BadRequestError();
      await request(
        build(
          () => {
            throw error;
          },
          { log },
        ),
        "/r",
      );
      expect(log).toHaveBeenCalledWith(
        error,
        expect.objectContaining({ path: "/r" }),
      );
    });

    it("emits answered errors on the app with emitAppError", async () => {
      const error = new BadRequestError();
      await request(
        build(
          () => {
            throw error;
          },
          { emitAppError: true },
        ),
        "/r",
      );
      expect(errors).toEqual([error]);
    });

    it("does not emit answered errors by default", async () => {
      await request(
        build(() => {
          throw new BadRequestError();
        }),
        "/r",
      );
      expect(errors).toEqual([]);
    });

    it("leaves rethrown errors to Koa's single emit", async () => {
      const error = new Error("SECRET");
      await request(
        build(
          () => {
            throw error;
          },
          { emitAppError: true },
        ),
        "/r",
      );
      expect(errors).toEqual([error]);
    });
  });

  describe("errors after the response started", () => {
    it("are rethrown to Koa", async () => {
      const error = new BadRequestError();
      const app = build((ctx: Context) => {
        ctx.status = 200;
        ctx.res.write("partial");
        throw error;
      });
      await request(app, "/r").catch(() => undefined);
      expect(errors).toHaveLength(1);
      expect((errors[0] as { headerSent?: boolean }).headerSent).toBe(true);
    });

    it("are rethrown to Koa as an Error when null", async () => {
      const app = build((ctx: Context) => {
        ctx.status = 200;
        ctx.res.write("partial");
        throw null;
      });
      await request(app, "/r").catch(() => undefined);
      expect(errors[0]).toBeInstanceOf(Error);
    });
  });
});

// Koa 2.0 on Node 24 sets text/plain whenever a string body is set, even when
// a type was set before.
describe("sendSerializedError", () => {
  it("sets the content type after the body", () => {
    const headers: Record<string, string> = {};
    const ctx = {
      set: (h: Record<string, string>) => Object.assign(headers, h),
      set type(value: string) {
        headers["content-type"] = value;
      },
      set body(_value: string) {
        headers["content-type"] = "text/plain; charset=utf-8";
      },
    } as unknown as Context;
    sendSerializedError(ctx, {
      status: 404,
      headers: {},
      contentType: "application/problem+json",
      body: { status: 404 },
    });
    expect(headers["content-type"]).toBe("application/problem+json");
  });
});
