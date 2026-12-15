# Official @wthek Extension – Koa Middleware for `http-error-kit`

**Seamless Koa Error Handling with @wthek**

_Built for applications powered by [http-error-kit][http-error-kit], this middleware ensures that all `http-error-kit` errors are properly formatted and returned with the correct HTTP status codes in Koa._

> 💡 What the HEK?! Need a hassle-free way to manage error responses for `http-error-kit` errors in Koa? `@wthek/koa-middleware` has got you covered!

![GitHub Workflow Status](https://img.shields.io/github/actions/workflow/status/skillnter/wthek-koa-middleware/main.yml)
[![npm version](https://img.shields.io/npm/v/%40wthek%2Fkoa-middleware?color=brightgreen)](https://www.npmjs.com/package/@wthek/koa-middleware)
[![GitHub license](https://img.shields.io/github/license/skillnter/wthek-koa-middleware?color=brightgreen)](LICENSE)
![NPM Type Definitions](https://img.shields.io/npm/types/%40wthek%2Fkoa-middleware)
[![GitHub Issues](https://img.shields.io/github/issues/Skillnter/wthek-koa-middleware)](https://github.com/Skillnter/wthek-koa-middleware/issues)
![npm](https://img.shields.io/npm/dy/%40wthek%2Fkoa-middleware)
[![Bundle Size](https://img.shields.io/bundlejs/size/%40wthek%2Fkoa-middleware)](https://bundlejs.com/?q=%40wthek%2Fkoa-middleware)
[![Codacy Badge](https://app.codacy.com/project/badge/Grade/8cb84abac51c4e67b0e8c7a0730d1a40)](https://app.codacy.com/gh/Skillnter/wthek-koa-middleware/dashboard?utm_source=gh&utm_medium=referral&utm_content=&utm_campaign=Badge_grade)
[![Codacy Badge](https://app.codacy.com/project/badge/Coverage/8cb84abac51c4e67b0e8c7a0730d1a40)](https://app.codacy.com/gh/Skillnter/wthek-koa-middleware/dashboard?utm_source=gh&utm_medium=referral&utm_content=&utm_campaign=Badge_coverage)
[![Socket Badge](https://socket.dev/api/badge/npm/package/@wthek/koa-middleware/)](https://socket.dev/npm/package/@wthek/koa-middleware/overview/)
[![Github Sponsors](https://img.shields.io/badge/GitHub%20Sponsors-30363D?&logo=GitHub-Sponsors&logoColor=EA4AAA)](https://github.com/sponsors/Skillnter)
[![Open Collective](https://img.shields.io/badge/Open%20Collective-3385FF?logo=open-collective&logoColor=white)](https://opencollective.com/skillnter)
[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?&logo=buy-me-a-coffee&logoColor=black)](https://www.buymeacoffee.com/skillnter)
[![Patreon](https://img.shields.io/badge/Patreon-F96854?logo=patreon&logoColor=white)](https://www.patreon.com/skillnter)
[![PayPal](https://img.shields.io/badge/PayPal-003087?logo=paypal&logoColor=fff)](https://www.paypal.me/skillnte)

## Features

- **Official `http-error-kit` Extension** – The idiomatic error-handling middleware for Koa applications.
- **Onion Architecture First** – Wraps downstream middleware in `try ... catch` at the top of your Koa stack.
- **Status, headers and body** – Sends the error's status code, its headers (`WWW-Authenticate`, `Allow`, `Retry-After`) and its body.
- **Problem Details** – With `KitHttpErrorConfig.useProblemDetails()`, responses are RFC 9457 Problem Details sent as `application/problem+json`.
- **Unknown errors masked** – With `handleUnknownErrors`, any other error becomes a 500 that reveals nothing. `ctx.throw(400)` and body-parser errors keep their status.
- **Unknown routes** – `KitKoaNotFoundHandler()` answers them with a 404 in the same format, instead of Koa's plain "Not Found".
- **Never hangs** – `throw null` and errors after the response started are handed to Koa, which always ends the request.
- **Configurable Logging** – Boolean logging or custom logger callbacks (Pino, Winston).
- **`emitAppError` Option** – Koa's `app.emit("error", err, ctx)` for central monitoring.
- **Koa 2 and 3**, ES modules and CommonJS.

## Table of Contents

- [Installation](#installation)
- [Usage](#usage)
- [Options](#options)
- [Responses](#responses)
- [Custom Formatting with KitHttpErrorConfig](#custom-formatting-with-kithttperrorconfig)
- [Migrating from 1.x](#migrating-from-1x)
- [AI Agent Integration](#ai-agent-integration)
- [Explore More WTHek Extensions](#explore-more-wthek-extensions)
- [People](#people)
- [Donations](#donations)
- [License](#license)

## Installation

```console
npm install @wthek/koa-middleware http-error-kit
```

> **Peer dependencies:** `koa` (v2 or v3), and `http-error-kit` 2.x installed next to this package, as above. Your app and this package then share one copy of the kit, including its formatter configuration.

## Usage

`KitKoaMiddleware` supports both **direct registration** (passing `app` as first argument, like Fastify & Hono) and the **middleware factory pattern** (passing returned middleware into `app.use()`, like Express & standard Koa).

Register it **first**, so it wraps all downstream middleware in `try ... catch`. Register `KitKoaNotFoundHandler()` right after it, before your routes.

### Pattern 1: Direct Registration (Recommended)

```typescript
import Koa from "koa";
import { KitKoaMiddleware, KitKoaNotFoundHandler } from "@wthek/koa-middleware";
import { NotFoundError } from "http-error-kit";

const app = new Koa();

// 1. Direct registration at the top of the stack
KitKoaMiddleware(app, {
  log: true,
  handleUnknownErrors: true,
  emitAppError: true,
});

// 2. Unknown routes
app.use(KitKoaNotFoundHandler());

// 3. Downstream routes / middleware
app.use(async (ctx, next) => {
  if (ctx.path === "/user") {
    throw new NotFoundError("User Not Found", { userId: ctx.query.id });
  }
  if (ctx.path === "/") {
    ctx.body = { message: "Hello Koa" };
    return;
  }
  await next();
});

app.listen(3000);
```

`KitKoaNotFoundHandler()` is optional. Without it, Koa answers unknown routes with the plain text "Not Found". It treats a request as unanswered when, after the downstream middleware ran, its status is still 404 and it has no body.

### Pattern 2: Middleware Factory (`app.use`)

```typescript
app.use(
  KitKoaMiddleware({
    log: true,
    handleUnknownErrors: true,
    emitAppError: true,
  }),
);
app.use(KitKoaNotFoundHandler());
```

### Custom Logging Example

```typescript
import Koa from "koa";
import { KitKoaMiddleware } from "@wthek/koa-middleware";
import pino from "pino";

const logger = pino();
const app = new Koa();

app.use(
  KitKoaMiddleware({
    log: (error, ctx) => {
      logger.error(
        { err: error, url: ctx.url, method: ctx.method },
        "Request failed",
      );
    },
    handleUnknownErrors: true,
  }),
);
```

## Options

| Option                | Type                                                  | Default | Description                                                                                                                                                                                                                                                   |
| :-------------------- | :---------------------------------------------------- | :------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `log`                 | `boolean \| ((error: unknown, ctx: Context) => void)` | `false` | When `true`, logs via `console.error`. When a function is provided, receives `(error, ctx)` for custom logging.                                                                                                                                               |
| `handleUnknownErrors` | `boolean`                                             | `false` | When `true`, answers errors that aren't kit errors too: an error with a 4xx `status` keeps it (and its message when marked `expose`, as `ctx.throw()` does); anything else becomes a 500 with only the status phrase. When `false`, they are rethrown to Koa. |
| `emitAppError`        | `boolean`                                             | `false` | When `true`, emits `ctx.app.emit("error", error, ctx)` for the errors this middleware answers. Errors it rethrows are emitted by Koa itself, so each error is emitted once.                                                                                   |

## Responses

The middleware sends what `serializeKitError()` from `http-error-kit` returns:

- **Status:** the error's status code.
- **Headers:** headers set on the error with `setHeader()` or `setHeaders()`, such as `WWW-Authenticate`, `Allow` or `Retry-After`.
- **Content type:** `application/problem+json` for Problem Details, otherwise `application/json`.
- **Body:** the error's JSON body.

```typescript
// Default
throw new NotFoundError("User not found");
// 404, application/json
// { "statusCode": 404, "message": "User not found" }

// With KitHttpErrorConfig.useProblemDetails()
throw new NotFoundError("User not found", { userId: "42" });
// 404, application/problem+json
// { "type": "https://www.rfc-editor.org/rfc/rfc9110.html#section-15.5.5",
//   "title": "Not Found", "status": 404, "detail": "User not found", "userId": "42" }
```

Unknown routes get a `NotFoundError` with the request path (without the query string) as the Problem Details `instance`.

Errors the middleware doesn't answer are rethrown to Koa, which answers with its plain-text status phrase and emits `error` on the app. That includes errors after the response has started (Koa ends the request) and `throw null` (rethrown as an `Error`, since Koa ignores `null`).

## Custom Formatting with `KitHttpErrorConfig`

Customize the output JSON payload across all errors globally:

```typescript
import { KitHttpErrorConfig } from "http-error-kit";

KitHttpErrorConfig.configureFormatter(
  (statusCode, message, details, ...args) => ({
    timestamp: new Date().toISOString(),
    status: statusCode,
    error: message,
    details,
  }),
);
```

## Migrating from 1.x

- **Content type:** Problem Details responses are sent as `application/problem+json` (1.x: `application/json`).
- **Headers:** headers set on an error with `setHeader()` are now sent (1.x dropped them).
- **Unknown errors with `handleUnknownErrors`:** an error with a 4xx `status`, such as `ctx.throw(400, "Invalid JSON")` or a body parser's 413, keeps its status, and its message when marked `expose`. 1.x turned every one into a 500. Other errors are still a 500, as Problem Details when that is on.
- **`throw null`** no longer leaves the request hanging: it is rethrown to Koa as an `Error`, which Koa answers with 500.
- **Errors after the response started** are rethrown to Koa (1.x swallowed them), so Koa ends the request and emits `error`.
- **`emitAppError`** emits only the errors this middleware answers. 1.x also emitted errors it rethrew, which Koa then emitted a second time.
- **New:** `KitKoaNotFoundHandler()` for unknown routes.
- **Dependencies:** `http-response-status-code` is no longer a dependency of this package. Requires `http-error-kit` 2.x.

## AI Agent Integration

When building with AI coding assistants (Claude Code, Cursor, GitHub Copilot, Antigravity, Devin), add the following directive to your project's `.cursorrules`, `.github/copilot-instructions.md`, or system prompt:

```markdown
### Koa Error Handling Rule

- Always throw semantic error classes from `http-error-kit` (e.g., `BadRequestError`, `NotFoundError`, `UnauthorizedError`) inside downstream Koa middleware and routes.
- In Koa bootstrap, register `@wthek/koa-middleware` at the top of the middleware stack: `KitKoaMiddleware(app, { handleUnknownErrors: true })`, then `app.use(KitKoaNotFoundHandler())` before the routes.
- If using centralized monitoring (Sentry, Datadog), enable `emitAppError: true` so `app.on("error")` continues to receive errors.
```

## Explore More WTHek Extensions

The WTHek ecosystem continues to grow with new extensions to simplify error handling across various frameworks and libraries. Stay updated with the latest tools that integrate seamlessly with `http-error-kit`.

**Check out the official list of extensions**: [Official Extensions List](https://github.com/Skillnter/http-error-kit/wiki/Official-Extensions-List)

## People

The original author of the project is [Himanshu Bansal][skillnter]

## Sponsorship & Support

`@wthek/koa-middleware` is free and open source. If it saves you time, here is how you can support its development.

### For companies

- **Sponsor the project:** [GitHub Sponsors](https://github.com/sponsors/Skillnter). Company sponsors get their logo in this README.
- **Enterprise support:** available as part of the [Tidelift Subscription](https://tidelift.com/funding/github/npm/@wthek/koa-middleware). Tidelift gives you commercial support and maintenance for the open-source dependencies you use, and pays the maintainers of the exact packages you depend on.

### For individuals

- [GitHub Sponsors](https://github.com/sponsors/Skillnter)
- [Buy Me A Coffee](https://www.buymeacoffee.com/skillnter)
- [PayPal](https://www.paypal.me/skillnte)
- [Patreon](https://www.patreon.com/skillnter)
- [Open Collective](https://opencollective.com/skillnter)

You can also use the following:

![BTC: bc1p22h4nsad5d8ketyhuvf0vyva6unttxwzzqvkty5r839as0mlclgs72d3mf](https://img.shields.io/badge/BTC-bc1p22h4nsad5d8ketyhuvf0vyva6unttxwzzqvkty5r839as0mlclgs72d3mf-brightgreen)

![ETH: 0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889](https://img.shields.io/badge/ETH-0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889-brightgreen)

![BNB: 0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889](https://img.shields.io/badge/BNB-0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889-brightgreen)

## License

`@wthek/koa-middleware` project is open-sourced software licensed under the [MIT license](LICENSE) by [Himanshu Bansal][skillnter].

[skillnter]: https://github.com/Skillnter/
[http-error-kit]: https://www.npmjs.com/package/http-error-kit
